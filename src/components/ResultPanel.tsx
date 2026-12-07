import { memo, useMemo, useState } from "react";
import { AlertTriangle, BookmarkPlus, Check, Copy, X } from "lucide-react";
import type { EvalResponse, ExactMode, Locale } from "../types/calculator";
import { translations } from "../lib/i18n";
import { getContextualConversions } from "../lib/engineeringPresets";
import { renderMathHtml } from "../lib/mathToLatex";

interface ResultPanelProps {
  expression: string;
  response: EvalResponse | null;
  isEvaluating: boolean;
  exactMode: ExactMode;
  onExactModeChange: (mode: ExactMode) => void;
  onSaveVariable: (name: string, value: string) => void;
  locale: Locale;
  onQuickConvert: (targetUnit: string) => void;
}

export const ResultPanel = memo(function ResultPanel({
  expression,
  response,
  isEvaluating,
  exactMode,
  onExactModeChange,
  onSaveVariable,
  locale,
  onQuickConvert,
}: ResultPanelProps) {
  const t = translations[locale];
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [namingVar, setNamingVar] = useState(false);
  const [varName, setVarName] = useState("");

  const hasExpr = expression.trim().length > 0;
  const hasResult = Boolean(hasExpr && response && response.ok && response.formatted);
  const formatted = response?.formatted ?? "";

  const resultHtml = useMemo(
    () => (hasResult ? renderMathHtml(formatted) : ""),
    [hasResult, formatted]
  );

  const exactHtml = useMemo(
    () =>
      hasResult && response?.exact && response?.approx
        ? renderMathHtml(response.exact)
        : "",
    [hasResult, response?.exact, response?.approx]
  );

  const conversions = useMemo(
    () =>
      hasResult && !response?.baseReads
        ? getContextualConversions(formatted)
        : [],
    [hasResult, response?.baseReads, formatted]
  );

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1200);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-1.5 min-w-0">
      {/* Fixed-height 2D KaTeX Result Row (h-9): never shifts layout */}
      <div className="h-9 flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar">
        <div className="ml-auto flex items-center gap-2 shrink-0">
        {hasExpr && response?.error && !response.ok ? (
          <div
            className="inline-flex items-center gap-1.5 text-xs font-medium truncate"
            style={{ color: "var(--status-bad)" }}
            title={response.error}
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{response.error}</span>
          </div>
        ) : hasResult && response ? (
          <>
            <button
              type="button"
              onClick={() => void handleCopy("main", response.formatted)}
              className="ui-control inline-flex items-center rounded p-1 shrink-0 transition-colors cursor-pointer"
              style={{
                color:
                  copiedKey === "main" ? "var(--status-good)" : "var(--text-muted)",
              }}
              title={t.copy}
              aria-label={t.copy}
            >
              {copiedKey === "main" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>

            {exactHtml && (
              <span
                className="text-sm truncate max-w-[35%]"
                style={{ color: "var(--text-muted)" }}
                title={response.exact ?? ""}
                dangerouslySetInnerHTML={{ __html: exactHtml }}
              />
            )}

            <div
              className="font-mono-num text-xl font-semibold tracking-tight truncate flex items-center gap-1"
              style={{ color: "var(--text-muted)" }}
              title={response.formatted}
            >
              <span>=</span>
              {resultHtml ? (
                <span dangerouslySetInnerHTML={{ __html: resultHtml }} />
              ) : (
                <span>{response.formatted}</span>
              )}
            </div>
          </>
        ) : hasExpr && isEvaluating ? (
          <span
            className="font-mono-num text-lg"
            style={{ color: "var(--text-muted)" }}
          >
            ...
          </span>
        ) : null}
        </div>
      </div>

      {/* Fixed-height Multi-Format S⇔D & Inspector Strip (h-7): zero layout shift */}
      <div className="h-7 flex items-center justify-end gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
        {hasResult && namingVar ? (
          <form
            className="flex items-center gap-1 shrink-0"
            onSubmit={(e) => {
              e.preventDefault();
              const clean = varName.trim();
              if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(clean) && response?.formatted) {
                onSaveVariable(clean, response.formatted);
                setNamingVar(false);
                setVarName("");
              }
            }}
          >
            <input
              type="text"
              value={varName}
              onChange={(e) => setVarName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setNamingVar(false);
                  setVarName("");
                }
              }}
              placeholder={locale === "vi" ? "Tên biến (vd: x1)" : "Var name"}
              autoFocus
              className="font-mono-num w-28 rounded px-2 py-0.5 text-[11px] outline-none"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-main)",
              }}
            />
            <button
              type="submit"
              className="rounded p-1 cursor-pointer"
              style={{
                backgroundColor: "var(--primary-bg)",
                color: "var(--primary-text)",
              }}
              aria-label="Confirm save variable"
            >
              <Check className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setNamingVar(false);
                setVarName("");
              }}
              className="rounded p-1 cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-muted)",
              }}
              aria-label="Cancel save variable"
            >
              <X className="h-3 w-3" />
            </button>
          </form>
        ) : hasResult && response?.baseReads ? (
          <>
            <button
              type="button"
              onClick={() => setNamingVar(true)}
              className="ui-control inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium shrink-0 transition-colors cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--status-fair)",
              }}
              title={locale === "vi" ? "Lưu thành biến" : "Save as variable"}
            >
              <BookmarkPlus className="h-3 w-3" />
              <span>STO</span>
            </button>
            {(
              [
                ["HEX", response.baseReads.hex],
                ["OCT", response.baseReads.oct],
                ["BIN", response.baseReads.bin],
              ] as const
            ).map(([label, val]) => (
              <button
                key={label}
                type="button"
                onClick={() => void handleCopy(label, val)}
                className="ui-control inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] shrink-0 transition-colors cursor-pointer"
                style={{ backgroundColor: "var(--bg-surface)" }}
                title={`${t.copy}: ${val}`}
              >
                <span
                  className="font-bold"
                  style={{
                    color:
                      copiedKey === label ? "var(--status-good)" : "var(--text-muted)",
                  }}
                >
                  {label}
                </span>
                <span className="font-mono-num" style={{ color: "var(--text-main)" }}>
                  {val}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => onQuickConvert("factors")}
              className="ui-control rounded px-2 py-0.5 text-[11px] font-medium shrink-0 transition-colors cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-muted)",
              }}
            >
              FACT
            </button>
          </>
        ) : hasResult ? (
          <>
            <button
              type="button"
              onClick={() => setNamingVar(true)}
              className="ui-control inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium shrink-0 transition-colors cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--status-fair)",
              }}
              title={locale === "vi" ? "Lưu thành biến" : "Save as variable"}
            >
              <BookmarkPlus className="h-3 w-3" />
              <span>{locale === "vi" ? "Lưu biến" : "Save var"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onExactModeChange(exactMode === "exact" ? "approx" : "exact")
              }
              className="ui-control rounded px-2 py-0.5 text-[11px] font-semibold shrink-0 transition-colors cursor-pointer"
              style={{
                backgroundColor:
                  exactMode === "exact" ? "var(--primary-bg)" : "var(--bg-surface)",
                color:
                  exactMode === "exact" ? "var(--primary-text)" : "var(--text-muted)",
              }}
            >
              Exact ⇔ Dec
            </button>
            {conversions.map((conv) => (
              <button
                key={conv.targetUnit}
                type="button"
                onClick={() => onQuickConvert(conv.targetUnit)}
                className="ui-control rounded px-2 py-0.5 text-[11px] font-medium shrink-0 transition-colors cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  color: "var(--text-muted)",
                }}
              >
                {conv.label}
              </button>
            ))}
          </>
        ) : null}
      </div>
    </div>
  );
});
