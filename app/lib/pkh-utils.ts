import {
  CommodityRow,
  MONTH_KEYS,
  MonthKey,
  MonthlyValues,
  PkhDataset,
  RegionBlock,
} from "./pkh-types";

export function formatRupiah(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(val);
}

export function formatNumberID(
  val: number | null | undefined,
  maxDecimals = 2
): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(val);
}

export function formatPercent(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  const sign = val > 0 ? "+" : "";
  return `${sign}${val.toFixed(1).replace(".", ",")}%`;
}

export function getFilledMonths(values: MonthlyValues): MonthKey[] {
  return MONTH_KEYS.filter(
    (k) => values[k] !== null && values[k] !== undefined && !Number.isNaN(values[k])
  );
}

export function getLatestValue(values: MonthlyValues): {
  month: MonthKey | null;
  value: number | null;
  prevMonth: MonthKey | null;
  prevValue: number | null;
  momPct: number | null;
} {
  const filled = getFilledMonths(values);
  if (filled.length === 0) {
    return {
      month: null,
      value: null,
      prevMonth: null,
      prevValue: null,
      momPct: null,
    };
  }
  const latestMonth = filled[filled.length - 1];
  const latestVal = values[latestMonth]!;
  const prevMonth = filled.length >= 2 ? filled[filled.length - 2] : null;
  const prevVal = prevMonth ? values[prevMonth] : null;
  const momPct =
    prevVal !== null && prevVal !== 0
      ? ((latestVal - prevVal) / prevVal) * 100
      : null;

  return {
    month: latestMonth,
    value: latestVal,
    prevMonth,
    prevValue: prevVal,
    momPct,
  };
}

export function getAverage(values: MonthlyValues): number | null {
  const filled = getFilledMonths(values);
  if (filled.length === 0) return null;
  const sum = filled.reduce((acc, k) => acc + (values[k] ?? 0), 0);
  return sum / filled.length;
}

export function getSum(values: MonthlyValues): number | null {
  const filled = getFilledMonths(values);
  if (filled.length === 0) return null;
  return filled.reduce((acc, k) => acc + (values[k] ?? 0), 0);
}

export function getMinMax(values: MonthlyValues): {
  min: number | null;
  minMonth: MonthKey | null;
  max: number | null;
  maxMonth: MonthKey | null;
} {
  const filled = getFilledMonths(values);
  if (filled.length === 0) {
    return { min: null, minMonth: null, max: null, maxMonth: null };
  }
  let min = Infinity;
  let max = -Infinity;
  let minMonth: MonthKey | null = null;
  let maxMonth: MonthKey | null = null;
  for (const k of filled) {
    const v = values[k]!;
    if (v < min) {
      min = v;
      minMonth = k;
    }
    if (v > max) {
      max = v;
      maxMonth = k;
    }
  }
  return { min, minMonth, max, maxMonth };
}

export function getRowCompleteness(row: CommodityRow): {
  filledCount: number;
  totalMonths: number;
  pct: number;
} {
  const filledCount = getFilledMonths(row.values).length;
  return {
    filledCount,
    totalMonths: 12,
    pct: Math.round((filledCount / 12) * 100),
  };
}

export function getBlockCompleteness(block: RegionBlock): {
  filledRows: number;
  totalRows: number;
  filledCells: number;
  totalCells: number;
  pct: number;
} {
  let filledRows = 0;
  let filledCells = 0;
  const totalRows = block.rows.length;
  const totalCells = totalRows * 12;

  for (const row of block.rows) {
    const count = getFilledMonths(row.values).length;
    if (count > 0) filledRows += 1;
    filledCells += count;
  }

  return {
    filledRows,
    totalRows,
    filledCells,
    totalCells,
    pct: totalCells > 0 ? Math.round((filledCells / totalCells) * 100) : 0,
  };
}

export function getDatasetCompleteness(dataset: PkhDataset) {
  const hargaBlocks = [dataset.harga.provinsi, ...dataset.harga.kabkot];
  const hargaStats = hargaBlocks.reduce(
    (acc, b) => {
      const c = getBlockCompleteness(b);
      return {
        filled: acc.filled + c.filledCells,
        total: acc.total + c.totalCells,
      };
    },
    { filled: 0, total: 0 }
  );

  const prodBlocks = [dataset.produksi.provinsi, ...dataset.produksi.kabkot];
  const prodStats = prodBlocks.reduce(
    (acc, b) => {
      const c = getBlockCompleteness(b);
      return {
        filled: acc.filled + c.filledCells,
        total: acc.total + c.totalCells,
      };
    },
    { filled: 0, total: 0 }
  );

  const consStats = getBlockCompleteness(dataset.konsumsi.provinsi);

  return {
    hargaPct: Math.round((hargaStats.filled / Math.max(hargaStats.total, 1)) * 100),
    produksiPct: Math.round((prodStats.filled / Math.max(prodStats.total, 1)) * 100),
    konsumsiPct: consStats.pct,
    produksiProvPct: getBlockCompleteness(dataset.produksi.provinsi).pct,
  };
}

export function parseLocalizedNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  const str = String(raw).trim();
  if (!str || str === "-" || str === "—") return null;

  // Handle Indonesian formatted string like "14.515,18" vs standard "14515.18"
  const hasComma = str.includes(",");
  const hasDot = str.includes(".");
  let normalized = str.replace(/\s+/g, "");

  if (hasComma && hasDot) {
    // e.g., "14.515,18" -> remove thousand dots, comma -> dot
    if (normalized.lastIndexOf(",") > normalized.lastIndexOf(".")) {
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else {
      // e.g., "14,515.18"
      normalized = normalized.replace(/,/g, "");
    }
  } else if (hasComma) {
    // e.g., "14515,18"
    normalized = normalized.replace(",", ".");
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}
