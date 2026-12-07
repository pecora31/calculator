import { memo, useMemo, useState } from "react";
import { BookmarkPlus, Check, Pin, Search, Trash2, X } from "lucide-react";
import type { HistoryItem, Locale, VariableDef } from "../types/calculator";
import { translations } from "../lib/i18n";

interface HistorySidebarProps {
  items: HistoryItem[];
  variables: VariableDef[];
  locale: Locale;
  onReuseExpression: (expr: string) => void;
  onInsertValue: (val: string) => void;
  onSaveVariable: (name: string, value: string) => void;
  onDeleteVariable: (name: string) => void;
  onTogglePin: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onClearUnpinned: () => void;
}

export const HistorySidebar = memo(function HistorySidebar({
  items,
  variables,
  locale,
  onReuseExpression,
  onInsertValue,
  onSaveVariable,
  onDeleteVariable,
  onTogglePin,
  onDeleteItem,
  onClearUnpinned,
}: HistorySidebarProps) {
  const t = translations[locale];
  const [query, setQuery] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [varName, setVarName] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? items.filter(
          (it) =>
            it.expression.toLowerCase().includes(q) ||
            it.result.toLowerCase().includes(q)
        )
      : items;
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.timestamp - a.timestamp;
    });
  }, [items, query]);

  return (
    <aside className="flex flex-col h-full min-h-[200px]">
      <div className="flex items-center gap-2 pb-2.5">
        <div
          className="flex flex-1 items-center gap-2 rounded-lg px-2.5 py-1.5"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <Search className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--text-muted)" }} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchHistory}
            className="w-full bg-transparent text-xs outline-none"
            style={{ color: "var(--text-main)" }}
          />
        </div>

        {items.some((it) => !it.pinned) && (
          <button
            type="button"
            onClick={onClearUnpinned}
            className="ui-control rounded-lg p-1.5 transition-colors cursor-pointer hover:opacity-80"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-muted)",
            }}
            title={t.clearUnpinned}
            aria-label={t.clearUnpinned}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Persistent Variables Strip */}
      {variables.length > 0 && (
        <div className="flex flex-wrap gap-1 pb-2">
          {variables.map((v) => (
            <span
              key={v.name}
              className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-mono-num"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-main)",
              }}
            >
              <button
                type="button"
                onClick={() => onInsertValue(v.name)}
                className="cursor-pointer hover:underline"
                title={`${v.name} := ${v.value}`}
              >
                <span style={{ color: "var(--status-fair)" }}>{v.name}</span>={v.value}
              </button>
              <button
                type="button"
                onClick={() => onDeleteVariable(v.name)}
                className="opacity-60 hover:opacity-100 cursor-pointer"
                aria-label={`Remove ${v.name}`}
              >
                <X className="h-2.5 w-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="scroller flex-1 overflow-y-auto space-y-1.5">
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-xs" style={{ color: "var(--text-muted)" }}>
            {t.emptyHistory}
          </p>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className="group rounded-lg px-3 py-2 transition-colors"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderLeft: item.pinned
                  ? "2px solid var(--status-fair)"
                  : "2px solid transparent",
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onReuseExpression(item.expression)}
                  className="text-left text-xs font-mono-num break-all cursor-pointer hover:underline"
                  style={{ color: "var(--text-muted)" }}
                  title={t.reuseExpr}
                >
                  {item.expression}
                </button>
                <div className="ui-control flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setSavingId(item.id);
                      setVarName("");
                    }}
                    className="rounded p-1 cursor-pointer hover:opacity-80 opacity-0 group-hover:opacity-100"
                    style={{ color: "var(--status-fair)" }}
                    title={locale === "vi" ? "Lưu thành biến" : "Save as variable"}
                    aria-label={locale === "vi" ? "Lưu thành biến" : "Save as variable"}
                  >
                    <BookmarkPlus className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onTogglePin(item.id)}
                    className="rounded p-1 cursor-pointer hover:opacity-80"
                    style={{
                      color: item.pinned ? "var(--status-fair)" : "var(--text-muted)",
                    }}
                    title={t.pinItem}
                    aria-label={t.pinItem}
                  >
                    <Pin className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteItem(item.id)}
                    className="rounded p-1 cursor-pointer hover:opacity-80 opacity-0 group-hover:opacity-100"
                    style={{ color: "var(--text-muted)" }}
                    aria-label="Delete"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onInsertValue(item.result)}
                className="mt-0.5 text-left font-mono-num text-sm font-semibold break-all cursor-pointer hover:underline"
                style={{ color: "var(--text-main)" }}
                title={t.useAns}
              >
                = {item.result}
              </button>

              {savingId === item.id && (
                <form
                  className="mt-1.5 flex items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = varName.trim();
                    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(clean)) {
                      onSaveVariable(clean, item.result);
                      setSavingId(null);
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
                        setSavingId(null);
                        setVarName("");
                      }
                    }}
                    placeholder={locale === "vi" ? "Tên biến..." : "Var name..."}
                    autoFocus
                    className="font-mono-num flex-1 rounded px-2 py-0.5 text-[11px] outline-none"
                    style={{
                      backgroundColor: "var(--bg-input)",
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
                    aria-label="Save variable"
                  >
                    <Check className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSavingId(null);
                      setVarName("");
                    }}
                    className="rounded p-1 cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-muted)",
                    }}
                    aria-label="Cancel"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </form>
              )}
            </div>
          ))
        )}
      </div>
    </aside>
  );
});
