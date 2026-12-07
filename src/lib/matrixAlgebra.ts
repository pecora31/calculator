export type Matrix = number[][];

export function resizeMatrix(m: Matrix, rows: number, cols: number): Matrix {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (m[r]?.[c] !== undefined ? m[r][c] : 0))
  );
}

export function transposeMatrix(m: Matrix): Matrix {
  const rows = m.length;
  const cols = m[0]?.length ?? 0;
  return Array.from({ length: cols }, (_, c) =>
    Array.from({ length: rows }, (_, r) => m[r][c])
  );
}

export function addMatrices(a: Matrix, b: Matrix, sign: 1 | -1): Matrix | null {
  if (a.length !== b.length || (a[0]?.length ?? 0) !== (b[0]?.length ?? 0)) {
    return null;
  }
  return a.map((row, r) => row.map((v, c) => v + sign * b[r][c]));
}

export function multiplyMatrices(a: Matrix, b: Matrix): Matrix | null {
  const rowsA = a.length;
  const colsA = a[0]?.length ?? 0;
  const rowsB = b.length;
  const colsB = b[0]?.length ?? 0;
  if (colsA !== rowsB) return null;

  return Array.from({ length: rowsA }, (_, r) =>
    Array.from({ length: colsB }, (_, c) => {
      let sum = 0;
      for (let k = 0; k < colsA; k++) sum += a[r][k] * b[k][c];
      return sum;
    })
  );
}

export function rrefMatrix(m: Matrix): { rref: Matrix; rank: number } {
  const rows = m.length;
  const cols = m[0]?.length ?? 0;
  const res = m.map((r) => [...r]);
  let lead = 0;
  let rank = 0;

  for (let r = 0; r < rows; r++) {
    if (lead >= cols) break;
    let i = r;
    while (Math.abs(res[i][lead]) < 1e-10) {
      i++;
      if (i === rows) {
        i = r;
        lead++;
        if (lead === cols) return { rref: res, rank };
      }
    }
    [res[i], res[r]] = [res[r], res[i]];
    const lv = res[r][lead];
    for (let j = 0; j < cols; j++) res[r][j] /= lv;
    for (let k = 0; k < rows; k++) {
      if (k === r) continue;
      const factor = res[k][lead];
      for (let j = 0; j < cols; j++) res[k][j] -= factor * res[r][j];
    }
    rank++;
    lead++;
  }

  // Clean tiny floating-point noise
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.abs(res[r][c]) < 1e-10) res[r][c] = 0;
    }
  }
  return { rref: res, rank };
}

export function determinantMatrix(m: Matrix): number | null {
  const n = m.length;
  if (n === 0 || n !== (m[0]?.length ?? 0)) return null;
  const a = m.map((r) => [...r]);
  let det = 1;

  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
    }
    if (Math.abs(a[pivot][col]) < 1e-11) return 0;
    if (pivot !== col) {
      [a[col], a[pivot]] = [a[pivot], a[col]];
      det = -det;
    }
    det *= a[col][col];
    for (let r = col + 1; r < n; r++) {
      const factor = a[r][col] / a[col][col];
      for (let c = col; c < n; c++) a[r][c] -= factor * a[col][c];
    }
  }
  return det;
}

export function inverseMatrix(m: Matrix): Matrix | null {
  const n = m.length;
  if (n === 0 || n !== (m[0]?.length ?? 0)) return null;
  const aug = m.map((row, r) => [
    ...row,
    ...Array.from({ length: n }, (_, c) => (r === c ? 1 : 0)),
  ]);
  const { rref, rank } = rrefMatrix(aug);
  if (rank < n) return null;
  // Verify left half is identity
  for (let i = 0; i < n; i++) {
    if (Math.abs(rref[i][i] - 1) > 1e-8) return null;
  }
  return rref.map((row) => row.slice(n));
}

export function solveMatrixSystem(a: Matrix, b: Matrix): Matrix | null {
  const rowsA = a.length;
  const colsA = a[0]?.length ?? 0;
  if (rowsA !== colsA || rowsA !== b.length) return null;
  const inv = inverseMatrix(a);
  if (!inv) return null;
  return multiplyMatrices(inv, b);
}

export function traceMatrix(m: Matrix): number | null {
  const n = m.length;
  if (n === 0 || n !== (m[0]?.length ?? 0)) return null;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += m[i][i];
  return sum;
}

export function frobeniusNorm(m: Matrix): number {
  let sum = 0;
  for (const row of m) {
    for (const v of row) sum += v * v;
  }
  return Math.sqrt(sum);
}

export function eigenvalues2x2(m: Matrix): string | null {
  if (m.length !== 2 || (m[0]?.length ?? 0) !== 2) return null;
  const tr = m[0][0] + m[1][1];
  const det = m[0][0] * m[1][1] - m[0][1] * m[1][0];
  const disc = tr * tr - 4 * det;
  if (disc >= 0) {
    const s = Math.sqrt(disc);
    const l1 = Number(((tr + s) / 2).toFixed(5));
    const l2 = Number(((tr - s) / 2).toFixed(5));
    return `λ₁ = ${l1}, λ₂ = ${l2}`;
  }
  const re = Number((tr / 2).toFixed(5));
  const im = Number((Math.sqrt(-disc) / 2).toFixed(5));
  return `λ = ${re} ± ${im}i`;
}
