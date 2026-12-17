/**
 * 共同版面元件（U2 u2-shared-layout：R1、R3、R4；NFR2.5、NFR2.6、NFR4.11～4.13、
 * NFR8.4、NFR8.9、NFR10.7）。
 * 純渲染的同步函式元件：只依參數輸出 JSX，不讀資料庫、不呼叫外部服務、不讀檔（NFR10.7）。
 * 所有文字以 {value} 輸出（Hono JSX 預設跳脫），不使用 raw()（NFR4.11）；
 * 不寫 inline style、<style> 或 <script>，維持既有 CSP（NFR4.12）。
 */
import type { Child } from "hono/jsx";
import type { Priority } from "../contracts/domain";

/** 導覽列中可標示為「目前頁面」的項目（R1、Q1 = A）；頁面由負責的 Unit 加進 navEntries。 */
export type NavItem =
  "list" | "overview" | "scans" | "new" | "soc" | "systems" | "trends" | "agent";

interface NavEntry {
  item: NavItem;
  /** 相對網站根目錄的固定路徑；與 prefix 組成相對網址（NFR4.13）。 */
  path: string;
  label: string;
  /** 測試用的 data-testid（可選）。 */
  testId?: string;
}

/** 只列出已存在的頁面（R1.1）；U8、U16、U7 加頁面時各加一行。 */
const navEntries: readonly NavEntry[] = [
  { item: "list", path: "", label: "漏洞列表" },
  { item: "scans", path: "scans", label: "掃描" },
  /* 261217-dev2-vuln-forms（Issue #12：AC6.1.9、FR5.1） */
  { item: "new", path: "vulns/new", label: "新增漏洞", testId: "nav-new-vuln" },
  /* soc：Issue #18 FR1 */
  { item: "soc", path: "soc", label: "SOC 通報", testId: "nav-soc" },
  /* 261217-systems-summary FR5.1、FR5.2 */
  { item: "systems", path: "systems", label: "受影響系統" },
  /* 261217-vuln-trends FR1.1 */
  { item: "trends", path: "trends", label: "漏洞趨勢" },
  /* 261217-analysis-agent FR1.2：啟用與否都顯示 */
  { item: "agent", path: "agent", label: "漏洞分析代理", testId: "nav-agent" },
];

/**
 * 主要導覽（R1）：目前頁面加 aria-current="page"（NFR8.9）。
 * prefix 由 Layout 以 rootPrefix(requestPath) 算出，不使用請求內容組網址（NFR4.13）。
 */
export function SiteNav({ current, prefix }: { current?: NavItem; prefix: string }) {
  return (
    <nav class="site-nav" aria-label="主要導覽">
      <ul>
        {navEntries.map((entry) => (
          <li>
            <a
              href={`${prefix}${entry.path}`}
              aria-current={entry.item === current ? "page" : undefined}
              data-testid={entry.testId}
            >
              {entry.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * 優先級標籤（R3）：P1～P4 前面加螢幕閱讀器文字「優先級 」（NFR8.4）；
 * null 為「待分級」，不加前綴。class 名稱與色票沿用版面改版。
 */
export function PriorityBadge({ priority }: { priority: Priority | null }) {
  if (priority === null) {
    return <span class="priority priority-untriaged">待分級</span>;
  }
  return (
    <span class={`priority priority-${priority.toLowerCase()}`}>
      <span class="visually-hidden">優先級 </span>
      {priority}
    </span>
  );
}

/** 按鈕樣式種類（R4.1）。 */
export type ButtonVariant = "primary" | "secondary";

/**
 * 表單送出按鈕（R4、NFR2.6）：一律原生 <button type="submit">。
 * 停用時加原生 disabled，並以 aria-describedby 指向呼叫端放在旁邊的原因文字（NFR8.9）。
 * 只接受明確列出的可選欄位，不接受任意屬性（不會被塞進 style）。
 * 連結式按鈕（取消、清除篩選）請用 <a class="button-secondary">，不用本元件（R4.3）。
 */
export function Button({
  variant = "primary",
  disabled,
  describedBy,
  testId,
  name,
  value,
  form,
  children,
}: {
  variant?: ButtonVariant;
  disabled?: boolean;
  /** 停用原因元素的 id。 */
  describedBy?: string;
  testId?: string;
  name?: string;
  value?: string;
  form?: string;
  children?: Child;
}) {
  return (
    <button
      type="submit"
      class={`button-${variant}`}
      name={name}
      value={value}
      form={form}
      disabled={disabled === true ? true : undefined}
      aria-describedby={describedBy}
      data-testid={testId}
    >
      {children}
    </button>
  );
}
