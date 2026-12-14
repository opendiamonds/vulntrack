import { afterEach, describe, expect, it } from "vitest";
import { createSettings } from "../../src/settings";
import { createFakeGitHubClient, fakeAlert } from "../fakes/fakeGitHubClient";
import { createTestApp, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(...args: Parameters<typeof createTestApp>): TestApp {
  testApp = createTestApp(...args);
  return testApp;
}

function countRows(html: string): number {
  return html.split('data-testid="vuln-row"').length - 1;
}

function noticeBlock(html: string): string | undefined {
  return /<div[^>]*data-testid="notice"[^>]*>([\s\S]*?)<\/div>/.exec(html)?.[1];
}

describe("GET /", () => {
  it("200，顯示繁體中文列表、10 筆種子資料且依優先級排序", async () => {
    const { app } = setup();
    const response = await app.request("/");
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html.startsWith('<!DOCTYPE html><html lang="zh-Hant">')).toBe(true);
    expect(html).toContain("漏洞列表");
    expect(html).toContain('data-testid="sync-button"');
    expect(countRows(html)).toBe(10);
    // P1 兩筆（期限 12-10、12-16）→ P2 第一筆（期限 12-08）→ … → P4 最後一筆（期限 2027-06-10）。
    const order = [
      "會員登入 API 存在 SQL 注入",
      "檔案上傳未檢查副檔名",
      "內部排程主機的套件有遠端執行漏洞",
      "測試環境的預設帳號未停用",
    ].map((title) => html.indexOf(title));
    expect(order.every((position) => position > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain("陳開發");
    expect(html).toContain("處理中");
    expect(html).toContain("手動");
    expect(noticeBlock(html)).toBeUndefined();
  });

  it("沒有資料時顯示「目前沒有漏洞」", async () => {
    const { app } = setup({ seed: false });
    const html = await (await app.request("/")).text();
    expect(html).toContain("目前沒有漏洞");
    expect(countRows(html)).toBe(0);
  });

  it("不合法的查詢參數忽略：/?notice=unknown&added=-1 回 200 且無訊息", async () => {
    const { app } = setup();
    const response = await app.request("/?notice=unknown&added=-1");
    expect(response.status).toBe(200);
    expect(noticeBlock(await response.text())).toBeUndefined();
  });

  it("notice=sync 但 added 不是非負整數時不顯示訊息", async () => {
    const { app } = setup();
    const html = await (await app.request("/?notice=sync&added=abc&fixed=0")).text();
    expect(noticeBlock(html)).toBeUndefined();
  });

  it("/?notice=sync&added=1&fixed=0&sa_unset=1 顯示兩行訊息", async () => {
    const { app } = setup();
    const html = await (await app.request("/?notice=sync&added=1&fixed=0&sa_unset=1")).text();
    const block = noticeBlock(html);
    expect(block).toContain("同步完成：本次新增 1 筆、自動改成已修復 0 筆");
    expect(block).toContain("尚未設定 AWS Security Agent 帳號名稱");
    expect(block?.split("<p>").length).toBe(3);
  });

  it("標題含 <script> 時輸出為跳脫後的文字", async () => {
    const { app, deps } = setup({ seed: false });
    const created = deps.registry.create(
      {
        title: '<script>alert("x")</script>',
        affectedSystem: "<b>系統</b>",
        severity: "high",
        exposure: "yes",
        exploitAvailable: "yes",
        discoveredOn: "2026-12-14",
        source: "manual",
      },
      "2026-12-14",
    );
    expect(created.ok).toBe(true);
    const html = await (await app.request("/")).text();
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<b>系統</b>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;b&gt;系統&lt;/b&gt;");
  });

  it("標題超過 80 字時列表截斷並加「…」", async () => {
    const { app, deps } = setup({ seed: false });
    deps.registry.create(
      {
        title: "長".repeat(90),
        affectedSystem: "系統",
        severity: "low",
        exposure: "no",
        exploitAvailable: "no",
        discoveredOn: "2026-12-14",
        source: "manual",
      },
      "2026-12-14",
    );
    const html = await (await app.request("/")).text();
    expect(html).toContain(`>${"長".repeat(80)}…</a>`);
  });

  it("GET /style.css 回 200", async () => {
    const { app } = setup();
    const response = await app.request("/style.css");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/css");
  });
});

describe("POST /sync", () => {
  it("303 到 /?notice=sync&added=1&fixed=0&sa_unset=1，之後列表看得到新的一筆待分級", async () => {
    const client = createFakeGitHubClient({
      dependabotAlerts: {
        ok: true,
        value: [fakeAlert({ summary: "jsonwebtoken 簽章驗證可被繞過", severity: "critical" })],
      },
    });
    const { app } = setup({ client });
    const response = await app.request("/sync", { method: "POST" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/?notice=sync&added=1&fixed=0&sa_unset=1");

    const html = await (await app.request(response.headers.get("location") ?? "/")).text();
    expect(countRows(html)).toBe(11);
    expect(html).toContain("jsonwebtoken 簽章驗證可被繞過");
    expect(html).toContain("待分級");
    expect(html).toContain("Dependabot");
    expect(noticeBlock(html)).toContain("同步完成：本次新增 1 筆");
  });

  it("帳號名稱已設定時不帶 sa_unset", async () => {
    const settings = createSettings({
      token: "x",
      repo: "test-owner/test-repo",
      securityAgentAccountName: "real-account",
    });
    const { app } = setup({ settings });
    const response = await app.request("/sync", { method: "POST" });
    expect(response.headers.get("location")).toBe("/?notice=sync&added=0&fixed=0");
  });

  it("未設定 token 或 repo → 303 /?notice=no_token", async () => {
    const { app, client } = setup({ settings: createSettings({ token: "", repo: "" }) });
    const response = await app.request("/sync", { method: "POST" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/?notice=no_token");
    expect(client.calls.listOpenDependabotAlerts).toBe(0);
    const html = await (await app.request("/?notice=no_token")).text();
    expect(noticeBlock(html)).toContain("尚未設定 GitHub token 或 repo");
  });

  it("client 錯誤 → 303 /?notice=sync_error&reason=401 而不是 500，且不寫入", async () => {
    const client = createFakeGitHubClient({
      dependabotAlerts: { ok: false, reason: "unauthorized" },
    });
    const { app } = setup({ client });
    const response = await app.request("/sync", { method: "POST" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe("/?notice=sync_error&reason=401");
    const html = await (await app.request("/?notice=sync_error&reason=401")).text();
    expect(countRows(html)).toBe(10);
    expect(noticeBlock(html)).toContain("GitHub 同步失敗");
  });

  it("GET /sync 為 404", async () => {
    const { app, client } = setup();
    const response = await app.request("/sync");
    expect(response.status).toBe(404);
    expect(client.calls.listOpenDependabotAlerts).toBe(0);
  });

  it("登錄丟錯時回 500 一般錯誤頁，假 logger 收到 app_error", async () => {
    const client = createFakeGitHubClient({
      dependabotAlerts: { ok: true, value: [fakeAlert()] },
    });
    const { app, logger } = setup({
      client,
      wrapRegistry: (registry) => ({
        ...registry,
        create: () => {
          throw new TypeError("模擬資料庫寫入失敗");
        },
      }),
    });
    const response = await app.request("/sync", { method: "POST" });
    expect(response.status).toBe(500);
    const html = await response.text();
    expect(html).toContain("發生錯誤，請稍後再試");
    expect(html).not.toContain("模擬資料庫寫入失敗");
    expect(logger.events()).toContainEqual({
      event: "app_error",
      errorName: "TypeError",
      path: "/sync",
    });
  });
});
