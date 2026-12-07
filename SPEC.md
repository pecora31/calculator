# Qalc Studio — 1-Page Engineering Spec

## 1. Overview & Target Users
**Qalc Studio** is a modern desktop engineering calculator powered by **Qalculate! (`qalc`)** and built with **Tauri v2 + Rust + React + TypeScript + Vite + Tailwind CSS v4**, following the **Clean Dual-Theme Utility** design system.
Designed for **Software, Hardware, and Mechanical Engineers** who need exact symbolic math, unit-aware physics/mechanical calculations, programmer base/bitwise operations, and instant calculation history.

## 2. Target UI Style (`Clean Dual-Theme Utility`)
- **Typography:** `'Google Sans'` (`400`, `500`, `700`) with system sans fallback; monospace (`'JetBrains Mono'`, `'Cascadia Code'`, `Consolas`, monospace) for expressions and numeric/hex/bin readouts.
- **Color Tokens (`data-theme="dark"` / `data-theme="light"`):**
  - **Dark:** Base `#101010`, Surface `#1C1C1C`, Input `#161616`, Border `#2C2C2C`, Text `#F5F5F5` / `#AFAFAF`, Primary `#F5F5F5` on `#101010`, Hover `#262626`, Semantic `#10B981` / `#F59E0B` / `#EF4444`.
  - **Light:** Base `#E4E7EB`, Surface `#F3F4F6`, Input `#FFFFFF`, Border `#CBD2D9`, Text `#111827` / `#374151`, Primary `#18191C` on `#FFFFFF`, Hover `#D8DCE1`, Semantic `#059669` / `#D97706` / `#DC2626`.
- **Desktop Ergonomics:** `.preload` anti-flash guard on initial render, `user-select: none` on non-text UI controls, `color-scheme` synchronized with theme.

## 3. MVP Scope
1. **Calculate-as-you-type Expression Bar:**
   - Debounced live evaluation (`120ms`), `Enter` to commit to history, `↑`/`↓` expression recall, `Esc` to clear.
   - Angle unit selector (`RAD` / `DEG` / `GRAD`), Precision/Exact mode (`Auto` / `Exact` / `Approx`).
2. **Multi-Format Result Inspector:**
   - Primary result display with exact & approximate forms and one-click copy.
   - **Software/Hardware Base Strip:** Simultaneous `DEC`, `HEX`, `BIN`, `OCT` readouts when the result is an integer.
   - **Contextual Engineering Quick-Convert:** One-click unit conversion chips (e.g. `mm ↔ in`, `MPa ↔ psi`, `kW ↔ hp`, `rad ↔ deg`, `KiB ↔ MiB`).
3. **Domain Engineering Keypads & Snippets (3 Tabs):**
   - **Scientific:** Trig, log/ln, powers, roots, factorial, `π`, `e`, `i`, calculus (`diff()`, `integrate()`, `solve()`).
   - **Software / Hardware:** `0x` / `0b` / `0o`, bitwise (`&`, `|`, `^`, `~`, `<<`, `>>`), `mod`, data units (`B`, `KiB`, `MiB`, `GiB`).
   - **Mechanical / Physics:** Force/Pressure/Energy/Power/Torque/Temp units (`N`, `Pa`, `MPa`, `J`, `W`, `N*m`, `rpm`, `degC`, `K`), CODATA constants (`c`, `g_0`, `k_B`, `N_A`, `R`).
4. **Searchable History & Pinned Calculations:**
   - Persistent history (search, pin/favorite, click to reuse expression or copy result, clear unpinned).
5. **i18n Support:** Vietnamese (`vi`) and English (`en`) UI toggle.

## 4. Explicit Non-Goals (MVP)
- No embedded Gnuplot graph rendering in v1.
- No custom Rust-to-C++ FFI bindings to `libqalculate` (use `qalc` CLI process for stability and clean packaging).
- No cloud account sync or multi-device backend.

## 5. Data & IPC Contracts (Tauri v2)
- `check_engine_status() -> EngineStatus`
  - `{ available: boolean, version: string | null, path: string | null, error: string | null }`
- `evaluate_expression(req: EvalRequest) -> EvalResponse`
  - `EvalRequest`: `{ expression: string, angleUnit: 'rad' | 'deg' | 'grad', exactMode: 'auto' | 'exact' | 'approx' }`
  - `EvalResponse`: `{ ok: boolean, formatted: string, exact: string | null, approx: string | null, baseReads: { dec: string, hex: string, bin: string, oct: string } | null, warnings: string[], error: string | null, durationMs: number }`

## 6. Verification & Safety Net
- `tsc --noEmit` (TypeScript typecheck)
- `oxlint` (linting)
- `vitest` (unit & component smoke tests)
- `cargo check` / `cargo test` (Rust backend compilation & tests)
