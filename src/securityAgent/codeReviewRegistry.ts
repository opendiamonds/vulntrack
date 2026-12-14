/**
 * 目標 repo 對 AWS code review 編號的對應（FR1.4、AC3.2.4～AC3.2.6、ADR-004、需求 A4）。
 * 以正規化（小寫）的 owner/repo 為鍵；編號寫入前驗證格式，只會寫進 plugin 設定檔，不經過 shell。
 * Drizzle 實作在 U2；這裡是介面與記憶體實作。
 */
import { CODE_REVIEW_ID_PATTERN } from "./report.js";

export interface CodeReviewMapping {
  /** 正規化的 owner/repo */
  targetRepo: string;
  codeReviewId: string;
  /** 建立這個 code review 的 Agent Space */
  agentSpaceId: string;
  updatedAt: Date;
}

export type CodeReviewSetResult = { ok: true } | { ok: false; error: "invalid_code_review_id" };

export interface CodeReviewRegistry {
  get(targetRepo: string): Promise<CodeReviewMapping | null>;
  /** 記下（或更新）對應；格式不符時不寫入 */
  set(targetRepo: string, codeReviewId: string): Promise<CodeReviewSetResult>;
  remove(targetRepo: string): Promise<void>;
  /**
   * 換 Agent Space 時整份清除：刪除所有不屬於 agentSpaceId（目前使用中的 Agent Space）的對應，
   * 回傳刪除筆數。
   */
  clearForAgentSpace(agentSpaceId: string): Promise<number>;
}

export function isValidCodeReviewId(id: string): boolean {
  return CODE_REVIEW_ID_PATTERN.test(id);
}

export interface InMemoryCodeReviewRegistryOptions {
  /** 目前使用中的 Agent Space，set 時記在對應上 */
  agentSpaceId: string;
  now?: () => Date;
}

/** 測試與尚未接資料庫時使用的記憶體實作。 */
export class InMemoryCodeReviewRegistry implements CodeReviewRegistry {
  private readonly mappings = new Map<string, CodeReviewMapping>();
  private readonly now: () => Date;

  constructor(private readonly opts: InMemoryCodeReviewRegistryOptions) {
    this.now = opts.now ?? (() => new Date());
  }

  get(targetRepo: string): Promise<CodeReviewMapping | null> {
    const m = this.mappings.get(targetRepo);
    return Promise.resolve(m ? { ...m } : null);
  }

  set(targetRepo: string, codeReviewId: string): Promise<CodeReviewSetResult> {
    if (!isValidCodeReviewId(codeReviewId)) {
      return Promise.resolve({ ok: false, error: "invalid_code_review_id" });
    }
    this.mappings.set(targetRepo, {
      targetRepo,
      codeReviewId,
      agentSpaceId: this.opts.agentSpaceId,
      updatedAt: this.now(),
    });
    return Promise.resolve({ ok: true });
  }

  remove(targetRepo: string): Promise<void> {
    this.mappings.delete(targetRepo);
    return Promise.resolve();
  }

  clearForAgentSpace(agentSpaceId: string): Promise<number> {
    let removed = 0;
    for (const [key, m] of this.mappings) {
      if (m.agentSpaceId === agentSpaceId) continue;
      this.mappings.delete(key);
      removed += 1;
    }
    return Promise.resolve(removed);
  }
}
