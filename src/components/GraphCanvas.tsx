import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  GitCommitHorizontal,
  MapPinPlus,
  RotateCcw,
  Spline,
  Trash2,
  TrendingUp,
} from "lucide-react";
import type { AngleUnit, Locale, ResolvedTheme } from "../types/calculator";
import {
  compileMathFn,
  distanceBetween,
  findClosedPolygons,
  findEnclosedRegionAtPoint,
  findExtremaAndZeros,
  findIntersections,
  formatTick,
  lineThroughPoints,
  niceGridStep,
  numericalDerivative,
  pointInPolygon,
  type EnclosedRegion,
  type GeometryShape,
  type NamedPoint,
  type PlotPoint,
} from "../lib/plotterMath";

export interface PlotFunction {
  id: string;
  expr: string;
  color: string;
  visible: boolean;
}

interface GraphCanvasProps {
  functions: PlotFunction[];
  activeFnId?: string;
  points: NamedPoint[];
  shapes: GeometryShape[];
  angleUnit: AngleUnit;
  resolvedTheme: ResolvedTheme;
  locale: Locale;
  isDetached?: boolean;
  fillContainer?: boolean;
  onDetach?: () => void;
  onAddPoint: (x: number, y: number, color: string, fnId?: string) => string;
  onMovePoint?: (id: string, x: number, y: number) => void;
  onRemovePoint?: (id: string) => void;
  onAddShape?: (kind: GeometryShape["kind"], pAId: string, pBId?: string) => void;
}

