/*
 * 漏洞分析代理聊天畫面的前端（261217-agent-chat：FR2、FR3、FR5.1、FR6.1、FR6.2、FR7.5；
 * Issue #49 AC2、AC3、AC5、AC6）。手寫的瀏覽器 JavaScript：不用框架、不用 build。
 * - 不換頁送出（POST {API 前綴}messages），每 1.5 秒輪詢該則問答，完成或失敗後停止。
 * - 回答一律以 textContent／createTextNode 放入畫面；只用 createElement 產生安全的 Markdown 子集。
 *   不使用會把字串當成 HTML 或程式碼解析的 DOM API 與 eval。
 * - 網址一律取自伺服器輸出的 data-* 屬性（相對網址），轉址前綴下也能用。
 * 沒有 JavaScript 時，頁面仍以表單 303 的方式運作（FR7）。
 */
(function () {
  "use strict";

  const texts = {
    running: "分析中…",
    disconnected: "連線中斷，請重新整理頁面",
    rejected: "送出失敗，請稍後再試",
  };

  /* ---------- Markdown 子集（FR6.2） ---------- */

  const headingPattern = /^(#{1,3})\s+(.*)$/;
  const unorderedPattern = /^\s*[-*]\s+(.*)$/;
  const orderedPattern = /^\s*\d+\.\s+(.*)$/;
  const tableSeparatorPattern = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
  const inlinePattern = /\*\*([^*]+)\*\*|`([^`]+)`/g;

  /** 把 **粗體** 與 `程式碼` 以元素加到 parent，其他都是文字節點。 */
  function appendInline(parent, text) {
    let last = 0;
    for (const match of text.matchAll(inlinePattern)) {
      const index = match.index ?? 0;
      if (index > last) parent.appendChild(document.createTextNode(text.slice(last, index)));
      const element = document.createElement(match[1] !== undefined ? "strong" : "code");
      element.textContent = match[1] !== undefined ? match[1] : (match[2] ?? "");
      parent.appendChild(element);
      last = index + match[0].length;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }

  function tableCells(line) {
    return line
      .trim()
      .replace(/^\|/, "")
      .replace(/\|$/, "")
      .split("|")
      .map((cell) => cell.trim());
  }

  function buildTable(lines) {
    const table = document.createElement("table");
    const head = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const cell of tableCells(lines[0])) {
      const th = document.createElement("th");
      appendInline(th, cell);
      headRow.appendChild(th);
    }
    head.appendChild(headRow);
    table.appendChild(head);
    const body = document.createElement("tbody");
    for (const line of lines.slice(2)) {
      const row = document.createElement("tr");
      for (const cell of tableCells(line)) {
        const td = document.createElement("td");
        appendInline(td, cell);
        row.appendChild(td);
      }
      body.appendChild(row);
    }
    table.appendChild(body);
    return table;
  }

  function buildList(tag, items) {
    const list = document.createElement(tag);
    for (const item of items) {
      const li = document.createElement("li");
      appendInline(li, item);
      list.appendChild(li);
    }
    return list;
  }

  /** 連續符合 pattern 的行，回傳擷取的內容與下一個索引。 */
  function collect(lines, start, pattern) {
    const items = [];
    let index = start;
    while (index < lines.length) {
      const match = pattern.exec(lines[index]);
      if (match === null) break;
      items.push(match[1] ?? "");
      index += 1;
    }
    return { items, next: index };
  }

  /** 回傳一個 div.chat-markdown；不支援的語法以純文字段落呈現並保留換行。 */
  function renderAnswer(text) {
    const container = document.createElement("div");
    container.className = "chat-markdown";
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    let paragraph = [];
    const flush = () => {
      if (paragraph.length === 0) return;
      const p = document.createElement("p");
      appendInline(p, paragraph.join("\n"));
      container.appendChild(p);
      paragraph = [];
    };
    let index = 0;
    while (index < lines.length) {
      const line = lines[index];
      const heading = headingPattern.exec(line);
      if (line.trim() === "") {
        flush();
        index += 1;
      } else if (heading !== null) {
        flush();
        const element = document.createElement(`h${heading[1].length + 2}`);
        appendInline(element, heading[2]);
        container.appendChild(element);
        index += 1;
      } else if (
        line.trim().startsWith("|") &&
        index + 1 < lines.length &&
        tableSeparatorPattern.test(lines[index + 1])
      ) {
        flush();
        const start = index;
        index += 2;
        while (index < lines.length && lines[index].trim().startsWith("|")) index += 1;
        container.appendChild(buildTable(lines.slice(start, index)));
      } else if (unorderedPattern.test(line)) {
        flush();
        const { items, next } = collect(lines, index, unorderedPattern);
        container.appendChild(buildList("ul", items));
        index = next;
      } else if (orderedPattern.test(line)) {
        flush();
        const { items, next } = collect(lines, index, orderedPattern);
        container.appendChild(buildList("ol", items));
        index = next;
      } else {
        paragraph.push(line);
        index += 1;
      }
    }
    flush();
    return container;
  }

  /* ---------- 聊天畫面（FR2、FR3、FR5.1） ---------- */

  function textParagraph(text, extraClass) {
    const p = document.createElement("p");
    p.className = extraClass === undefined ? "chat-text" : `chat-text ${extraClass}`;
    p.textContent = text;
    return p;
  }

  function createBubble(kind, child) {
    const bubble = document.createElement("div");
    bubble.className = `chat-bubble chat-bubble-${kind}`;
    bubble.setAttribute("data-testid", `chat-bubble-${kind}`);
    bubble.appendChild(child);
    return bubble;
  }

  function readJson(response) {
    return response.json().then(
      (body) => body,
      () => null,
    );
  }

  /**
   * 啟動聊天畫面。options 可注入 fetch、計時器與 history（測試用）；預設用瀏覽器的實作。
   * 同一個頁面只啟動一次；找不到聊天區域時不做事，回傳 null。
   */
  function init(options) {
    const settings = options ?? {};
    const root = settings.root ?? document;
    // 呼叫時才取全域實作，讓測試替換的 fetch 與計時器也有效。
    const fetchImpl = settings.fetch ?? ((url, request) => fetch(url, request));
    const setTimer = settings.setTimeout ?? ((callback, ms) => setTimeout(callback, ms));
    const clearTimer = settings.clearTimeout ?? ((timer) => clearTimeout(timer));
    const historyImpl = settings.history ?? window.history;

    const section = root.querySelector('[data-testid="chat"]');
    if (section === null || section.getAttribute("data-chat-ready") === "true") return null;
    const log = section.querySelector('[data-testid="chat-log"]');
    const form = section.querySelector('[data-testid="agent-form"]');
    const input = section.querySelector('[data-testid="agent-question-input"]');
    const button = section.querySelector('[data-testid="agent-submit-button"]');
    const hidden = section.querySelector('[data-testid="chat-conversation-id"]');
    const newLink = section.querySelector('[data-testid="chat-new-conversation"]');
    if (log === null || form === null || input === null || button === null) return null;
    section.setAttribute("data-chat-ready", "true");

    const apiPrefix = section.getAttribute("data-api-prefix") ?? "./agent/api/";
    const parsedInterval = Number(section.getAttribute("data-poll-interval"));
    const pollInterval = parsedInterval > 0 ? parsedInterval : 1500;
    let conversationId = section.getAttribute("data-conversation-id") ?? "";
    /** 伺服器一律輸出空狀態；有問答時以 hidden 隱藏。 */
    const emptyState = log.querySelector('[data-testid="chat-empty"]');
    const setEmptyVisible = (visible) => {
      if (emptyState !== null) emptyState.hidden = !visible;
    };
    let pollTimer = null;
    let busy = false;
    /** 每次開新對話加一；舊的輪詢回來時不再更新畫面。 */
    let generation = 0;

    const setBusy = (value) => {
      busy = value;
      button.disabled = value;
    };

    const setConversation = (id) => {
      conversationId = id;
      section.setAttribute("data-conversation-id", id);
      if (hidden !== null) hidden.value = id;
    };

    const clearError = () => {
      const existing = section.querySelector('[data-testid="chat-error"]');
      if (existing !== null) existing.remove();
    };

    const showError = (message) => {
      clearError();
      const area = document.createElement("div");
      area.className = "notice notice-error";
      area.setAttribute("role", "alert");
      area.setAttribute("data-testid", "chat-error");
      area.appendChild(textParagraph(message));
      section.insertBefore(area, form);
    };

    const scrollToEnd = (element) => {
      if (typeof element.scrollIntoView === "function") element.scrollIntoView({ block: "end" });
    };

    const showAnswer = (bubble, answer) => {
      bubble.setAttribute("data-status", "done");
      bubble.replaceChildren(renderAnswer(answer));
      scrollToEnd(bubble);
    };

    const showFailure = (bubble, status, message) => {
      bubble.setAttribute("data-status", status);
      bubble.replaceChildren(textParagraph(message, "chat-failure"));
      scrollToEnd(bubble);
    };

    const stopPolling = () => {
      if (pollTimer !== null) clearTimer(pollTimer);
      pollTimer = null;
    };

    const poll = (id, bubble) => {
      const current = generation;
      pollTimer = setTimer(() => {
        pollTimer = null;
        fetchImpl(`${apiPrefix}messages/${encodeURIComponent(id)}`, {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "same-origin",
        })
          .then((response) => {
            if (!response.ok) throw new Error("poll_failed");
            return response.json();
          })
          .then((message) => {
            if (current !== generation) return;
            if (message.status === "done") {
              showAnswer(bubble, message.answer ?? "");
              setBusy(false);
            } else if (message.status === "failed") {
              showFailure(bubble, "failed", message.failure?.message ?? texts.rejected);
              setBusy(false);
            } else {
              poll(id, bubble);
            }
          })
          .catch(() => {
            // 網路錯誤或輪詢失敗：顯示訊息並停止，不無限重試（FR3.3）。
            if (current !== generation) return;
            showFailure(bubble, "disconnected", texts.disconnected);
            setBusy(false);
          });
      }, pollInterval);
    };

    /** 伺服器拒絕時：移除剛加的泡泡，恢復輸入文字與按鈕（FR2.3）。 */
    const rollback = (bubbles, original, message) => {
      for (const bubble of bubbles) bubble.remove();
      if (log.querySelector(".chat-bubble") === null) setEmptyVisible(true);
      input.value = original;
      setBusy(false);
      showError(message);
    };

    const send = () => {
      if (busy) return;
      const original = input.value;
      const question = original.trim();
      if (question === "") return;
      clearError();
      setEmptyVisible(false);
      const userBubble = createBubble("user", textParagraph(question));
      const agentBubble = createBubble("agent", textParagraph(texts.running, "chat-running"));
      agentBubble.setAttribute("data-status", "running");
      log.appendChild(userBubble);
      log.appendChild(agentBubble);
      scrollToEnd(agentBubble);
      input.value = "";
      setBusy(true);
      const current = generation;
      const body = conversationId === "" ? { question } : { question, conversationId };
      fetchImpl(`${apiPrefix}messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body),
      })
        .then((response) => readJson(response).then((json) => ({ response, json })))
        .then(({ response, json }) => {
          if (current !== generation) return;
          if (response.status !== 202 || json === null || json.message === undefined) {
            rollback([userBubble, agentBubble], original, json?.error?.message ?? texts.rejected);
            return;
          }
          setConversation(json.conversationId);
          historyImpl.replaceState(null, "", `?c=${encodeURIComponent(json.conversationId)}`);
          userBubble.setAttribute("data-message-id", json.message.id);
          agentBubble.setAttribute("data-message-id", json.message.id);
          poll(json.message.id, agentBubble);
        })
        .catch(() => {
          if (current !== generation) return;
          showFailure(agentBubble, "disconnected", texts.disconnected);
          setBusy(false);
        });
    };

    /** 開新對話：清空畫面與對話編號，網址改回 ./agent，不換頁（FR5.1）。 */
    const startNewConversation = () => {
      generation += 1;
      stopPolling();
      clearError();
      if (emptyState === null) log.replaceChildren();
      else log.replaceChildren(emptyState);
      setEmptyVisible(true);
      setConversation("");
      setBusy(false);
      historyImpl.replaceState(null, "", newLink?.getAttribute("href") ?? "./agent");
      input.focus();
    };

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      send();
    });

    input.addEventListener("keydown", (event) => {
      // Enter 送出、Shift+Enter 換行；輸入法組字中不送出（FR2.1）。
      if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.keyCode === 229) {
        return;
      }
      event.preventDefault();
      send();
    });

    if (newLink !== null) {
      newLink.addEventListener("click", (event) => {
        event.preventDefault();
        startNewConversation();
      });
    }

    // 伺服器輸出的已完成回答改以 Markdown 子集呈現；分析中的開始輪詢（FR3.1）。
    for (const bubble of log.querySelectorAll('[data-testid="chat-bubble-agent"]')) {
      const status = bubble.getAttribute("data-status");
      const id = bubble.getAttribute("data-message-id");
      if (status === "done") {
        bubble.replaceChildren(renderAnswer(bubble.textContent ?? ""));
      } else if (status === "running" && id !== null && pollTimer === null) {
        setBusy(true);
        poll(id, bubble);
      }
    }

    return { send, startNewConversation };
  }

  window.VulnTrackAgentChat = { init, renderAnswer };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
})();
