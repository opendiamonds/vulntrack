/**
 * 受影響系統彙總頁的路由測試（261217-systems-summary FR1～FR5、NFR1、NFR4；Issue #15 AC1～AC8）。
 * 一律經 app.request()，使用記憶體 SQLite、假的 GitHub client 與固定的「今天」。
 */
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import type { VulnStatus } from "../../src/contracts/domain";
import type { NewVulnerabilityInput } from "../../src/contracts/registry";
import { vulnerabilities } from "../../src/db/schema/index";
import { createTestApp, testToday, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

function setup(...args: Parameters<typeof createTestApp>): TestApp {
  testApp = createTestApp(...args);
  return testApp;
}

/** 依 TriageRules（src/triage/triageRules.ts）造出各優先級；untriaged 為 severity null。 */
const triage = {
  P1: { severity: "critical", exposure: "yes", exploitAvailable: "yes" },
  P2: { severity: "high", exposure: "yes", exploitAvailable: "no" },
  P3: { severity: "medium", exposure: "yes", exploitAvailable: "no" },
  P4: { severity: "medium", exposure: "no", exploitAvailable: "no" },
  untriaged: { severity: null, exposure: "unknown", exploitAvailable: "unknown" },
} as const satisfies Record<
  string,
  Pick<NewVulnerabilityInput, "severity" | "exposure" | "exploitAvailable">
>;

function add(
  { deps, db }: TestApp,
  affectedSystem: string,
  level: keyof typeof triage,
  status: VulnStatus = "new",
): void {
  const result = deps.registry.create(
    {
      title: `${affectedSystem} 的漏洞`,
      affectedSystem,
      ...triage[level],
      discoveredOn: "2026-12-10",
      source: "manual",
    },
    testToday,
    "user",
  );
  if (!result.ok) throw new Error(`建立失敗：${result.reason}`);
  if (status !== "new") {
    db.update(vulnerabilities).set({ status }).where(eq(vulnerabilities.id, result.value.id)).run();
  }
}

async function getHtml(testAppInstance: TestApp, path = "/systems"): Promise<string> {
  const response = await testAppInstance.app.request(path);
  expect(response.status).toBe(200);
  return response.text();
}

/** 每一列的儲存格文字（去掉標籤與前後空白）。 */
function tableRows(html: string): string[][] {
  const rows = [...html.matchAll(/<tr data-testid="system-row">([\s\S]*?)<\/tr>/g)];
  return rows.map((row) =>
    [...(row[1] ?? "").matchAll(/<td>([\s\S]*?)<\/td>/g)].map((cell) => (cell[1] ?? "").trim()),
  );
}

function navBlock(html: string): string {
  const nav = /<nav[^>]*aria-label="主要導覽"[^>]*>([\s\S]*?)<\/nav>/.exec(html)?.[1];
  expect(nav).toBeDefined();
  return nav ?? "";
}

describe("GET /systems", () => {
  it("AC1、AC8：200，標題為「受影響系統」，欄標題依序且使用 th scope=col，0 顯示 0", async () => {
    const app = setup({ seed: false });
    add(app, "會員系統", "P1");
    const html = await getHtml(app);
    expect(html).toContain("<title>受影響系統｜VulnTrack</title>");
    expect(html).toMatch(/<h1>受影響系統<\/h1>/);
    const headers = [...html.matchAll(/<th scope="col">([\s\S]*?)<\/th>/g)].map((m) => m[1]);
    expect(headers).toEqual(["受影響系統", "P1", "P2", "P3", "P4", "待分級", "未關閉合計"]);
    // 每個 <th>（不含 <thead>）都帶 scope="col"。
    expect(html).not.toMatch(/<th(?=[\s>])(?![^>]*scope="col")[^>]*>/);
    expect(tableRows(html)).toEqual([["會員系統", "1", "0", "0", "0", "0", "1"]]);
  });

  it("AC2、AC3、AC4：排除已關閉與接受風險、待分級計數、依 P1→P4→待分級與名稱排序", async () => {
    const app = setup({ seed: false });
    // AC3：A（P1 2）→ B（P1 1、P2 3）→ C（P1 1、P2 1）
    add(app, "C", "P1");
    add(app, "C", "P2");
    add(app, "A", "P1");
    add(app, "A", "P1", "in_progress");
    add(app, "B", "P1", "fixed");
    add(app, "B", "P2");
    add(app, "B", "P2");
    add(app, "B", "P2");
    // AC2：已關閉、接受風險不計入；只剩這兩種的系統不出現。
    add(app, "A", "P1", "closed");
    add(app, "C", "P3", "risk_accepted");
    add(app, "已下線系統", "P1", "closed");
    add(app, "已下線系統", "P2", "risk_accepted");
    // AC4：待分級計入待分級與合計。
    add(app, "D", "P3");
    add(app, "D", "P4");
    add(app, "D", "untriaged");
    add(app, "D", "untriaged");

    const html = await getHtml(app);
    expect(tableRows(html)).toEqual([
      ["A", "2", "0", "0", "0", "0", "2"],
      ["B", "1", "3", "0", "0", "0", "4"],
      ["C", "1", "1", "0", "0", "0", "2"],
      ["D", "0", "0", "1", "1", "2", "4"],
    ]);
    expect(html).not.toContain("已下線系統");
  });

  it("AC5：沒有資料、或全部已關閉／接受風險時顯示空狀態，不輸出表格", async () => {
    const empty = setup({ seed: false });
    const emptyHtml = await getHtml(empty);
    expect(emptyHtml).toContain("目前沒有未關閉的漏洞");
    expect(emptyHtml).not.toContain("<table");
    empty.db.$client.close();

    const closedOnly = setup({ seed: false });
    add(closedOnly, "會員系統", "P1", "closed");
    add(closedOnly, "會員系統", "P2", "risk_accepted");
    const closedHtml = await getHtml(closedOnly);
    expect(closedHtml).toContain("目前沒有未關閉的漏洞");
    expect(closedHtml).not.toContain("<table");
  });

  it("AC6：系統名稱跳脫輸出，不出現原始 <script>", async () => {
    const app = setup({ seed: false });
    add(app, "<script>alert(1)</script>", "P1");
    const html = await getHtml(app);
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script");
  });

  it('AC7：/systems 的「受影響系統」連結帶 aria-current="page"，「漏洞列表」不帶', async () => {
    const app = setup({ seed: false });
    const nav = navBlock(await getHtml(app));
    expect(nav).toMatch(
      /<a[^>]*href="\.\/systems"[^>]*aria-current="page"[^>]*>\s*受影響系統\s*<\/a>/,
    );
    expect(nav).toMatch(/<a href="\.\/">\s*漏洞列表\s*<\/a>/);
  });

  it('AC7：/ 的「受影響系統」連結不帶 aria-current，「漏洞列表」帶 aria-current="page"', async () => {
    const app = setup();
    const nav = navBlock(await getHtml(app, "/"));
    expect(nav).toMatch(/<a href="\.\/systems">\s*受影響系統\s*<\/a>/);
    expect(nav).toMatch(/<a[^>]*href="\.\/"[^>]*aria-current="page"[^>]*>\s*漏洞列表\s*<\/a>/);
  });

  it("相對網址：頁面不含從根目錄開始的網址（FR5.1、261214-ui-style-refresh FR9.1）", async () => {
    const app = setup();
    const html = await getHtml(app);
    expect(html).not.toContain('href="/');
    expect(html).not.toContain('src="/');
    expect(html).toContain('href="./style.css"');
    expect(html).toContain('href="./systems"');
  });
});
