/**
 * 目標系統 GitHub URL 的驗證（FR1.1、AC3.1.2、AC1.2.2、A17）。
 * 只接受 https://github.com/<owner>/<repo>，且 owner 必須在白名單內；
 * owner／repo 不得是 `.`、`..`，不得以 `-` 開頭或以 `.git` 結尾（R-02）。
 */

export interface TargetRepo {
  owner: string;
  repo: string;
  /** 正規化後的網址，用於 clone 與顯示 */
  url: string;
}

export type TargetUrlError = "invalid_format" | "invalid_name" | "owner_not_allowed";

export type TargetUrlResult =
  { ok: true; target: TargetRepo } | { ok: false; error: TargetUrlError };

const NAME_PATTERN = /^[A-Za-z0-9_.-]{1,100}$/;

/**
 * 名稱排除規則：符合字元規則但仍不允許的名稱（`.`、`..`、`-` 開頭、`.git` 結尾）。
 * 網址解析會把 `.`、`..` 路徑段吃掉，所以另外匯出供單獨檢查。
 */
export function isExcludedName(name: string): boolean {
  return (
    name === "." || name === ".." || name.startsWith("-") || name.toLowerCase().endsWith(".git")
  );
}

/** 去重與對應表使用的正規化鍵：小寫的 `owner/repo`（AC1.2.2）。 */
export function repoKey(target: Pick<TargetRepo, "owner" | "repo">): string {
  return `${target.owner.toLowerCase()}/${target.repo.toLowerCase()}`;
}

/** 白名單字串（例如 .env 的 "opendiamonds, other-org"）解析成小寫帳號清單。 */
export function parseAllowedOwners(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0 && NAME_PATTERN.test(s));
}

export function parseTargetUrl(input: string, allowedOwners: readonly string[]): TargetUrlResult {
  let parsed: URL;
  try {
    parsed = new URL(input.trim());
  } catch {
    return { ok: false, error: "invalid_format" };
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "github.com") {
    return { ok: false, error: "invalid_format" };
  }
  if (parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash) {
    return { ok: false, error: "invalid_format" };
  }
  const parts = parsed.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts.length !== 2) return { ok: false, error: "invalid_format" };
  const [owner, rawRepo] = parts as [string, string];
  const repo = rawRepo.endsWith(".git") ? rawRepo.slice(0, -4) : rawRepo;
  if (!NAME_PATTERN.test(owner) || !NAME_PATTERN.test(repo)) {
    return { ok: false, error: "invalid_format" };
  }
  if (isExcludedName(owner) || isExcludedName(repo)) {
    return { ok: false, error: "invalid_name" };
  }
  if (!allowedOwners.includes(owner.toLowerCase())) {
    return { ok: false, error: "owner_not_allowed" };
  }
  return { ok: true, target: { owner, repo, url: `https://github.com/${owner}/${repo}` } };
}

/** 畫面上的錯誤訊息（interaction-spec 用詞）。 */
export function targetUrlErrorMessage(
  error: TargetUrlError,
  allowedOwners: readonly string[],
): string {
  if (error === "invalid_format") {
    return "請輸入 https://github.com/<帳號>/<repo> 格式的網址";
  }
  if (error === "invalid_name") {
    return "owner 或 repo 名稱不合法";
  }
  const list = allowedOwners.length > 0 ? allowedOwners.join("、") : "（尚未設定）";
  return `只能掃描白名單帳號（${list}）下的 GitHub repo`;
}
