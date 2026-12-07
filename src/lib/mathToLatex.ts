import katex from "katex";

/**
 * Converts common Qalculate! expressions and outputs into clean LaTeX
 * for fast 2D Natural Textbook Display rendering via KaTeX.
 */
export function qalcToLatex(raw: string): string {
  const input = raw.trim();
  if (!input) return "";

  let s = input;

  // Replace Qalculate's *10^ or scientific notation e.g. 1.5E-6
  s = s.replace(/(\d+(?:\.\d+)?)\s*\*\s*10\^\(?(-?\d+)\)?/g, "$1 \\times 10^{$2}");
  s = s.replace(/(\d+(?:\.\d+)?)[eE]([+-]?\d+)\b/g, "$1 \\times 10^{$2}");

  // Calculus & summation templates
  s = s.replace(
    /\bintegrate\(\s*([^;)]*)\s*;\s*([^;)]+)\s*\)/gi,
    (_, body: string, v: string) => `\\int ${body ? qalcToLatex(body) : "\\square"}\\,d${v.trim()}`
  );
  s = s.replace(
    /\bdiff\(\s*([^;)]*)\s*;\s*([^;)]+)\s*\)/gi,
    (_, body: string, v: string) => `\\frac{d}{d${v.trim()}}\\left(${body ? qalcToLatex(body) : "\\square"}\\right)`
  );
  s = s.replace(
    /\bsum\(\s*([^;)]*)\s*;\s*([^;)]*)\s*;\s*([^;)]*)\s*\)/gi,
    (_, body: string, lo: string, hi: string) =>
      `\\sum_{${lo.trim()}}^{${hi.trim()}} ${body ? qalcToLatex(body) : "\\square"}`
  );

  // Roots
  s = s.replace(/\bcbrt\(([^()]+)\)/gi, "\\sqrt[3]{$1}");
  s = s.replace(/\bsqrt\(([^()]+)\)/gi, "\\sqrt{$1}");
  s = s.replace(/\broot\(\s*([^;)]*)\s*;\s*([^;)]+)\s*\)/gi, "\\sqrt[$2]{$1}");

  // Logs
  s = s.replace(/\blog10\(([^()]+)\)/gi, "\\log_{10}\\left($1\\right)");
  s = s.replace(/\blog2\(([^()]+)\)/gi, "\\log_{2}\\left($1\\right)");
  s = s.replace(/\blog\(\s*([^;)]*)\s*;\s*([^;)]+)\s*\)/gi, "\\log_{$2}\\left($1\\right)");

  // Trig / inverse trig
  s = s.replace(/\basin\(/gi, "\\sin^{-1}(");
  s = s.replace(/\bacos\(/gi, "\\cos^{-1}(");
  s = s.replace(/\batan\(/gi, "\\tan^{-1}(");
  s = s.replace(/\b(sin|cos|tan|sinh|cosh|tanh|ln)\(/gi, "\\$1(");

  // Simple fractions: a / b (when not inside a command)
  s = s.replace(
    /(\b\d+(?:\.\d+)?|[a-zA-Z]+|\([^()]+\))\s*\/\s*(\b\d+(?:\.\d+)?|[a-zA-Z]+|\([^()]+\))/g,
    (_, num: string, den: string) => {
      const cleanNum = num.startsWith("(") && num.endsWith(")") ? num.slice(1, -1) : num;
      const cleanDen = den.startsWith("(") && den.endsWith(")") ? den.slice(1, -1) : den;
      return `\\frac{${cleanNum}}{${cleanDen}}`;
    }
  );

  // Exponents: x^2 or x^(a+b)
  s = s.replace(/\^\(([^()]+)\)/g, "^{$1}");
  s = s.replace(/\^(-?[a-zA-Z0-9]+)/g, "^{$1}");

  // Multiplication & constants
  s = s.replace(/\s*\*\s*/g, " \\cdot ");
  s = s.replace(/\bpi\b/gi, "\\pi");
  s = s.replace(/\s+to\s+/gi, " \\rightarrow ");
  s = s.replace(/->/g, " \\rightarrow ");

  return s;
}

export function renderMathHtml(raw: string): string {
  const latex = qalcToLatex(raw);
  if (!latex) return "";
  try {
    return katex.renderToString(latex, {
      throwOnError: false,
      displayMode: false,
      strict: false,
    });
  } catch {
    return "";
  }
}
