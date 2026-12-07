# Qalc Studio

A fast, modern desktop engineering calculator powered by [Qalculate!](https://qalculate.github.io/) (`qalc`) and built with **Tauri v2**, **React**, **TypeScript**, **Vite**, and **Tailwind CSS v4**.

## Features

- **Natural Textbook Display**: Syntax-highlighted input, live 2D KaTeX math preview and results, ghost closing parentheses, and prefix autocomplete.
- **Exact & Symbolic Engine**: Powered by `qalc.exe` (`libqalculate`) with `Auto` / `Exact` / `Approx` modes, fraction/scientific conversions, and persistent user variables (`STO`).
- **Engineering & CS Workspaces**:
  - **Scientific**: 32 direct 1-click functions + balanced numpad.
  - **SW / HW & Mech / Physics**: Quick domain presets and contextual unit conversions.
  - **Bit / Float**: Interactive 32-bit register & IEEE-754 F32 bit inspector.
  - **Eq / Matrix**: Multi-matrix (`A`, `B`, `C`, `1×1` to `6×6`) linear algebra solver.
- **Interactive Cartesian Graph**:
  - Side-by-side or detachable graph window with custom curve colors, extrema, zeros, and intersections.
  - Named points with drag-to-slide along curves, `Connect` (`Nối điểm`) & `Shift+Drag` segment drawing, and closed-polygon area calculation.
  - Independent X/Y axis drag & `Shift/Alt + Wheel` scaling.
- **Themes & Bilingual UI**: Dark, Light, and Paper Vintage themes, System/Classical KaTeX fonts, English & Vietnamese UI, Always-on-Top pin, and `Ctrl+Alt+Q` global toggle.

## Requirements

- Windows 10/11 (WebView2)
- [Qalculate!](https://qalculate.github.io/downloads.html) (`qalc.exe` installed via `winget install Qalculate.Qalculate` or added to `PATH`)

## Development

```bash
npm install
npm run tauri dev
```

## Build Release

```bash
npm run tauri build
```
