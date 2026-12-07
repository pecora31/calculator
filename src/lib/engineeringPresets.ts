export interface KeypadKey {
  label: string;
  insert: string;
  hint?: string;
  variant?: "default" | "operator" | "accent";
}

export const KEYPAD_KEYS: Record<"programmer" | "mechanical", KeypadKey[]> = {
  programmer: [
    { label: "0x", insert: "0x", hint: "Hex prefix", variant: "accent" },
    { label: "0b", insert: "0b", hint: "Binary prefix", variant: "accent" },
    { label: "0o", insert: "0o", hint: "Octal prefix", variant: "accent" },
    { label: "mod", insert: " mod ", hint: "Modulo", variant: "operator" },
    { label: "AND (&)", insert: " & ", hint: "Bitwise AND", variant: "operator" },
    { label: "OR (|)", insert: " | ", hint: "Bitwise OR", variant: "operator" },
    { label: "XOR (^)", insert: " xor ", hint: "Bitwise XOR", variant: "operator" },
    { label: "NOT (~)", insert: "~", hint: "Bitwise NOT", variant: "operator" },
    { label: "<<", insert: " << ", hint: "Left shift", variant: "operator" },
    { label: ">>", insert: " >> ", hint: "Right shift", variant: "operator" },
    { label: "to hex", insert: " to hex", hint: "Format Hex" },
    { label: "to bin", insert: " to bin", hint: "Format Binary" },
    { label: "KiB", insert: " KiB", hint: "1024 Bytes" },
    { label: "MiB", insert: " MiB", hint: "1024 KiB" },
    { label: "GiB", insert: " GiB", hint: "1024 MiB" },
    { label: "Mbps", insert: " Mbps", hint: "Megabits/s" },
    { label: "MHz", insert: " MHz", hint: "Megahertz" },
    { label: "GHz", insert: " GHz", hint: "Gigahertz" },
  ],
  mechanical: [
    { label: "mm", insert: " mm", hint: "Millimeter" },
    { label: "in", insert: " in", hint: "Inch" },
    { label: "N", insert: " N", hint: "Newton" },
    { label: "N·m", insert: " N*m", hint: "Torque" },
    { label: "MPa", insert: " MPa", hint: "Megapascal" },
    { label: "psi", insert: " psi", hint: "lb/in²" },
    { label: "bar", insert: " bar", hint: "100 kPa" },
    { label: "kW", insert: " kW", hint: "Kilowatt" },
    { label: "hp", insert: " hp", hint: "Horsepower" },
    { label: "rpm", insert: " rpm", hint: "Rev/min" },
    { label: "rad/s", insert: " rad/s", hint: "Angular vel" },
    { label: "degC", insert: " degC", hint: "Celsius" },
    { label: "K", insert: " K", hint: "Kelvin" },
    { label: "g₀", insert: "g_0", hint: "9.80665 m/s²", variant: "accent" },
    { label: "c", insert: "c", hint: "Speed of light", variant: "accent" },
    { label: "k_B", insert: "k_B", hint: "Boltzmann", variant: "accent" },
    { label: "N_A", insert: "N_A", hint: "Avogadro", variant: "accent" },
    { label: "Ω / V / A", insert: " V / A", hint: "Ohm's law" },
  ],
};

export interface QuickConvertOption {
  label: string;
  targetUnit: string;
}

export function getContextualConversions(resultText: string): QuickConvertOption[] {
  const lower = resultText.toLowerCase();
  if (/\b(mpa|gpa|kpa|pa|psi|bar|atm)\b/.test(lower)) {
    return [
      { label: "→ MPa", targetUnit: "MPa" },
      { label: "→ psi", targetUnit: "psi" },
      { label: "→ bar", targetUnit: "bar" },
      { label: "→ kPa", targetUnit: "kPa" },
    ];
  }
  if (/\b(mm|cm|km|m|in|ft|yd|mi)\b/.test(lower) && !/\bm\/s/.test(lower)) {
    return [
      { label: "→ mm", targetUnit: "mm" },
      { label: "→ m", targetUnit: "m" },
      { label: "→ in", targetUnit: "in" },
      { label: "→ ft", targetUnit: "ft" },
    ];
  }
  if (/\b(kw|mw|w|hp)\b/.test(lower)) {
    return [
      { label: "→ kW", targetUnit: "kW" },
      { label: "→ hp", targetUnit: "hp" },
      { label: "→ W", targetUnit: "W" },
    ];
  }
  if (/\b(kib|mib|gib|tib|kb|mb|gb|b|byte)\b/.test(lower)) {
    return [
      { label: "→ KiB", targetUnit: "KiB" },
      { label: "→ MiB", targetUnit: "MiB" },
      { label: "→ GiB", targetUnit: "GiB" },
      { label: "→ B", targetUnit: "B" },
    ];
  }
  if (/\b(deg|rad)\b/.test(lower)) {
    return [
      { label: "→ deg", targetUnit: "deg" },
      { label: "→ rad", targetUnit: "rad" },
    ];
  }
  if (/^-?\d+$/.test(resultText.trim())) {
    return [
      { label: "→ hex", targetUnit: "hex" },
      { label: "→ bin", targetUnit: "bin" },
      { label: "→ oct", targetUnit: "oct" },
      { label: "→ factors", targetUnit: "factors" },
    ];
  }
  return [
    { label: "→ fraction", targetUnit: "fraction" },
    { label: "→ sci", targetUnit: "scientific" },
  ];
}
