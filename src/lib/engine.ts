import { invoke } from "@tauri-apps/api/core";
import type { EngineStatus, EvalRequest, EvalResponse } from "../types/calculator";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function checkEngineStatus(): Promise<EngineStatus> {
  if (!isTauriRuntime()) {
    return {
      available: false,
      version: null,
      path: null,
      error: "Running outside Tauri desktop runtime",
    };
  }
  return invoke<EngineStatus>("check_engine_status");
}

export async function evaluateExpression(req: EvalRequest): Promise<EvalResponse> {
  if (!isTauriRuntime()) {
    return {
      ok: false,
      formatted: "",
      exact: null,
      approx: null,
      baseReads: null,
      warnings: [],
      error: "Tauri backend is required to run qalc.",
      durationMs: 0,
    };
  }
  return invoke<EvalResponse>("evaluate_expression", { req });
}
