import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCurrentWindow, LogicalSize, PhysicalPosition } from "@tauri-apps/api/window";
import { WebviewWindow } from "@tauri-apps/api/webviewWindow";
import { TopBar } from "./components/TopBar";
import { ResultPanel } from "./components/ResultPanel";
import { KeypadPanel } from "./components/KeypadPanel";
import { GraphCanvas, type PlotFunction } from "./components/GraphCanvas";
import { GraphManager } from "./components/GraphManager";
import { HistorySidebar } from "./components/HistorySidebar";
import { checkEngineStatus, evaluateExpression, isTauriRuntime } from "./lib/engine";
import { renderMathHtml } from "./lib/mathToLatex";
import { countUnclosedParens, tokenizeExpression } from "./lib/syntaxHighlight";
import { matchCatalogPrefix, type CatalogEntry } from "./lib/qalcCatalog";
import type { GeometryShape, NamedPoint } from "./lib/plotterMath";
import type {
  AngleUnit,
  EngineStatus,
  EvalResponse,
  ExactMode,
  FontStyle,
  HistoryItem,
  KeypadTab,
  Locale,
  ResolvedTheme,
  ThemeMode,
  VariableDef,
} from "./types/calculator";

const HISTORY_KEY = "qalc-studio-history";
const VARS_KEY = "qalc-studio-vars";
const THEME_KEY = "qalc-theme";
const FONT_KEY = "qalc-font";
const LOCALE_KEY = "qalc-locale";

function getSystemDark(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

function loadStoredTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_KEY);
    if (val === "dark" || val === "light" || val === "vintage") return val;
  } catch {
    // ignore
  }
  return "system";
}

function loadStoredFont(): FontStyle {
  try {
    const val = localStorage.getItem(FONT_KEY);
    if (val === "modern" || val === "classical") return val;
  } catch {
    // ignore
  }
  return "modern";
}

