import { memo } from "react";
import type { KeypadTab, Locale } from "../types/calculator";
import { KEYPAD_KEYS } from "../lib/engineeringPresets";
import { translations } from "../lib/i18n";
import { BitFieldPanel } from "./BitFieldPanel";
import { MatrixSolverPanel } from "./MatrixSolverPanel";

interface KeypadPanelProps {
  activeTab: KeypadTab;
  onTabChange: (tab: KeypadTab) => void;
  showGraph: boolean;
  onToggleGraph: () => void;
  onInsert: (text: string, cursorOffset?: number) => void;
  onBackspace: () => void;
  onClear: () => void;
  onEvaluate: () => void;
  onToggleSD: () => void;
  lastResult: string | null;
  locale: Locale;
}

interface DirectKey {
  label: string;
  insert: string;
  cursorOffset?: number;
  action?: "sd";
  hint?: string;
  accent?: boolean;
}

// 32 independent 1-click scientific keys (8 columns x 4 rows) — no SHIFT required
const DIRECT_SCI_KEYS: DirectKey[] = [
  // Row 1: Trig + Inverse Trig + Log/Exp
  { label: "sin", insert: "sin(", hint: "Sine" },
  { label: "cos", insert: "cos(", hint: "Cosine" },
  { label: "tan", insert: "tan(", hint: "Tangent" },
  { label: "sin⁻¹", insert: "asin(", hint: "Arcsine" },
  { label: "cos⁻¹", insert: "acos(", hint: "Arccosine" },
  { label: "tan⁻¹", insert: "atan(", hint: "Arctangent" },
  { label: "ln", insert: "ln(", hint: "Natural log" },
  { label: "log₁₀", insert: "log10(", hint: "Base-10 log" },
  // Row 2: Powers, Roots, Exp, Log base
  { label: "√□", insert: "sqrt(", hint: "Square root" },
  { label: "³√□", insert: "cbrt(", hint: "Cube root" },
  { label: "ˣ√□", insert: "root(; )", cursorOffset: 5, hint: "Nth root" },
  { label: "x²", insert: "^2", hint: "Square" },
  { label: "x³", insert: "^3", hint: "Cube" },
  { label: "x^□", insert: "^", hint: "Power" },
  { label: "eˣ", insert: "e^(", hint: "Exponential e^x" },
  { label: "10ˣ", insert: "10^(", hint: "10^x" },
  // Row 3: Calculus, Algebra, Factorial, Log base
  { label: "SOLVE", insert: "solve(; x)", cursorOffset: 6, hint: "Solve equation", accent: true },
  { label: "d/dx", insert: "diff(; x)", cursorOffset: 5, hint: "Derivative" },
  { label: "∫□", insert: "integrate(; x)", cursorOffset: 10, hint: "Integral" },
  { label: "Σ", insert: "sum(x; 1; 5)", cursorOffset: 4, hint: "Summation" },
  { label: "log□", insert: "log(; )", cursorOffset: 4, hint: "Log base b" },
  { label: "x⁻¹", insert: "^-1", hint: "Reciprocal" },
  { label: "x!", insert: "!", hint: "Factorial" },
  { label: "Abs", insert: "abs(", hint: "Absolute value" },
  // Row 4: Constants, Fractions, Syntax, S⇔D
  { label: "π", insert: "pi", hint: "3.14159..." },
  { label: "e", insert: "e", hint: "2.71828..." },
  { label: "i", insert: "i", hint: "Imaginary unit" },
  { label: "a/b", insert: " / ", hint: "Fraction" },
  { label: "FACT", insert: " to factors", hint: "Prime factors" },
  { label: "mod", insert: " mod ", hint: "Modulo" },
  { label: "(", insert: "(", hint: "Open paren" },
  { label: ")", insert: ")", hint: "Close paren" },
];

const FX580_NUMPAD: Array<{
  label: string;
  insert?: string;
  action?: "del" | "ac" | "eval" | "ans";
  tone?: "num" | "op" | "danger" | "primary";
}> = [
  { label: "7", insert: "7", tone: "num" },
  { label: "8", insert: "8", tone: "num" },
  { label: "9", insert: "9", tone: "num" },
  { label: "DEL", action: "del", tone: "danger" },
  { label: "AC", action: "ac", tone: "danger" },

  { label: "4", insert: "4", tone: "num" },
  { label: "5", insert: "5", tone: "num" },
  { label: "6", insert: "6", tone: "num" },
  { label: "×", insert: " * ", tone: "op" },
  { label: "÷", insert: " / ", tone: "op" },

  { label: "1", insert: "1", tone: "num" },
  { label: "2", insert: "2", tone: "num" },
  { label: "3", insert: "3", tone: "num" },
  { label: "+", insert: " + ", tone: "op" },
  { label: "−", insert: " - ", tone: "op" },

  { label: "0", insert: "0", tone: "num" },
  { label: ".", insert: ".", tone: "num" },
  { label: "×10ˣ", insert: "*10^", tone: "op" },
  { label: "Ans", action: "ans", tone: "op" },
  { label: "=", action: "eval", tone: "primary" },
];

