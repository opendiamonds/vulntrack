/**
 * 漏洞分析代理的 JSON API（261217-agent-chat：FR8.1～FR8.7、FR9.2、NFR2；Issue #49 AC2～AC4、AC8、AC9）。
 * 給 public/agent-chat.js 使用：POST /agent/api/messages、GET /agent/api/messages/:id、
 * GET /agent/api/conversations/:id。只接受同源請求（FR8.4）；關閉時一律 403（FR9.2）。
 * 錯誤一律為 { error: { code, message } }，message 為繁中（FR8.6）；回應不含提示詞、
 * Claude 原始輸出或漏洞快照（FR8.7）。問題驗證規則與失敗訊息也供表單路由（routes.tsx）共用。
 */
import type { Context, Hono, MiddlewareHandler } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import type { AppDeps } from "../../contracts/app";
import type { AskFailureReason } from "../service";
import type { AgentFailureKind, AgentQuestion, AgentQuestionStatus } from "../types";

export const QUESTION_MAX_LENGTH = 500;
/** 對話編號的長度上限（FR8.1）。 */
export const CONVERSATION_ID_MAX_LENGTH = 100;
/** 表單與 JSON 本身都很小；超過就不解析。 */
export const MAX_BODY_BYTES = 16 * 1024;

/** 去掉前後空白後 1～500 字（以字元計，不以 UTF-16 單位計）（#20 FR2.1、FR2.4；FR8.1）。 */
export const questionSchema = z
  .string()
  .trim()
  .refine((value) => {
    const length = [...value].length;
    return length >= 1 && length <= QUESTION_MAX_LENGTH;
  });

const messageBodySchema = z.object({
  question: questionSchema,
  conversationId: z.string().max(CONVERSATION_ID_MAX_LENGTH).optional(),
});

/** 失敗類別的固定訊息（#20 FR6.2、AC6；FR3.2）。 */
export const failureMessages: Readonly<Record<AgentFailureKind, string>> = {
  runner_missing: "找不到本機的 Claude Code",
  runner_failed: "Claude Code 執行失敗",
  invalid_output: "代理回覆格式不正確",
  timeout: "分析逾時",
};

export type ApiErrorCode =
  | "cross_origin"
  | "agent_disabled"
  | "unsupported_media_type"
  | "payload_too_large"
  | "invalid_question"
  | AskFailureReason
  | "not_found";

/** 錯誤代碼 → HTTP 狀態與繁中訊息（FR8.6）。 */
const apiErrors: Readonly<Record<ApiErrorCode, { status: ContentfulStatusCode; message: string }>> =
  {
    cross_origin: { status: 403, message: "只接受從本站頁面送出的請求" },
    agent_disabled: { status: 403, message: "漏洞分析代理未啟用" },
    unsupported_media_type: { status: 415, message: "請以 application/json 格式送出" },
    payload_too_large: { status: 413, message: "送出的內容太大" },
    invalid_question: { status: 400, message: `請輸入 1～${QUESTION_MAX_LENGTH} 字的問題` },
    busy: { status: 409, message: "代理正在回答其他問題，請稍後再問" },
    conversation_full: { status: 409, message: "這個對話已達輪數上限，請開新對話" },
    not_found: { status: 404, message: "找不到這則問答或對話" },
  };

export function apiError(c: Context, code: ApiErrorCode): Response {
  const { status, message } = apiErrors[code];
  return c.json({ error: { code, message } }, status);
}

/** JSON 的狀態：分析中對外稱為 pending（FR8.1）。 */
export type ApiMessageStatus = "pending" | "done" | "failed";

const apiStatuses: Readonly<Record<AgentQuestionStatus, ApiMessageStatus>> = {
  running: "pending",
  done: "done",
  failed: "failed",
};

export interface ApiMessage {
  id: string;
  conversationId: string;
  question: string;
  status: ApiMessageStatus;
  askedAt: string;
  answer?: string;
  failure?: { kind: AgentFailureKind; message: string };
}

/** 逐欄挑選，不展開：新增到 AgentQuestion 的欄位不會意外出現在回應中（FR8.7）。 */
export function toApiMessage(item: AgentQuestion): ApiMessage {
  const base: ApiMessage = {
    id: item.id,
    conversationId: item.conversationId,
    question: item.question,
    status: apiStatuses[item.status],
    askedAt: item.askedAt.toISOString(),
  };
  if (item.status === "done" && item.answer !== null) return { ...base, answer: item.answer };
  if (item.status === "failed") {
    const kind = item.failure ?? "runner_failed";
    return { ...base, failure: { kind, message: failureMessages[kind] } };
  }
  return base;
}

function hostOf(url: string): string | undefined {
  try {
    return new URL(url).host;
  } catch {
    return undefined;
  }
}

/**
 * 同源檢查（FR8.4）：Sec-Fetch-Site 為 same-origin 時通過；沒有這個標頭時，
 * Origin 的 host 必須等於請求的 Host。兩者都不符（含兩個標頭都沒有）時 403。
 */
export function isSameOrigin(c: Context): boolean {
  const fetchSite = c.req.header("sec-fetch-site");
  if (fetchSite !== undefined) return fetchSite === "same-origin";
  const origin = c.req.header("origin");
  if (origin === undefined) return false;
  const requestHost = c.req.header("host") ?? hostOf(c.req.url);
  const originHost = hostOf(origin);
  return originHost !== undefined && originHost === requestHost;
}

function isJsonContentType(value: string | undefined): boolean {
  const mediaType = value?.split(";")[0]?.trim().toLowerCase();
  return mediaType === "application/json";
}

export function register(app: Hono, deps: AppDeps): void {
  const agent = deps.analysisAgent;

  const guard: MiddlewareHandler = async (c, next) => {
    if (!isSameOrigin(c)) return apiError(c, "cross_origin");
    // 關閉時不呼叫 service、不讀 store（FR9.2）。
    if (!agent.enabled) return apiError(c, "agent_disabled");
    await next();
  };
  app.use("/agent/api/*", guard);

  app.post(
    "/agent/api/messages",
    async (c, next) => {
      if (!isJsonContentType(c.req.header("content-type"))) {
        return apiError(c, "unsupported_media_type");
      }
      await next();
    },
    bodyLimit({ maxSize: MAX_BODY_BYTES, onError: (c) => apiError(c, "payload_too_large") }),
    async (c) => {
      let body: unknown;
      try {
        body = await c.req.json();
      } catch {
        return apiError(c, "invalid_question");
      }
      const parsed = messageBodySchema.safeParse(body);
      if (!parsed.success) return apiError(c, "invalid_question");

      const { question, conversationId } = parsed.data;
      const result = agent.service.ask(
        question,
        conversationId === "" ? undefined : conversationId,
      );
      if (!result.ok) return apiError(c, result.reason);
      const created = agent.store.get(result.id);
      // service 剛建立紀錄；讀不到是程式錯誤，交給 app.onError 回 500。
      if (created === undefined) throw new Error("agent_question_missing");
      return c.json({ conversationId: result.conversationId, message: toApiMessage(created) }, 202);
    },
  );

  app.get("/agent/api/messages/:id", (c) => {
    const item = agent.store.get(c.req.param("id"));
    if (item === undefined) return apiError(c, "not_found");
    return c.json(toApiMessage(item));
  });

  app.get("/agent/api/conversations/:id", (c) => {
    const conversation = agent.store.getConversation(c.req.param("id"));
    if (conversation === undefined) return apiError(c, "not_found");
    return c.json({
      conversationId: conversation.id,
      messages: agent.store.listConversation(conversation.id).map(toApiMessage),
    });
  });
}
