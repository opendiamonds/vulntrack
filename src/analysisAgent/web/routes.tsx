/**
 * 「漏洞分析代理」頁（261217-analysis-agent：FR1.2～FR1.4、FR2.1～FR2.5、FR6.1～FR6.3、NFR2、NFR6；
 * Issue #20 AC1、AC2、AC4～AC7、AC11）：GET /agent（提問表單與最近 10 則問答）、POST /agent/questions。
 * 問題與回答一律以 {value} 跳脫輸出（Hono JSX），不使用 raw()；不轉 Markdown，不加前端 JavaScript。
 * 指向本站的網址一律由 rootPrefix 算出相對網址（FR1.2、FR2.3）。預期中的錯誤回 400 重畫頁面，不回 500。
 */
import type { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import type { AppDeps } from "../../contracts/app";
import { Layout, NoticeArea, renderDocument } from "../../web/layout";
import { rootPrefix } from "../../web/paths";
import type { AgentFailureKind, AgentQuestion, AgentQuestionStatus } from "../types";

const pageTitle = "漏洞分析代理";
/** 頁面顯示的問答則數（FR6.1）。 */
export const RECENT_LIMIT = 10;
export const QUESTION_MAX_LENGTH = 500;
/** 表單本身很小；超過就不解析。 */
const MAX_BODY_BYTES = 16 * 1024;

export const agentTexts = {
  disabled: "漏洞分析代理未啟用",
  enableHint:
    "要啟用，請在 .env 設定 ANALYSIS_AGENT_ENABLED=true，安裝 Claude Code CLI 後重新啟動。",
  invalidQuestion: `請輸入 1～${QUESTION_MAX_LENGTH} 字的問題`,
  busy: "已有問題在分析中，請稍後再問",
  refreshHint: "請稍後重新整理頁面",
} as const;

/** 網址上 notice 參數的固定訊息表；未知代碼不顯示（FR1.4）。 */
const noticeTexts: ReadonlyMap<string, string> = new Map([["disabled", agentTexts.disabled]]);

const statusLabels: Readonly<Record<AgentQuestionStatus, string>> = {
  running: "分析中",
  done: "完成",
  failed: "失敗",
};

/** 失敗類別的固定訊息（FR6.2、AC6）。 */
export const failureMessages: Readonly<Record<AgentFailureKind, string>> = {
  runner_missing: "找不到本機的 Claude Code",
  runner_failed: "Claude Code 執行失敗",
  invalid_output: "代理回覆格式不正確",
  timeout: "分析逾時",
};

/** 去掉前後空白後 1～500 字（以字元計，不以 UTF-16 單位計）（FR2.1、FR2.4）。 */
const questionSchema = z
  .string()
  .trim()
  .refine((value) => {
    const length = [...value].length;
    return length >= 1 && length <= QUESTION_MAX_LENGTH;
  });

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
  /** 表單錯誤或忙碌訊息。 */
  error?: string;
  /** 從網址 notice 查出的訊息。 */
  notice?: string;
}

function QuestionItem({ item }: { item: AgentQuestion }) {
  return (
    <li class="agent-item" data-testid="agent-item">
      <p class="agent-meta">
        <time>{formatAskedAt(item.askedAt)}</time>
        <span class={`agent-status agent-status-${item.status}`} data-testid="agent-status">
          {statusLabels[item.status]}
        </span>
      </p>
      <p class="agent-question" data-testid="agent-question">
        {item.question}
      </p>
      {item.status === "running" && <p class="agent-hint">{agentTexts.refreshHint}</p>}
      {item.status === "done" && item.answer !== null && (
        <p class="agent-answer" data-testid="agent-answer">
          {item.answer}
        </p>
      )}
      {item.status === "failed" && (
        <p class="agent-failure" data-testid="agent-failure">
          {failureMessages[item.failure ?? "runner_failed"]}
        </p>
      )}
    </li>
  );
}

function QuestionForm({
  prefix,
  enabled,
  state,
}: {
  prefix: string;
  enabled: boolean;
  state: PageState;
}) {
  return (
    <section class="card" aria-labelledby="agent-form-heading">
      <h2 id="agent-form-heading">提問</h2>
      <form method="post" action={`${prefix}agent/questions`} data-testid="agent-form">
        <p>
          <label for="agent-question-input">問題（1～{QUESTION_MAX_LENGTH} 字）</label>
          <br />
          <textarea
            id="agent-question-input"
            name="question"
            rows={3}
            class="agent-textarea"
            disabled={!enabled}
            aria-invalid={state.error === agentTexts.invalidQuestion ? "true" : undefined}
            data-testid="agent-question-input"
          >
            {state.question}
          </textarea>
        </p>
        <button
          type="submit"
          class="button-primary"
          disabled={!enabled}
          data-testid="agent-submit-button"
        >
          送出問題
        </button>
      </form>
    </section>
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
    <Layout title={pageTitle} requestPath={requestPath} current="agent">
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
      <QuestionForm prefix={prefix} enabled={enabled} state={state} />
      <h2>最近的問答</h2>
      {items.length === 0 ? (
        <div class="card">
          <p class="empty-state">還沒有問答紀錄。</p>
        </div>
      ) : (
        <ol class="agent-list" data-testid="agent-list">
          {items.map((item) => (
            <QuestionItem item={item} />
          ))}
        </ol>
      )}
    </Layout>,
  );
}

export function register(app: Hono, deps: AppDeps): void {
  const agent = deps.analysisAgent;

  const renderPage = (requestPath: string, state: PageState) =>
    renderAgentPage({
      requestPath,
      enabled: agent.enabled,
      items: agent.enabled ? agent.store.listRecent(RECENT_LIMIT) : [],
      state,
    });

  app.get("/agent", (c) => {
    const notice = noticeTexts.get(c.req.query("notice") ?? "");
    return c.html(
      renderPage(c.req.path, { question: "", ...(notice !== undefined && { notice }) }),
    );
  });

  app.post(
    "/agent/questions",
    bodyLimit({
      maxSize: MAX_BODY_BYTES,
      onError: (c) =>
        c.html(renderPage(c.req.path, { question: "", error: agentTexts.invalidQuestion }), 400),
    }),
    async (c) => {
      const back = `${rootPrefix(c.req.path)}agent`;
      // 關閉時不讀表單、不呼叫 service（FR1.4）。
      if (!agent.enabled) return c.redirect(`${back}?notice=disabled`, 303);

      let raw: unknown;
      try {
        raw = (await c.req.parseBody()).question;
      } catch {
        raw = undefined;
      }
      const typed = typeof raw === "string" ? raw : "";
      const parsed = questionSchema.safeParse(typed);
      if (!parsed.success) {
        return c.html(
          renderPage(c.req.path, { question: typed, error: agentTexts.invalidQuestion }),
          400,
        );
      }

      const result = agent.service.ask(parsed.data);
      if (!result.ok) {
        return c.html(renderPage(c.req.path, { question: typed, error: agentTexts.busy }), 400);
      }
      // 相對網址：/agent/questions → ../agent（FR2.3、Q1）。
      return c.redirect(back, 303);
    },
  );
}
