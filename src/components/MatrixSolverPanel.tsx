import { memo, useState } from "react";
import type { Locale } from "../types/calculator";
import { SelectMenu } from "./SelectMenu";
import {
  addMatrices,
  determinantMatrix,
  eigenvalues2x2,
  frobeniusNorm,
  inverseMatrix,
  multiplyMatrices,
  resizeMatrix,
  rrefMatrix,
  solveMatrixSystem,
  traceMatrix,
  transposeMatrix,
  type Matrix,
} from "../lib/matrixAlgebra";

interface MatrixSolverPanelProps {
  locale: Locale;
}

type MatName = "A" | "B" | "C";

interface MatResult {
  title: string;
  scalar?: string;
  matrix?: Matrix;
  error?: string;
}

export const MatrixSolverPanel = memo(function MatrixSolverPanel({
  locale,
}: MatrixSolverPanelProps) {
  const [activeMat, setActiveMat] = useState<MatName>("A");
  const [matrices, setMatrices] = useState<Record<MatName, Matrix>>({
    A: [
      [2, 1],
      [1, 3],
    ],
    B: [
      [5],
      [10],
    ],
    C: [
      [1, 0],
      [0, 1],
    ],
  });
  const [result, setResult] = useState<MatResult | null>(null);

  const cur = matrices[activeMat];
  const rows = cur.length;
  const cols = cur[0]?.length ?? 1;

  const setDims = (newR: number, newC: number) => {
    const r = Math.max(1, Math.min(6, newR));
    const c = Math.max(1, Math.min(6, newC));
    setMatrices((prev) => ({
      ...prev,
      [activeMat]: resizeMatrix(prev[activeMat], r, c),
    }));
  };

  const updateCell = (r: number, c: number, val: number) => {
    setMatrices((prev) => ({
      ...prev,
      [activeMat]: prev[activeMat].map((row, ri) =>
        ri === r ? row.map((v, ci) => (ci === c ? val : v)) : row
      ),
    }));
  };

  const runOp = (op: string) => {
    const A = matrices.A;
    const B = matrices.B;
    const M = matrices[activeMat];

    if (op === "det") {
      const d = determinantMatrix(M);
      setResult(
        d !== null
          ? { title: `det(${activeMat})`, scalar: String(Number(d.toFixed(6))) }
          : { title: `det(${activeMat})`, error: locale === "vi" ? "Cần ma trận vuông" : "Requires square matrix" }
      );
    } else if (op === "rank") {
      const { rank } = rrefMatrix(M);
      setResult({ title: `rank(${activeMat})`, scalar: String(rank) });
    } else if (op === "trace") {
      const tr = traceMatrix(M);
      setResult(
        tr !== null
          ? { title: `tr(${activeMat})`, scalar: String(Number(tr.toFixed(6))) }
          : { title: `tr(${activeMat})`, error: locale === "vi" ? "Cần ma trận vuông" : "Requires square matrix" }
      );
    } else if (op === "norm") {
      setResult({
        title: `||${activeMat}||_F`,
        scalar: String(Number(frobeniusNorm(M).toFixed(6))),
      });
    } else if (op === "eigen") {
      const eig = eigenvalues2x2(M);
      setResult(
        eig
          ? { title: `Eigen(${activeMat})`, scalar: eig }
          : { title: `Eigen(${activeMat})`, error: locale === "vi" ? "Hỗ trợ ma trận 2×2" : "Supports 2×2 matrix" }
      );
    } else if (op === "trans") {
      setResult({ title: `${activeMat}ᵀ`, matrix: transposeMatrix(M) });
    } else if (op === "rref") {
      const { rref, rank } = rrefMatrix(M);
      setResult({
        title: `RREF(${activeMat}) • rank=${rank}`,
        matrix: rref,
      });
    } else if (op === "inv") {
      const inv = inverseMatrix(M);
      setResult(
        inv
          ? { title: `${activeMat}⁻¹`, matrix: inv }
          : { title: `${activeMat}⁻¹`, error: locale === "vi" ? "Ma trận không khả nghịch" : "Matrix is singular" }
      );
    } else if (op === "A+B") {
      const res = addMatrices(A, B, 1);
      setResult(
        res
          ? { title: "A + B", matrix: res }
          : { title: "A + B", error: locale === "vi" ? "A và B phải cùng kích cỡ" : "Dimension mismatch" }
      );
    } else if (op === "A-B") {
      const res = addMatrices(A, B, -1);
      setResult(
        res
          ? { title: "A − B", matrix: res }
          : { title: "A − B", error: locale === "vi" ? "A và B phải cùng kích cỡ" : "Dimension mismatch" }
      );
    } else if (op === "A*B") {
      const res = multiplyMatrices(A, B);
      setResult(
        res
          ? { title: "A × B", matrix: res }
          : { title: "A × B", error: locale === "vi" ? "Số cột A phải bằng số dòng B" : "cols(A) != rows(B)" }
      );
    } else if (op === "solve") {
      const res = solveMatrixSystem(A, B);
      setResult(
        res
          ? { title: "X = A⁻¹B", matrix: res }
          : { title: "A·X = B", error: locale === "vi" ? "A phải vuông khả nghịch và rows(A)=rows(B)" : "Cannot solve A·X = B" }
      );
    }
  };

  return (
    <div className="ui-control flex flex-col flex-1 min-h-0 gap-2 overflow-y-auto scroller pr-0.5">
      {/* Matrix Selector (A, B, C) & Free Dimensions (1..6 x 1..6) */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1">
          {(["A", "B", "C"] as MatName[]).map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => setActiveMat(name)}
              className="rounded-md px-2.5 py-1 text-xs font-mono-num font-bold cursor-pointer"
              style={{
                backgroundColor:
                  activeMat === name ? "var(--primary-bg)" : "var(--bg-surface)",
                color:
                  activeMat === name ? "var(--primary-text)" : "var(--text-muted)",
              }}
            >
              {name} ({matrices[name].length}×{matrices[name][0]?.length ?? 1})
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 text-xs font-mono-num">
          <SelectMenu
            value={String(rows)}
            options={[1, 2, 3, 4, 5, 6].map((n) => ({
              value: String(n),
              label: String(n),
            }))}
            onChange={(val) => setDims(Number(val), cols)}
            ariaLabel="Matrix rows"
          />
          <span style={{ color: "var(--text-muted)" }}>×</span>
          <SelectMenu
            value={String(cols)}
            options={[1, 2, 3, 4, 5, 6].map((n) => ({
              value: String(n),
              label: String(n),
            }))}
            onChange={(val) => setDims(rows, Number(val))}
            ariaLabel="Matrix columns"
          />
        </div>
      </div>

      {/* Editable Matrix Grid */}
      <div
        className="rounded-lg p-2 space-y-1 shrink-0 overflow-x-auto"
        style={{ backgroundColor: "var(--bg-surface)" }}
      >
        {cur.map((row, r) => (
          <div key={r} className="flex items-center gap-1">
            {row.map((val, c) => (
              <input
                key={c}
                type="number"
                step="any"
                value={val}
                onChange={(e) => updateCell(r, c, Number(e.target.value) || 0)}
                className="font-mono-num flex-1 min-w-[42px] rounded px-1.5 py-1 text-center text-xs outline-none"
                style={{
                  backgroundColor: "var(--bg-input)",
                  color: "var(--text-main)",
                }}
              />
            ))}
          </div>
        ))}
      </div>

      {/* Linear Algebra Operations */}
      <div className="flex flex-wrap gap-1 shrink-0">
        {[
          ["det", `det(${activeMat})`],
          ["rank", `rank(${activeMat})`],
          ["trace", `tr(${activeMat})`],
          ["norm", `||${activeMat}||`],
          ["trans", `${activeMat}ᵀ`],
          ["inv", `${activeMat}⁻¹`],
          ["rref", `RREF`],
          ["eigen", `Eigen 2×2`],
          ["A+B", "A + B"],
          ["A-B", "A − B"],
          ["A*B", "A × B"],
          ["solve", "A·X = B"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => runOp(id)}
            className="rounded-md px-2 py-1 text-[11px] font-mono-num font-semibold cursor-pointer hover:brightness-110"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-main)",
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Result Display */}
      {result && (
        <div
          className="rounded-lg p-2.5 space-y-1.5"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-num text-xs font-bold" style={{ color: "var(--text-muted)" }}>
              {result.title}
            </span>
            {result.matrix && (
              <div className="flex items-center gap-1">
                {(["A", "B", "C"] as MatName[]).map((target) => (
                  <button
                    key={target}
                    type="button"
                    onClick={() =>
                      setMatrices((prev) => ({
                        ...prev,
                        [target]: result.matrix!,
                      }))
                    }
                    className="rounded px-1.5 py-0.5 text-[10px] font-mono-num font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-input)",
                      color: "var(--text-muted)",
                    }}
                  >
                    → {target}
                  </button>
                ))}
              </div>
            )}
          </div>

          {result.error ? (
            <div className="text-xs font-medium" style={{ color: "var(--status-bad)" }}>
              {result.error}
            </div>
          ) : result.scalar !== undefined ? (
            <div className="font-mono-num text-base font-bold" style={{ color: "var(--status-good)" }}>
              {result.scalar}
            </div>
          ) : result.matrix ? (
            <div className="overflow-x-auto">
              <table className="font-mono-num text-xs border-separate border-spacing-1">
                <tbody>
                  {result.matrix.map((row, r) => (
                    <tr key={r}>
                      {row.map((v, c) => (
                        <td
                          key={c}
                          className="rounded px-2 py-1 text-center min-w-[44px]"
                          style={{
                            backgroundColor: "var(--bg-input)",
                            color: "var(--text-main)",
                          }}
                        >
                          {Number(v.toFixed(4))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
});
