export interface CatalogEntry {
  label: string;
  insert: string;
  category: "fn" | "const" | "unit";
  detail: string;
  cursorOffset?: number;
}

export const QALC_FUNCTIONS: CatalogEntry[] = [
  { label: "sqrt(", insert: "sqrt(", category: "fn", detail: "Square root" },
  { label: "cbrt(", insert: "cbrt(", category: "fn", detail: "Cube root" },
  { label: "root(", insert: "root(; )", category: "fn", detail: "Nth root", cursorOffset: 5 },
  { label: "sin(", insert: "sin(", category: "fn", detail: "Sine" },
  { label: "cos(", insert: "cos(", category: "fn", detail: "Cosine" },
  { label: "tan(", insert: "tan(", category: "fn", detail: "Tangent" },
  { label: "asin(", insert: "asin(", category: "fn", detail: "Arcsine" },
  { label: "acos(", insert: "acos(", category: "fn", detail: "Arccosine" },
  { label: "atan(", insert: "atan(", category: "fn", detail: "Arctangent" },
  { label: "sinh(", insert: "sinh(", category: "fn", detail: "Hyperbolic sine" },
  { label: "cosh(", insert: "cosh(", category: "fn", detail: "Hyperbolic cosine" },
  { label: "ln(", insert: "ln(", category: "fn", detail: "Natural log" },
  { label: "log10(", insert: "log10(", category: "fn", detail: "Base-10 log" },
  { label: "log2(", insert: "log2(", category: "fn", detail: "Base-2 log" },
  { label: "log(", insert: "log(; )", category: "fn", detail: "Logarithm base b", cursorOffset: 4 },
  { label: "exp(", insert: "exp(", category: "fn", detail: "e^x" },
  { label: "abs(", insert: "abs(", category: "fn", detail: "Absolute value" },
  { label: "round(", insert: "round(", category: "fn", detail: "Round nearest" },
  { label: "floor(", insert: "floor(", category: "fn", detail: "Floor" },
  { label: "ceil(", insert: "ceil(", category: "fn", detail: "Ceiling" },
  { label: "gcd(", insert: "gcd(; )", category: "fn", detail: "Greatest common divisor", cursorOffset: 4 },
  { label: "lcm(", insert: "lcm(; )", category: "fn", detail: "Least common multiple", cursorOffset: 4 },
  { label: "diff(", insert: "diff(; x)", category: "fn", detail: "Derivative", cursorOffset: 5 },
  { label: "integrate(", insert: "integrate(; x)", category: "fn", detail: "Integral", cursorOffset: 10 },
  { label: "solve(", insert: "solve(; x)", category: "fn", detail: "Solve equation", cursorOffset: 6 },
  { label: "sum(", insert: "sum(x; 1; 5)", category: "fn", detail: "Summation", cursorOffset: 4 },
  { label: "product(", insert: "product(x; 1; 5)", category: "fn", detail: "Product", cursorOffset: 8 },
];

export const QALC_CONSTANTS: CatalogEntry[] = [
  { label: "pi", insert: "pi", category: "const", detail: "3.14159..." },
  { label: "e", insert: "e", category: "const", detail: "2.71828..." },
  { label: "g_0", insert: "g_0", category: "const", detail: "9.80665 m/s²" },
  { label: "c", insert: "c", category: "const", detail: "Speed of light" },
  { label: "k_B", insert: "k_B", category: "const", detail: "Boltzmann constant" },
  { label: "N_A", insert: "N_A", category: "const", detail: "Avogadro constant" },
  { label: "R", insert: "R", category: "const", detail: "Gas constant" },
  { label: "ans", insert: "ans", category: "const", detail: "Last result" },
];

export const QALC_UNITS: CatalogEntry[] = [
  { label: "MPa", insert: "MPa", category: "unit", detail: "Megapascal" },
  { label: "GPa", insert: "GPa", category: "unit", detail: "Gigapascal" },
  { label: "kPa", insert: "kPa", category: "unit", detail: "Kilopascal" },
  { label: "psi", insert: "psi", category: "unit", detail: "lb/in²" },
  { label: "bar", insert: "bar", category: "unit", detail: "100 kPa" },
  { label: "mm", insert: "mm", category: "unit", detail: "Millimeter" },
  { label: "cm", insert: "cm", category: "unit", detail: "Centimeter" },
  { label: "km", insert: "km", category: "unit", detail: "Kilometer" },
  { label: "in", insert: "in", category: "unit", detail: "Inch" },
  { label: "ft", insert: "ft", category: "unit", detail: "Foot" },
  { label: "kW", insert: "kW", category: "unit", detail: "Kilowatt" },
  { label: "hp", insert: "hp", category: "unit", detail: "Horsepower" },
  { label: "rpm", insert: "rpm", category: "unit", detail: "Rev/min" },
  { label: "KiB", insert: "KiB", category: "unit", detail: "1024 Bytes" },
  { label: "MiB", insert: "MiB", category: "unit", detail: "1024 KiB" },
  { label: "GiB", insert: "GiB", category: "unit", detail: "1024 MiB" },
  { label: "Mbps", insert: "Mbps", category: "unit", detail: "Megabits/s" },
  { label: "MHz", insert: "MHz", category: "unit", detail: "Megahertz" },
  { label: "GHz", insert: "GHz", category: "unit", detail: "Gigahertz" },
  { label: "degC", insert: "degC", category: "unit", detail: "Celsius" },
  { label: "deg", insert: "deg", category: "unit", detail: "Degrees" },
  { label: "rad", insert: "rad", category: "unit", detail: "Radians" },
  { label: "ohm", insert: "ohm", category: "unit", detail: "Resistance Ω" },
];

const ALL_CATALOG: CatalogEntry[] = [
  ...QALC_FUNCTIONS,
  ...QALC_CONSTANTS,
  ...QALC_UNITS,
];

export function matchCatalogPrefix(expr: string, cursorPos: number): {
  prefix: string;
  startIndex: number;
  matches: CatalogEntry[];
} {
  const before = expr.slice(0, cursorPos);
  const m = before.match(/([a-zA-Z_][a-zA-Z0-9_]*)$/);
  if (!m || m[1].length < 2) {
    return { prefix: "", startIndex: cursorPos, matches: [] };
  }
  const prefix = m[1];
  const lower = prefix.toLowerCase();
  const startIndex = cursorPos - prefix.length;

  const matches = ALL_CATALOG.filter(
    (entry) =>
      entry.label.toLowerCase().startsWith(lower) &&
      entry.label.toLowerCase() !== lower
  ).slice(0, 5);

  return { prefix, startIndex, matches };
}
