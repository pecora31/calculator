export type ThemeMode = "system" | "dark" | "light" | "vintage";
export type ResolvedTheme = "dark" | "light" | "vintage";
export type FontStyle = "modern" | "classical";
export type AngleUnit = "rad" | "deg" | "grad";
export type ExactMode = "auto" | "exact" | "approx";
export type Locale = "vi" | "en";
export type KeypadTab =
  | "fx580"
  | "programmer"
  | "mechanical"
  | "bits"
  | "matrix";

export interface VariableDef {
  name: string;
  value: string;
}

export interface EngineStatus {
  available: boolean;
  version: string | null;
  path: string | null;
  error: string | null;
}

export interface EvalRequest {
  expression: string;
  angleUnit: AngleUnit;
  exactMode: ExactMode;
  variables?: VariableDef[];
}

export interface BaseReads {
  dec: string;
  hex: string;
  bin: string;
  oct: string;
}

export interface EvalResponse {
  ok: boolean;
  formatted: string;
  exact: string | null;
  approx: string | null;
  baseReads: BaseReads | null;
  warnings: string[];
  error: string | null;
  durationMs: number;
}

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  exact: string | null;
  angleUnit: AngleUnit;
  pinned: boolean;
  timestamp: number;
}
