import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { App } from "./App";
import { getContextualConversions } from "./lib/engineeringPresets";
import { qalcToLatex } from "./lib/mathToLatex";
import { countUnclosedParens, tokenizeExpression } from "./lib/syntaxHighlight";
import { matchCatalogPrefix } from "./lib/qalcCatalog";
import {
  determinantMatrix,
  eigenvalues2x2,
  inverseMatrix,
  multiplyMatrices,
  rrefMatrix,
  solveMatrixSystem,
} from "./lib/matrixAlgebra";
import {
  compileMathFn,
  distanceBetween,
  findClosedPolygons,
  findExtremaAndZeros,
  findIntersections,
  lineThroughPoints,
  niceGridStep,
  numericalDerivative,
  pointInPolygon,
  polygonArea,
} from "./lib/plotterMath";
import * as engine from "./lib/engine";

vi.mock("./lib/engine", () => ({
  isTauriRuntime: () => false,
  checkEngineStatus: vi.fn().mockResolvedValue({
    available: true,
    version: "5.13.0",
    path: "C:\\Program Files\\Qalculate\\qalc.exe",
    error: null,
  }),
  evaluateExpression: vi.fn().mockResolvedValue({
    ok: true,
    formatted: "255",
    exact: null,
    approx: null,
    baseReads: {
      dec: "255",
      hex: "0xFF",
      bin: "0b11111111",
      oct: "0o377",
    },
    warnings: [],
    error: null,
    durationMs: 12,
  }),
}));

