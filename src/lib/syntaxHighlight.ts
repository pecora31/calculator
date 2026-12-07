import { QALC_CONSTANTS, QALC_FUNCTIONS, QALC_UNITS } from "./qalcCatalog";

export type TokenKind =
  | "number"
  | "operator"
  | "function"
  | "constant"
  | "unit"
  | "paren"
  | "text";

export interface MathToken {
  text: string;
  kind: TokenKind;
}

const FUNC_SET = new Set(QALC_FUNCTIONS.map((f) => f.label.replace(/\($/, "").toLowerCase()));
const CONST_SET = new Set(QALC_CONSTANTS.map((c) => c.label.toLowerCase()));
const UNIT_SET = new Set(QALC_UNITS.map((u) => u.label.toLowerCase()));

const TOKEN_REGEX =
  /(0x[0-9a-fA-F]+|0b[01]+|0o[0-7]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|[a-zA-Z_][a-zA-Z0-9_]*|[()[\]]|[+\-*/^&|<>!~=%:;]+|\s+|.)/g;

export function tokenizeExpression(expr: string): MathToken[] {
  if (!expr) return [];
  const matches = expr.match(TOKEN_REGEX) ?? [];
  return matches.map((part, idx) => {
    if (/^(0x[0-9a-fA-F]+|0b[01]+|0o[0-7]+|\d)/.test(part)) {
      return { text: part, kind: "number" };
    }
    if (/^[()[\]]$/.test(part)) {
      return { text: part, kind: "paren" };
    }
    if (/^[+\-*/^&|<>!~=%:;]+$/.test(part)) {
      return { text: part, kind: "operator" };
    }
    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(part)) {
      const lower = part.toLowerCase();
      const next = matches[idx + 1] ?? "";
      if (next.startsWith("(") || FUNC_SET.has(lower)) {
        return { text: part, kind: "function" };
      }
      if (CONST_SET.has(lower)) {
        return { text: part, kind: "constant" };
      }
      if (UNIT_SET.has(lower) || lower === "to" || lower === "mod" || lower === "xor") {
        return { text: part, kind: "unit" };
      }
    }
    return { text: part, kind: "text" };
  });
}

export function countUnclosedParens(expr: string): number {
  let balance = 0;
  for (const ch of expr) {
    if (ch === "(") balance++;
    else if (ch === ")" && balance > 0) balance--;
  }
  return balance;
}
