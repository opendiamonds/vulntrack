/**
 * 「漏洞分析代理」頁（261217-analysis-agent：FR1.2～FR1.4、FR2.1～FR2.5、FR6.1～FR6.3、NFR2、NFR6；
 * Issue #20 AC1、AC2、AC4～AC7、AC11）：GET /agent、POST /agent/questions。
 * 261217-agent-chat（Issue #49 AC1、AC5～AC7、AC9、AC10）：改成聊天畫面（FR1）。GET /agent?c=<對話編號>
 * 以泡泡輸出該對話的所有輪次（FR7.1、FR7.3）；沒有 JavaScript 時表單 303 導回 ?c=（FR7.2）。
 * 有 JavaScript 時由 public/agent-chat.js 接手（FR2、FR3），只在代理啟用時載入（FR9.1、FR10.2）。
 * 問題與回答一律以 {value} 跳脫輸出（Hono JSX），不使用 raw()；伺服器不轉 Markdown（FR6.3）。
 * 指向本站的網址一律由 rootPrefix 算出相對網址（FR7.5）。預期中的錯誤回 400 重畫頁面，不回 500。
 */
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { AppDeps } from "../../contracts/app";
import { Layout, NoticeArea, renderDocument } from "../../web/layout";
import { rootPrefix } from "../../web/paths";
import type { AskFailureReason } from "../service";
import type { AgentQuestion } from "../types";
import {
  CONVERSATION_ID_MAX_LENGTH,
  failureMessages,
  MAX_BODY_BYTES,
  QUESTION_MAX_LENGTH,
  questionSchema,
  register as registerApi,
} from "./api";

export { failureMessages, QUESTION_MAX_LENGTH } from "./api";

const pageTitle = "漏洞分析代理";
/** 前端輪詢間隔（agent-chat FR3.1、Q5）。 */
export const POLL_INTERVAL_MS = 1500;
/** 前端 JS 的檔名；由 serveStatic 從 public/ 提供（agent-chat FR10.2、FR10.3）。 */
export const CHAT_SCRIPT = "agent-chat.js";

export const agentTexts = {
  disabled: "漏洞分析代理未啟用",
  enableHint:
    "要啟用，請在 .env 設定 ANALYSIS_AGENT_ENABLED=true，安裝 Claude Code CLI 後重新啟動。",
  invalidQuestion: `請輸入 1～${QUESTION_MAX_LENGTH} 字的問題`,
  busy: "已有問題在分析中，請稍後再問",
  conversationFull: "這個對話已達輪數上限，請開新對話",
  conversationNotFound: "找不到這個對話，已開始新對話",
  running: "分析中…",
  emptyIntro: "還沒有問答。可以用自然語言詢問目前的漏洞狀況，例如：",
} as const;

/** 空狀態的範例問題（agent-chat FR1.3）。 */
export const exampleQuestions = [
  "哪個系統的 P1 最多？",
  "有哪些漏洞已經逾期？",
  "還沒分級的漏洞有幾筆？",
] as const;

/** 網址上 notice 參數的固定訊息表；未知代碼不顯示（FR1.4）。 */
const noticeTexts: ReadonlyMap<string, string> = new Map([["disabled", agentTexts.disabled]]);