interface Viewport {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

interface ContextMenuState {
  clientX: number;
  clientY: number;
  x: number;
  y: number;
  color: string;
  fnId?: string;
  label?: string;
  existingPoint?: NamedPoint;
}

interface ProbeHit {
  x: number;
  y: number;
  color: string;
  fnId?: string;
  label?: string;
  existingPoint?: NamedPoint;
  isRaw?: boolean;
}

const DEFAULT_VIEW: Viewport = { xMin: -8, xMax: 8, yMin: -8, yMax: 8 };

export const GraphCanvas = memo(function GraphCanvas({
  functions,
  activeFnId,
  points,
  shapes,
  angleUnit,
  resolvedTheme,
  locale,
  isDetached = false,
  fillContainer = false,
  onDetach,
  onAddPoint,
  onMovePoint,
  onRemovePoint,
  onAddShape,
}: GraphCanvasProps) {
  const [view, setView] = useState<Viewport>(DEFAULT_VIEW);
  const [showExtrema, setShowExtrema] = useState(true);
  const [connectMode, setConnectMode] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    color: string;
    fnId?: string;
    label?: string;
  } | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [manualX, setManualX] = useState("");
  const [manualY, setManualY] = useState("");
  const [copiedCoord, setCopiedCoord] = useState(false);
  const [selectedPolygonId, setSelectedPolygonId] = useState<string | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<EnclosedRegion | null>(null);
  const [axisHover, setAxisHover] = useState<"x" | "y" | null>(null);
  const [connectPreview, setConnectPreview] = useState<{
    from: NamedPoint;
    toX: number;
    toY: number;
    snapTo?: NamedPoint;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dragPointRef = useRef<NamedPoint | null>(null);
  const axisDragRef = useRef<{
    axis: "x" | "y";
    startPx: number;
    origView: Viewport;
  } | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origView: Viewport;
  } | null>(null);

  const compiled = useMemo(
    () =>
      functions.map((f) => ({
        ...f,
        fn: f.visible ? compileMathFn(f.expr, angleUnit) : null,
      })),
    [functions, angleUnit]
  );

  const extremaMap = useMemo(() => {
    if (!showExtrema) return new Map<string, PlotPoint[]>();
    const map = new Map<string, PlotPoint[]>();
    for (const item of compiled) {
      if (item.fn) {
        map.set(item.id, findExtremaAndZeros(item.fn, view.xMin, view.xMax));
      }
    }
    return map;
  }, [compiled, showExtrema, view.xMin, view.xMax]);

  const intersections = useMemo(() => {
    const active = compiled.filter((c) => c.fn !== null);
    const pts: PlotPoint[] = [];
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        pts.push(
          ...findIntersections(active[i].fn!, active[j].fn!, view.xMin, view.xMax)
        );
      }
    }
    return pts;
  }, [compiled, view.xMin, view.xMax]);

  const closedPolygons = useMemo(
    () => findClosedPolygons(points, shapes),
    [points, shapes]
  );

  useEffect(() => {
    setSelectedRegion(null);
  }, [functions, points, shapes]);

  const selectedPolygon = useMemo(
    () => closedPolygons.find((p) => p.id === selectedPolygonId) ?? null,
    [closedPolygons, selectedPolygonId]
  );
  const activeRegion = selectedPolygon ?? selectedRegion;

  const drawGraph = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (Math.abs(canvas.width - w) > 1 || Math.abs(canvas.height - h) > 1) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cw = rect.width;
    const ch = rect.height;

    const isDark = resolvedTheme === "dark";
    const isVintage = resolvedTheme === "vintage";
    const bgSurface = isDark ? "#1C1C1C" : isVintage ? "#EAE1CE" : "#F3F4F6";
    const borderCol = isDark ? "#2C2C2C" : isVintage ? "#CFC3AC" : "#CBD2D9";
    const textMuted = isDark ? "#AFAFAF" : isVintage ? "#6A5D4D" : "#374151";
    const textMain = isDark ? "#F5F5F5" : isVintage ? "#2B231A" : "#111827";
    const intersectColor = isDark ? "#F59E0B" : isVintage ? "#B45309" : "#D97706";

    ctx.fillStyle = bgSurface;
    ctx.fillRect(0, 0, cw, ch);

    const toPxX = (x: number) => ((x - view.xMin) / (view.xMax - view.xMin)) * cw;
    const toPxY = (y: number) => ch - ((y - view.yMin) / (view.yMax - view.yMin)) * ch;

    const xStep = niceGridStep(view.xMax - view.xMin, 9);
    const yStep = niceGridStep(view.yMax - view.yMin, 9);

    ctx.lineWidth = 1;
    ctx.strokeStyle = borderCol;
    ctx.globalAlpha = isDark ? 0.65 : 0.85;

    const xStart = Math.ceil(view.xMin / xStep) * xStep;
    for (let gx = xStart; gx <= view.xMax; gx += xStep) {
      const px = Math.round(toPxX(gx)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, ch);
      ctx.stroke();
    }

    const yStart = Math.ceil(view.yMin / yStep) * yStep;
    for (let gy = yStart; gy <= view.yMax; gy += yStep) {
      const py = Math.round(toPxY(gy)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(cw, py);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const zeroX = toPxX(0);
    const zeroY = toPxY(0);
    ctx.strokeStyle = textMuted;
    ctx.lineWidth = 1.4;
    if (zeroX >= 0 && zeroX <= cw) {
      ctx.beginPath();
      ctx.moveTo(zeroX, 0);
      ctx.lineTo(zeroX, ch);
      ctx.stroke();
    }
    if (zeroY >= 0 && zeroY <= ch) {
      ctx.beginPath();
      ctx.moveTo(0, zeroY);
      ctx.lineTo(cw, zeroY);
      ctx.stroke();
    }

    ctx.fillStyle = textMuted;
    ctx.font = "10px 'JetBrains Mono', Consolas, monospace";
    const labelY = Math.min(ch - 14, Math.max(12, zeroY + 13));
    ctx.textAlign = "center";
    for (let gx = xStart; gx <= view.xMax; gx += xStep) {
      if (Math.abs(gx) < 1e-9) continue;
      ctx.fillText(formatTick(gx), toPxX(gx), labelY);
    }

    const labelX = Math.min(cw - 28, Math.max(6, zeroX + 6));
    ctx.textAlign = "left";
    for (let gy = yStart; gy <= view.yMax; gy += yStep) {
      if (Math.abs(gy) < 1e-9) continue;
      ctx.fillText(formatTick(gy), labelX, toPxY(gy) + 3);
    }

    const spanY = view.yMax - view.yMin;
    const samples = Math.max(380, Math.round(cw * 1.5));

    for (const item of compiled) {
      if (!item.fn) continue;
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();

      let penDown = false;
      let prevY = NaN;
      for (let i = 0; i <= samples; i++) {
        const x = view.xMin + ((view.xMax - view.xMin) * i) / samples;
        let y = NaN;
        try {
          y = item.fn(x);
        } catch {
          y = NaN;
        }
        if (!Number.isFinite(y) || Math.abs(y - prevY) > spanY * 0.85) {
          penDown = false;
          prevY = y;
          continue;
        }
        const px = toPxX(x);
        const py = toPxY(y);
        if (!penDown) {
          ctx.moveTo(px, py);
          penDown = true;
        } else {
          ctx.lineTo(px, py);
        }
        prevY = y;
      }
      ctx.stroke();

      const pts = extremaMap.get(item.id) ?? [];
      for (const pt of pts) {
        const px = toPxX(pt.x);
        const py = toPxY(pt.y);
        if (px < 0 || px > cw || py < 0 || py > ch) continue;
        ctx.beginPath();
        ctx.arc(px, py, pt.kind === "zero" ? 3.5 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = pt.kind === "zero" ? bgSurface : item.color;
        ctx.fill();
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = pt.kind === "zero" ? item.color : textMain;
        ctx.stroke();
      }
    }

    for (const pt of intersections) {
      const px = toPxX(pt.x);
      const py = toPxY(pt.y);
      if (px < 0 || px > cw || py < 0 || py > ch) continue;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = intersectColor;
      ctx.strokeStyle = textMain;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.strokeRect(-4, -4, 8, 8);
      ctx.restore();
    }

    // Selected curved / mixed enclosed region fill & area label
    if (selectedRegion && !selectedPolygon && selectedRegion.vertices.length >= 3) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(toPxX(selectedRegion.vertices[0].x), toPxY(selectedRegion.vertices[0].y));
      for (let i = 1; i < selectedRegion.vertices.length; i++) {
        ctx.lineTo(
          toPxX(selectedRegion.vertices[i].x),
          toPxY(selectedRegion.vertices[i].y)
        );
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(16, 185, 129, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "#10B981";
      ctx.lineWidth = 2;
      ctx.stroke();
      const cx = toPxX(selectedRegion.centroid.x);
      const cy = toPxY(selectedRegion.centroid.y);
      ctx.fillStyle = textMain;
      ctx.font = "bold 12px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`S = ${Number(selectedRegion.area.toFixed(4))}`, cx, cy);
      ctx.restore();
    }

    // Closed polygons subtle fill (only selected polygon shows Area)
    for (const poly of closedPolygons) {
      if (poly.vertices.length < 3) continue;
      const isSelected = poly.id === selectedPolygonId;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(toPxX(poly.vertices[0].x), toPxY(poly.vertices[0].y));
      for (let i = 1; i < poly.vertices.length; i++) {
        ctx.lineTo(toPxX(poly.vertices[i].x), toPxY(poly.vertices[i].y));
      }
      ctx.closePath();
      ctx.fillStyle = isSelected
        ? "rgba(16, 185, 129, 0.22)"
        : "rgba(16, 185, 129, 0.06)";
      ctx.fill();
      if (isSelected) {
        ctx.strokeStyle = "#10B981";
        ctx.lineWidth = 2;
        ctx.stroke();
        const cx = toPxX(poly.centroid.x);
        const cy = toPxY(poly.centroid.y);
        ctx.fillStyle = textMain;
        ctx.font = "bold 12px 'JetBrains Mono', Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(
          `S(${poly.label}) = ${Number(poly.area.toFixed(4))}`,
          cx,
          cy
        );
      }
      ctx.restore();
    }

    // Selected curved / mixed enclosed region fill & area label
    if (selectedRegion && !selectedPolygon && selectedRegion.vertices.length >= 3) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(toPxX(selectedRegion.vertices[0].x), toPxY(selectedRegion.vertices[0].y));
      for (let i = 1; i < selectedRegion.vertices.length; i++) {
        ctx.lineTo(
          toPxX(selectedRegion.vertices[i].x),
          toPxY(selectedRegion.vertices[i].y)
        );
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(16, 185, 129, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "#10B981";
      ctx.lineWidth = 2;
      ctx.stroke();
      const cx = toPxX(selectedRegion.centroid.x);
      const cy = toPxY(selectedRegion.centroid.y);
      ctx.fillStyle = textMain;
      ctx.font = "bold 12px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`S = ${Number(selectedRegion.area.toFixed(4))}`, cx, cy);
      ctx.restore();
    }

    for (const shape of shapes) {
      const pA = points.find((p) => p.id === shape.pointAId);
      if (!pA) continue;
      ctx.strokeStyle = shape.color;
      ctx.lineWidth = 2;

      if (shape.kind === "segment" && shape.pointBId) {
        const pB = points.find((p) => p.id === shape.pointBId);
        if (!pB) continue;
        const ax = toPxX(pA.x);
        const ay = toPxY(pA.y);
        const bx = toPxX(pB.x);
        const by = toPxY(pB.y);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();

        const dist = distanceBetween(pA, pB);
        ctx.fillStyle = shape.color;
        ctx.font = "bold 11px 'JetBrains Mono', Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(`d=${dist.toFixed(2)}`, (ax + bx) / 2, (ay + by) / 2 - 6);
      } else if (shape.kind === "line" && shape.pointBId) {
        const pB = points.find((p) => p.id === shape.pointBId);
        if (!pB) continue;
        const eq = lineThroughPoints(pA, pB);
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        if (eq.vertical) {
          const px = toPxX(eq.xVal);
          ctx.moveTo(px, 0);
          ctx.lineTo(px, ch);
        } else {
          ctx.moveTo(0, toPxY(eq.m * view.xMin + eq.c));
          ctx.lineTo(cw, toPxY(eq.m * view.xMax + eq.c));
        }
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (shape.kind === "tangent" && pA.fnId) {
        const comp = compiled.find((c) => c.id === pA.fnId);
        if (!comp?.fn) continue;
        const slope = numericalDerivative(comp.fn, pA.x);
        if (slope === null) continue;
        const c = pA.y - slope * pA.x;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(0, toPxY(slope * view.xMin + c));
        ctx.lineTo(cw, toPxY(slope * view.xMax + c));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (const pt of points) {
      const px = toPxX(pt.x);
      const py = toPxY(pt.y);
      if (px < -10 || px > cw + 10 || py < -10 || py > ch + 10) continue;
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = textMain;
      ctx.stroke();

      ctx.fillStyle = textMain;
      ctx.font = "bold 11px 'Google Sans', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(pt.name, px + 8, py - 6);
    }

    // Drag-to-connect rubber-band preview line
    if (connectPreview) {
      const ax = toPxX(connectPreview.from.x);
      const ay = toPxY(connectPreview.from.y);
      const bx = toPxX(connectPreview.snapTo ? connectPreview.snapTo.x : connectPreview.toX);
      const by = toPxY(connectPreview.snapTo ? connectPreview.snapTo.y : connectPreview.toY);
      ctx.save();
      ctx.strokeStyle = intersectColor;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      if (connectPreview.snapTo) {
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      const d = distanceBetween(
        connectPreview.from,
        connectPreview.snapTo ?? { x: connectPreview.toX, y: connectPreview.toY }
      );
      ctx.fillStyle = intersectColor;
      ctx.font = "bold 11px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`d=${d.toFixed(2)}`, (ax + bx) / 2, (ay + by) / 2 - 8);
      ctx.restore();
    }

    // Selected curved / mixed enclosed region fill & area label
    if (selectedRegion && !selectedPolygon && selectedRegion.vertices.length >= 3) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(toPxX(selectedRegion.vertices[0].x), toPxY(selectedRegion.vertices[0].y));
      for (let i = 1; i < selectedRegion.vertices.length; i++) {
        ctx.lineTo(
          toPxX(selectedRegion.vertices[i].x),
          toPxY(selectedRegion.vertices[i].y)
        );
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(16, 185, 129, 0.22)";
      ctx.fill();
      ctx.strokeStyle = "#10B981";
      ctx.lineWidth = 2;
      ctx.stroke();
      const cx = toPxX(selectedRegion.centroid.x);
      const cy = toPxY(selectedRegion.centroid.y);
      ctx.fillStyle = textMain;
      ctx.font = "bold 12px 'JetBrains Mono', Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(`S = ${Number(selectedRegion.area.toFixed(4))}`, cx, cy);
      ctx.restore();
    }

    if (hoverInfo) {
      const px = toPxX(hoverInfo.x);
      const py = toPxY(hoverInfo.y);
      ctx.beginPath();
      ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = hoverInfo.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = textMain;
      ctx.stroke();
    }
  }, [
    compiled,
    extremaMap,
    intersections,
    closedPolygons,
    selectedPolygonId,
    selectedPolygon,
    selectedRegion,
    points,
    shapes,
    hoverInfo,
    connectPreview,
    view,
    resolvedTheme,
  ]);

  useLayoutEffect(() => {
    drawGraph();
  }, [drawGraph]);

  useEffect(() => {
    const onResize = () => drawGraph();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [drawGraph]);

  // Close context menu on outside click or Escape
  useEffect(() => {
    if (!contextMenu) return;
    const onDown = () => setContextMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [contextMenu]);

  const probeAtCursor = useCallback(
    (clientX: number, clientY: number): ProbeHit | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const rx = (clientX - rect.left) / rect.width;
      const ry = (clientY - rect.top) / rect.height;
      const rawX = view.xMin + rx * (view.xMax - view.xMin);
      const rawY = view.yMax - ry * (view.yMax - view.yMin);

      // 1. Named points
      for (const pt of points) {
        const pxDist = Math.hypot(
          ((pt.x - rawX) / (view.xMax - view.xMin)) * rect.width,
          ((pt.y - rawY) / (view.yMax - view.yMin)) * rect.height
        );
        if (pxDist < 15) {
          return {
            x: pt.x,
            y: pt.y,
            color: pt.color,
            fnId: pt.fnId,
            label: pt.name,
            existingPoint: pt,
          };
        }
      }

      // 2. Intersections
      for (const pt of intersections) {
        const pxDist = Math.hypot(
          ((pt.x - rawX) / (view.xMax - view.xMin)) * rect.width,
          ((pt.y - rawY) / (view.yMax - view.yMin)) * rect.height
        );
        if (pxDist < 15) {
          return {
            x: pt.x,
            y: pt.y,
            color: "#F59E0B",
            label: locale === "vi" ? "Giao điểm" : "Intersect",
          };
        }
      }

      // 3. Extrema / Zeros
      for (const item of compiled) {
        const pts = extremaMap.get(item.id) ?? [];
        for (const pt of pts) {
          const pxDist = Math.hypot(
            ((pt.x - rawX) / (view.xMax - view.xMin)) * rect.width,
            ((pt.y - rawY) / (view.yMax - view.yMin)) * rect.height
          );
          if (pxDist < 14) {
            return {
              x: pt.x,
              y: pt.y,
              color: item.color,
              fnId: item.id,
              label:
                pt.kind === "max"
                  ? locale === "vi"
                    ? "Cực đại"
                    : "Max"
                  : pt.kind === "min"
                    ? locale === "vi"
                      ? "Cực tiểu"
                      : "Min"
                    : locale === "vi"
                      ? "Nghiệm"
                      : "Zero",
            };
          }
        }
      }

      // 4. Nearest curve
      let bestDist = Infinity;
      let bestCurve: {
        x: number;
        y: number;
        color: string;
        fnId: string;
      } | null = null;
      for (const item of compiled) {
        if (!item.fn) continue;
        try {
          const y = item.fn(rawX);
          if (!Number.isFinite(y)) continue;
          const distPx =
            (Math.abs(y - rawY) / (view.yMax - view.yMin)) * rect.height;
          if (distPx < bestDist && distPx < 9) {
            bestDist = distPx;
            bestCurve = { x: rawX, y, color: item.color, fnId: item.id };
          }
        } catch {
          // ignore
        }
      }

      if (bestCurve) return bestCurve;
      return { x: rawX, y: rawY, color: "#10B981", isRaw: true as const };
    },
    [compiled, extremaMap, intersections, locale, points, view]
  );

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setContextMenu(null);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = 1 - (e.clientY - rect.top) / rect.height;

    const factor = e.deltaY > 0 ? 1.15 : 1 / 1.15;
    const scaleXOnly = e.shiftKey || axisHover === "x";
    const scaleYOnly = e.altKey || axisHover === "y";

    setView((v) => {
      const cx = v.xMin + rx * (v.xMax - v.xMin);
      const cy = v.yMin + ry * (v.yMax - v.yMin);
      const fx = scaleYOnly && !scaleXOnly ? 1 : factor;
      const fy = scaleXOnly && !scaleYOnly ? 1 : factor;
      const newW = (v.xMax - v.xMin) * fx;
      const newH = (v.yMax - v.yMin) * fy;
      if (newW < 1e-4 || newW > 1e6 || newH < 1e-4 || newH > 1e6) return v;
      return {
        xMin: cx - rx * newW,
        xMax: cx + (1 - rx) * newW,
        yMin: cy - ry * newH,
        yMax: cy + (1 - ry) * newH,
      };
    });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();

    // Independent X or Y axis stretch/compress drag
    if (axisDragRef.current) {
      const { axis, startPx, origView } = axisDragRef.current;
      if (axis === "x") {
        const dxPx = e.clientX - startPx;
        const factor = Math.exp(-dxPx * 0.008);
        const cx = (origView.xMin + origView.xMax) / 2;
        const half = ((origView.xMax - origView.xMin) / 2) * factor;
        if (half >= 1e-4 && half <= 1e6) {
          setView((v) => ({ ...v, xMin: cx - half, xMax: cx + half }));
        }
      } else {
        const dyPx = e.clientY - startPx;
        const factor = Math.exp(dyPx * 0.008);
        const cy = (origView.yMin + origView.yMax) / 2;
        const half = ((origView.yMax - origView.yMin) / 2) * factor;
        if (half >= 1e-4 && half <= 1e6) {
          setView((v) => ({ ...v, yMin: cy - half, yMax: cy + half }));
        }
      }
      return;
    }

    // Slide named point along its curve (or freely if not attached)
    if (dragPointRef.current && onMovePoint) {
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      const rawX = view.xMin + rx * (view.xMax - view.xMin);
      const rawY = view.yMax - ry * (view.yMax - view.yMin);
      const pt = dragPointRef.current;
      let nextY = rawY;
      if (pt.fnId) {
        const comp = compiled.find((c) => c.id === pt.fnId);
        if (comp?.fn) {
          try {
            const evalY = comp.fn(rawX);
            if (Number.isFinite(evalY)) nextY = evalY;
            else return;
          } catch {
            return;
          }
        }
      }
      onMovePoint(pt.id, rawX, nextY);
      setHoverInfo({
        x: rawX,
        y: nextY,
        color: pt.color,
        fnId: pt.fnId,
        label: pt.name,
      });
      return;
    }

    if (connectPreview) {
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      const rawX = view.xMin + rx * (view.xMax - view.xMin);
      const rawY = view.yMax - ry * (view.yMax - view.yMin);
      let snapTo: NamedPoint | undefined;
      for (const pt of points) {
        if (pt.id === connectPreview.from.id) continue;
        const pxDist = Math.hypot(
          ((pt.x - rawX) / (view.xMax - view.xMin)) * rect.width,
          ((pt.y - rawY) / (view.yMax - view.yMin)) * rect.height
        );
        if (pxDist < 18) {
          snapTo = pt;
          break;
        }
      }
      setConnectPreview((prev) =>
        prev ? { ...prev, toX: rawX, toY: rawY, snapTo } : null
      );
      return;
    }

    if (dragRef.current?.active) {
      const dxPx = e.clientX - dragRef.current.startX;
      const dyPx = e.clientY - dragRef.current.startY;
      if (Math.hypot(dxPx, dyPx) > 3) dragRef.current.moved = true;
      const { origView } = dragRef.current;
      const dx = (dxPx / rect.width) * (origView.xMax - origView.xMin);
      const dy = (dyPx / rect.height) * (origView.yMax - origView.yMin);
      setView({
        xMin: origView.xMin - dx,
        xMax: origView.xMax - dx,
        yMin: origView.yMin + dy,
        yMax: origView.yMax + dy,
      });
      return;
    }

    const hit = probeAtCursor(e.clientX, e.clientY);
    const isPointOrSpecial =
      hit && !("isRaw" in hit) && Boolean(hit.existingPoint || hit.label);

    // Prioritize Named Points / Intersections / Extrema first, then X/Y Axes, then Curve Trace
    if (isPointOrSpecial && hit) {
      setAxisHover(null);
      setHoverInfo({
        x: hit.x,
        y: hit.y,
        color: hit.color,
        fnId: hit.fnId,
        label: hit.label,
      });
      return;
    }

    const zeroX = ((0 - view.xMin) / (view.xMax - view.xMin)) * rect.width;
    const zeroY = rect.height - ((0 - view.yMin) / (view.yMax - view.yMin)) * rect.height;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    if (Math.abs(my - zeroY) < 8 && Math.abs(mx - zeroX) > 14) {
      setAxisHover("x");
      setHoverInfo(null);
      return;
    }
    if (Math.abs(mx - zeroX) < 8 && Math.abs(my - zeroY) > 14) {
      setAxisHover("y");
      setHoverInfo(null);
      return;
    }

    setAxisHover(null);
    if (hit && !("isRaw" in hit)) {
      setHoverInfo({
        x: hit.x,
        y: hit.y,
        color: hit.color,
        fnId: hit.fnId,
        label: hit.label,
      });
    } else {
      setHoverInfo(null);
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const hit = probeAtCursor(e.clientX, e.clientY);
    if (!hit) return;

    const menuW = 224;
    const menuH = 260;
    const winX = Math.min(window.innerWidth - menuW - 8, Math.max(8, e.clientX));
    const winY = Math.min(window.innerHeight - menuH - 8, Math.max(8, e.clientY));

    setManualMode(false);
    setManualX(String(Number(hit.x.toFixed(3))));
    setManualY("");
    setContextMenu({
      clientX: winX,
      clientY: winY,
      x: hit.x,
      y: hit.y,
      color: hit.color,
      fnId: "fnId" in hit ? hit.fnId : undefined,
      label: "label" in hit ? hit.label : undefined,
      existingPoint: "existingPoint" in hit ? hit.existingPoint : undefined,
    });
  };

  const coordText = hoverInfo
    ? `(${Number(hoverInfo.x.toFixed(4))}, ${Number(hoverInfo.y.toFixed(4))})`
    : "";

  const copyText = async (txt: string) => {
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedCoord(true);
      setTimeout(() => setCopiedCoord(false), 1200);
    } catch {
      // ignore
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative rounded-xl overflow-hidden ${
        isDetached || fillContainer ? "w-full h-full" : "h-full w-full aspect-square"
      }`}
      style={{ backgroundColor: "var(--bg-surface)" }}
    >
      <canvas
        ref={canvasRef}
        className={`w-full h-full block ${
          connectPreview
            ? "cursor-grabbing"
            : axisHover === "x"
              ? "cursor-ew-resize"
              : axisHover === "y"
                ? "cursor-ns-resize"
                : hoverInfo?.label && points.some((p) => p.name === hoverInfo.label)
                  ? "cursor-grab"
                  : "cursor-crosshair"
        }`}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
        onMouseDown={(e) => {
          if (e.button !== 0) return;
          setContextMenu(null);
          const hit = probeAtCursor(e.clientX, e.clientY);
          if (hit && "existingPoint" in hit && hit.existingPoint) {
            if ((connectMode || e.shiftKey) && onAddShape) {
              setConnectPreview({
                from: hit.existingPoint,
                toX: hit.existingPoint.x,
                toY: hit.existingPoint.y,
              });
              return;
            }
            if (onMovePoint) {
              dragPointRef.current = hit.existingPoint;
              return;
            }
          }
          if (axisHover) {
            axisDragRef.current = {
              axis: axisHover,
              startPx: axisHover === "x" ? e.clientX : e.clientY,
              origView: view,
            };
            return;
          }
          dragRef.current = {
            active: true,
            moved: false,
            startX: e.clientX,
            startY: e.clientY,
            origView: view,
          };
        }}
        onMouseUp={(e) => {
          if (e.button !== 0) return;
          if (axisDragRef.current) {
            axisDragRef.current = null;
            return;
          }
          if (dragPointRef.current) {
            dragPointRef.current = null;
            return;
          }
          if (connectPreview) {
            if (connectPreview.snapTo && onAddShape) {
              onAddShape("segment", connectPreview.from.id, connectPreview.snapTo.id);
            }
            setConnectPreview(null);
            return;
          }
          const moved = dragRef.current?.moved ?? false;
          if (dragRef.current) dragRef.current.active = false;
          if (!moved && canvasRef.current) {
            const rect = canvasRef.current.getBoundingClientRect();
            const rx = (e.clientX - rect.left) / rect.width;
            const ry = (e.clientY - rect.top) / rect.height;
            const rawX = view.xMin + rx * (view.xMax - view.xMin);
            const rawY = view.yMax - ry * (view.yMax - view.yMin);
            const hitPoly = closedPolygons.find((poly) =>
              pointInPolygon({ x: rawX, y: rawY }, poly.vertices)
            );
            if (hitPoly) {
              setSelectedPolygonId(hitPoly.id);
              setSelectedRegion(null);
            } else {
              setSelectedPolygonId(null);
              const activeFns = compiled
                .filter((c) => c.visible && c.fn)
                .map((c) => c.fn!);
              const hitRegion = findEnclosedRegionAtPoint(
                { x: rawX, y: rawY },
                activeFns,
                points,
                shapes,
                view
              );
              setSelectedRegion(hitRegion);
            }
          }
        }}
        onMouseLeave={() => {
          if (dragRef.current) dragRef.current.active = false;
          axisDragRef.current = null;
          dragPointRef.current = null;
          setAxisHover(null);
          setConnectPreview(null);
          setHoverInfo(null);
        }}
        onMouseMove={handleMouseMove}
      />

      {/* Minimal Floating Top-Right Graph Controls */}
      <div className="ui-control absolute top-2 right-2 flex items-center gap-1">
        {onAddShape && points.length >= 2 && (
          <button
            type="button"
            onClick={() => setConnectMode((prev) => !prev)}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer shadow-sm"
            style={{
              backgroundColor: connectMode ? "var(--status-fair)" : "var(--bg-base)",
              color: connectMode ? "#101010" : "var(--text-main)",
            }}
            title={
              locale === "vi"
                ? "Bật chế độ kéo nối 2 điểm (hoặc giữ Shift + kéo)"
                : "Connect mode: drag from A to B (or Shift+drag)"
            }
          >
            <GitCommitHorizontal className="h-3 w-3" />
            <span>{locale === "vi" ? "Nối điểm" : "Connect"}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowExtrema((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer shadow-sm"
          style={{
            backgroundColor: showExtrema ? "var(--primary-bg)" : "var(--bg-base)",
            color: showExtrema ? "var(--primary-text)" : "var(--text-muted)",
          }}
          title={locale === "vi" ? "Bật/tắt cực trị & giao điểm" : "Toggle extrema & intersections"}
        >
          <Spline className="h-3 w-3" />
        </button>

        {!isDetached && onDetach && (
          <button
            type="button"
            onClick={onDetach}
            className="rounded-md p-1.5 cursor-pointer shadow-sm"
            style={{
              backgroundColor: "var(--bg-base)",
              color: "var(--text-main)",
            }}
            title={locale === "vi" ? "Tách thành cửa sổ riêng" : "Pop out graph window"}
            aria-label="Pop out graph window"
          >
            <ExternalLink className="h-3 w-3" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setView(DEFAULT_VIEW);
          }}
          className="rounded-md p-1.5 cursor-pointer shadow-sm"
          style={{
            backgroundColor: "var(--bg-base)",
            color: "var(--text-muted)",
          }}
          title="Reset"
          aria-label="Reset view"
        >
          <RotateCcw className="h-3 w-3" />
        </button>
      </div>

      {/* Right-Click Context Menu (fixed so it floats above right pane cleanly) */}
      {contextMenu && (
        <div
          onMouseDown={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          className="anim-pop ui-control fixed z-50 w-56 rounded-lg border py-1 shadow-xl text-xs"
          style={{
            left: contextMenu.clientX,
            top: contextMenu.clientY,
            backgroundColor: "var(--bg-base)",
            borderColor: "var(--border)",
            color: "var(--text-main)",
          }}
        >
          <div
            className="px-3 py-1 font-mono-num text-[11px] border-b truncate"
            style={{
              borderColor: "var(--border)",
              color: "var(--text-muted)",
            }}
          >
            {contextMenu.label ? `${contextMenu.label}: ` : ""}
            ({Number(contextMenu.x.toFixed(3))}, {Number(contextMenu.y.toFixed(3))})
          </div>

          {contextMenu.existingPoint && onRemovePoint ? (
            <button
              type="button"
              onClick={() => {
                onRemovePoint(contextMenu.existingPoint!.id);
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer hover:bg-[var(--hover-surface)]"
              style={{ color: "var(--status-bad)" }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>
                {locale === "vi"
                  ? `Xóa điểm ${contextMenu.existingPoint.name}`
                  : `Delete point ${contextMenu.existingPoint.name}`}
              </span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onAddPoint(
                    contextMenu.x,
                    contextMenu.y,
                    contextMenu.color,
                    contextMenu.fnId
                  );
                  setContextMenu(null);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer hover:bg-[var(--hover-surface)]"
              >
                <MapPinPlus className="h-3.5 w-3.5" style={{ color: "var(--status-fair)" }} />
                <span>{locale === "vi" ? "Đặt điểm tại đây" : "Add point here"}</span>
              </button>

              {manualMode ? (
                <form
                  className="px-3 py-1.5 space-y-1.5 border-y"
                  style={{ borderColor: "var(--border)" }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const xNum = Number(manualX);
                    if (!Number.isFinite(xNum)) return;
                    const activeComp =
                      compiled.find((c) => c.id === activeFnId && c.fn) ??
                      compiled.find((c) => c.fn !== null);
                    let yNum = manualY.trim() ? Number(manualY) : NaN;
                    let targetFnId: string | undefined;
                    let targetColor = "#10B981";
                    if (!manualY.trim() && activeComp?.fn) {
                      const evalY = activeComp.fn(xNum);
                      if (Number.isFinite(evalY)) {
                        yNum = evalY;
                        targetFnId = activeComp.id;
                        targetColor = activeComp.color;
                      }
                    }
                    if (!Number.isFinite(yNum)) return;
                    onAddPoint(xNum, yNum, targetColor, targetFnId);
                    setContextMenu(null);
                  }}
                >
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      step="any"
                      value={manualX}
                      onChange={(e) => setManualX(e.target.value)}
                      placeholder="x"
                      autoFocus
                      className="font-mono-num w-1/2 rounded px-1.5 py-1 text-[11px] outline-none border"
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
                      placeholder="y (f(x))"
                      className="font-mono-num w-1/2 rounded px-1.5 py-1 text-[11px] outline-none border"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border)",
                        color: "var(--text-main)",
                      }}
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded py-1 text-[11px] font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--primary-bg)",
                      color: "var(--primary-text)",
                    }}
                  >
                    {locale === "vi" ? "Tạo điểm" : "Create point"}
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setManualMode(true)}
                  className="w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer hover:bg-[var(--hover-surface)]"
                >
                  <MapPinPlus className="h-3.5 w-3.5 opacity-70" />
                  <span>
                    {locale === "vi"
                      ? "Nhập tọa độ thủ công..."
                      : "Enter coordinates..."}
                  </span>
                </button>
              )}
            </>
          )}

          {contextMenu.fnId && onAddShape && !contextMenu.existingPoint && (
            <button
              type="button"
              onClick={() => {
                const newId = onAddPoint(
                  contextMenu.x,
                  contextMenu.y,
                  contextMenu.color,
                  contextMenu.fnId
                );
                onAddShape("tangent", newId);
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer hover:bg-[var(--hover-surface)]"
            >
              <TrendingUp className="h-3.5 w-3.5" style={{ color: "var(--status-good)" }} />
              <span>{locale === "vi" ? "Vẽ tiếp tuyến tại đây" : "Tangent at point"}</span>
            </button>
          )}

          <div className="my-1 border-t" style={{ borderColor: "var(--border)" }} />

          <button
            type="button"
            onClick={() => {
              void copyText(
                `(${Number(contextMenu.x.toFixed(4))}, ${Number(contextMenu.y.toFixed(4))})`
              );
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer hover:bg-[var(--hover-surface)]"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{locale === "vi" ? "Sao chép tọa độ (x, y)" : "Copy (x, y)"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void copyText(String(Number(contextMenu.x.toFixed(6))));
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer hover:bg-[var(--hover-surface)]"
          >
            <Copy className="h-3.5 w-3.5 opacity-60" />
            <span>{locale === "vi" ? "Sao chép giá trị x" : "Copy x value"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void copyText(String(Number(contextMenu.y.toFixed(6))));
              setContextMenu(null);
            }}
            className="w-full flex items-center gap-2 px-3 py-1.5 text-left cursor-pointer hover:bg-[var(--hover-surface)]"
          >
            <Copy className="h-3.5 w-3.5 opacity-60" />
            <span>{locale === "vi" ? "Sao chép giá trị y" : "Copy y value"}</span>
          </button>
        </div>
      )}

      {/* Coordinate / Selected Polygon or Curved Region Area Badge */}
      {(hoverInfo || activeRegion) && (
        <div
          className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded-md px-2.5 py-1 font-mono-num text-xs shadow-sm"
          style={{
            backgroundColor: "var(--bg-base)",
            color: "var(--text-main)",
          }}
        >
          <span>
            {hoverInfo
              ? `${hoverInfo.label ? `${hoverInfo.label}: ` : ""}${coordText}`
              : selectedPolygon
                ? `S(${selectedPolygon.label}) = ${Number(selectedPolygon.area.toFixed(4))}`
                : `S = ${Number(activeRegion!.area.toFixed(4))}`}
          </span>
          <button
            type="button"
            onClick={() =>
              void copyText(
                hoverInfo
                  ? coordText
                  : String(Number(activeRegion!.area.toFixed(6)))
              )
            }
            className="rounded p-0.5 cursor-pointer hover:opacity-80"
            style={{
              color: copiedCoord ? "var(--status-good)" : "var(--text-muted)",
            }}
            title={locale === "vi" ? "Sao chép" : "Copy"}
            aria-label="Copy"
          >
            {copiedCoord ? (
              <Check className="h-3 w-3" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
        </div>
      )}
    </div>
  );
});
