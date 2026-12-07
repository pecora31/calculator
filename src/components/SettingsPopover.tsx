import { useEffect, useRef } from "react";
import type { FontStyle, Locale, ThemeMode } from "../types/calculator";

interface SettingsPopoverProps {
  open: boolean;
  onClose: () => void;
  themeMode: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
  fontStyle: FontStyle;
  onSelectFont: (font: FontStyle) => void;
  locale: Locale;
  onSelectLocale: (locale: Locale) => void;
}

export function SettingsPopover({
  open,
  onClose,
  themeMode,
  onSelectTheme,
  fontStyle,
  onSelectFont,
  locale,
  onSelectLocale,
}: SettingsPopoverProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const themes: Array<{ id: ThemeMode; label: string }> = [
    { id: "dark", label: locale === "vi" ? "Tối" : "Dark" },
    { id: "light", label: locale === "vi" ? "Sáng" : "Light" },
    { id: "vintage", label: "Paper Vintage" },
    { id: "system", label: locale === "vi" ? "Hệ thống" : "System" },
  ];

  const fonts: Array<{ id: FontStyle; label: string }> = [
    { id: "modern", label: locale === "vi" ? "Hiện đại (Sans)" : "Modern Sans" },
    { id: "classical", label: "LaTeX / KaTeX" },
  ];

  return (
    <div
      ref={ref}
      className="anim-pop absolute right-14 top-10 z-50 w-64 rounded-xl border p-3 shadow-xl space-y-3 text-xs"
      style={{
        backgroundColor: "var(--bg-base)",
        borderColor: "var(--border)",
        color: "var(--text-main)",
      }}
    >
      {/* Theme */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
          {locale === "vi" ? "Giao diện (Theme)" : "Theme"}
        </div>
        <div className="grid grid-cols-2 gap-1">
          {themes.map((th) => {
            const active = themeMode === th.id;
            return (
              <button
                key={th.id}
                type="button"
                onClick={() => onSelectTheme(th.id)}
                className="smooth-btn rounded-md px-2 py-1.5 text-left font-medium cursor-pointer border"
                style={{
                  backgroundColor: active ? "var(--primary-bg)" : "var(--bg-surface)",
                  color: active ? "var(--primary-text)" : "var(--text-main)",
                  borderColor: "var(--border)",
                }}
              >
                {th.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Font Style */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
          {locale === "vi" ? "Phong cách chữ" : "Typography"}
        </div>
        <div className="grid grid-cols-2 gap-1">
          {fonts.map((f) => {
            const active = fontStyle === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectFont(f.id)}
                className="smooth-btn rounded-md px-2 py-1.5 text-left font-medium cursor-pointer border"
                style={{
                  backgroundColor: active ? "var(--primary-bg)" : "var(--bg-surface)",
                  color: active ? "var(--primary-text)" : "var(--text-main)",
                  borderColor: "var(--border)",
                  fontFamily:
                    f.id === "classical"
                      ? "Georgia, 'Times New Roman', serif"
                      : "var(--font-sans)",
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Language */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
          {locale === "vi" ? "Ngôn ngữ" : "Language"}
        </div>
        <div className="grid grid-cols-2 gap-1">
          {(
            [
              ["vi", "Tiếng Việt"],
              ["en", "English"],
            ] as const
          ).map(([id, label]) => {
            const active = locale === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectLocale(id)}
                className="smooth-btn rounded-md px-2 py-1.5 text-left font-medium cursor-pointer border"
                style={{
                  backgroundColor: active ? "var(--primary-bg)" : "var(--bg-surface)",
                  color: active ? "var(--primary-text)" : "var(--text-main)",
                  borderColor: "var(--border)",
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
