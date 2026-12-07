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

function isSimplePolygon(pts: Array<{ x: number; y: number }>): boolean {
  const n = pts.length;
  if (n < 4) return true;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx1 = b.x - a.x;
    const dy1 = b.y - a.y;
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = pts[j];
      const d = pts[(j + 1) % n];
      const dx2 = d.x - c.x;
      const dy2 = d.y - c.y;
      const denom = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(denom) < 1e-12) continue;
      const rx = c.x - a.x;
      const ry = c.y - a.y;
      const t1 = (rx * dy2 - ry * dx2) / denom;
      const t2 = (rx * dy1 - ry * dx1) / denom;
      if (t1 > 1e-7 && t1 < 1 - 1e-7 && t2 > 1e-7 && t2 < 1 - 1e-7) {
        return false;
      }
    }
  }
  return true;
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
          if (!isSimplePolygon(vertices)) continue;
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

export interface EnclosedRegion {
  id: string;
  label: string;
  vertices: Array<{ x: number; y: number }>;
  area: number;
  centroid: { x: number; y: number };
}

interface PolylineSeg {
  polyIdx: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function sampleFunctionPolylines(
  fn: (x: number) => number,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  steps = 320
): Array<Array<{ x: number; y: number }>> {
  const runs: Array<Array<{ x: number; y: number }>> = [];
  const dx = (xMax - xMin) / steps;
  const ySpan = Math.max(1, yMax - yMin);
  const maxJump = ySpan * 4;
  let current: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= steps; i++) {
    const x = xMin + i * dx;
    const y = fn(x);
    if (!Number.isFinite(y) || Math.abs(y) > 1e6) {
      if (current.length >= 2) runs.push(current);
      current = [];
      continue;
    }
    if (current.length > 0) {
      const prev = current[current.length - 1];
      if (Math.abs(y - prev.y) > maxJump) {
        if (current.length >= 2) runs.push(current);
        current = [{ x, y }];
        continue;
      }
    }
    current.push({ x, y });
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}

function extractPlanarFaceAtPoint(
  clickPt: { x: number; y: number },
  polylines: Array<Array<{ x: number; y: number }>>,
  xSpan: number
): EnclosedRegion | null {
  const segs: PolylineSeg[] = [];
  for (let pIdx = 0; pIdx < polylines.length; pIdx++) {
    const pts = polylines[pIdx];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1e-12) continue;
      segs.push({
        polyIdx: pIdx,
        ax: a.x,
        ay: a.y,
        bx: b.x,
        by: b.y,
        minX: Math.min(a.x, b.x),
        maxX: Math.max(a.x, b.x),
        minY: Math.min(a.y, b.y),
        maxY: Math.max(a.y, b.y),
      });
    }
  }
  if (segs.length < 3) return null;

  const splits: number[][] = segs.map(() => [0, 1]);
  const epsT = 1e-9;

  for (let i = 0; i < segs.length; i++) {
    const s1 = segs[i];
    for (let j = i + 1; j < segs.length; j++) {
      const s2 = segs[j];
      if (s1.polyIdx === s2.polyIdx) continue;
      if (
        s1.maxX < s2.minX - 1e-9 ||
        s2.maxX < s1.minX - 1e-9 ||
        s1.maxY < s2.minY - 1e-9 ||
        s2.maxY < s1.minY - 1e-9
      ) {
        continue;
      }
      const dx1 = s1.bx - s1.ax;
      const dy1 = s1.by - s1.ay;
      const dx2 = s2.bx - s2.ax;
      const dy2 = s2.by - s2.ay;
      const denom = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(denom) < 1e-12) continue;
      const rx = s2.ax - s1.ax;
      const ry = s2.ay - s1.ay;
      const t1 = (rx * dy2 - ry * dx2) / denom;
      const t2 = (rx * dy1 - ry * dx1) / denom;
      if (t1 >= -epsT && t1 <= 1 + epsT && t2 >= -epsT && t2 <= 1 + epsT) {
        splits[i].push(Math.min(1, Math.max(0, t1)));
        splits[j].push(Math.min(1, Math.max(0, t2)));
      }
    }
  }

  const snapEps = Math.max(1e-7, xSpan * 1e-5);
  const vertMap = new Map<string, number>();
  const verts: Array<{ x: number; y: number }> = [];
  const getVertId = (x: number, y: number): number => {
    const key = `${Math.round(x / snapEps)},${Math.round(y / snapEps)}`;
    const existing = vertMap.get(key);
    if (existing !== undefined) return existing;
    const id = verts.length;
    verts.push({ x, y });
    vertMap.set(key, id);
    return id;
  };

  const adj = new Map<number, Set<number>>();
  const addEdge = (u: number, v: number) => {
    if (u === v) return;
    if (!adj.has(u)) adj.set(u, new Set());
    if (!adj.has(v)) adj.set(v, new Set());
    adj.get(u)!.add(v);
    adj.get(v)!.add(u);
  };

  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    const ts = splits[i].sort((a, b) => a - b);
    let prevId = getVertId(s.ax, s.ay);
    for (let k = 1; k < ts.length; k++) {
      if (ts[k] - ts[k - 1] < 1e-8) continue;
      const t = ts[k];
      const currId = getVertId(
        s.ax + t * (s.bx - s.ax),
        s.ay + t * (s.by - s.ay)
      );
      addEdge(prevId, currId);
      prevId = currId;
    }
  }

  // Prune degree <= 1 dangling tails iteratively
  const queue: number[] = [];
  for (const [v, nbrs] of adj.entries()) {
    if (nbrs.size <= 1) queue.push(v);
  }
  while (queue.length > 0) {
    const v = queue.pop()!;
    const nbrs = adj.get(v);
    if (!nbrs) continue;
    for (const u of nbrs) {
      const uNbrs = adj.get(u);
      if (uNbrs) {
        uNbrs.delete(v);
        if (uNbrs.size === 1) queue.push(u);
        if (uNbrs.size === 0) adj.delete(u);
      }
    }
    adj.delete(v);
  }

  if (adj.size < 3) return null;

  // Sort neighbors around each vertex by angle ascending
  const sortedNbrs = new Map<number, number[]>();
  for (const [v, nbrs] of adj.entries()) {
    const vx = verts[v].x;
    const vy = verts[v].y;
    const list = Array.from(nbrs).sort(
      (a, b) =>
        Math.atan2(verts[a].y - vy, verts[a].x - vx) -
        Math.atan2(verts[b].y - vy, verts[b].x - vx)
    );
    sortedNbrs.set(v, list);
  }

  const visitedHalf = new Set<string>();
  const faces: EnclosedRegion[] = [];

  for (const [u, nbrs] of sortedNbrs.entries()) {
    for (const v of nbrs) {
      const startKey = `${u}->${v}`;
      if (visitedHalf.has(startKey)) continue;

      const cycle: number[] = [];
      let currU = u;
      let currV = v;
      let steps = 0;
      const maxSteps = 4000;

      while (steps < maxSteps) {
        const edgeKey = `${currU}->${currV}`;
        if (visitedHalf.has(edgeKey)) break;
        visitedHalf.add(edgeKey);
        cycle.push(currU);

        const vNbrs = sortedNbrs.get(currV);
        if (!vNbrs || vNbrs.length === 0) break;
        const backIdx = vNbrs.indexOf(currU);
        if (backIdx === -1) break;
        // Next half-edge keeping interior on the left (CCW bounded face)
        const nextW = vNbrs[(backIdx - 1 + vNbrs.length) % vNbrs.length];
        currU = currV;
        currV = nextW;
        steps++;
        if (currU === u && currV === v) break;
      }

      if (currU !== u || currV !== v || cycle.length < 3) continue;

      const facePts = cycle.map((id) => verts[id]);
      let signedArea = 0;
      let cxSum = 0;
      let cySum = 0;
      for (let i = 0; i < facePts.length; i++) {
        const p1 = facePts[i];
        const p2 = facePts[(i + 1) % facePts.length];
        const cross = p1.x * p2.y - p2.x * p1.y;
        signedArea += cross;
        cxSum += (p1.x + p2.x) * cross;
        cySum += (p1.y + p2.y) * cross;
      }
      signedArea /= 2;
      if (signedArea <= 1e-6) continue;

      const cx = cxSum / (6 * signedArea);
      const cy = cySum / (6 * signedArea);
      const centroid =
        Number.isFinite(cx) &&
        Number.isFinite(cy) &&
        pointInPolygon({ x: cx, y: cy }, facePts)
          ? { x: cx, y: cy }
          : clickPt;

      faces.push({
        id: `region-${faces.length}`,
        label: "miền",
        vertices: facePts,
        area: signedArea,
        centroid,
      });
    }
  }

  const hits = faces.filter((f) => pointInPolygon(clickPt, f.vertices));
  if (hits.length === 0) return null;
  hits.sort((a, b) => a.area - b.area);
  return hits[0];
}

