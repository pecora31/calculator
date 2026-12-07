import type { AngleUnit } from "../types/calculator";

export interface PlotPoint {
  x: number;
  y: number;
  kind: "max" | "min" | "zero" | "intersection";
}

export function compileMathFn(
  expr: string,
  angleUnit: AngleUnit
): ((x: number) => number) | null {
  const trimmed = expr.trim();
  if (!trimmed) return null;

  const degFactor =
    angleUnit === "deg"
      ? "(Math.PI/180)*"
      : angleUnit === "grad"
        ? "(Math.PI/200)*"
        : "";

  const js = trimmed
    .replace(/\^/g, "**")
    .replace(/\bpi\b/gi, "Math.PI")
    .replace(/\be\b/g, "Math.E")
    .replace(/\bsqrt\(/gi, "Math.sqrt(")
    .replace(/\bcbrt\(/gi, "Math.cbrt(")
    .replace(/\babs\(/gi, "Math.abs(")
    .replace(/\bln\(/gi, "Math.log(")
    .replace(/\blog10\(/gi, "Math.log10(")
    .replace(/\blog2\(/gi, "Math.log2(")
    .replace(/\bexp\(/gi, "Math.exp(")
    .replace(/\bsinh\(/gi, "Math.sinh(")
    .replace(/\bcosh\(/gi, "Math.cosh(")
    .replace(/\btanh\(/gi, "Math.tanh(")
    .replace(/\bsin\(([^)]+)\)/gi, `Math.sin(${degFactor}($1))`)
    .replace(/\bcos\(([^)]+)\)/gi, `Math.cos(${degFactor}($1))`)
    .replace(/\btan\(([^)]+)\)/gi, `Math.tan(${degFactor}($1))`);

  if (/[^0-9a-zA-Z_+\-*/%().,\s]/.test(js.replace(/\*\*/g, ""))) {
    return null;
  }

  try {
    const fn = new Function("x", `"use strict"; return (${js});`) as (
      x: number
    ) => number;
    const probe = fn(1);
    if (typeof probe !== "number") return null;
    return fn;
  } catch {
    return null;
  }
}

export function niceGridStep(span: number, targetTicks = 8): number {
  if (!Number.isFinite(span) || span <= 0) return 1;
  const rough = span / targetTicks;
  const pow10 = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / pow10;
  if (norm < 1.5) return 1 * pow10;
  if (norm < 3.5) return 2 * pow10;
  if (norm < 7.5) return 5 * pow10;
  return 10 * pow10;
}

export function formatTick(val: number): string {
  if (Math.abs(val) < 1e-10) return "0";
  if (Math.abs(val) >= 1e5 || Math.abs(val) < 1e-3) {
    return val.toExponential(1);
  }
  return Number(val.toPrecision(4)).toString();
}

export function findExtremaAndZeros(
  fn: (x: number) => number,
  xMin: number,
  xMax: number,
  samplesCount = 260
): PlotPoint[] {
  const points: PlotPoint[] = [];
  const step = (xMax - xMin) / samplesCount;
  if (step <= 0) return points;

  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= samplesCount; i++) {
    const x = xMin + i * step;
    let y = NaN;
    try {
      y = fn(x);
    } catch {
      y = NaN;
    }
    xs.push(x);
    ys.push(Number.isFinite(y) ? y : NaN);
  }

  for (let i = 1; i < samplesCount; i++) {
    const yPrev = ys[i - 1];
    const yCurr = ys[i];
    const yNext = ys[i + 1];
    if (!Number.isFinite(yPrev) || !Number.isFinite(yCurr) || !Number.isFinite(yNext)) {
      continue;
    }

    // Local maximum / minimum via parabolic interpolation
    if (yCurr > yPrev && yCurr > yNext && Math.abs(yCurr - yPrev) < 1e4) {
      const denom = 2 * (yPrev - 2 * yCurr + yNext);
      const offset = Math.abs(denom) > 1e-12 ? ((yPrev - yNext) * step) / denom : 0;
      const rx = xs[i] + Math.max(-step, Math.min(step, offset));
      const ry = fn(rx);
      if (Number.isFinite(ry)) points.push({ x: rx, y: ry, kind: "max" });
    } else if (yCurr < yPrev && yCurr < yNext && Math.abs(yCurr - yPrev) < 1e4) {
      const denom = 2 * (yPrev - 2 * yCurr + yNext);
      const offset = Math.abs(denom) > 1e-12 ? ((yPrev - yNext) * step) / denom : 0;
      const rx = xs[i] + Math.max(-step, Math.min(step, offset));
      const ry = fn(rx);
      if (Number.isFinite(ry)) points.push({ x: rx, y: ry, kind: "min" });
    }

    // Zero crossing (bisection refinement)
    if (yPrev * yCurr <= 0 && Math.abs(yPrev - yCurr) < 1e3) {
      let lo = xs[i - 1];
      let hi = xs[i];
      let flo = yPrev;
      for (let it = 0; it < 12; it++) {
        const mid = 0.5 * (lo + hi);
        const fmid = fn(mid);
        if (!Number.isFinite(fmid)) break;
        if (flo * fmid <= 0) hi = mid;
        else {
          lo = mid;
          flo = fmid;
        }
      }
      const zx = 0.5 * (lo + hi);
      const zy = fn(zx);
      if (Number.isFinite(zy) && Math.abs(zy) < 1e-2) {
        points.push({ x: zx, y: 0, kind: "zero" });
      }
    }
  }

  return points.slice(0, 24);
}

export function findIntersections(
  fn1: (x: number) => number,
  fn2: (x: number) => number,
  xMin: number,
  xMax: number,
  samplesCount = 260
): PlotPoint[] {
  const pts: PlotPoint[] = [];
  const step = (xMax - xMin) / samplesCount;
  if (step <= 0) return pts;

  let prevX = xMin;
  let prevDiff = NaN;
  try {
    prevDiff = fn1(prevX) - fn2(prevX);
  } catch {
    prevDiff = NaN;
  }

  for (let i = 1; i <= samplesCount; i++) {
    const x = xMin + i * step;
    let diff = NaN;
    try {
      diff = fn1(x) - fn2(x);
    } catch {
      diff = NaN;
    }

    if (
      Number.isFinite(prevDiff) &&
      Number.isFinite(diff) &&
      prevDiff * diff <= 0 &&
      Math.abs(prevDiff - diff) < 1e3
    ) {
      let lo = prevX;
      let hi = x;
      let dlo = prevDiff;
      for (let it = 0; it < 14; it++) {
        const mid = 0.5 * (lo + hi);
        const dmid = fn1(mid) - fn2(mid);
        if (!Number.isFinite(dmid)) break;
        if (dlo * dmid <= 0) hi = mid;
        else {
          lo = mid;
          dlo = dmid;
        }
      }
      const ix = 0.5 * (lo + hi);
      const iy = fn1(ix);
      if (Number.isFinite(iy)) {
        pts.push({ x: ix, y: iy, kind: "intersection" });
      }
    }
    prevX = x;
    prevDiff = diff;
  }

  return pts.slice(0, 20);
}

export interface NamedPoint {
  id: string;
  name: string;
  x: number;
  y: number;
  color: string;
  fnId?: string;
}

export interface GeometryShape {
  id: string;
  kind: "segment" | "line" | "tangent";
  pointAId: string;
  pointBId?: string;
  color: string;
}

export function distanceBetween(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function lineThroughPoints(
  a: { x: number; y: number },
  b: { x: number; y: number }
): { m: number; c: number; vertical: boolean; xVal: number } {
  const dx = b.x - a.x;
  if (Math.abs(dx) < 1e-9) {
    return { m: Infinity, c: 0, vertical: true, xVal: a.x };
  }
  const m = (b.y - a.y) / dx;
  const c = a.y - m * a.x;
  return { m, c, vertical: false, xVal: a.x };
}

export function numericalDerivative(fn: (x: number) => number, x: number): number | null {
  const h = 1e-5;
  try {
    const d = (fn(x + h) - fn(x - h)) / (2 * h);
    return Number.isFinite(d) ? d : null;
  } catch {
    return null;
  }
}

export interface ClosedPolygon {
  id: string;
  label: string;
  vertices: NamedPoint[];
  area: number;
  centroid: { x: number; y: number };
}

export function polygonArea(pts: Array<{ x: number; y: number }>): number {
  if (pts.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    sum += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return Math.abs(sum) / 2;
}

export function pointInPolygon(
  pt: { x: number; y: number },
  poly: Array<{ x: number; y: number }>
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-18) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Finds simple closed polygons (length >= 3) formed by segment shapes.
 */
export function findClosedPolygons(
  points: NamedPoint[],
  shapes: GeometryShape[]
): ClosedPolygon[] {
  const ptMap = new Map(points.map((p) => [p.id, p]));
  const adj = new Map<string, Set<string>>();

  for (const sh of shapes) {
    if (sh.kind !== "segment" || !sh.pointBId) continue;
    if (!ptMap.has(sh.pointAId) || !ptMap.has(sh.pointBId)) continue;
    if (sh.pointAId === sh.pointBId) continue;
    if (!adj.has(sh.pointAId)) adj.set(sh.pointAId, new Set());
    if (!adj.has(sh.pointBId)) adj.set(sh.pointBId, new Set());
    adj.get(sh.pointAId)!.add(sh.pointBId);
    adj.get(sh.pointBId)!.add(sh.pointAId);
  }

  const seenCycles = new Set<string>();
  const polygons: ClosedPolygon[] = [];
  const nodeIds = Array.from(adj.keys()).sort();

  const canonicalKey = (cycle: string[]): string => {
    const n = cycle.length;
    let best = cycle.join(",");
    const rev = [...cycle].reverse();
    for (const seq of [cycle, rev]) {
      for (let shift = 0; shift < n; shift++) {
        const rotated = [...seq.slice(shift), ...seq.slice(0, shift)].join(",");
        if (rotated < best) best = rotated;
      }
    }
    return best;
  };

  const dfs = (start: string, curr: string, path: string[]) => {
    const neighbors = adj.get(curr);
    if (!neighbors) return;
    for (const nxt of neighbors) {
      if (nxt === start && path.length >= 3) {
        const key = canonicalKey(path);
        if (!seenCycles.has(key)) {
          seenCycles.add(key);
          const vertices = path.map((id) => ptMap.get(id)!).filter(Boolean);
          const area = polygonArea(vertices);
          if (area > 1e-7) {
            const cx = vertices.reduce((s, p) => s + p.x, 0) / vertices.length;
            const cy = vertices.reduce((s, p) => s + p.y, 0) / vertices.length;
            polygons.push({
              id: key,
              label: vertices.map((v) => v.name).join(""),
              vertices,
              area,
              centroid: { x: cx, y: cy },
            });
          }
        }
      } else if (!path.includes(nxt) && nxt > start && path.length < 8) {
        dfs(start, nxt, [...path, nxt]);
      }
    }
  };

  for (const start of nodeIds) {
    dfs(start, start, [start]);
  }

  return polygons;
}
