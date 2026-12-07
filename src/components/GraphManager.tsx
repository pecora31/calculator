import { memo, useState } from "react";
import { Eye, EyeOff, MapPinPlus, Plus, Trash2 } from "lucide-react";
import type { AngleUnit, Locale } from "../types/calculator";
import type { PlotFunction } from "./GraphCanvas";
import { SelectMenu } from "./SelectMenu";
import {
  compileMathFn,
  distanceBetween,
  lineThroughPoints,
  type GeometryShape,
  type NamedPoint,
} from "../lib/plotterMath";

interface GraphManagerProps {
  functions: PlotFunction[];
  activeFnId: string;
  angleUnit: AngleUnit;
  onSelectFn: (id: string) => void;
  onAddFn: () => void;
  onToggleFn: (id: string) => void;
  onChangeColor: (id: string, color: string) => void;
  onRemoveFn: (id: string) => void;
  points: NamedPoint[];
  onAddPoint: (x: number, y: number, color: string, fnId?: string) => string;
  onRenamePoint: (id: string, name: string) => void;
  onRemovePoint: (id: string) => void;
  shapes: GeometryShape[];
  onAddShape: (kind: GeometryShape["kind"], pAId: string, pBId?: string) => void;
  onRemoveShape: (id: string) => void;
  locale: Locale;
}

