import type { Locale } from "../types/calculator";

export const translations: Record<
  Locale,
  {
    appTitle: string;
    appSubtitle: string;
    engineReady: string;
    engineMissing: string;
    inputPlaceholder: string;
    evaluate: string;
    clear: string;
    copy: string;
    copied: string;
    exactLabel: string;
    approxLabel: string;
    baseReadout: string;
    quickConvert: string;
    historyTitle: string;
    searchHistory: string;
    clearUnpinned: string;
    emptyHistory: string;
    emptyResult: string;
    tabs: {
      fx580: string;
      programmer: string;
      mechanical: string;
      bits: string;
      plotter: string;
      matrix: string;
    };
    mode: {
      auto: string;
      exact: string;
      approx: string;
    };
    themeTooltip: string;
    pinOnTop: string;
    pinItem: string;
    reuseExpr: string;
    useAns: string;
    shortcutsHint: string;
  }
> = {
  vi: {
    appTitle: "Qalc Studio",
    appSubtitle: "Máy tính kỹ thuật • Qalculate!",
    engineReady: "Qalc sẵn sàng",
    engineMissing: "Chưa tìm thấy qalc",
    inputPlaceholder:
      "Nhập biểu thức (vd: sqrt(32), 0xFF & 0x0F, 120 MPa to psi, solve(x^2-5*x+6=0; x))...",
    evaluate: "Tính",
    clear: "Xóa",
    copy: "Sao chép",
    copied: "Đã chép",
    exactLabel: "Chính xác",
    approxLabel: "Xấp xỉ",
    baseReadout: "Cơ số (SW/HW)",
    quickConvert: "Chuyển đổi nhanh",
    historyTitle: "Lịch sử tính toán",
    searchHistory: "Tìm biểu thức hoặc kết quả...",
    clearUnpinned: "Xóa chưa ghim",
    emptyHistory: "Chưa có lịch sử. Nhấn Enter để lưu phép tính.",
    emptyResult: "Gõ biểu thức để tính trực tiếp theo thời gian thực.",
    tabs: {
      fx580: "Khoa học",
      programmer: "SW / HW",
      mechanical: "Cơ khí / Vật lý",
      bits: "Bit / Float",
      plotter: "Đồ thị",
      matrix: "Hệ PT / Ma trận",
    },
    mode: {
      auto: "Tự động",
      exact: "Chính xác",
      approx: "Xấp xỉ",
    },
    themeTooltip: "Đổi giao diện Sáng / Tối",
    pinOnTop: "Ghim nổi trên cùng (Ctrl+Alt+Q)",
    pinItem: "Ghim phép tính",
    reuseExpr: "Dùng lại biểu thức",
    useAns: "Chèn kết quả",
    shortcutsHint: "Enter: Lưu • ↑/↓: Lịch sử • Esc: Xóa",
  },
  en: {
    appTitle: "Qalc Studio",
    appSubtitle: "Engineering Calculator • Qalculate!",
    engineReady: "Qalc Ready",
    engineMissing: "qalc missing",
    inputPlaceholder:
      "Enter expression (e.g. sqrt(32), 0xFF & 0x0F, 120 MPa to psi, solve(x^2-5*x+6=0; x))...",
    evaluate: "Eval",
    clear: "Clear",
    copy: "Copy",
    copied: "Copied",
    exactLabel: "Exact",
    approxLabel: "Approx",
    baseReadout: "Base Readout (SW/HW)",
    quickConvert: "Quick Convert",
    historyTitle: "Calculation History",
    searchHistory: "Search expressions or results...",
    clearUnpinned: "Clear unpinned",
    emptyHistory: "No history yet. Press Enter to save a calculation.",
    emptyResult: "Type an expression for live calculate-as-you-type output.",
    tabs: {
      fx580: "Scientific",
      programmer: "SW / HW",
      mechanical: "Mech / Physics",
      bits: "Bit / Float",
      plotter: "Graph",
      matrix: "Eq / Matrix",
    },
    mode: {
      auto: "Auto",
      exact: "Exact",
      approx: "Approx",
    },
    themeTooltip: "Toggle Light / Dark theme",
    pinOnTop: "Pin Always on Top (Ctrl+Alt+Q)",
    pinItem: "Pin calculation",
    reuseExpr: "Reuse expression",
    useAns: "Insert result",
    shortcutsHint: "Enter: Save • ↑/↓: History • Esc: Clear",
  },
};
