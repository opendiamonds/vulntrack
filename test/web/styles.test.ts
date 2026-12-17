/**
 * 共同樣式表測試（U2 u2-shared-layout：R4～R6；NFR1.14、NFR8.6、NFR8.7）。
 * 經 app.request("/style.css") 讀取真實的 public/style.css，以字串與選擇器比對。
 * 實際對比、排版與焦點外框是否可見，由 PO 在瀏覽器確認（見 code-summary.md）。
 */
import { afterEach, describe, expect, it } from "vitest";
import { createTestApp, type TestApp } from "../helpers/createTestApp";

let testApp: TestApp | undefined;

afterEach(() => {
  testApp?.db.$client.close();
  testApp = undefined;
});

async function getCss(): Promise<string> {
  testApp = createTestApp();
  const response = await testApp.app.request("/style.css");
  expect(response.status).toBe(200);
  return response.text();
}

function countOccurrences(text: string, needle: string): number {
  return text.split(needle).length - 1;
}

/** 頂層（不縮排）的規則內容：`selector {` 到下一個 `}`。 */
function topLevelRule(css: string, selector: string): string | undefined {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped} \\{([^}]*)\\}`, "m").exec(css)?.[1];
}

describe("GET /style.css（NFR1.14、NFR8.6）", () => {
  it("斷點只用 767px 與 1024px；沒有 outline: none／0；焦點外框擴及表單元素；有新類別", async () => {
    const css = await getCss();
    expect(css).not.toContain("max-width: 640px");
    expect(css).not.toContain("outline: none");
    expect(css).not.toContain("outline: 0");
    expect(countOccurrences(css, "@media (max-width: 767px)")).toBe(1);
    expect(countOccurrences(css, "@media (max-width: 1024px)")).toBe(1);
    expect(countOccurrences(css, "@media")).toBe(2);
    for (const needle of [
      "input:focus-visible",
      "select:focus-visible",
      "textarea:focus-visible",
      "summary:focus-visible",
      ".visually-hidden",
      ".button-secondary",
    ]) {
      expect(css).toContain(needle);
    }
  });
});

describe("按鈕觸控目標與滿版（NFR8.7）", () => {
  it("767px 區塊內 .button-secondary 有 width: 100%", async () => {
    const css = await getCss();
    const start = css.indexOf("@media (max-width: 767px)");
    expect(start).toBeGreaterThanOrEqual(0);
    const next = css.indexOf("@media", start + 1);
    const block = css.slice(start, next === -1 ? undefined : next);
    expect(block.includes(".button-secondary {") || block.includes(".button-secondary,")).toBe(
      true,
    );
    expect(block).toContain(".button-primary");
    expect(block).toContain("width: 100%");
  });

  it(".button-primary 與 .button-secondary 的規則各含 min-height: 44px", async () => {
    const css = await getCss();
    expect(topLevelRule(css, ".button-primary")).toContain("min-height: 44px");
    expect(topLevelRule(css, ".button-secondary")).toContain("min-height: 44px");
  });

  it("停用樣式用 :root 變數與 not-allowed，hover 只在未停用時變色", async () => {
    const css = await getCss();
    const disabled = /\.button-primary:disabled,\s*\.button-secondary:disabled \{([^}]*)\}/.exec(
      css,
    )?.[1];
    expect(disabled).toContain("cursor: not-allowed");
    expect(disabled).toContain("var(--color-disabled-bg)");
    expect(disabled).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    expect(css).toContain(".button-primary:hover:not(:disabled)");
    expect(css).not.toMatch(/^\.button-primary:hover \{/m);
  });
});
