import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Moon,
  Sun,
  AlertTriangle,
  Minus,
  Square,
  Copy,
  X,
  Pin,
  Settings,
} from "lucide-react";
import { isTauriRuntime } from "../lib/engine";
import { translations } from "../lib/i18n";
import { SettingsPopover } from "./SettingsPopover";
import type {
  AngleUnit,
  EngineStatus,
  ExactMode,
  FontStyle,
  Locale,
  ResolvedTheme,
  ThemeMode,
} from "../types/calculator";

interface TopBarProps {
  engineStatus: EngineStatus;
  angleUnit: AngleUnit;
  onAngleUnitChange: (unit: AngleUnit) => void;
  exactMode: ExactMode;
  onExactModeChange: (mode: ExactMode) => void;
  resolvedTheme: ResolvedTheme;
  themeMode: ThemeMode;
  onSelectTheme: (mode: ThemeMode) => void;
  onToggleTheme: () => void;
  fontStyle: FontStyle;
  onSelectFont: (font: FontStyle) => void;
  locale: Locale;
  onSelectLocale: (locale: Locale) => void;
  onToggleLocale: () => void;
}

export function TopBar({
  engineStatus,
  angleUnit,
  onAngleUnitChange,
  exactMode,
  onExactModeChange,
  resolvedTheme,
  themeMode,
  onSelectTheme,
  onToggleTheme,
  fontStyle,
  onSelectFont,
  locale,
  onSelectLocale,
  onToggleLocale,
}: TopBarProps) {
  const t = translations[locale];
  const [isMaximized, setIsMaximized] = useState(false);
  const [alwaysOnTop, setAlwaysOnTop] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    const win = getCurrentWindow();
    win.isMaximized().then(setIsMaximized).catch(() => {});
  }, []);

  const handleMinimize = () => {
    if (isTauriRuntime()) void getCurrentWindow().minimize();
  };

  const handleToggleMaximize = async () => {
    if (!isTauriRuntime()) return;
    const win = getCurrentWindow();
    await win.toggleMaximize();
    setIsMaximized(await win.isMaximized());
  };

  const handleClose = () => {
    if (isTauriRuntime()) void getCurrentWindow().close();
  };

  const handleTogglePin = async () => {
    const next = !alwaysOnTop;
    setAlwaysOnTop(next);
    if (isTauriRuntime()) {
      await getCurrentWindow().setAlwaysOnTop(next);
    }
  };

  return (
    <header
      data-tauri-drag-region
      className="ui-control relative flex items-center justify-between gap-2 h-10 pl-3 select-none shrink-0"
    >
      {/* Left: Minimal Logo + Mode Controls */}
      <div className="flex items-center gap-2">
        <svg
          data-tauri-drag-region
          viewBox="0 0 512 512"
          className="h-5 w-5 shrink-0"
          aria-hidden="true"
        >
          <rect
            x="32"
            y="32"
            width="448"
            height="448"
            rx="108"
            fill="#18191C"
            stroke="#2C2C2C"
            strokeWidth="16"
          />
          <rect x="148" y="184" width="216" height="42" rx="21" fill="#F5F5F5" />
          <rect x="148" y="286" width="144" height="42" rx="21" fill="#F5F5F5" />
          <circle cx="343" cy="307" r="21" fill="#10B981" />
        </svg>

        {/* Angle Unit */}
        <div
          className="flex items-center rounded-md p-0.5"
          style={{ backgroundColor: "var(--bg-surface)" }}
          role="group"
          aria-label="Angle unit"
        >
          {(["rad", "deg", "grad"] as AngleUnit[]).map((unit) => {
            const active = angleUnit === unit;
            return (
              <button
                key={unit}
                type="button"
                onClick={() => onAngleUnitChange(unit)}
                className="smooth-btn rounded px-2 py-0.5 text-[11px] font-medium uppercase cursor-pointer"
                style={{
                  backgroundColor: active ? "var(--primary-bg)" : "transparent",
                  color: active ? "var(--primary-text)" : "var(--text-muted)",
                }}
              >
                {unit}
              </button>
            );
          })}
        </div>

        {/* Precision Mode */}
        <div
          className="flex items-center rounded-md p-0.5"
          style={{ backgroundColor: "var(--bg-surface)" }}
          role="group"
          aria-label="Precision mode"
        >
          {(["auto", "exact", "approx"] as ExactMode[]).map((mode) => {
            const active = exactMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => onExactModeChange(mode)}
                className="smooth-btn rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer"
                style={{
                  backgroundColor: active ? "var(--primary-bg)" : "transparent",
                  color: active ? "var(--primary-text)" : "var(--text-muted)",
                }}
              >
                {t.mode[mode]}
              </button>
            );
          })}
        </div>

        {!engineStatus.available && engineStatus.error && (
          <span
            className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5"
            style={{ color: "var(--status-bad)" }}
            title={engineStatus.error}
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>{t.engineMissing}</span>
          </span>
        )}
      </div>

      {/* Drag Spacer */}
      <div data-tauri-drag-region className="flex-1 h-full" />

      {/* Right: Settings + Pin + Theme + Unified Window Controls */}
      <div className="flex items-center h-full">
        <div className="flex items-center gap-1 mr-1.5">
          <button
            type="button"
            onClick={() => void handleTogglePin()}
            className="smooth-btn rounded-md p-1 cursor-pointer"
            style={{
              backgroundColor: alwaysOnTop ? "var(--primary-bg)" : "var(--bg-surface)",
              color: alwaysOnTop ? "var(--primary-text)" : "var(--text-main)",
            }}
            title={t.pinOnTop}
            aria-label={t.pinOnTop}
          >
            <Pin className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleLocale}
            className="smooth-btn rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-main)",
            }}
            title="VI / EN"
          >
            {locale.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="smooth-btn rounded-md p-1 cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-main)",
            }}
            title={t.themeTooltip}
            aria-label={t.themeTooltip}
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            className="smooth-btn rounded-md p-1 cursor-pointer"
            style={{
              backgroundColor: settingsOpen ? "var(--primary-bg)" : "var(--bg-surface)",
              color: settingsOpen ? "var(--primary-text)" : "var(--text-main)",
            }}
            title={locale === "vi" ? "Cài đặt" : "Settings"}
            aria-label="Settings"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleMinimize}
          className="flex h-full w-10 items-center justify-center transition-colors cursor-pointer hover:bg-[var(--hover-win-btn)]"
          style={{ color: "var(--text-muted)" }}
          aria-label="Minimize"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => void handleToggleMaximize()}
          className="flex h-full w-10 items-center justify-center transition-colors cursor-pointer hover:bg-[var(--hover-win-btn)]"
          style={{ color: "var(--text-muted)" }}
          aria-label="Maximize"
        >
          {isMaximized ? (
            <Copy className="h-3 w-3" />
          ) : (
            <Square className="h-3 w-3" />
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          className="flex h-full w-11 items-center justify-center transition-colors cursor-pointer hover:bg-[#EF4444] hover:text-white"
          style={{ color: "var(--text-muted)" }}
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <SettingsPopover
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        themeMode={themeMode}
        onSelectTheme={onSelectTheme}
        fontStyle={fontStyle}
        onSelectFont={onSelectFont}
        locale={locale}
        onSelectLocale={onSelectLocale}
      />
    </header>
  );
}
