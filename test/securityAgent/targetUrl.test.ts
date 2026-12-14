import { describe, expect, it } from "vitest";
import {
  isExcludedName,
  parseAllowedOwners,
  parseTargetUrl,
  repoKey,
  targetUrlErrorMessage,
} from "../../src/securityAgent/targetUrl.js";

const allowed = ["opendiamonds"];

describe("parseTargetUrl（AC1.6.2）", () => {
  it("接受白名單帳號下的 repo，並正規化網址", () => {
    const r = parseTargetUrl("https://github.com/opendiamonds/juice-shop/", allowed);
    expect(r).toEqual({
      ok: true,
      target: {
        owner: "opendiamonds",
        repo: "juice-shop",
        url: "https://github.com/opendiamonds/juice-shop",
      },
    });
  });

  it("接受 .git 結尾，owner 大小寫不影響白名單比對", () => {
    const r = parseTargetUrl("https://github.com/OpenDiamonds/juice-shop.git", allowed);
    expect(r.ok && r.target.repo).toBe("juice-shop");
  });

  it("拒絕不在白名單的帳號", () => {
    expect(parseTargetUrl("https://github.com/juice-shop/juice-shop", allowed)).toEqual({
      ok: false,
      error: "owner_not_allowed",
    });
  });

  it.each([
    "http://github.com/opendiamonds/juice-shop",
    "https://gitlab.com/opendiamonds/juice-shop",
    "https://github.com/opendiamonds",
    "https://github.com/opendiamonds/juice-shop/tree/master",
    "https://github.com/opendiamonds/juice-shop?x=1",
    "https://user:pass@github.com/opendiamonds/juice-shop",
    "https://github.com/opendiamonds/..",
    "https://github.com/opendiamonds/juice shop",
    "git@github.com:opendiamonds/juice-shop.git",
    "not a url",
    "",
  ])("拒絕格式不符的網址：%s", (input) => {
    expect(parseTargetUrl(input, allowed)).toEqual({ ok: false, error: "invalid_format" });
  });

  it.each([
    ["-evil", "https://github.com/opendiamonds/-evil"],
    [
      "repo.git（剝掉一次 .git 後仍以 .git 結尾）",
      "https://github.com/opendiamonds/juice-shop.git.git",
    ],
    ["owner 以 - 開頭", "https://github.com/-opendiamonds/juice-shop"],
  ])("拒絕不合法的名稱 %s，錯誤代碼 invalid_name（AC3.1.2）", (_label, input) => {
    expect(parseTargetUrl(input, [...allowed, "-opendiamonds"])).toEqual({
      ok: false,
      error: "invalid_name",
    });
  });

  it("名稱不合法時先於白名單檢查，不洩漏白名單", () => {
    expect(parseTargetUrl("https://github.com/someone/-x", allowed)).toEqual({
      ok: false,
      error: "invalid_name",
    });
  });

  it("OpenDiamonds/Juice-Shop/ 正規化結果不變，且與小寫網址的鍵相同（AC1.2.2）", () => {
    const upper = parseTargetUrl("https://github.com/OpenDiamonds/Juice-Shop/", allowed);
    const lower = parseTargetUrl("https://github.com/opendiamonds/juice-shop", allowed);
    expect(upper).toEqual({
      ok: true,
      target: {
        owner: "OpenDiamonds",
        repo: "Juice-Shop",
        url: "https://github.com/OpenDiamonds/Juice-Shop",
      },
    });
    if (!upper.ok || !lower.ok) throw new Error("should be ok");
    expect(repoKey(upper.target)).toBe("opendiamonds/juice-shop");
    expect(repoKey(upper.target)).toBe(repoKey(lower.target));
  });

  it("白名單為空時一律拒絕", () => {
    expect(parseTargetUrl("https://github.com/opendiamonds/juice-shop", []).ok).toBe(false);
  });
});

describe("isExcludedName（AC3.1.2、R-02）", () => {
  it.each([".", "..", "-repo", "repo.git", "REPO.GIT"])("排除 %s", (name) => {
    expect(isExcludedName(name)).toBe(true);
  });

  it.each(["juice-shop", "a.b", "repo_git", "...x", "git"])("允許 %s", (name) => {
    expect(isExcludedName(name)).toBe(false);
  });
});

describe("parseAllowedOwners", () => {
  it("以逗號分隔、去空白並轉小寫，忽略不合法的名稱", () => {
    expect(parseAllowedOwners(" OpenDiamonds, other-org ,, bad name ")).toEqual([
      "opendiamonds",
      "other-org",
    ]);
  });

  it("未設定時回傳空清單", () => {
    expect(parseAllowedOwners(undefined)).toEqual([]);
  });
});

describe("targetUrlErrorMessage", () => {
  it("不在白名單時列出可掃描的帳號", () => {
    expect(targetUrlErrorMessage("owner_not_allowed", allowed)).toBe(
      "只能掃描白名單帳號（opendiamonds）下的 GitHub repo",
    );
  });

  it("名稱不合法時的訊息", () => {
    expect(targetUrlErrorMessage("invalid_name", allowed)).toBe("owner 或 repo 名稱不合法");
  });
});