/** 表單送出被拒時重畫頁面的訊息（agent-chat FR7.2）。 */
const askFailureTexts: Readonly<Record<AskFailureReason, string>> = {
  busy: agentTexts.busy,
  conversation_full: agentTexts.conversationFull,
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** 本機時間 YYYY-MM-DD HH:MM（到分鐘）。 */
export function formatAskedAt(instant: Date): string {
  return `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())} ${pad(
    instant.getHours(),
  )}:${pad(instant.getMinutes())}`;
}

interface PageState {
  /** 重畫表單時保留的問題文字。 */
  question: string;
  /** 目前對話編號；新對話為 undefined。 */
  conversationId?: string;
  /** 表單錯誤或忙碌訊息。 */
  error?: string;
  /** 提醒（未啟用、找不到對話）。 */
  notice?: string;
}

function AgentBubbleContent({ item }: { item: AgentQuestion }) {
  if (item.status === "done" && item.answer !== null) {
    return <p class="chat-text">{item.answer}</p>;
  }
  if (item.status === "failed") {
    return <p class="chat-text chat-failure">{failureMessages[item.failure ?? "runner_failed"]}</p>;
  }
  return <p class="chat-text chat-running">{agentTexts.running}</p>;
}

/** 一輪：使用者泡泡（右）與代理泡泡（左）（agent-chat FR1.1）。 */
function ChatTurn({ item }: { item: AgentQuestion }) {
  return (
    <>
      <div
        class="chat-bubble chat-bubble-user"
        data-message-id={item.id}
        data-status={item.status}
        data-testid="chat-bubble-user"
      >
        <p class="chat-text">{item.question}</p>
        <p class="chat-meta">
          <time>{formatAskedAt(item.askedAt)}</time>
        </p>
      </div>
      <div
        class="chat-bubble chat-bubble-agent"
        data-message-id={item.id}
        data-status={item.status}
        data-testid="chat-bubble-agent"
      >
        <AgentBubbleContent item={item} />
      </div>
    </>
  );
}

/** 一律輸出；有問答時以 hidden 隱藏，讓前端開新對話時可以再顯示（agent-chat FR1.3、FR5.1）。 */
function EmptyState({ hidden }: { hidden: boolean }) {
  return (
    <div class="chat-empty" data-testid="chat-empty" hidden={hidden}>
      <p>{agentTexts.emptyIntro}</p>
      <ul>
        {exampleQuestions.map((example) => (
          <li>{example}</li>
        ))}
      </ul>
    </div>
  );
}

function ChatForm({
  prefix,
  enabled,
  state,
}: {
  prefix: string;
  enabled: boolean;
  state: PageState;
}) {
  return (
    <form
      class="chat-form"
      method="post"
      action={`${prefix}agent/questions`}
      data-testid="agent-form"
    >
      <input
        type="hidden"
        name="conversationId"
        value={state.conversationId ?? ""}
        data-testid="chat-conversation-id"
      />
      <label for="agent-question-input" class="visually-hidden">
        問題（1～{QUESTION_MAX_LENGTH} 字）
      </label>
      <textarea
        id="agent-question-input"
        name="question"
        rows={2}
        class="chat-input"
        placeholder={`輸入問題（1～${QUESTION_MAX_LENGTH} 字），Enter 送出、Shift+Enter 換行`}
        disabled={!enabled}
        aria-invalid={state.error === agentTexts.invalidQuestion ? "true" : undefined}
        data-testid="agent-question-input"
      >
        {state.question}
      </textarea>
      <button
        type="submit"
        class="button-primary"
        disabled={!enabled}
        data-testid="agent-submit-button"
      >
        送出
      </button>
    </form>
  );
}

function renderAgentPage({
  requestPath,
  enabled,
  items,
  state,
}: {
  requestPath: string;
  enabled: boolean;
  items: readonly AgentQuestion[];
  state: PageState;
}) {
  const prefix = rootPrefix(requestPath);
  return renderDocument(
    <Layout
      title={pageTitle}
      requestPath={requestPath}
      current="agent"
      {...(enabled && { scripts: [`${prefix}${CHAT_SCRIPT}`] })}
    >
      <div class="page-heading">
        <h1>{pageTitle}</h1>
        <span>實驗功能</span>
      </div>
      <NoticeArea lines={state.notice === undefined ? [] : [state.notice]} tone="warning" />
      <NoticeArea lines={state.error === undefined ? [] : [state.error]} tone="error" />
      {!enabled && (
        <div class="card" data-testid="agent-disabled">
          <p>
            <strong>{agentTexts.disabled}</strong>
          </p>
          <p>{agentTexts.enableHint}</p>
        </div>
      )}
      <p>
        以本機的 Claude Code
        依目前的漏洞資料回答問題。資料只包含漏洞編號、標題、受影響系統、嚴重度、
        優先級、狀態、日期與來源，不含處理人與連結。
      </p>
      <section
        class="chat"
        aria-label="對話"
        data-testid="chat"
        data-api-prefix={`${prefix}agent/api/`}
        data-poll-interval={String(POLL_INTERVAL_MS)}
        data-conversation-id={state.conversationId ?? ""}
      >
        <div class="chat-toolbar">
          <a href={`${prefix}agent`} class="button-secondary" data-testid="chat-new-conversation">
            開新對話
          </a>
        </div>
        <div class="chat-log" role="log" aria-live="polite" data-testid="chat-log">
          <EmptyState hidden={items.length > 0} />
          {items.map((item) => (
            <ChatTurn item={item} />
          ))}
        </div>
        <ChatForm prefix={prefix} enabled={enabled} state={state} />
      </section>
    </Layout>,
  );
}

export function register(app: Hono, deps: AppDeps): void {
  const agent = deps.analysisAgent;

  /** 依網址或表單的對話編號找出對話；找不到時為新對話。 */
  const loadConversation = (requested: string | undefined) => {
    if (!agent.enabled || requested === undefined || requested === "") {
      return { items: [] as readonly AgentQuestion[], conversationId: undefined, missing: false };
    }
    const conversation = agent.store.getConversation(requested);
    if (conversation === undefined) {
      return { items: [] as readonly AgentQuestion[], conversationId: undefined, missing: true };
    }
    return {
      items: agent.store.listConversation(conversation.id),
      conversationId: conversation.id,
      missing: false,
    };
  };

  const renderPage = (requestPath: string, requested: string | undefined, state: PageState) => {
    const { items, conversationId, missing } = loadConversation(requested);
    const notice = state.notice ?? (missing ? agentTexts.conversationNotFound : undefined);
    return renderAgentPage({
      requestPath,
      enabled: agent.enabled,
      items,
      state: {
        ...state,
        ...(conversationId !== undefined && { conversationId }),
        ...(notice !== undefined && { notice }),
      },
    });
  };

  app.get("/agent", (c) => {
    const notice = noticeTexts.get(c.req.query("notice") ?? "");
    return c.html(
      renderPage(c.req.path, c.req.query("c"), {
        question: "",
        ...(notice !== undefined && { notice }),
      }),
    );
  });

  app.post(
    "/agent/questions",
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) =>
        c.html(
          renderPage(c.req.path, undefined, { question: "", error: agentTexts.invalidQuestion }),
          400,
        ),
    }),
    async (c) => {
      const back = `${rootPrefix(c.req.path)}agent`;
      // 關閉時不讀表單、不呼叫 service（FR1.4、agent-chat FR9.2）。
      if (!agent.enabled) return c.redirect(`${back}?notice=disabled`, 303);

      let form: Record<string, unknown>;
      try {
        form = await c.req.parseBody();
      } catch {
        form = {};
      }
      const typed = typeof form.question === "string" ? form.question : "";
      const rawConversationId =
        typeof form.conversationId === "string" ? form.conversationId : undefined;
      const requested =
        rawConversationId !== undefined && rawConversationId.length <= CONVERSATION_ID_MAX_LENGTH
          ? rawConversationId
          : undefined;
      const parsed = questionSchema.safeParse(typed);
      if (!parsed.success) {
        return c.html(
          renderPage(c.req.path, requested, {
            question: typed,
            error: agentTexts.invalidQuestion,
          }),
          400,
        );
      }

      const result = agent.service.ask(parsed.data, requested === "" ? undefined : requested);
      if (!result.ok) {
        return c.html(
          renderPage(c.req.path, requested, {
            question: typed,
            error: askFailureTexts[result.reason],
          }),
          400,
        );
      }
      // 相對網址：/agent/questions → ../agent?c=<編號>（FR2.3、agent-chat FR7.2）。
      return c.redirect(`${back}?c=${encodeURIComponent(result.conversationId)}`, 303);
    },
  );

  // JSON API（agent-chat FR8）：前端 agent-chat.js 使用。
  registerApi(app, deps);
}