export const GraphManager = memo(function GraphManager({
  functions,
  activeFnId,
  angleUnit,
  onSelectFn,
  onAddFn,
  onToggleFn,
  onChangeColor,
  onRemoveFn,
  points,
  onAddPoint,
  onRenamePoint,
  onRemovePoint,
  shapes,
  onAddShape,
  onRemoveShape,
  locale,
}: GraphManagerProps) {
  const [geomA, setGeomA] = useState("");
  const [geomB, setGeomB] = useState("");
  const [showManual, setShowManual] = useState(false);
  const [manualX, setManualX] = useState("");
  const [manualY, setManualY] = useState("");

  const effectiveA = geomA || points[0]?.id || "";
  const effectiveB = geomB || points[1]?.id || points[0]?.id || "";
  const pointOptions = points.map((p) => ({ value: p.id, label: p.name }));

  return (
    <div className="space-y-1.5">
      {/* Compact Function Chips */}
      <div className="flex flex-wrap items-center gap-1">
        {functions.map((f, idx) => {
          const active = f.id === activeFnId;
          return (
            <div
              key={f.id}
              className="smooth-btn inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs border"
              style={{
                backgroundColor: active ? "var(--hover-surface)" : "var(--bg-surface)",
                borderColor: active ? f.color : "transparent",
              }}
            >
              <label
                className="relative h-3 w-3 rounded-full shrink-0 cursor-pointer overflow-hidden"
                style={{ backgroundColor: f.color }}
                title={locale === "vi" ? "Đổi màu" : "Color"}
              >
                <input
                  type="color"
                  value={f.color}
                  onChange={(e) => onChangeColor(f.id, e.target.value)}
                  className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                />
              </label>

              <button
                type="button"
                onClick={() => onSelectFn(f.id)}
                className="font-mono-num font-semibold max-w-[130px] truncate cursor-pointer"
                style={{ color: "var(--text-main)" }}
                title={f.expr}
              >
                f{idx + 1}: {f.expr || "0"}
              </button>

              <button
                type="button"
                onClick={() => onToggleFn(f.id)}
                className="cursor-pointer opacity-75 hover:opacity-100"
                style={{ color: "var(--text-muted)" }}
                aria-label="Toggle visibility"
              >
                {f.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              </button>

              {functions.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveFn(f.id)}
                  className="cursor-pointer opacity-60 hover:opacity-100"
                  style={{ color: "var(--text-muted)" }}
                  aria-label="Remove function"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}

        {functions.length < 5 && (
          <button
            type="button"
            onClick={onAddFn}
            className="smooth-btn inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-main)",
            }}
          >
            <Plus className="h-3 w-3" />
            <span>f(x)</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowManual((prev) => !prev)}
          className="smooth-btn inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-xs font-medium cursor-pointer"
          style={{
            backgroundColor: showManual ? "var(--primary-bg)" : "var(--bg-surface)",
            color: showManual ? "var(--primary-text)" : "var(--text-muted)",
          }}
          title={locale === "vi" ? "Tạo điểm theo tọa độ" : "Add point by coordinates"}
        >
          <MapPinPlus className="h-3 w-3" />
          <span>(x, y)</span>
        </button>
      </div>

      {/* Inline Manual Point Creator */}
      {showManual && (
        <form
          className="anim-pop flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            const xNum = Number(manualX);
            if (!Number.isFinite(xNum)) return;
            const activeFn = functions.find((f) => f.id === activeFnId && f.visible);
            const compiled = activeFn ? compileMathFn(activeFn.expr, angleUnit) : null;
            let yNum = manualY.trim() ? Number(manualY) : NaN;
            let fnId: string | undefined;
            let color = "#10B981";
            if (!manualY.trim() && compiled && activeFn) {
              const evalY = compiled(xNum);
              if (Number.isFinite(evalY)) {
                yNum = evalY;
                fnId = activeFn.id;
                color = activeFn.color;
              }
            }
            if (!Number.isFinite(yNum)) return;
            onAddPoint(xNum, yNum, color, fnId);
            setManualX("");
            setManualY("");
            setShowManual(false);
          }}
        >
          <input
            type="number"
            step="any"
            value={manualX}
            onChange={(e) => setManualX(e.target.value)}
            placeholder="x"
            autoFocus
            className="font-mono-num w-20 rounded px-2 py-1 text-xs outline-none border"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border)",
              color: "var(--text-main)",
            }}
          />
          <input
            type="number"
            step="any"
            value={manualY}
            onChange={(e) => setManualY(e.target.value)}
            placeholder="y (auto f(x))"
            className="font-mono-num w-28 rounded px-2 py-1 text-xs outline-none border"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border)",
              color: "var(--text-main)",
            }}
          />
          <button
            type="submit"
            className="smooth-btn rounded px-2.5 py-1 text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: "var(--primary-bg)",
              color: "var(--primary-text)",
            }}
          >
            {locale === "vi" ? "Thêm" : "Add"}
          </button>
        </form>
      )}

      {/* Named Points (dynamic width matching label length — zero gap!) */}
      {points.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          {points.map((pt) => (
            <span
              key={pt.id}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-mono-num"
              style={{
                backgroundColor: "var(--bg-surface)",
                color: "var(--text-main)",
              }}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: pt.color }}
              />
              <input
                type="text"
                value={pt.name}
                maxLength={6}
                onChange={(e) => onRenamePoint(pt.id, e.target.value)}
                style={{
                  color: "var(--status-fair)",
                  width: `${Math.max(1, pt.name.length)}ch`,
                }}
                className="bg-transparent font-bold outline-none min-w-[1ch]"
                aria-label="Point name"
              />
              <span>
                ({Number(pt.x.toFixed(2))}, {Number(pt.y.toFixed(2))})
              </span>
              <button
                type="button"
                onClick={() => onRemovePoint(pt.id)}
                className="opacity-60 hover:opacity-100 cursor-pointer"
                aria-label="Remove point"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Geometry Actions Bar with Themed SelectMenu */}
      {points.length >= 1 && (
        <div className="flex flex-wrap items-center gap-1 text-[11px]">
          <SelectMenu
            value={effectiveA}
            options={pointOptions}
            onChange={setGeomA}
            ariaLabel="Point A"
          />

          {points.length >= 2 && (
            <>
              <SelectMenu
                value={effectiveB}
                options={pointOptions}
                onChange={setGeomB}
                ariaLabel="Point B"
              />
              <button
                type="button"
                onClick={() => onAddShape("segment", effectiveA, effectiveB)}
                className="smooth-btn rounded px-2 py-0.5 font-medium cursor-pointer"
                style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-main)" }}
              >
                {locale === "vi" ? "Nối đoạn" : "Segment"}
              </button>
              <button
                type="button"
                onClick={() => onAddShape("line", effectiveA, effectiveB)}
                className="smooth-btn rounded px-2 py-0.5 font-medium cursor-pointer"
                style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-main)" }}
              >
                {locale === "vi" ? "Đường thẳng" : "Line"}
              </button>
            </>
          )}

          {points.find((p) => p.id === effectiveA)?.fnId && (
            <button
              type="button"
              onClick={() => onAddShape("tangent", effectiveA)}
              className="smooth-btn rounded px-2 py-0.5 font-medium cursor-pointer"
              style={{ backgroundColor: "var(--bg-surface)", color: "var(--text-main)" }}
            >
              {locale === "vi" ? "Tiếp tuyến" : "Tangent"}
            </button>
          )}

          {shapes.map((sh) => {
            const pA = points.find((p) => p.id === sh.pointAId);
            const pB = sh.pointBId ? points.find((p) => p.id === sh.pointBId) : undefined;
            if (!pA) return null;
            let info = `${sh.kind} ${pA.name}`;
            if (sh.kind === "segment" && pB) {
              info = `${pA.name}${pB.name}: d=${distanceBetween(pA, pB).toFixed(3)}`;
            } else if (sh.kind === "line" && pB) {
              const eq = lineThroughPoints(pA, pB);
              info = eq.vertical
                ? `x=${eq.xVal.toFixed(2)}`
                : `y=${eq.m.toFixed(2)}x${eq.c >= 0 ? "+" : ""}${eq.c.toFixed(2)}`;
            }
            return (
              <span
                key={sh.id}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-num"
                style={{ backgroundColor: "var(--bg-surface)", color: "var(--status-good)" }}
              >
                {info}
                <button
                  type="button"
                  onClick={() => onRemoveShape(sh.id)}
                  className="cursor-pointer opacity-70 hover:opacity-100"
                >
                  ×
                </button>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
});
