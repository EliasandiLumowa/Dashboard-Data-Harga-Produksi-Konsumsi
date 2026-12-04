"use client";

import React, { useMemo, useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  BarChart,
  Bar,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Edit3,
  Info,
  Layers,
  MapPin,
  Search,
  TrendingUp,
} from "lucide-react";
import {
  CommodityRow,
  MONTH_KEYS,
  MONTH_LABELS,
  MonthKey,
  PkhDataset,
  RegionBlock,
} from "../lib/pkh-types";
import {
  AVAILABLE_YEARS,
  BASE_DATA_YEAR,
  formatNumberID,
  formatPercent,
  formatRupiah,
  getAverage,
  getFilledMonths,
  getLatestValue,
  getMinMax,
  getRowValuesByYear,
  getSum,
  parseLocalizedNumber,
} from "../lib/pkh-utils";

const SERIES_COLORS = [
  "#2563eb", // blue
  "#e11d48", // rose
  "#d97706", // amber
  "#059669", // emerald
  "#7c3aed", // violet
  "#0891b2", // cyan
  "#db2777", // pink
  "#4f46e5", // indigo
  "#0d9488", // teal
  "#ea580c", // orange
];

type ChartMode =
  | "semua"
  | "produksi-konsumsi"
  | "harga-konsumsi"
  | "harga-produksi"
  | "komoditas"
  | "wilayah";

