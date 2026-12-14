/**
 * SourceCatalog（C8）：三種來源的固定清單。畫面上的來源名稱只從這裡取（FR1.4、NFR7.2）。
 * 新增來源只在 sourceDefinitions 加一筆、在 SourceCode 加值。
 */
import type { SourceCode } from "../contracts/domain";
import type { SourceCatalog, SourceDefinition, TriageField } from "../contracts/sources";

const sourceDefinitions: readonly SourceDefinition[] = [
  { code: "manual", label: "手動", manualEntryAllowed: true, missingTriageFields: [] },
  {
    code: "dependabot",
    label: "Dependabot",
    manualEntryAllowed: false,
    missingTriageFields: ["exposure", "exploitAvailable"],
  },
  {
    code: "aws_security_agent",
    label: "AWS Security Agent",
    manualEntryAllowed: true,
    missingTriageFields: ["severity", "exposure", "exploitAvailable"],
  },
];

export function createSourceCatalog(
  definitions: readonly SourceDefinition[] = sourceDefinitions,
): SourceCatalog {
  return {
    listSources: () => definitions,
    getSource: (code: string) => definitions.find((definition) => definition.code === code),
    listManualSources: () => definitions.filter((definition) => definition.manualEntryAllowed),
    missingTriageFields: (code: SourceCode): readonly TriageField[] =>
      definitions.find((definition) => definition.code === code)?.missingTriageFields ?? [],
  };
}

export const sourceCatalog: SourceCatalog = createSourceCatalog();
