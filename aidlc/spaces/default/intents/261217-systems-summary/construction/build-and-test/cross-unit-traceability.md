# Cross-Unit Traceability：受影響系統彙總（Issue #15）

**Verdict：PASS**。這次追蹤的需求全部都有實作，沒有未涵蓋的項目，也沒有交給其他 Unit 的項目。本工作是 zero-Unit，全部由 code-generation 建置。

| ID | 涵蓋 | 負責階段 | 目標檔案 |
|---|---|---|---|
| FR1.1 | 是 | code-generation | `src/web/routes/systems.tsx` |
| FR1.2 | 是 | code-generation | `src/web/routes/systems.tsx` |
| FR1.3 | 是 | code-generation | `src/web/routes/systems.tsx` |
| FR2.1 | 是 | code-generation | `src/contracts/domain.ts` |
| FR2.2 | 是 | code-generation | `src/registry/vulnRegistry.ts` |
| FR2.3 | 是 | code-generation | `src/registry/vulnRegistry.ts` |
| FR2.4 | 是 | code-generation | `src/registry/vulnRegistry.ts` |
| FR2.5 | 是 | code-generation | `src/registry/vulnRegistry.ts` |
| FR3 | 是 | code-generation | `src/registry/systemSummary.ts` |
| FR4 | 是 | code-generation | `src/web/routes/systems.tsx` |
| FR5.1 | 是 | code-generation | `src/web/layout.tsx` |
| FR5.2 | 是 | code-generation | `src/web/layout.tsx` |
| FR6 | 是 | code-generation | `src/contracts/registry.ts` |
| NFR1 | 是 | code-generation | `test/web/systems.test.ts` |
| NFR2 | 是 | code-generation | `test/web/layout.test.ts` |
| NFR3 | 是 | code-generation | `test/registry/systemSummary.test.ts` |
| NFR4 | 是 | code-generation | `test/web/systems.test.ts` |

未涵蓋：無。
