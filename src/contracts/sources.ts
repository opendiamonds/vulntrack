/**
 * C8 SourceCatalog：畫面上來源名稱的唯一來源（FR1.4）。
 * 新增來源只在清單加一筆、在 SourceCode 加值，不改規則與列表（NFR7.2）。
 */
import type { SourceCode } from "./domain";

export type TriageField = "severity" | "exposure" | "exploitAvailable";

export interface SourceDefinition {
  code: SourceCode;
  label: string;
  manualEntryAllowed: boolean;
  /** 匯入時缺哪些分級欄位（FR2.4）。 */
  missingTriageFields: readonly TriageField[];
}

export interface SourceCatalog {
  listSources(): readonly SourceDefinition[];
  getSource(code: string): SourceDefinition | undefined;
  /** 新增表單可選的來源（AC6.1.6）。 */
  listManualSources(): readonly SourceDefinition[];
  missingTriageFields(code: SourceCode): readonly TriageField[];
}