function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadVariables(): VariableDef[] {
  try {
    const raw = localStorage.getItem(VARS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const TOKEN_CLASS: Record<string, string> = {
  number: "tok-num",
  operator: "tok-op",
  function: "tok-fn",
  constant: "tok-const",
  unit: "tok-unit",
  paren: "tok-paren",
  text: "",
};

const GRAPH_PALETTE = ["#10B981", "#3B82F6", "#F59E0B", "#EF4444", "#A855F7"];

export function App() {
  const [themeMode, setThemeMode] = useState<ThemeMode>(loadStoredTheme);
  const [fontStyle, setFontStyle] = useState<FontStyle>(loadStoredFont);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemDark);
  const resolvedTheme: ResolvedTheme =
    themeMode === "system" ? (systemDark ? "dark" : "light") : themeMode;

  const [locale, setLocale] = useState<Locale>(() => {
    try {
      const saved = localStorage.getItem(LOCALE_KEY);
      if (saved === "en" || saved === "vi") return saved;
    } catch {
      // ignore
    }
    return "vi";
  });

  const [engineStatus, setEngineStatus] = useState<EngineStatus>({
    available: true,
    version: null,
    path: null,
    error: null,
  });

  const [expression, setExpression] = useState("");
  const [cursorPos, setCursorPos] = useState(0);
  const [isFocused, setIsFocused] = useState(true);
  const [cursorMoving, setCursorMoving] = useState(false);
  const [angleUnit, setAngleUnit] = useState<AngleUnit>("rad");
  const [exactMode, setExactMode] = useState<ExactMode>("auto");
  const [activeTab, setActiveTab] = useState<KeypadTab>("fx580");
  const [showGraph, setShowGraph] = useState(false);
  const [calcPaneWidth, setCalcPaneWidth] = useState(560);
  const [graphSubTab, setGraphSubTab] = useState<"functions" | "history">("functions");
  const [plotFunctions, setPlotFunctions] = useState<PlotFunction[]>([
    {
      id: "fn-1",
      expr: "sin(x) + 0.2*x^2 - 1",
      color: GRAPH_PALETTE[0],
      visible: true,
    },
    {
      id: "fn-2",
      expr: "0.5*x",
      color: GRAPH_PALETTE[1],
      visible: true,
    },
  ]);
  const [activeFnId, setActiveFnId] = useState("fn-1");
  const [namedPoints, setNamedPoints] = useState<NamedPoint[]>([]);
  const [geomShapes, setGeomShapes] = useState<GeometryShape[]>([]);
  const [response, setResponse] = useState<EvalResponse | null>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory);
  const [variables, setVariables] = useState<VariableDef[]>(loadVariables);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);

  const inputRef = useRef<HTMLInputElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const evalSeqRef = useRef(0);
  const isDetachedGraph =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("mode") === "graph";

  const syncInputScroll = useCallback(() => {
    if (inputRef.current && highlightRef.current) {
      highlightRef.current.scrollLeft = inputRef.current.scrollLeft;
    }
  }, []);

  useEffect(() => {
    setCursorMoving(true);
    const id = setTimeout(() => setCursorMoving(false), 450);
    const raf = requestAnimationFrame(syncInputScroll);
    return () => {
      clearTimeout(id);
      cancelAnimationFrame(raf);
    };
  }, [cursorPos, expression, syncInputScroll]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      document.documentElement.classList.remove("preload");
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    document.documentElement.setAttribute("data-font", fontStyle);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
      meta.setAttribute(
        "content",
        themeMode === "system"
          ? "light dark"
          : resolvedTheme === "vintage"
            ? "light"
            : resolvedTheme
      );
    }
  }, [resolvedTheme, themeMode, fontStyle]);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onMqChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onMqChange);

    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_KEY) {
        setThemeMode(
          e.newValue === "dark" || e.newValue === "light" ? e.newValue : "system"
        );
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      mq.removeEventListener("change", onMqChange);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  useEffect(() => {
    try {
      localStorage.setItem(VARS_KEY, JSON.stringify(variables));
    } catch {
      // ignore
    }
  }, [variables]);

  useEffect(() => {
    checkEngineStatus().then(setEngineStatus).catch(() => {});
  }, []);

  const prevShowGraphRef = useRef(false);
  const splitterRef = useRef<{ startX: number; startWidth: number } | null>(null);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!splitterRef.current) return;
      const dx = e.clientX - splitterRef.current.startX;
      // Moving splitter left widens the right Calculator pane; moving right widens the left Graph pane
      const next = Math.max(
        460,
        Math.min(820, splitterRef.current.startWidth - dx)
      );
      setCalcPaneWidth(next);
    };
    const onUp = () => {
      splitterRef.current = null;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  // Expand/collapse window while anchoring Calculator X-position (prevents jumping)
  useEffect(() => {
    if (isDetachedGraph || !isTauriRuntime()) return;
    if (prevShowGraphRef.current === showGraph) return;
    prevShowGraphRef.current = showGraph;

    const win = getCurrentWindow();
    const deltaLogical = 340;
    void (async () => {
      try {
        const [pos, scale] = await Promise.all([
          win.outerPosition(),
          win.scaleFactor(),
        ]);
        const deltaPx = Math.round(deltaLogical * scale);
        if (showGraph) {
          const nextX = Math.max(0, pos.x - deltaPx);
          await win.setPosition(new PhysicalPosition(nextX, pos.y));
          await win.setSize(new LogicalSize(1280, 740));
        } else {
          await win.setSize(new LogicalSize(940, 740));
          await win.setPosition(new PhysicalPosition(pos.x + deltaPx, pos.y));
        }
      } catch {
        // fallback if position unavailable
        void win.setSize(new LogicalSize(showGraph ? 1280 : 940, 740));
      }
    })();
  }, [showGraph, isDetachedGraph]);

  // Live-sync Main Expression Input into the active Graph function when in Graph mode
  useEffect(() => {
    if (!showGraph || graphSubTab !== "functions") return;
    setPlotFunctions((prev) =>
      prev.map((f) =>
        f.id === activeFnId ? { ...f, expr: expression, visible: true } : f
      )
    );
  }, [expression, showGraph, graphSubTab, activeFnId]);

  const handleToggleGraph = useCallback(() => {
    setShowGraph((prev) => {
      const next = !prev;
      if (next) {
        setGraphSubTab("functions");
        const activeFn = plotFunctions.find((f) => f.id === activeFnId);
        if (activeFn && !expression.trim()) {
          setExpression(activeFn.expr);
          setCursorPos(activeFn.expr.length);
        }
      }
      return next;
    });
  }, [plotFunctions, activeFnId, expression]);

  const handleAddNamedPoint = useCallback(
    (x: number, y: number, color: string, fnId?: string): string => {
      const id = `pt-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      setNamedPoints((prev) => {
        const letter = String.fromCharCode(65 + (prev.length % 26));
        return [
          ...prev,
          {
            id,
            name: letter,
            x,
            y,
            color,
            fnId,
          },
        ];
      });
      return id;
    },
    []
  );

  const handleMoveNamedPoint = useCallback(
    (id: string, x: number, y: number) => {
      setNamedPoints((prev) =>
        prev.map((p) => (p.id === id ? { ...p, x, y } : p))
      );
    },
    []
  );

  const handleAddShape = useCallback(
    (kind: GeometryShape["kind"], pointAId: string, pointBId?: string) => {
      setGeomShapes((prev) => [
        ...prev,
        {
          id: `sh-${Date.now()}`,
          kind,
          pointAId,
          pointBId,
          color: "#F59E0B",
        },
      ]);
    },
    []
  );

  const handleDetachGraph = useCallback(async () => {
    if (!isTauriRuntime()) return;
    setShowGraph(false);
    const existing = await WebviewWindow.getByLabel("graph-window");
    if (existing) {
      await existing.show();
      await existing.setFocus();
      return;
    }
    new WebviewWindow("graph-window", {
      url: "/?mode=graph",
      title: "Qalc Graph",
      width: 720,
      height: 760,
      minWidth: 480,
      minHeight: 500,
      resizable: true,
    });
  }, []);

  const runEval = useCallback(
    async (expr: string, commitToHistory: boolean) => {
      const trimmed = expr.trim();
      if (!trimmed) {
        setResponse(null);
        setIsEvaluating(false);
        return;
      }

      const seq = ++evalSeqRef.current;
      setIsEvaluating(true);
      const res = await evaluateExpression({
        expression: trimmed,
        angleUnit,
        exactMode,
        variables,
      });
      if (seq !== evalSeqRef.current) return;

      setResponse(res);
      setIsEvaluating(false);

      if (commitToHistory && res.ok && res.formatted) {
        const assignMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:=\s*(.+)$/);
        if (assignMatch) {
          const [, varName, varExpr] = assignMatch;
          setVariables((prev) => [
            { name: varName, value: varExpr.trim() },
            ...prev.filter((v) => v.name !== varName),
          ]);
        }
        setHistory((prev) => {
          const item: HistoryItem = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            expression: trimmed,
            result: res.formatted,
            exact: res.exact,
            angleUnit,
            pinned: false,
            timestamp: Date.now(),
          };
          return [item, ...prev].slice(0, 200);
        });
        setHistoryIndex(-1);
      }
    },
    [angleUnit, exactMode, variables]
  );

  useEffect(() => {
    if (!expression.trim()) {
      setResponse(null);
      setIsEvaluating(false);
      return;
    }
    const timer = setTimeout(() => {
      void runEval(expression, false);
    }, 45);
    return () => clearTimeout(timer);
  }, [expression, runEval]);

  const beforeTokens = useMemo(
    () => tokenizeExpression(expression.slice(0, cursorPos)),
    [expression, cursorPos]
  );
  const afterTokens = useMemo(
    () => tokenizeExpression(expression.slice(cursorPos)),
    [expression, cursorPos]
  );
  const unclosedParens = useMemo(
    () => countUnclosedParens(expression),
    [expression]
  );
  const exprMathHtml = useMemo(
    () => (/[a-zA-Z/^()]/.test(expression) ? renderMathHtml(expression) : ""),
    [expression]
  );
  const autocomplete = useMemo(
    () => matchCatalogPrefix(expression, cursorPos),
    [expression, cursorPos]
  );

  const handleSelectTheme = useCallback((mode: ThemeMode) => {
    try {
      if (mode === "system") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, mode);
    } catch {
      // ignore
    }
    setThemeMode(mode);
  }, []);

  const handleToggleTheme = () => {
    const target: ResolvedTheme =
      resolvedTheme === "dark"
        ? "light"
        : resolvedTheme === "light"
          ? "vintage"
          : "dark";
    handleSelectTheme(target);
  };

  const handleSelectFont = useCallback((font: FontStyle) => {
    try {
      localStorage.setItem(FONT_KEY, font);
    } catch {
      // ignore
    }
    setFontStyle(font);
  }, []);

  const handleSelectLocale = useCallback((next: Locale) => {
    try {
      localStorage.setItem(LOCALE_KEY, next);
    } catch {
      // ignore
    }
    setLocale(next);
  }, []);

  const handleToggleLocale = () => {
    handleSelectLocale(locale === "vi" ? "en" : "vi");
  };

  const insertAtCursor = useCallback(
    (snippet: string, cursorOffset?: number) => {
      const el = inputRef.current;
      if (!el) {
        setExpression((prev) => prev + snippet);
        return;
      }
      const start = el.selectionStart ?? expression.length;
      const end = el.selectionEnd ?? expression.length;
      const next = expression.slice(0, start) + snippet + expression.slice(end);
      const pos =
        cursorOffset !== undefined
          ? start + cursorOffset
          : start + snippet.length;
      setExpression(next);
      setCursorPos(pos);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(pos, pos);
        syncInputScroll();
      });
    },
    [expression, syncInputScroll]
  );

  const applyAutocomplete = useCallback(
    (entry: CatalogEntry) => {
      const before = expression.slice(0, autocomplete.startIndex);
      const after = expression.slice(cursorPos);
      const next = before + entry.insert + after;
      const pos =
        autocomplete.startIndex +
        (entry.cursorOffset !== undefined
          ? entry.cursorOffset
          : entry.insert.length);
      setExpression(next);
      setCursorPos(pos);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.setSelectionRange(pos, pos);
      });
    },
    [expression, autocomplete.startIndex, cursorPos]
  );

  const handleBackspace = useCallback(() => {
    const el = inputRef.current;
    if (!el) {
      setExpression((prev) => prev.slice(0, -1));
      return;
    }
    const start = el.selectionStart ?? expression.length;
    const end = el.selectionEnd ?? expression.length;
    if (start !== end) {
      const next = expression.slice(0, start) + expression.slice(end);
      setExpression(next);
      setCursorPos(start);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start, start);
      });
    } else if (start > 0) {
      const next = expression.slice(0, start - 1) + expression.slice(start);
      const pos = start - 1;
      setExpression(next);
      setCursorPos(pos);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(pos, pos);
      });
    }
  }, [expression]);

  const handleClear = useCallback(() => {
    setExpression("");
    setCursorPos(0);
    setResponse(null);
    setHistoryIndex(-1);
    inputRef.current?.focus();
  }, []);

  const handleSaveVariable = useCallback((name: string, value: string) => {
    setVariables((prev) => [
      { name, value },
      ...prev.filter((v) => v.name !== name),
    ]);
  }, []);

  const handleQuickConvert = useCallback(
    (targetUnit: string) => {
      const stripped = expression.replace(/\s+(to|->)\s+[^)]+$/i, "").trim();
      if (!stripped) return;
      const next = `${stripped} to ${targetUnit}`;
      setExpression(next);
      setCursorPos(next.length);
      inputRef.current?.focus();
    },
    [expression]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Tab") {
      if (autocomplete.matches.length > 0) {
        e.preventDefault();
        applyAutocomplete(autocomplete.matches[0]);
        return;
      }
      // Smart template jump to next ';' or ')'
      const el = inputRef.current;
      const pos = el?.selectionStart ?? cursorPos;
      const rest = expression.slice(pos);
      const semiIdx = rest.indexOf(";");
      const parenIdx = rest.indexOf(")");
      const jump =
        semiIdx !== -1 && (parenIdx === -1 || semiIdx < parenIdx)
          ? pos + semiIdx + (rest[semiIdx + 1] === " " ? 2 : 1)
          : parenIdx !== -1
            ? pos + parenIdx + 1
            : -1;
      if (jump !== -1) {
        e.preventDefault();
        setCursorPos(jump);
        requestAnimationFrame(() => el?.setSelectionRange(jump, jump));
      }
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      void runEval(expression, true);
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleClear();
    } else if (e.key === "ArrowUp" && history.length > 0) {
      e.preventDefault();
      const nextIdx = Math.min(historyIndex + 1, history.length - 1);
      const nextExpr = history[nextIdx].expression;
      setHistoryIndex(nextIdx);
      setExpression(nextExpr);
      setCursorPos(nextExpr.length);
    } else if (e.key === "ArrowDown") {
      if (historyIndex > 0) {
        e.preventDefault();
        const nextIdx = historyIndex - 1;
        const nextExpr = history[nextIdx].expression;
        setHistoryIndex(nextIdx);
        setExpression(nextExpr);
        setCursorPos(nextExpr.length);
      } else if (historyIndex === 0) {
        e.preventDefault();
        setHistoryIndex(-1);
        setExpression("");
        setCursorPos(0);
      }
    }
  };

  // Windows-Calculator-style global keyboard capture when window is active
  useEffect(() => {
    if (isDetachedGraph) return;

    const onWindowFocus = () => {
      const active = document.activeElement;
      if (
        !active ||
        (active.tagName !== "INPUT" && active.tagName !== "TEXTAREA")
      ) {
        inputRef.current?.focus();
      }
    };

    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      if (
        active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT")
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
        inputRef.current?.focus();
      } else if (e.key === "Enter") {
        e.preventDefault();
        void runEval(expression, true);
        inputRef.current?.focus();
      } else if (e.key === "Escape") {
        e.preventDefault();
        handleClear();
      } else if (e.key.length === 1 && /^[0-9a-zA-Z+\-*/^().,;=!_% ]$/.test(e.key)) {
        e.preventDefault();
        insertAtCursor(e.key);
      }
    };

    window.addEventListener("focus", onWindowFocus);
    window.addEventListener("keydown", onGlobalKeyDown);
    return () => {
      window.removeEventListener("focus", onWindowFocus);
      window.removeEventListener("keydown", onGlobalKeyDown);
    };
  }, [isDetachedGraph, expression, handleBackspace, handleClear, insertAtCursor, runEval]);

  if (isDetachedGraph) {
    return (
      <div
        className="h-screen flex flex-col overflow-hidden p-3 gap-2"
        style={{
          backgroundColor: "var(--bg-base)",
          color: "var(--text-main)",
        }}
      >
        <GraphManager
          functions={plotFunctions}
          activeFnId={activeFnId}
          angleUnit={angleUnit}
          onSelectFn={setActiveFnId}
          onAddFn={() =>
            setPlotFunctions((prev) => [
              ...prev,
              {
                id: `fn-${Date.now()}`,
                expr: "x",
                color: GRAPH_PALETTE[prev.length % GRAPH_PALETTE.length],
                visible: true,
              },
            ])
          }
          onToggleFn={(id) =>
            setPlotFunctions((prev) =>
              prev.map((f) => (f.id === id ? { ...f, visible: !f.visible } : f))
            )
          }
          onChangeColor={(id, color) =>
            setPlotFunctions((prev) =>
              prev.map((f) => (f.id === id ? { ...f, color } : f))
            )
          }
          onRemoveFn={(id) =>
            setPlotFunctions((prev) => prev.filter((f) => f.id !== id))
          }
          points={namedPoints}
          onAddPoint={handleAddNamedPoint}
          onRenamePoint={(id, name) =>
            setNamedPoints((prev) =>
              prev.map((p) => (p.id === id ? { ...p, name } : p))
            )
          }
          onRemovePoint={(id) =>
            setNamedPoints((prev) => prev.filter((p) => p.id !== id))
          }
          shapes={geomShapes}
          onAddShape={handleAddShape}
          onRemoveShape={(id) =>
            setGeomShapes((prev) => prev.filter((s) => s.id !== id))
          }
          locale={locale}
        />
        <div className="flex-1 min-h-0">
          <GraphCanvas
            functions={plotFunctions}
            activeFnId={activeFnId}
            points={namedPoints}
            shapes={geomShapes}
            angleUnit={angleUnit}
            resolvedTheme={resolvedTheme}
            locale={locale}
            isDetached
            onAddPoint={handleAddNamedPoint}
            onMovePoint={handleMoveNamedPoint}
            onRemovePoint={(id) =>
              setNamedPoints((prev) => prev.filter((p) => p.id !== id))
            }
            onAddShape={handleAddShape}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className="h-screen flex flex-col overflow-hidden"
      style={{
        backgroundColor: "var(--bg-base)",
        color: "var(--text-main)",
      }}
      onContextMenu={(e) => {
        const tag = (e.target as HTMLElement).tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
        }
      }}
    >
      <TopBar
        engineStatus={engineStatus}
        angleUnit={angleUnit}
        onAngleUnitChange={setAngleUnit}
        exactMode={exactMode}
        onExactModeChange={setExactMode}
        resolvedTheme={resolvedTheme}
        themeMode={themeMode}
        onSelectTheme={handleSelectTheme}
        onToggleTheme={handleToggleTheme}
        fontStyle={fontStyle}
        onSelectFont={handleSelectFont}
        locale={locale}
        onSelectLocale={handleSelectLocale}
        onToggleLocale={handleToggleLocale}
      />

      <div
        className={`flex-1 min-h-0 p-3 pt-1.5 grid grid-cols-1 gap-3 ${
          showGraph
            ? "md:grid-cols-[1fr_10px_auto]"
            : "md:grid-cols-[1fr_250px]"
        }`}
      >
        {/* Option 1: Full-Height Flexible Cartesian Graph Panel */}
        {showGraph && (
          <>
            <div className="min-h-0 min-w-0 flex flex-col">
              <GraphCanvas
                functions={plotFunctions}
                activeFnId={activeFnId}
                points={namedPoints}
                shapes={geomShapes}
                angleUnit={angleUnit}
                resolvedTheme={resolvedTheme}
                locale={locale}
                fillContainer
                onDetach={() => void handleDetachGraph()}
                onAddPoint={handleAddNamedPoint}
                onMovePoint={handleMoveNamedPoint}
                onRemovePoint={(id) =>
                  setNamedPoints((prev) => prev.filter((p) => p.id !== id))
                }
                onAddShape={handleAddShape}
              />
            </div>

            {/* Draggable Splitter Handle between Graph (left) and Calculator (right) */}
            <div
              role="separator"
              aria-orientation="vertical"
              onMouseDown={(e) => {
                e.preventDefault();
                splitterRef.current = {
                  startX: e.clientX,
                  startWidth: calcPaneWidth,
                };
              }}
              className="hidden md:flex items-center justify-center cursor-col-resize group"
              title={locale === "vi" ? "Kéo để chỉnh tỷ lệ" : "Drag to resize"}
            >
              <div
                className="w-1 h-12 rounded-full transition-colors group-hover:bg-[var(--text-muted)]"
                style={{ backgroundColor: "var(--border)" }}
              />
            </div>
          </>
        )}

        {/* Unified Calculator Workspace */}
        <div
          className="flex flex-col min-h-0 min-w-0 overflow-hidden gap-2"
          style={showGraph ? { width: `${calcPaneWidth}px` } : undefined}
        >
          {/* Option 1 Right-Side Switcher: Functions | History when Graph is open */}
          {showGraph && (
            <div className="space-y-1.5 shrink-0">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setGraphSubTab("functions")}
                  className="rounded-md px-2.5 py-0.5 text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      graphSubTab === "functions"
                        ? "var(--primary-bg)"
                        : "var(--bg-surface)",
                    color:
                      graphSubTab === "functions"
                        ? "var(--primary-text)"
                        : "var(--text-muted)",
                  }}
                >
                  {locale === "vi" ? "Hàm số & Hình học" : "Functions & Geom"}
                </button>
                <button
                  type="button"
                  onClick={() => setGraphSubTab("history")}
                  className="rounded-md px-2.5 py-0.5 text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor:
                      graphSubTab === "history"
                        ? "var(--primary-bg)"
                        : "var(--bg-surface)",
                    color:
                      graphSubTab === "history"
                        ? "var(--primary-text)"
                        : "var(--text-muted)",
                  }}
                >
                  {locale === "vi" ? "Lịch sử" : "History"}
                </button>
              </div>

              {graphSubTab === "functions" && (
                <GraphManager
                  functions={plotFunctions}
                  activeFnId={activeFnId}
                  angleUnit={angleUnit}
                  onSelectFn={(id) => {
                    setActiveFnId(id);
                    const found = plotFunctions.find((f) => f.id === id);
                    if (found) {
                      setExpression(found.expr);
                      setCursorPos(found.expr.length);
                      inputRef.current?.focus();
                    }
                  }}
                  onAddFn={() => {
                    const newId = `fn-${Date.now()}`;
                    setPlotFunctions((prev) => [
                      ...prev,
                      {
                        id: newId,
                        expr: "x",
                        color: GRAPH_PALETTE[prev.length % GRAPH_PALETTE.length],
                        visible: true,
                      },
                    ]);
                    setActiveFnId(newId);
                    setExpression("x");
                    setCursorPos(1);
                    inputRef.current?.focus();
                  }}
                  onToggleFn={(id) =>
                    setPlotFunctions((prev) =>
                      prev.map((f) =>
                        f.id === id ? { ...f, visible: !f.visible } : f
                      )
                    )
                  }
                  onChangeColor={(id, color) =>
                    setPlotFunctions((prev) =>
                      prev.map((f) => (f.id === id ? { ...f, color } : f))
                    )
                  }
                  onRemoveFn={(id) => {
                    setPlotFunctions((prev) => {
                      const next = prev.filter((f) => f.id !== id);
                      if (id === activeFnId && next[0]) {
                        setActiveFnId(next[0].id);
                        setExpression(next[0].expr);
                      }
                      return next;
                    });
                  }}
                  points={namedPoints}
                  onAddPoint={handleAddNamedPoint}
                  onRenamePoint={(id, name) =>
                    setNamedPoints((prev) =>
                      prev.map((p) => (p.id === id ? { ...p, name } : p))
                    )
                  }
                  onRemovePoint={(id) =>
                    setNamedPoints((prev) => prev.filter((p) => p.id !== id))
                  }
                  shapes={geomShapes}
                  onAddShape={handleAddShape}
                  onRemoveShape={(id) =>
                    setGeomShapes((prev) => prev.filter((s) => s.id !== id))
                  }
                  locale={locale}
                />
              )}
            </div>
          )}

          {showGraph && graphSubTab === "history" ? (
            <div className="flex-1 min-h-0">
              <HistorySidebar
                items={history}
                variables={variables}
                locale={locale}
                onReuseExpression={(expr) => {
                  setExpression(expr);
                  setCursorPos(expr.length);
                  setGraphSubTab("functions");
                  inputRef.current?.focus();
                }}
                onInsertValue={(val) => insertAtCursor(val)}
                onSaveVariable={handleSaveVariable}
                onDeleteVariable={(name) =>
                  setVariables((prev) => prev.filter((v) => v.name !== name))
                }
                onTogglePin={(id) =>
                  setHistory((prev) =>
                    prev.map((it) =>
                      it.id === id ? { ...it, pinned: !it.pinned } : it
                    )
                  )
                }
                onDeleteItem={(id) =>
                  setHistory((prev) => prev.filter((it) => it.id !== id))
                }
                onClearUnpinned={() =>
                  setHistory((prev) => prev.filter((it) => it.pinned))
                }
              />
            </div>
          ) : (
            <>
              {/* Fixed-height Natural Textbook Display: Left Input, Right Result */}
          <div className="px-2 pt-0.5 space-y-1 shrink-0 relative min-w-0">
            {/* 2D KaTeX Expression Preview (fixed h-7, left-aligned) */}
            <div className="h-7 flex items-center justify-start overflow-x-auto no-scrollbar min-w-0">
              {exprMathHtml && (
                <span
                  className="text-sm opacity-80 whitespace-nowrap shrink-0"
                  style={{ color: "var(--text-muted)" }}
                  dangerouslySetInnerHTML={{ __html: exprMathHtml }}
                />
              )}
            </div>

            {/* Syntax-Highlighted Input + Custom Yellow Underline Cursor (fixed h-10, left-aligned) */}
            <div className="relative h-10 flex items-center min-w-0 overflow-hidden">
              <div
                ref={highlightRef}
                aria-hidden="true"
                className="pointer-events-none font-mono-num w-full text-left text-2xl font-bold tracking-tight whitespace-pre overflow-x-auto no-scrollbar"
              >
                {beforeTokens.map((tok, idx) => (
                  <span key={`b-${idx}`} className={TOKEN_CLASS[tok.kind]}>
                    {tok.text}
                  </span>
                ))}
                {isFocused && (
                  <span className="relative inline-block w-0 h-[1.1em] align-middle">
                    <span
                      className={`${cursorMoving ? "" : "cursor-underline-bar "}absolute left-0 bottom-0 w-[0.95ch] h-[2.5px] rounded-full`}
                      style={{ backgroundColor: "var(--status-fair)" }}
                    />
                  </span>
                )}
                {afterTokens.map((tok, idx) => (
                  <span key={`a-${idx}`} className={TOKEN_CLASS[tok.kind]}>
                    {tok.text}
                  </span>
                ))}
                {unclosedParens > 0 && (
                  <span style={{ color: "var(--text-muted)", opacity: 0.38 }}>
                    {")".repeat(unclosedParens)}
                  </span>
                )}
              </div>

              <input
                ref={inputRef}
                type="text"
                value={expression}
                onChange={(e) => {
                  setExpression(e.target.value);
                  setCursorPos(e.target.selectionStart ?? e.target.value.length);
                  setHistoryIndex(-1);
                }}
                onFocus={() => setIsFocused(true)}
                onBlur={() => setIsFocused(false)}
                onSelect={(e) => {
                  setCursorPos(
                    (e.target as HTMLInputElement).selectionStart ??
                      expression.length
                  );
                  syncInputScroll();
                }}
                onScroll={syncInputScroll}
                onKeyDown={handleKeyDown}
                autoFocus
                spellCheck={false}
                autoComplete="off"
                className="absolute inset-0 font-mono-num w-full bg-transparent text-left text-2xl font-bold tracking-tight outline-none text-transparent caret-transparent"
                aria-label="Mathematical expression"
              />
            </div>

            {/* Floating Autocomplete Pills (left-aligned under input) */}
            {autocomplete.matches.length > 0 && (
              <div
                className="absolute left-2 top-[70px] z-20 flex items-center gap-1 rounded-lg px-2 py-1 shadow-md border"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border)",
                }}
              >
                {autocomplete.matches.map((entry) => (
                  <button
                    key={entry.label}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      applyAutocomplete(entry);
                    }}
                    title={entry.detail}
                    className="rounded px-1.5 py-0.5 text-[11px] font-mono-num font-medium cursor-pointer hover:brightness-125"
                    style={{
                      backgroundColor: "var(--hover-surface)",
                      color: "var(--text-main)",
                    }}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>
            )}

            <ResultPanel
              expression={expression}
              response={response}
              isEvaluating={isEvaluating}
              exactMode={exactMode}
              onExactModeChange={setExactMode}
              onSaveVariable={handleSaveVariable}
              locale={locale}
              onQuickConvert={handleQuickConvert}
            />
          </div>

          <KeypadPanel
            activeTab={activeTab}
            onTabChange={setActiveTab}
            showGraph={showGraph}
            onToggleGraph={handleToggleGraph}
            onInsert={insertAtCursor}
            onBackspace={handleBackspace}
            onClear={handleClear}
            onEvaluate={() => void runEval(expression, true)}
            onToggleSD={() =>
              setExactMode((prev) => (prev === "exact" ? "approx" : "exact"))
            }
            lastResult={
              response && response.ok && response.formatted
                ? response.formatted
                : history[0]?.result ?? null
            }
            locale={locale}
          />
            </>
          )}
        </div>

        {/* History Column (shown alongside calculator when Graph is closed) */}
        {!showGraph && (
          <div className="min-h-0">
            <HistorySidebar
              items={history}
              variables={variables}
              locale={locale}
              onReuseExpression={(expr) => {
                setExpression(expr);
                setCursorPos(expr.length);
                inputRef.current?.focus();
              }}
              onInsertValue={(val) => insertAtCursor(val)}
              onSaveVariable={handleSaveVariable}
              onDeleteVariable={(name) =>
                setVariables((prev) => prev.filter((v) => v.name !== name))
              }
              onTogglePin={(id) =>
                setHistory((prev) =>
                  prev.map((it) =>
                    it.id === id ? { ...it, pinned: !it.pinned } : it
                  )
                )
              }
              onDeleteItem={(id) =>
                setHistory((prev) => prev.filter((it) => it.id !== id))
              }
              onClearUnpinned={() =>
                setHistory((prev) => prev.filter((it) => it.pinned))
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
