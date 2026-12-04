import {
  CommodityRow,
  MONTH_KEYS,
  MonthKey,
  MonthlyValues,
  PkhDataset,
  RegionBlock,
} from "./pkh-types";

export const BASE_DATA_YEAR = 2026;
export const AVAILABLE_YEARS = [2024, 2025, 2026, 2027, 2028];

export function createEmptyMonthlyValues(): MonthlyValues {
  return {
    jan: null,
    feb: null,
    mar: null,
    apr: null,
    mei: null,
    jun: null,
    jul: null,
    ags: null,
    sep: null,
    okt: null,
    nov: null,
    des: null,
  };
}

export function getRowValuesByYear(
  row: CommodityRow,
  year: number = BASE_DATA_YEAR
): MonthlyValues {
  if (row.valuesByYear && row.valuesByYear[year]) {
    return row.valuesByYear[year];
  }
  if (year === BASE_DATA_YEAR) {
    return row.values;
  }
  return createEmptyMonthlyValues();
}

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

export function getRowCompleteness(
  row: CommodityRow,
  year: number = BASE_DATA_YEAR
): {
  filledCount: number;
  totalMonths: number;
  pct: number;
} {
  const values = getRowValuesByYear(row, year);
  const filledCount = getFilledMonths(values).length;
  return {
    filledCount,
    totalMonths: 12,
    pct: Math.round((filledCount / 12) * 100),
  };
}

export function getBlockCompleteness(
  block: RegionBlock,
  year: number = BASE_DATA_YEAR
): {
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
    const values = getRowValuesByYear(row, year);
    const count = getFilledMonths(values).length;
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

export function getDatasetCompleteness(
  dataset: PkhDataset,
  year: number = BASE_DATA_YEAR
) {
  const hargaBlocks = [dataset.harga.provinsi, ...dataset.harga.kabkot];
  const hargaStats = hargaBlocks.reduce(
    (acc, b) => {
      const c = getBlockCompleteness(b, year);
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
      const c = getBlockCompleteness(b, year);
      return {
        filled: acc.filled + c.filledCells,
        total: acc.total + c.totalCells,
      };
    },
    { filled: 0, total: 0 }
  );

  const consStats = getBlockCompleteness(dataset.konsumsi.provinsi, year);

  return {
    hargaPct: Math.round((hargaStats.filled / Math.max(hargaStats.total, 1)) * 100),
    produksiPct: Math.round((prodStats.filled / Math.max(prodStats.total, 1)) * 100),
    konsumsiPct: consStats.pct,
    produksiProvPct: getBlockCompleteness(dataset.produksi.provinsi, year).pct,
  };
}

export function parseLocalizedNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  const str = String(raw).trim();
  if (!str || str === "-" || str === "—") return null;

  const hasComma = str.includes(",");
  const hasDot = str.includes(".");
  let normalized = str.replace(/\s+/g, "");

  if (hasComma && hasDot) {
    if (normalized.lastIndexOf(",") > normalized.lastIndexOf(".")) {
      normalized = normalized.replace(/\./g, "").replace(",", ".");
    } else {
      normalized = normalized.replace(/,/g, "");
    }
  } else if (hasComma) {
    normalized = normalized.replace(",", ".");
  }

  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}

// export function parseLocalizedNumber(raw: unknown): number | null {
//   if (raw === null || raw === undefined) return null;
//   if (typeof raw === "number") {
//     return Number.isFinite(raw) ? raw : null;
//   }
//   const str = String(raw).trim();
//   if (!str || str === "-" || str === "—") return null;

//   const hasComma = str.includes(",");
//   const hasDot = str.includes(".");
//   let normalized = str.replace(/\s+/g, "");

//   if (hasComma && hasDot) {
//     if (normalized.lastIndexOf(",") > normalized.lastIndexOf(".")) {
//       // Format Indonesia: 1.713.530,25 -> 1713530.25
//       normalized = normalized.replace(/\./g, "").replace(",", ".");
//     } else {
//       // Format US/Sheets: 1,713,530.25 -> 1713530.25
//       normalized = normalized.replace(/,/g, "");
//     }
//   } else if (hasComma) {
//     if (/^-?\d{1,3}(,\d{3})+$/.test(normalized)) {
//       // Pemisah ribuan koma dari Google Sheets: 874,235 atau 1,713,530 -> 874235 / 1713530
//       normalized = normalized.replace(/,/g, "");
//     } else {
//       // Desimal koma: 874,24 -> 874.24
//       normalized = normalized.replace(",", ".");
//     }
//   } else if (hasDot) {
//     if (/^-?\d{1,3}(\.\d{3})+$/.test(normalized)) {
//       // Pemisah ribuan titik: 1.713.530 -> 1713530
//       normalized = normalized.replace(/\./g, "");
//     }
//   }

//   const num = Number(normalized);
//   return Number.isFinite(num) ? num : null;
// }