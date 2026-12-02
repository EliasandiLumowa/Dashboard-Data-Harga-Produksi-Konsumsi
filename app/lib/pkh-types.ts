export type SheetTab = "harga" | "produksi" | "konsumsi";

export type MonthKey =
  | "jan"
  | "feb"
  | "mar"
  | "apr"
  | "mei"
  | "jun"
  | "jul"
  | "ags"
  | "sep"
  | "okt"
  | "nov"
  | "des";

export const MONTH_KEYS: MonthKey[] = [
  "jan",
  "feb",
  "mar",
  "apr",
  "mei",
  "jun",
  "jul",
  "ags",
  "sep",
  "okt",
  "nov",
  "des",
];

export const MONTH_LABELS: Record<MonthKey, string> = {
  jan: "Jan",
  feb: "Feb",
  mar: "Mar",
  apr: "Apr",
  mei: "Mei",
  jun: "Jun",
  jul: "Jul",
  ags: "Agt",
  sep: "Sep",
  okt: "Okt",
  nov: "Nov",
  des: "Des",
};
export const DEFAULT_YEARS = [2024, 2025, 2026, 2027, 2028] as const;

export interface CommodityRow {
  no: number;
  commodityId: string;
  commodityName: string;
  unit: string;
  values: MonthlyValues; // Data tahun dasar (2026)
  valuesByYear?: Record<number, MonthlyValues>; // Data multi-tahun (2024, 2025, 2027, dst.)
  source?: string;
  note?: string;
}
export interface CommodityDef {
  no: number;
  id: string;
  name: string;
  defaultPriceUnit: string;
  defaultProdUnit: string;
  defaultConsUnit: string;
}

export type MonthlyValues = Record<MonthKey, number | null>;

export interface CommodityRow {
  no: number;
  commodityId: string;
  commodityName: string;
  unit: string;
  values: MonthlyValues;
  source?: string;
  note?: string;
}

export interface RegionBlock {
  regionId: string;
  regionName: string;
  displayName: string;
  level: "provinsi" | "kabkot";
  topoName?: string;
  isPrimaryList?: boolean;
  rows: CommodityRow[];
}

export interface CabaiRawitComparisonRow {
  regionId: string;
  regionName: string;
  topoName: string;
  level: "provinsi" | "kabkot";
  values2025: MonthlyValues;
  total2025: number;
  values2026: MonthlyValues;
  total2026: number;
}

export interface PkhDataset {
  title: string;
  updatedAt: string;
  harga: {
    provinsi: RegionBlock;
    kabkot: RegionBlock[];
  };
  produksi: {
    provinsi: RegionBlock;
    kabkot: RegionBlock[];
    cabaiRawitComparison: CabaiRawitComparisonRow[];
  };
  konsumsi: {
    provinsi: RegionBlock;
  };
}