describe("Qalc Studio Smoke Tests", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders domain tabs and evaluates expression", async () => {
    render(<App />);

    expect(screen.getByText("Khoa học")).toBeInTheDocument();
    expect(screen.getByText("SW / HW")).toBeInTheDocument();
    expect(screen.getByText("Cơ khí / Vật lý")).toBeInTheDocument();

    const input = screen.getByLabelText("Mathematical expression");
    fireEvent.change(input, { target: { value: "0xFF" } });
    fireEvent.keyDown(input, { key: "Enter" });

    await waitFor(() => {
      expect(engine.evaluateExpression).toHaveBeenCalled();
      expect(screen.getAllByText(/255/).length).toBeGreaterThan(0);
      expect(screen.getAllByText("0xFF").length).toBeGreaterThan(0);
      expect(screen.getByText("0b11111111")).toBeInTheDocument();
    });
  });

  it("toggles language between VI and EN", async () => {
    render(<App />);
    const langBtn = screen.getByTitle("VI / EN");
    fireEvent.click(langBtn);
    await waitFor(() => {
      expect(screen.getByText("Scientific")).toBeInTheDocument();
      expect(screen.getByText("Mech / Physics")).toBeInTheDocument();
    });
  });

  it("returns contextual conversions for engineering units", () => {
    const pressure = getContextualConversions("14503.77 psi");
    expect(pressure.map((p) => p.targetUnit)).toContain("MPa");

    const data = getContextualConversions("512 MiB");
    expect(data.map((d) => d.targetUnit)).toContain("GiB");
  });

  it("converts Qalculate syntax to LaTeX and highlights tokens", () => {
    expect(qalcToLatex("sqrt(32)")).toBe("\\sqrt{32}");
    expect(qalcToLatex("3 / 4")).toBe("\\frac{3}{4}");

    const tokens = tokenizeExpression("sin(pi) + 2");
    expect(tokens.some((t) => t.kind === "function" && t.text === "sin")).toBe(true);
    expect(tokens.some((t) => t.kind === "constant" && t.text === "pi")).toBe(true);
    expect(countUnclosedParens("sin(30")).toBe(1);

    const ac = matchCatalogPrefix("sq", 2);
    expect(ac.matches.map((m) => m.label)).toContain("sqrt(");
  });

  it("switches to Bit / Float, Graph, and Matrix tabs", () => {
    render(<App />);
    fireEvent.click(screen.getByText("Bit / Float"));
    expect(screen.getByText("IEEE-754 F32")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Đồ thị"));
    expect(screen.getByText("Hàm số & Hình học")).toBeInTheDocument();
    const canvas = document.querySelector("canvas")!;
    fireEvent.contextMenu(canvas, { clientX: 100, clientY: 100 });
    expect(screen.getByText("Đặt điểm tại đây")).toBeInTheDocument();
    expect(screen.getByText("Sao chép tọa độ (x, y)")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Hệ PT / Ma trận"));
    expect(screen.getByText("A (2×2)")).toBeInTheDocument();
  });

  it("computes matrix algebra and plotter extrema accurately", () => {
    const a = [
      [2, 1],
      [1, 3],
    ];
    const b = [[5], [10]];
    expect(determinantMatrix(a)).toBeCloseTo(5);
    const inv = inverseMatrix(a)!;
    expect(multiplyMatrices(a, inv)![0][0]).toBeCloseTo(1);
    const sol = solveMatrixSystem(a, b)!;
    expect(sol[0][0]).toBeCloseTo(1);
    expect(sol[1][0]).toBeCloseTo(3);
    expect(rrefMatrix(a).rank).toBe(2);
    expect(eigenvalues2x2(a)).toContain("λ₁");

    const fn = compileMathFn("x^2 - 4", "rad")!;
    const pts = findExtremaAndZeros(fn, -3, 3);
    expect(pts.some((p) => p.kind === "min" && Math.abs(p.x) < 0.05)).toBe(true);
    expect(pts.filter((p) => p.kind === "zero").length).toBe(2);
    expect(niceGridStep(16, 8)).toBe(2);

    const f1 = compileMathFn("x^2", "rad")!;
    const f2 = compileMathFn("4", "rad")!;
    const inter = findIntersections(f1, f2, -3, 3);
    expect(inter.length).toBe(2);
    expect(Math.abs(inter[0].x)).toBeCloseTo(2, 1);

    expect(distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 })).toBeCloseTo(5);
    const line = lineThroughPoints({ x: 0, y: 1 }, { x: 2, y: 5 });
    expect(line.m).toBeCloseTo(2);
    expect(line.c).toBeCloseTo(1);
    expect(numericalDerivative((x) => x * x, 3)).toBeCloseTo(6, 3);

    const ptsPoly = [
      { id: "1", name: "A", x: 0, y: 0, color: "#fff" },
      { id: "2", name: "B", x: 4, y: 0, color: "#fff" },
      { id: "3", name: "C", x: 0, y: 3, color: "#fff" },
    ];
    const segs = [
      { id: "s1", kind: "segment" as const, pointAId: "1", pointBId: "2", color: "#fff" },
      { id: "s2", kind: "segment" as const, pointAId: "2", pointBId: "3", color: "#fff" },
      { id: "s3", kind: "segment" as const, pointAId: "3", pointBId: "1", color: "#fff" },
    ];
    const polys = findClosedPolygons(ptsPoly, segs);
    expect(polys.length).toBe(1);
    expect(polys[0].area).toBeCloseTo(6);
    expect(polygonArea(ptsPoly)).toBeCloseTo(6);
    expect(pointInPolygon({ x: 1, y: 1 }, ptsPoly)).toBe(true);
    expect(pointInPolygon({ x: 5, y: 5 }, ptsPoly)).toBe(false);
  });

  it("saves result as a custom-named variable via STO chip", async () => {
    render(<App />);
    const input = screen.getByLabelText("Mathematical expression");
    expect(input).not.toHaveAttribute("placeholder", "0");

    fireEvent.change(input, { target: { value: "0xFF" } });
    fireEvent.keyDown(input, { key: "Enter" });

    const stoBtn = await screen.findByText("STO");
    fireEvent.click(stoBtn);

    const nameInput = screen.getByPlaceholderText("Tên biến (vd: x1)");
    fireEvent.change(nameInput, { target: { value: "my_hex" } });
    fireEvent.submit(nameInput.closest("form")!);

    expect(await screen.findByText("my_hex")).toBeInTheDocument();
  });

  it("opens Settings and applies Paper Vintage theme & Classical Math font", () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText("Settings"));
    fireEvent.click(screen.getByText("Paper Vintage"));
    expect(document.documentElement.getAttribute("data-theme")).toBe("vintage");

    fireEvent.click(screen.getByText("LaTeX / KaTeX"));
    expect(document.documentElement.getAttribute("data-font")).toBe("classical");
  });
});