function formatMomTwoDecimals(value: number): string {
  const normalized = Math.abs(value) < 0.005 ? 0 : value;
  const sign = normalized > 0 ? "+" : "";
  return `${sign}${normalized.toLocaleString("id-ID", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

interface HargaSectionProps {
  dataset: PkhDataset;
  editMode: boolean;
  selectedYear?: number;
  onYearChange?: (year: number) => void;
  onUpdateCell: (
    regionId: string,
    commodityId: string,
    month: MonthKey,
    value: number | null,
    year?: number
  ) => void;
}

export default function HargaSection({
  dataset,
  editMode,
  selectedYear,
  onYearChange,
  onUpdateCell,
}: HargaSectionProps) {
  const [internalYear, setInternalYear] = useState<number>(BASE_DATA_YEAR);
  const activeYear = selectedYear ?? internalYear;

  const handleYearChange = (year: number) => {
    setInternalYear(year);
    onYearChange?.(year);
  };

  // 5 Wilayah: 1 Provinsi + 4 Kab/Kota
  const allRegions: RegionBlock[] = useMemo(
    () => [dataset.harga.provinsi, ...dataset.harga.kabkot],
    [dataset]
  );

  const [selectedRegionId, setSelectedRegionId] = useState<string>(
    dataset.harga.provinsi.regionId
  );
  const [chartMode, setChartMode] = useState<ChartMode>("komoditas");
  const [selectedCommodityIds, setSelectedCommodityIds] = useState<string[]>([
    "cabai-rawit",
    "cabai-merah",
    "bawang-merah",
    "tomat",
    "bawang-putih",
    "daun-bawang",
  ]);
  const [compareCommodityId, setCompareCommodityId] =
    useState<string>("cabai-rawit");

  // Filter indikator untuk mode "Semua"
  const [allSeriesVisibility, setAllSeriesVisibility] = useState<{
    harga: boolean;
    produksi: boolean;
    konsumsi: boolean;
  }>({
    harga: true,
    produksi: true,
    konsumsi: true,
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"no" | "latest" | "mom">("no");

  const activeRegion =
    allRegions.find((r) => r.regionId === selectedRegionId) ??
    dataset.harga.provinsi;

  // KPI metrics for selected region & year
  const kpis = useMemo(() => {
    let maxIncreaseRow: {
      row: CommodityRow;
      pct: number;
      latestMonth: MonthKey;
      prevMonth: MonthKey;
    } | null = null;
    let maxPriceRow: { row: CommodityRow; val: number; month: MonthKey } | null =
      null;
    const momList: number[] = [];
    let maxFilledMonths = 0;
    let earliestMonth: MonthKey | null = null;
    let latestMonthOverall: MonthKey | null = null;

    for (const row of activeRegion.rows) {
      const vals = getRowValuesByYear(row, activeYear);
      const filled = getFilledMonths(vals);
      if (filled.length > maxFilledMonths) {
        maxFilledMonths = filled.length;
        earliestMonth = filled[0];
        latestMonthOverall = filled[filled.length - 1];
      }

      const latest = getLatestValue(vals);
      if (
        latest.momPct !== null &&
        latest.month !== null &&
        latest.prevMonth !== null
      ) {
        momList.push(latest.momPct);
        if (!maxIncreaseRow || latest.momPct > maxIncreaseRow.pct) {
          maxIncreaseRow = {
            row,
            pct: latest.momPct,
            latestMonth: latest.month,
            prevMonth: latest.prevMonth,
          };
        }
      }
      if (latest.value !== null && latest.month !== null) {
        if (!maxPriceRow || latest.value > maxPriceRow.val) {
          maxPriceRow = { row, val: latest.value, month: latest.month };
        }
      }
    }

    const avgMom =
      momList.length > 0
        ? momList.reduce((a, b) => a + b, 0) / momList.length
        : null;

    const periodBadge =
      earliestMonth && latestMonthOverall
        ? earliestMonth === latestMonthOverall
          ? `${MONTH_LABELS[earliestMonth]} ${activeYear}`
          : `${MONTH_LABELS[earliestMonth]}–${MONTH_LABELS[latestMonthOverall]} ${activeYear}`
        : `Kosong (${activeYear})`;

    return {
      maxFilledMonths,
      periodBadge,
      maxIncreaseRow,
      maxPriceRow,
      avgMom,
    };
  }, [activeRegion, activeYear]);

  // Multi-commodity monthly line chart data
  const commodityChartData = useMemo(() => {
    return MONTH_KEYS.map((mk) => {
      const point: Record<string, string | number | null> = {
        month: MONTH_LABELS[mk],
      };
      activeRegion.rows.forEach((row) => {
        if (selectedCommodityIds.includes(row.commodityId)) {
          const vals = getRowValuesByYear(row, activeYear);
          point[row.commodityId] = vals[mk];
        }
      });
      return point;
    });
  }, [activeRegion, selectedCommodityIds, activeYear]);

  // Cross-region comparison line chart data for 1 commodity (5 Wilayah)
  const regionCompareChartData = useMemo(() => {
    return MONTH_KEYS.map((mk) => {
      const point: Record<string, string | number | null> = {
        month: MONTH_LABELS[mk],
      };
      allRegions.forEach((reg) => {
        const row = reg.rows.find((r) => r.commodityId === compareCommodityId);
        const vals = row ? getRowValuesByYear(row, activeYear) : null;
        point[reg.regionId] = vals ? vals[mk] : null;
      });
      return point;
    });
  }, [allRegions, compareCommodityId, activeYear]);

  // Latest month bar comparison across regions for selected commodity
  const latestBarData = useMemo(() => {
    return allRegions.map((reg) => {
      const row = reg.rows.find((r) => r.commodityId === compareCommodityId);
      const vals = row ? getRowValuesByYear(row, activeYear) : null;
      const latest = vals ? getLatestValue(vals) : null;
      return {
        name:
          reg.level === "provinsi"
            ? "Prov. Sulut"
            : reg.displayName
                .replace("Kabupaten ", "Kab. ")
                .replace("Kota ", ""),
        value: latest?.value ?? 0,
      };
    });
  }, [allRegions, compareCommodityId, activeYear]);

  // Daftar komoditas aktif untuk mode perbandingan lintas indikator
  const activeComparisonCommodities = useMemo(() => {
    const matched = activeRegion.rows
      .map((row, idx) => ({
        row,
        color: SERIES_COLORS[idx % SERIES_COLORS.length],
      }))
      .filter((item) => selectedCommodityIds.includes(item.row.commodityId));

    if (matched.length > 0) return matched;
    return [
      {
        row: activeRegion.rows[0],
        color: SERIES_COLORS[0],
      },
    ];
  }, [activeRegion.rows, selectedCommodityIds]);

  // Data gabungan lintas indikator (Harga, Produksi, & Konsumsi Tahunan ÷ 12) mendukung multi-komoditas
  const crossIndicatorComparison = useMemo(() => {
    const prodBlock =
      activeRegion.level === "provinsi"
        ? dataset.produksi.provinsi
        : dataset.produksi.kabkot.find(
            (r) => r.regionId === activeRegion.regionId
          );

    const perCommodityStats = new Map<
      string,
      {
        commodityName: string;
        hargaUnit: string;
        prodUnit: string;
        consUnit: string;
        avgHarga: number | null;
        totalProduksi: number | null;
        consAnnualTotal: number | null;
        consMonthlyAdjusted: number | null;
      }
    >();

    activeComparisonCommodities.forEach(({ row }) => {
      const hargaVals = getRowValuesByYear(row, activeYear);
      const prodRow = prodBlock?.rows.find(
        (r) => r.commodityId === row.commodityId
      );
      const prodVals = prodRow ? getRowValuesByYear(prodRow, activeYear) : null;

      const consRow = dataset.konsumsi.provinsi.rows.find(
        (r) => r.commodityId === row.commodityId
      );
      const consVals = consRow ? getRowValuesByYear(consRow, activeYear) : null;
      const consAnnualTotal = consVals ? getSum(consVals) : null;
      const consMonthlyAdjusted =
        consAnnualTotal !== null ? consAnnualTotal / 12 : null;

      perCommodityStats.set(row.commodityId, {
        commodityName: row.commodityName,
        hargaUnit: row.unit || "Rp/Kg",
        prodUnit: prodRow?.unit || "kuintal",
        consUnit: consRow?.unit || "Kg/Kapita",
        avgHarga: getAverage(hargaVals),
        totalProduksi: prodVals ? getSum(prodVals) : null,
        consAnnualTotal,
        consMonthlyAdjusted,
      });
    });

    const chartData = MONTH_KEYS.map((mk) => {
      const point: Record<string, string | number | null> = {
        month: MONTH_LABELS[mk],
      };

      activeComparisonCommodities.forEach(({ row }) => {
        const hargaVals = getRowValuesByYear(row, activeYear);
        const prodRow = prodBlock?.rows.find(
          (r) => r.commodityId === row.commodityId
        );
        const prodVals = prodRow
          ? getRowValuesByYear(prodRow, activeYear)
          : null;
        const stats = perCommodityStats.get(row.commodityId);

        point[`${row.commodityId}__harga`] = hargaVals[mk];
        point[`${row.commodityId}__produksi`] = prodVals ? prodVals[mk] : null;
        point[`${row.commodityId}__konsumsi`] =
          stats?.consMonthlyAdjusted ?? null;
      });

      return point;
    });

    const firstCommodityId = activeComparisonCommodities[0]?.row.commodityId;
    const primaryStat = firstCommodityId
      ? perCommodityStats.get(firstCommodityId)
      : undefined;

    return {
      chartData,
      perCommodityStats,
      primaryStat,
    };
  }, [activeRegion, activeComparisonCommodities, activeYear, dataset]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeRegion.rows.filter((r) =>
      r.commodityName.toLowerCase().includes(q)
    );
    if (sortBy === "no") return list;
    return [...list].sort((a, b) => {
      const la = getLatestValue(getRowValuesByYear(a, activeYear));
      const lb = getLatestValue(getRowValuesByYear(b, activeYear));
      if (sortBy === "latest") return (lb.value ?? -1) - (la.value ?? -1);
      return (lb.momPct ?? -999) - (la.momPct ?? -999);
    });
  }, [activeRegion, searchQuery, sortBy, activeYear]);

  const toggleCommodityInChart = (commodityId: string) => {
    setSelectedCommodityIds((prev) => {
      if (prev.includes(commodityId)) {
        return prev.length > 1 ? prev.filter((id) => id !== commodityId) : prev;
      }
      return [...prev, commodityId];
    });
  };

  const applyPreset = (preset: "volatil" | "semua" | "ikan") => {
    if (preset === "volatil") {
      setSelectedCommodityIds([
        "cabai-rawit",
        "cabai-merah",
        "bawang-merah",
        "tomat",
        "bawang-putih",
        "daun-bawang",
      ]);
    } else if (preset === "ikan") {
      setSelectedCommodityIds([
        "ikan-cakalang",
        "ikan-malalugis",
        "ikan-selar",
        "beras",
      ]);
    } else {
      setSelectedCommodityIds(activeRegion.rows.map((r) => r.commodityId));
    }
  };

  const toggleAllSeries = (key: "harga" | "produksi" | "konsumsi") => {
    setAllSeriesVisibility((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!next.harga && !next.produksi && !next.konsumsi) {
        return prev;
      }
      return next;
    });
  };

  const compareCommodityName =
    activeRegion.rows.find((r) => r.commodityId === compareCommodityId)
      ?.commodityName ?? "Cabai Rawit";

  const isCrossComparisonMode =
    chartMode === "semua" ||
    chartMode === "produksi-konsumsi" ||
    chartMode === "harga-konsumsi" ||
    chartMode === "harga-produksi";

  const isSingleComparisonCommodity = activeComparisonCommodities.length === 1;
  const activeCommodityTitleLabel = isSingleComparisonCommodity
    ? activeComparisonCommodities[0].row.commodityName
    : `${activeComparisonCommodities.length} Komoditas`;

  const chartTitle = useMemo(() => {
    if (chartMode === "semua") {
      return `Perbandingan Semua Indikator: Harga, Produksi & Konsumsi (${activeCommodityTitleLabel}) — Tahun ${activeYear}`;
    }
    if (chartMode === "produksi-konsumsi") {
      return `Perbandingan Produksi & Konsumsi (${activeCommodityTitleLabel}) — Tahun ${activeYear}`;
    }
    if (chartMode === "harga-konsumsi") {
      return `Perbandingan Harga & Konsumsi (${activeCommodityTitleLabel}) — Tahun ${activeYear}`;
    }
    if (chartMode === "harga-produksi") {
      return `Perbandingan Harga & Produksi (${activeCommodityTitleLabel}) — Tahun ${activeYear}`;
    }
    return `Grafik Pergerakan Harga Komoditas (Rp/Kg) — Tahun ${activeYear}`;
  }, [chartMode, activeCommodityTitleLabel, activeYear]);

  const chartSubtitle = useMemo(() => {
    const hUnit = crossIndicatorComparison.primaryStat?.hargaUnit || "Rp/Kg";
    const pUnit = crossIndicatorComparison.primaryStat?.prodUnit || "kuintal";

    if (chartMode === "semua") {
      return `Wilayah ${activeRegion.displayName} • Harga (${hUnit}), Produksi (${pUnit}), & Konsumsi Prov. Sulut (Tahunan ÷ 12)`;
    }
    if (chartMode === "produksi-konsumsi") {
      return `Wilayah Produksi: ${activeRegion.displayName} (${pUnit}) vs Konsumsi Prov. Sulut (Tahunan ÷ 12)`;
    }
    if (chartMode === "harga-konsumsi") {
      return `Wilayah Harga: ${activeRegion.displayName} (${hUnit}) vs Konsumsi Prov. Sulut (Tahunan ÷ 12)`;
    }
    if (chartMode === "harga-produksi") {
      return `Perbandingan Harga (${hUnit}) & Produksi (${pUnit}) pada ${activeRegion.displayName} (1 Provinsi + 4 Kab/Kota)`;
    }
    if (chartMode === "wilayah") {
      return `Membandingkan Provinsi dan 4 Kab/Kota tahun ${activeYear} untuk komoditas ${compareCommodityName}`;
    }
    return `Menampilkan tren bulanan tahun ${activeYear} pada ${activeRegion.displayName}`;
  }, [
    chartMode,
    activeRegion.displayName,
    activeYear,
    compareCommodityName,
    crossIndicatorComparison.primaryStat,
  ]);

  const showHargaLine =
    chartMode === "harga-produksi" ||
    chartMode === "harga-konsumsi" ||
    (chartMode === "semua" && allSeriesVisibility.harga);

  const showProduksiLine =
    chartMode === "harga-produksi" ||
    chartMode === "produksi-konsumsi" ||
    (chartMode === "semua" && allSeriesVisibility.produksi);

  const showKonsumsiLine =
    chartMode === "harga-konsumsi" ||
    chartMode === "produksi-konsumsi" ||
    (chartMode === "semua" && allSeriesVisibility.konsumsi);

  const renderCommodityFilterBar = () => (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap gap-1.5">
        {activeRegion.rows.map((row, idx) => {
          const selected = selectedCommodityIds.includes(row.commodityId);
          const color = SERIES_COLORS[idx % SERIES_COLORS.length];
          return (
            <button
              key={row.commodityId}
              type="button"
              onClick={() => toggleCommodityInChart(row.commodityId)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                selected
                  ? "border-slate-300 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: color }}
              />
              {row.commodityName}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => applyPreset("volatil")}
          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
        >
          Hortikultura
        </button>
        <button
          type="button"
          onClick={() => applyPreset("ikan")}
          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
        >
          Ikan &amp; Beras
        </button>
        <button
          type="button"
          onClick={() => applyPreset("semua")}
          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
        >
          Semua (10)
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Level & Year Selector Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-700">
              <Layers className="h-3.5 w-3.5" />
              <span>Hirarki Wilayah Data Harga (2 Level)</span>
              <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                Tahun {activeYear}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold text-slate-900">
              {activeRegion.displayName}
            </h2>
            <p className="text-xs text-slate-500">
              Pilih tahun data serta level Provinsi atau Kabupaten/Kota pantauan
              inflasi BPS
            </p>
          </div>

          <div className="flex flex-col gap-2.5 lg:items-end">
            {/* Year Filter + Level 1 */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/60 px-2.5 py-1.5">
                <Calendar className="h-3.5 w-3.5 text-blue-700" />
                <label
                  htmlFor="harga-year-select"
                  className="text-[11px] font-semibold uppercase tracking-wide text-blue-800"
                >
                  Tahun:
                </label>
                <select
                  id="harga-year-select"
                  value={activeYear}
                  onChange={(e) => handleYearChange(Number(e.target.value))}
                  className="rounded-lg border border-blue-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {AVAILABLE_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr} {yr === BASE_DATA_YEAR ? "(Tersedia)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <span className="hidden text-[11px] font-semibold uppercase tracking-wide text-slate-400 sm:inline">
                Level 1:
              </span>
              <button
                type="button"
                onClick={() =>
                  setSelectedRegionId(dataset.harga.provinsi.regionId)
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                  selectedRegionId === dataset.harga.provinsi.regionId
                    ? "bg-blue-600 text-white shadow-sm ring-2 ring-blue-600/20"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                1. Provinsi Sulawesi Utara
              </button>
            </div>

            {/* Level 2 */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Level 2:
              </span>
              {dataset.harga.kabkot.map((reg, idx) => {
                const active = selectedRegionId === reg.regionId;
                return (
                  <button
                    key={reg.regionId}
                    type="button"
                    onClick={() => setSelectedRegionId(reg.regionId)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? "bg-slate-900 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <MapPin className="h-3 w-3 opacity-75" />
                    <span>
                      {idx + 1}. {reg.displayName}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Empty Year Notice */}
      {kpis.maxFilledMonths === 0 && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <span className="font-semibold">
              Data harga untuk Tahun {activeYear} belum tersedia pada file Excel
              saat ini.
            </span>{" "}
            Struktur tabel dan grafik sudah disiapkan untuk tahun {activeYear}—Anda
            dapat memperbaruinya saat unggah file Excel tahun {activeYear} atau
            mengisi angka secara manual dengan mengaktifkan{" "}
            <span className="font-semibold">Mode Edit</span>.
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Cakupan Data Periode ({activeYear})
          </p>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              {kpis.maxFilledMonths} / 12 Bulan
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              {kpis.periodBadge}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {kpis.maxFilledMonths === 0
              ? `Belum ada catatan data tahun ${activeYear}`
              : kpis.maxFilledMonths < 12
              ? `Menunggu kelengkapan sisa bulan tahun ${activeYear}`
              : `Data tahun ${activeYear} sudah lengkap 12 bulan`}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Harga Tertinggi Bulan Terakhir
          </p>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              {kpis.maxPriceRow ? formatRupiah(kpis.maxPriceRow.val) : "—"}
            </span>
          </div>
          <p className="mt-1 truncate text-xs text-slate-600">
            {kpis.maxPriceRow
              ? `${kpis.maxPriceRow.row.commodityName} (${MONTH_LABELS[kpis.maxPriceRow.month]} ${activeYear})`
              : `Belum ada data tahun ${activeYear}`}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Kenaikan Tertinggi (MoM)
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-2xl font-bold tabular-nums text-rose-600">
              {kpis.maxIncreaseRow
                ? formatPercent(kpis.maxIncreaseRow.pct)
                : "—"}
            </span>
            {kpis.maxIncreaseRow && (
              <span className="inline-flex items-center rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700">
                <ArrowUpRight className="mr-0.5 h-3.5 w-3.5" />
                {MONTH_LABELS[kpis.maxIncreaseRow.latestMonth]} vs{" "}
                {MONTH_LABELS[kpis.maxIncreaseRow.prevMonth]}
              </span>
            )}
          </div>
          <p className="mt-1 truncate text-xs text-slate-600">
            {kpis.maxIncreaseRow
              ? kpis.maxIncreaseRow.row.commodityName
              : "Belum cukup periode"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Rata-rata Perubahan MoM (10 Komoditas)
          </p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span
              className={`text-2xl font-bold tabular-nums ${
                (kpis.avgMom ?? 0) > 0
                  ? "text-amber-600"
                  : "text-emerald-600"
              }`}
            >
              {formatPercent(kpis.avgMom)}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {activeRegion.level === "provinsi"
                ? "Level Provinsi"
                : "Level Kab/Kota"}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Perbandingan bulan terakhir terhadap bulan sebelumnya
          </p>
        </div>
      </div>

      {/* Charts Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-blue-600" />
              <h3 className="text-base font-bold text-slate-900">
                {chartTitle}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">{chartSubtitle}</p>
          </div>

          {/* Filter Mode Grafik */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setChartMode("semua")}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                chartMode === "semua"
                  ? "bg-cyan-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Semua
            </button>
            <button
              type="button"
              onClick={() => setChartMode("produksi-konsumsi")}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                chartMode === "produksi-konsumsi"
                  ? "bg-emerald-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Produksi &amp; Konsumsi
            </button>
            <button
              type="button"
              onClick={() => setChartMode("harga-konsumsi")}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                chartMode === "harga-konsumsi"
                  ? "bg-amber-500 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Harga &amp; Konsumsi
            </button>
            <button
              type="button"
              onClick={() => setChartMode("harga-produksi")}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                chartMode === "harga-produksi"
                  ? "bg-rose-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Harga &amp; Produksi
            </button>
            <button
              type="button"
              onClick={() => setChartMode("komoditas")}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                chartMode === "komoditas"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Tren Komoditas
            </button>
            <button
              type="button"
              onClick={() => setChartMode("wilayah")}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                chartMode === "wilayah"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Bandingkan 5 Wilayah
            </button>
          </div>
        </div>

        {/* Chart Top Controls */}
        {chartMode === "komoditas" ? (
          renderCommodityFilterBar()
        ) : chartMode === "wilayah" ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600">
              Pilih Komoditas Pembanding:
            </span>
            <select
              value={compareCommodityId}
              onChange={(e) => setCompareCommodityId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
            >
              {activeRegion.rows.map((r) => (
                <option key={r.commodityId} value={r.commodityId}>
                  {r.no}. {r.commodityName}
                </option>
              ))}
            </select>
          </div>
        ) : (
          /* Controls Atas untuk Mode Perbandingan Lintas Indikator */
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Pilih Wilayah (4 Kab/Kota + 1 Provinsi) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-600">
                  Wilayah:
                </span>
                {allRegions.map((reg) => {
                  const active = reg.regionId === selectedRegionId;
                  const shortLabel =
                    reg.level === "provinsi"
                      ? "Prov. Sulut"
                      : reg.displayName
                          .replace("Kabupaten ", "Kab. ")
                          .replace("Kota ", "Kota ");
                  return (
                    <button
                      key={reg.regionId}
                      type="button"
                      onClick={() => setSelectedRegionId(reg.regionId)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                        active
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>

              {/* Filter Indikator Khusus Mode "Semua" */}
              {chartMode === "semua" && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Filter Indikator:
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleAllSeries("harga")}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      allSeriesVisibility.harga
                        ? "border-blue-200 bg-blue-50 text-blue-800"
                        : "border-slate-200 bg-white text-slate-400"
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                    Harga
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAllSeries("produksi")}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      allSeriesVisibility.produksi
                        ? "border-teal-200 bg-teal-50 text-teal-800"
                        : "border-slate-200 bg-white text-slate-400"
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-teal-600" />
                    Produksi
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleAllSeries("konsumsi")}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      allSeriesVisibility.konsumsi
                        ? "border-violet-200 bg-violet-50 text-violet-800"
                        : "border-slate-200 bg-white text-slate-400"
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full bg-violet-600" />
                    Konsumsi (÷12)
                  </button>
                </div>
              )}
            </div>

            {/* Ringkasan Cepat Indikator & Catatan Konsumsi ÷ 12 */}
            {isSingleComparisonCommodity &&
            crossIndicatorComparison.primaryStat ? (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                {showHargaLine && (
                  <span className="rounded-lg border border-blue-100 bg-blue-50/70 px-2.5 py-1 font-medium text-blue-900">
                    Rata-rata Harga:{" "}
                    <strong>
                      {crossIndicatorComparison.primaryStat.avgHarga !== null
                        ? formatRupiah(
                            crossIndicatorComparison.primaryStat.avgHarga
                          )
                        : "Belum tersedia"}
                    </strong>
                  </span>
                )}
                {showProduksiLine && (
                  <span className="rounded-lg border border-teal-100 bg-teal-50/70 px-2.5 py-1 font-medium text-teal-900">
                    Total Produksi:{" "}
                    <strong>
                      {crossIndicatorComparison.primaryStat.totalProduksi !==
                      null
                        ? `${formatNumberID(
                            crossIndicatorComparison.primaryStat.totalProduksi
                          )} ${crossIndicatorComparison.primaryStat.prodUnit}`
                        : "Belum tersedia"}
                    </strong>
                  </span>
                )}
                {showKonsumsiLine && (
                  <span className="rounded-lg border border-violet-100 bg-violet-50/70 px-2.5 py-1 font-medium text-violet-900">
                    Konsumsi Prov. Sulut:{" "}
                    <strong>
                      {crossIndicatorComparison.primaryStat.consAnnualTotal !==
                        null &&
                      crossIndicatorComparison.primaryStat
                        .consMonthlyAdjusted !== null
                        ? `${formatNumberID(
                            crossIndicatorComparison.primaryStat.consAnnualTotal
                          )} ${
                            crossIndicatorComparison.primaryStat.consUnit
                          }/thn → ${formatNumberID(
                            crossIndicatorComparison.primaryStat
                              .consMonthlyAdjusted
                          )} ${
                            crossIndicatorComparison.primaryStat.consUnit
                          }/bln (÷12)`
                        : "Belum tersedia (Tahunan ÷ 12)"}
                    </strong>
                  </span>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">
                <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium">
                  Menampilkan{" "}
                  <strong>{activeComparisonCommodities.length} komoditas</strong>{" "}
                  sekaligus • Gunakan filter komoditas di bawah grafik untuk
                  memilih atau mengubah kombinasi.
                </span>
              </div>
            )}
          </div>
        )}

        {/* Chart Canvas */}
        {isCrossComparisonMode ? (
          <>
            <div className="mt-4 h-[350px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={crossIndicatorComparison.chartData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                    axisLine={{ stroke: "#cbd5e1" }}
                  />

                  {/* Left Y-Axis: Harga */}
                  <YAxis
                    yAxisId="harga"
                    orientation="left"
                    hide={!showHargaLine}
                    tick={{ fontSize: 11, fill: "#2563eb" }}
                    axisLine={{ stroke: "#93c5fd" }}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                  />

                  {/* Right / Left Y-Axis: Produksi */}
                  <YAxis
                    yAxisId="produksi"
                    orientation={showHargaLine ? "right" : "left"}
                    hide={!showProduksiLine}
                    tick={{ fontSize: 11, fill: "#0d9488" }}
                    axisLine={{ stroke: "#5eead4" }}
                    tickFormatter={(v) =>
                      Number(v) >= 1000
                        ? `${(Number(v) / 1000).toFixed(1).replace(".", ",")}rb`
                        : formatNumberID(Number(v))
                    }
                  />

                  {/* Right Y-Axis: Konsumsi (Tahunan ÷ 12) */}
                  <YAxis
                    yAxisId="konsumsi"
                    orientation="right"
                    hide={!showKonsumsiLine}
                    tick={{ fontSize: 11, fill: "#7c3aed" }}
                    axisLine={{ stroke: "#c4b5fd" }}
                    tickFormatter={(v) => formatNumberID(Number(v))}
                  />

                  <Tooltip
                    formatter={(value, name) => {
                      const numVal =
                        typeof value === "number" ? value : Number(value);
                      const [commId, metric] = String(name).split("__");
                      const stat =
                        crossIndicatorComparison.perCommodityStats.get(commId);
                      const commName = stat?.commodityName ?? commId;

                      if (metric === "harga") {
                        return [
                          Number.isFinite(numVal) ? formatRupiah(numVal) : "—",
                          `${commName} — Harga (${stat?.hargaUnit || "Rp/Kg"})`,
                        ];
                      }
                      if (metric === "produksi") {
                        return [
                          Number.isFinite(numVal)
                            ? `${formatNumberID(numVal)} ${
                                stat?.prodUnit || "kuintal"
                              }`
                            : "—",
                          `${commName} — Produksi`,
                        ];
                      }
                      return [
                        Number.isFinite(numVal)
                          ? `${formatNumberID(numVal)} ${
                              stat?.consUnit || "Kg/Kapita"
                            }/bln (Tahunan ÷ 12)`
                          : "—",
                        `${commName} — Konsumsi`,
                      ];
                    }}
                    contentStyle={{
                      borderRadius: "12px",
                      borderColor: "#e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend
                    formatter={(val) => {
                      const [commId, metric] = String(val).split("__");
                      const stat =
                        crossIndicatorComparison.perCommodityStats.get(commId);
                      const commName = stat?.commodityName ?? commId;

                      if (isSingleComparisonCommodity) {
                        if (metric === "harga") {
                          return `Harga (${stat?.hargaUnit || "Rp/Kg"})`;
                        }
                        if (metric === "produksi") {
                          return `Produksi (${stat?.prodUnit || "kuintal"})`;
                        }
                        return `Konsumsi (${
                          stat?.consUnit || "Kg/Kapita"
                        } • Tahunan ÷ 12)`;
                      }

                      if (metric === "harga") return `${commName} (Harga)`;
                      if (metric === "produksi")
                        return `${commName} (Produksi)`;
                      return `${commName} (Konsumsi ÷12)`;
                    }}
                    wrapperStyle={{ fontSize: "12px" }}
                  />

                  {activeComparisonCommodities.map(({ row, color }) => (
                    <React.Fragment key={row.commodityId}>
                      {showHargaLine && (
                        <Line
                          yAxisId="harga"
                          type="monotone"
                          dataKey={`${row.commodityId}__harga`}
                          name={`${row.commodityId}__harga`}
                          stroke={
                            isSingleComparisonCommodity ? "#2563eb" : color
                          }
                          strokeWidth={2.4}
                          dot={{ r: 3 }}
                          activeDot={{ r: 5 }}
                          connectNulls={false}
                        />
                      )}

                      {showProduksiLine && (
                        <Line
                          yAxisId="produksi"
                          type="monotone"
                          dataKey={`${row.commodityId}__produksi`}
                          name={`${row.commodityId}__produksi`}
                          stroke={
                            isSingleComparisonCommodity ? "#0d9488" : color
                          }
                          strokeDasharray={
                            isSingleComparisonCommodity ? undefined : "6 3"
                          }
                          strokeWidth={2.4}
                          dot={{ r: 3 }}
                          activeDot={{ r: 5 }}
                          connectNulls={false}
                        />
                      )}

                      {showKonsumsiLine && (
                        <Line
                          yAxisId="konsumsi"
                          type="monotone"
                          dataKey={`${row.commodityId}__konsumsi`}
                          name={`${row.commodityId}__konsumsi`}
                          stroke={
                            isSingleComparisonCommodity ? "#7c3aed" : color
                          }
                          strokeDasharray={
                            isSingleComparisonCommodity ? "6 3" : "2 3"
                          }
                          strokeWidth={2.4}
                          dot={{ r: 3 }}
                          activeDot={{ r: 5 }}
                          connectNulls={false}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Filter Komoditas & Preset di Area Bawah Grafik */}
            <div className="border-t border-slate-100 pt-2">
              {renderCommodityFilterBar()}
            </div>
          </>
        ) : chartMode === "komoditas" ? (
          <div className="mt-4 h-[340px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={commodityChartData}
                margin={{ top: 10, right: 16, left: 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                />
                <Tooltip
                  formatter={(value, name) => {
                    const row = activeRegion.rows.find(
                      (r) => r.commodityId === String(name)
                    );
                    const numVal =
                      typeof value === "number" ? value : Number(value);
                    return [
                      Number.isFinite(numVal) ? formatRupiah(numVal) : "—",
                      row?.commodityName ?? String(name),
                    ];
                  }}
                  contentStyle={{
                    borderRadius: "12px",
                    borderColor: "#e2e8f0",
                    fontSize: "12px",
                  }}
                />
                <Legend
                  formatter={(val) =>
                    activeRegion.rows.find((r) => r.commodityId === val)
                      ?.commodityName ?? val
                  }
                  wrapperStyle={{ fontSize: "12px" }}
                />
                {activeRegion.rows.map((row, idx) =>
                  selectedCommodityIds.includes(row.commodityId) ? (
                    <Line
                      key={row.commodityId}
                      type="monotone"
                      dataKey={row.commodityId}
                      name={row.commodityId}
                      stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                      strokeWidth={2.4}
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                      connectNulls={false}
                    />
                  ) : null
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="h-[320px] lg:col-span-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={regionCompareChartData}
                  margin={{ top: 10, right: 16, left: 10, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 12, fill: "#64748b" }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                  />
                  <Tooltip
                    formatter={(value, name) => {
                      const reg = allRegions.find(
                        (r) => r.regionId === String(name)
                      );
                      const numVal =
                        typeof value === "number" ? value : Number(value);
                      return [
                        Number.isFinite(numVal) ? formatRupiah(numVal) : "—",
                        reg?.displayName ?? String(name),
                      ];
                    }}
                    contentStyle={{
                      borderRadius: "12px",
                      borderColor: "#e2e8f0",
                      fontSize: "12px",
                    }}
                  />
                  <Legend
                    formatter={(val) =>
                      allRegions.find((r) => r.regionId === val)?.displayName ??
                      val
                    }
                    wrapperStyle={{ fontSize: "11px" }}
                  />
                  {allRegions.map((reg, idx) => (
                    <Line
                      key={reg.regionId}
                      type="monotone"
                      dataKey={reg.regionId}
                      name={reg.regionId}
                      stroke={SERIES_COLORS[idx % SERIES_COLORS.length]}
                      strokeWidth={reg.level === "provinsi" ? 3 : 2}
                      strokeDasharray={
                        reg.level === "provinsi" ? undefined : "4 2"
                      }
                      dot={{ r: 2.5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="h-[320px] rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <p className="mb-2 text-xs font-semibold text-slate-700">
                Harga Bulan Terakhir per Wilayah ({compareCommodityName} •{" "}
                {activeYear})
              </p>
              <ResponsiveContainer width="100%" height="90%">
                <BarChart
                  data={latestBarData}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10, fill: "#64748b" }}
                    tickFormatter={(v) => `${Math.round(Number(v) / 1000)}rb`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={96}
                    tick={{ fontSize: 10, fill: "#334155" }}
                  />
                  <Tooltip
                    formatter={(val) => [
                      formatRupiah(Number(val)),
                      "Harga Terbaru",
                    ]}
                    contentStyle={{
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="value"
                    fill="#2563eb"
                    radius={[0, 6, 6, 0]}
                    barSize={20}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>

      {/* Price Data Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Tabel Data Harga — {activeRegion.displayName} (Tahun {activeYear})
            </h3>
            <p className="text-xs text-slate-500">
              10 Komoditas Pendorong Inflasi (Satuan: Rp/Kg) • Klik baris untuk
              fokus di grafik
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Cari komoditas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "no" | "latest" | "mom")
              }
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:outline-none"
            >
              <option value="no">Urut: Nomor Asli</option>
              <option value="latest">Urut: Harga Tertinggi</option>
              <option value="mom">Urut: Kenaikan MoM</option>
            </select>
          </div>
        </div>

        {editMode && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-800">
            <Edit3 className="h-3.5 w-3.5" />
            Mode Edit Aktif (Tahun {activeYear}): Klik sel bulan untuk mengubah
            atau melengkapi data harga tahun {activeYear}.
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-3 text-center">
                  No
                </th>
                <th className="sticky left-10 z-10 bg-slate-50 px-3 py-3">
                  Komoditas
                </th>
                <th className="px-2.5 py-3">Satuan</th>
                {MONTH_KEYS.map((mk) => (
                  <th key={mk} className="px-2.5 py-3 text-right">
                    {MONTH_LABELS[mk]}
                  </th>
                ))}
                <th className="bg-blue-50/50 px-3 py-3 text-right text-blue-800">
                  Rata-rata
                </th>
                <th className="px-3 py-3 text-right">MoM</th>
                <th className="px-3 py-3">Sumber</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.map((row) => {
                const rowValues = getRowValuesByYear(row, activeYear);
                const latest = getLatestValue(rowValues);
                const avg = getAverage(rowValues);
                const { min, max } = getMinMax(rowValues);
                const isFocused = selectedCommodityIds.includes(
                  row.commodityId
                );

                return (
                  <tr
                    key={row.commodityId}
                    onClick={() => {
                      if (!editMode) {
                        setCompareCommodityId(row.commodityId);
                        if (!isFocused) toggleCommodityInChart(row.commodityId);
                      }
                    }}
                    className={`transition-colors hover:bg-blue-50/40 ${
                      !editMode ? "cursor-pointer" : ""
                    }`}
                  >
                    <td className="sticky left-0 z-10 bg-white px-3 py-2.5 text-center font-medium text-slate-500">
                      {row.no}
                    </td>
                    <td className="sticky left-10 z-10 bg-white px-3 py-2.5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isFocused ? "bg-blue-600" : "bg-slate-300"
                          }`}
                        />
                        <span>{row.commodityName}</span>
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5 text-slate-500">{row.unit}</td>
                    {MONTH_KEYS.map((mk) => {
                      const val = rowValues[mk];
                      const isPeak = val !== null && max !== null && val === max;
                      const isLow = val !== null && min !== null && val === min;
                      return (
                        <td
                          key={mk}
                          className={`px-2.5 py-2.5 text-right tabular-nums ${
                            val === null
                              ? "text-slate-300"
                              : isPeak
                              ? "font-bold text-rose-600"
                              : isLow
                              ? "font-bold text-green-600"
                              : "text-slate-700"
                          }`}
                        >
                          {editMode ? (
                            <input
                              key={`${activeRegion.regionId}-${row.commodityId}-${mk}-${activeYear}`}
                              type="text"
                              defaultValue={val ?? ""}
                              placeholder="—"
                              onBlur={(e) => {
                                const parsed = parseLocalizedNumber(
                                  e.target.value
                                );
                                onUpdateCell(
                                  activeRegion.regionId,
                                  row.commodityId,
                                  mk,
                                  parsed,
                                  activeYear
                                );
                              }}
                              className="w-16 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-right text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                            />
                          ) : val !== null ? (
                            val.toLocaleString("id-ID")
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                    <td className="bg-blue-50/30 px-3 py-2.5 text-right font-semibold tabular-nums text-blue-900">
                      {avg !== null
                        ? Math.round(avg).toLocaleString("id-ID")
                        : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {latest.momPct === null ? (
                        <span className="text-slate-300">—</span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            latest.momPct > 0
                              ? "bg-rose-50 text-rose-700"
                              : latest.momPct < 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {latest.momPct > 0 ? (
                            <ArrowUpRight className="h-3 w-3" />
                          ) : latest.momPct < 0 ? (
                            <ArrowDownRight className="h-3 w-3" />
                          ) : null}
                          {formatMomTwoDecimals(latest.momPct)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-500">
                      {row.source ? (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {row.source}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}