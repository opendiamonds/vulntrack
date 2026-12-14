import { describe, expect, it } from "vitest";
import {
  InMemoryCodeReviewRegistry,
  isValidCodeReviewId,
} from "../../src/securityAgent/codeReviewRegistry.js";

const SPACE_A = "as-00000000-0000-4000-8000-0000000000aa";
const SPACE_B = "as-00000000-0000-4000-8000-0000000000bb";
const CR = "cr-00000000-0000-4000-8000-0000000000bb";
const NOW = new Date(2026, 11, 14, 14, 5, 0);

const registry = (agentSpaceId = SPACE_A) =>
  new InMemoryCodeReviewRegistry({ agentSpaceId, now: () => NOW });

describe("InMemoryCodeReviewRegistry（FR1.4、ADR-004）", () => {
  it("沒有記錄時回傳 null", async () => {
    expect(await registry().get("opendiamonds/juice-shop")).toBeNull();
  });

  it("記下編號後可以查到，含 Agent Space 與更新時間（AC3.2.4）", async () => {
    const r = registry();
    expect(await r.set("opendiamonds/juice-shop", CR)).toEqual({ ok: true });
    expect(await r.get("opendiamonds/juice-shop")).toEqual({
      targetRepo: "opendiamonds/juice-shop",
      codeReviewId: CR,
      agentSpaceId: SPACE_A,
      updatedAt: NOW,
    });
  });

  it("再次記錄時更新編號", async () => {
    const r = registry();
    await r.set("opendiamonds/juice-shop", CR);
    await r.set("opendiamonds/juice-shop", "cr-new");
    expect((await r.get("opendiamonds/juice-shop"))?.codeReviewId).toBe("cr-new");
  });

  it("清除單一 repo 的對應（AC3.2.6）", async () => {
    const r = registry();
    await r.set("opendiamonds/juice-shop", CR);
    await r.set("opendiamonds/other", CR);
    await r.remove("opendiamonds/juice-shop");
    expect(await r.get("opendiamonds/juice-shop")).toBeNull();
    expect(await r.get("opendiamonds/other")).not.toBeNull();
  });

  it("換 Agent Space 時整份清除舊 Agent Space 的對應（需求 A4）", async () => {
    const r = registry(SPACE_A);
    await r.set("opendiamonds/juice-shop", CR);
    await r.set("opendiamonds/other", CR);
    expect(await r.clearForAgentSpace(SPACE_B)).toBe(2);
    expect(await r.get("opendiamonds/juice-shop")).toBeNull();
    expect(await r.get("opendiamonds/other")).toBeNull();
  });

  it("Agent Space 沒換時不清除", async () => {
    const r = registry(SPACE_A);
    await r.set("opendiamonds/juice-shop", CR);
    expect(await r.clearForAgentSpace(SPACE_A)).toBe(0);
    expect(await r.get("opendiamonds/juice-shop")).not.toBeNull();
  });

  it.each(["", "cr-", "cr-../../x", "cj-123", "cr-a b", `cr-${"a".repeat(81)}`])(
    "格式不符的編號 %j 拒絕寫入",
    async (bad) => {
      const r = registry();
      expect(await r.set("opendiamonds/juice-shop", bad)).toEqual({
        ok: false,
        error: "invalid_code_review_id",
      });
      expect(await r.get("opendiamonds/juice-shop")).toBeNull();
    },
  );
});

describe("isValidCodeReviewId", () => {
  it("接受 cr- 開頭、英數與 - 的編號", () => {
    expect(isValidCodeReviewId(CR)).toBe(true);
    expect(isValidCodeReviewId("cr-x;rm -rf")).toBe(false);
  });
});
