import { memo, useMemo, useState } from "react";
import type { Locale } from "../types/calculator";

interface BitFieldPanelProps {
  initialInteger: number | null;
  onUseValue: (val: string) => void;
  locale: Locale;
}

export const BitFieldPanel = memo(function BitFieldPanel({
  initialInteger,
  onUseValue,
  locale,
}: BitFieldPanelProps) {
  const [val32, setVal32] = useState<number>(() =>
    initialInteger !== null && Number.isFinite(initialInteger)
      ? (initialInteger | 0) >>> 0
      : 0x000000ff
  );

  const signed = val32 | 0;
  const hexStr = `0x${val32.toString(16).toUpperCase().padStart(8, "0")}`;
  const swapped =
    (((val32 & 0xff) << 24) |
      ((val32 & 0xff00) << 8) |
      ((val32 >>> 8) & 0xff00) |
      ((val32 >>> 24) & 0xff)) >>>
    0;
  const swapHex = `0x${swapped.toString(16).toUpperCase().padStart(8, "0")}`;

  const float32Val = useMemo(() => {
    const buf = new ArrayBuffer(4);
    const view = new DataView(buf);
    view.setUint32(0, val32, false);
    const f = view.getFloat32(0, false);
    return Number.isFinite(f) ? f.toPrecision(7) : String(f);
  }, [val32]);

  const toggleBit = (bitIndex: number) => {
    setVal32((prev) => (prev ^ (1 << bitIndex)) >>> 0);
  };

  return (
    <div className="ui-control flex flex-col flex-1 min-h-0 gap-2.5">
      {/* 32-bit Interactive Register Grid (2 rows of 16 bits) */}
      <div
        className="rounded-lg p-2.5 space-y-2"
        style={{ backgroundColor: "var(--bg-surface)" }}
      >
        {[31, 15].map((startBit) => (
          <div key={startBit} className="grid grid-cols-16 gap-1">
            {Array.from({ length: 16 }, (_, idx) => {
              const bit = startBit - idx;
              const isSet = ((val32 >>> bit) & 1) === 1;
              return (
                <button
                  key={bit}
                  type="button"
                  onClick={() => toggleBit(bit)}
                  className="flex flex-col items-center rounded py-1 transition-colors cursor-pointer"
                  style={{
                    backgroundColor: isSet ? "var(--primary-bg)" : "var(--bg-input)",
                    color: isSet ? "var(--primary-text)" : "var(--text-muted)",
                  }}
                  title={`Bit ${bit}`}
                >
                  <span className="text-[9px] opacity-70 leading-none">{bit}</span>
                  <span className="font-mono-num text-xs font-bold mt-0.5">
                    {isSet ? "1" : "0"}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Readouts & Quick Actions */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        <div
          className="rounded-lg px-2.5 py-1.5"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>
            HEX
          </div>
          <div className="font-mono-num text-xs font-bold">{hexStr}</div>
        </div>
        <div
          className="rounded-lg px-2.5 py-1.5"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>
            INT32 / UINT32
          </div>
          <div className="font-mono-num text-xs font-bold truncate">
            {signed} / {val32}
          </div>
        </div>
        <div
          className="rounded-lg px-2.5 py-1.5"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>
            SWAP ENDIAN
          </div>
          <div className="font-mono-num text-xs font-bold">{swapHex}</div>
        </div>
        <div
          className="rounded-lg px-2.5 py-1.5"
          style={{ backgroundColor: "var(--bg-surface)" }}
        >
          <div className="text-[10px]" style={{ color: "var(--text-muted)" }}>
            IEEE-754 F32
          </div>
          <div className="font-mono-num text-xs font-bold truncate">
            {float32Val}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setVal32(0)}
            className="rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-muted)",
            }}
          >
            Zero
          </button>
          <button
            type="button"
            onClick={() => setVal32((~val32) >>> 0)}
            className="rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-muted)",
            }}
          >
            NOT (~)
          </button>
          <button
            type="button"
            onClick={() => setVal32((val32 << 1) >>> 0)}
            className="rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-muted)",
            }}
          >
            &lt;&lt; 1
          </button>
          <button
            type="button"
            onClick={() => setVal32(val32 >>> 1)}
            className="rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface)",
              color: "var(--text-muted)",
            }}
          >
            &gt;&gt; 1
          </button>
        </div>

        <button
          type="button"
          onClick={() => onUseValue(hexStr)}
          className="rounded-md px-3 py-1 text-xs font-semibold cursor-pointer"
          style={{
            backgroundColor: "var(--primary-bg)",
            color: "var(--primary-text)",
          }}
        >
          {locale === "vi" ? "Chèn HEX" : "Insert HEX"}
        </button>
      </div>
    </div>
  );
});