/**
 * Finds the smallest closed region enclosing `clickPt` formed by visible
 * function curves and user-drawn straight segments (with Ox fallback).
 */
export function findEnclosedRegionAtPoint(
  clickPt: { x: number; y: number },
  functions: Array<(x: number) => number>,
  points: NamedPoint[],
  shapes: GeometryShape[],
  view: { xMin: number; xMax: number; yMin: number; yMax: number }
): EnclosedRegion | null {
  const polylines: Array<Array<{ x: number; y: number }>> = [];
  const ptMap = new Map(points.map((p) => [p.id, p]));

  for (const sh of shapes) {
    if (sh.kind !== "segment" || !sh.pointBId) continue;
    const a = ptMap.get(sh.pointAId);
    const b = ptMap.get(sh.pointBId);
    if (!a || !b || a.id === b.id) continue;
    polylines.push([
      { x: a.x, y: a.y },
      { x: b.x, y: b.y },
    ]);
  }

  for (const fn of functions) {
    const runs = sampleFunctionPolylines(fn, view.xMin, view.xMax, view.yMin, view.yMax);
    polylines.push(...runs);
  }

  const xSpan = Math.max(1, view.xMax - view.xMin);
  const direct = extractPlanarFaceAtPoint(clickPt, polylines, xSpan);
  if (direct) return direct;

  // Fallback: include Ox (y = 0) as boundary if no curve-curve/segment region matched
  if (functions.length > 0 && view.yMin <= 0 && view.yMax >= 0) {
    const withOx = [
      ...polylines,
      [
        { x: view.xMin, y: 0 },
        { x: view.xMax, y: 0 },
      ],
    ];
    return extractPlanarFaceAtPoint(clickPt, withOx, xSpan);
  }

  return null;
}
