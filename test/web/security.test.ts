import { afterEach, describe, expect, it } from "vitest";
import { createFakeGitHubClient, fakeAlert } from "../fakes/fakeGitHubClient";
import { createTestApp, testToken, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

describe("安全標頭", () => {
  it("回應含 CSP、X-Frame-Options: DENY 與其他安全標頭", async () => {
    testApp = createTestApp();
    const response = await testApp.app.request("/");
    const csp = response.headers.get("content-security-policy") ?? "";
    for (const directive of [
      "default-src 'self'",
      "script-src 'none'",
      "style-src 'self'",
      "img-src 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "object-src 'none'",
    ]) {
      expect(csp).toContain(directive);
    }
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("strict-transport-security")).toBeNull();
  });

  it("303 重導也帶安全標頭，Location 只含已知代碼與數字", async () => {
    testApp = createTestApp();
    const response = await testApp.app.request("/sync", { method: "POST" });
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("location")).toMatch(
      /^\/\?notice=(sync&added=\d+&fixed=\d+(&sa_unset=1)?|no_token|sync_error&reason=(401|403|404|timeout|other))$/,
    );
  });
});

describe("token 不外流（NFR3.2、NFR9.2）", () => {
  it("GET /、POST /sync 的回應內容與紀錄事件都不含 token", async () => {
    const client = createFakeGitHubClient({
      dependabotAlerts: { ok: true, value: [fakeAlert()] },
    });
    testApp = createTestApp({ client });
    const { app, logger, deps } = testApp;

    const bodies: string[] = [];
    const list = await app.request("/");
    bodies.push(await list.text(), JSON.stringify([...list.headers]));
    const sync = await app.request("/sync", { method: "POST" });
    bodies.push(await sync.text(), JSON.stringify([...sync.headers]));
    const after = await app.request(sync.headers.get("location") ?? "/");
    bodies.push(await after.text());

    for (const body of bodies) {
      expect(body).not.toContain(testToken);
    }
    expect(logger.events().length).toBeGreaterThan(0);
    expect(JSON.stringify(logger.events())).not.toContain(testToken);
    // AppSettings 本身也印不出 token。
    expect(JSON.stringify(deps.settings)).not.toContain(testToken);
    expect(JSON.stringify(deps.settings.github())).not.toContain(testToken);
  });

  it("同步失敗時的紀錄也不含 token 與匯入內容", async () => {
    const client = createFakeGitHubClient({
      dependabotAlerts: { ok: false, reason: "forbidden" },
    });
    testApp = createTestApp({ client });
    const response = await testApp.app.request("/sync", { method: "POST" });
    expect(response.headers.get("location")).toBe("/?notice=sync_error&reason=403");
    const logged = JSON.stringify(testApp.logger.events());
    expect(logged).not.toContain(testToken);
    expect(logged).toBe(JSON.stringify([{ event: "sync_failed", reason: "forbidden" }]));
  });
});