export const KeypadPanel = memo(function KeypadPanel({
  activeTab,
  onTabChange,
  showGraph,
  onToggleGraph,
  onInsert,
  onBackspace,
  onClear,
  onEvaluate,
  onToggleSD,
  lastResult,
  locale,
}: KeypadPanelProps) {
  const t = translations[locale];

  return (
    <section className="ui-control flex flex-col flex-1 min-h-0 gap-2">
      {/* Mode Tabs + Graph Side-Panel Toggle (single row, never wraps) */}
      <div className="flex flex-nowrap items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
        {(
          ["fx580", "programmer", "mechanical", "bits", "matrix"] as KeypadTab[]
        ).map((tab) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => onTabChange(tab)}
              className="smooth-btn rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
              style={{
                backgroundColor: active ? "var(--primary-bg)" : "var(--bg-surface)",
                color: active ? "var(--primary-text)" : "var(--text-muted)",
              }}
            >
              {t.tabs[tab]}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onToggleGraph}
          className="smooth-btn rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: showGraph ? "var(--status-good)" : "var(--bg-surface)",
            color: showGraph ? "#101010" : "var(--text-muted)",
          }}
        >
          {t.tabs.plotter}
        </button>
      </div>

      {activeTab === "bits" ? (
        <BitFieldPanel
          initialInteger={lastResult && /^-?\d+$/.test(lastResult) ? Number(lastResult) : null}
          onUseValue={(val) => onInsert(val)}
          locale={locale}
        />
      ) : activeTab === "matrix" ? (
        <MatrixSolverPanel locale={locale} />
      ) : (
        <>
          {/* Upper 32-key Direct Grid (8x4) or Domain Grid (6x3) */}
          {activeTab === "fx580" ? (
            <div className="flex-[1.1] min-h-0 grid grid-cols-8 grid-rows-4 gap-1.5">
              {DIRECT_SCI_KEYS.map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => {
                    if (k.action === "sd") onToggleSD();
                    else onInsert(k.insert, k.cursorOffset);
                  }}
                  title={k.hint}
                  className="smooth-btn flex items-center justify-center rounded-lg px-1 text-[13px] font-mono-num font-semibold cursor-pointer hover:brightness-110"
                  style={{
                    backgroundColor: k.accent
                      ? "var(--hover-surface)"
                      : "var(--bg-surface)",
                    color: "var(--text-main)",
                  }}
                >
                  {k.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex-[0.85] min-h-0 grid grid-cols-6 grid-rows-3 gap-1.5">
              {KEYPAD_KEYS[activeTab].map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onClick={() => onInsert(k.insert)}
                  title={k.hint}
                  className="smooth-btn flex items-center justify-center rounded-lg px-1 text-[13px] font-mono-num font-semibold cursor-pointer hover:brightness-110"
                  style={{
                    backgroundColor:
                      k.variant === "accent"
                        ? "var(--hover-surface)"
                        : "var(--bg-surface)",
                    color: "var(--text-main)",
                  }}
                >
                  {k.label}
                </button>
              ))}
            </div>
          )}

          {/* Lower Numpad (5 cols x 4 rows) */}
          <div className="flex-1 min-h-0 grid grid-cols-5 grid-rows-4 gap-1.5">
            {FX580_NUMPAD.map((btn) => {
              const isPrimary = btn.tone === "primary";
              const isDanger = btn.tone === "danger";
              const isOp = btn.tone === "op";

              return (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => {
                    if (btn.action === "del") onBackspace();
                    else if (btn.action === "ac") onClear();
                    else if (btn.action === "eval") onEvaluate();
                    else if (btn.action === "ans") onInsert(lastResult ?? "ans");
                    else if (btn.insert) onInsert(btn.insert);
                  }}
                  className="smooth-btn flex items-center justify-center rounded-lg text-sm font-bold cursor-pointer hover:brightness-110"
                  style={{
                    backgroundColor: isPrimary
                      ? "var(--primary-bg)"
                      : isDanger
                        ? "var(--status-fair)"
                        : isOp
                          ? "var(--hover-surface)"
                          : "var(--bg-surface)",
                    color: isPrimary
                      ? "var(--primary-text)"
                      : isDanger
                        ? "#101010"
                        : "var(--text-main)",
                  }}
                  aria-label={btn.label}
                >
                  <span className="font-mono-num">{btn.label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
});
