"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertCircle,
  Building2,
  Edit3,
  Info,
  Layers,
  MapPin,
  Table2,
  Trophy,
} from "lucide-react";
import {
  MONTH_KEYS,
  MONTH_LABELS,
  MonthKey,
  PkhDataset,
  RegionBlock,
} from "../lib/pkh-types";
import {
  formatNumberID,
  formatPercent,
  formatRupiah,
  getAverage,
  getBlockCompleteness,
  getSum,
  parseLocalizedNumber,
} from "../lib/pkh-utils";
import SulutThematicMap, {
  MapDisplayMode,
  MapRegionDatum,
  ProvinceMapDatum,
} from "./SulutThematicMap";

interface ProduksiSectionProps {
  dataset: PkhDataset;
  editMode: boolean;
  onUpdateCell: (
    regionId: string,
    commodityId: string,
    month: MonthKey,
    value: number | null
  ) => void;
}

function getRegionOfficialOrder(reg: {
  regionId?: string;
  displayName?: string;
  regionName?: string;
  topoName?: string;
}): number {
  const text = `${reg.displayName ?? ""} ${reg.regionName ?? ""} ${
    reg.topoName ?? ""
  } ${reg.regionId ?? ""}`.toLowerCase();

  // Kabupaten (urutan 7101 - 7111)
  if (
    text.includes("bolaang mongondow utara") ||
    text.includes("bolmong utara") ||
    text.includes("bolmut")
  ) {
    return 7;
  }
  if (
    text.includes("bolaang mongondow timur") ||
    text.includes("bolmong timur") ||
    text.includes("boltim")
  ) {
    return 9;
  }
  if (
    text.includes("bolaang mongondow selatan") ||
    text.includes("bolmong selatan") ||
    text.includes("bolsel")
  ) {
    return 10;
  }
  if (text.includes("bolaang mongondow") || text.includes("bolmong")) {
    return 0;
  }
  if (text.includes("minahasa selatan") || text.includes("minsel")) {
    return 4;
  }
  if (text.includes("minahasa utara") || text.includes("minut")) {
    return 5;
  }
  if (text.includes("minahasa tenggara") || text.includes("mitra")) {
    return 6;
  }
  if (text.includes("minahasa")) {
    return 1;
  }
  if (text.includes("sangihe")) {
    return 2;
  }
  if (text.includes("talaud")) {
    return 3;
  }
  if (
    text.includes("siau") ||
    text.includes("sitaro") ||
    text.includes("tagulandang")
  ) {
    return 8;
  }

  // Kota (urutan 7171 - 7174)
  if (text.includes("manado")) {
    return 11;
  }
  if (text.includes("bitung")) {
    return 12;
  }
  if (text.includes("tomohon")) {
    return 13;
  }
  if (text.includes("kotamobagu")) {
    return 14;
  }

  return 99;
}

export default function ProduksiSection({
  dataset,
  editMode,
  onUpdateCell,
}: ProduksiSectionProps) {
  const [selectedRegionId, setSelectedRegionId] = useState<string>(
    dataset.produksi.provinsi.regionId
  );
  const [focusVersion, setFocusVersion] = useState<number>(0);
  const [mapCommodityId, setMapCommodityId] = useState<string>("cabai-rawit");
  const [mapPeriod, setMapPeriod] = useState<
    "total2026" | "total2025" | MonthKey
  >("total2026");
  const [mapMode, setMapMode] = useState<MapDisplayMode>("produksi");
  const [tableView, setTableView] = useState<
    "region" | "matrix" | "cabai-compare"
  >("region");

  const handleSelectRegion = (regionId: string) => {
    setSelectedRegionId(regionId);
    setFocusVersion((v) => v + 1);
  };

  const isBerasProdOnlyMode =
    mapCommodityId === "beras" && mapMode !== "harga";

  const effectiveMapPeriod: "total2026" | "total2025" | MonthKey =
    isBerasProdOnlyMode &&
    mapPeriod !== "total2026" &&
    mapPeriod !== "total2025"
      ? "total2026"
      : mapPeriod;

  const sortedKabkot = useMemo(() => {
    return [...dataset.produksi.kabkot].sort(
      (a, b) => getRegionOfficialOrder(a) - getRegionOfficialOrder(b)
    );
  }, [dataset]);

  const activeRegion: RegionBlock = useMemo(() => {
    if (selectedRegionId === dataset.produksi.provinsi.regionId) {
      return dataset.produksi.provinsi;
    }
    return (
      dataset.produksi.kabkot.find((r) => r.regionId === selectedRegionId) ??
      dataset.produksi.provinsi
    );
  }, [dataset, selectedRegionId]);

  const activeCommodityDef =
    dataset.produksi.provinsi.rows.find(
      (r) => r.commodityId === mapCommodityId
    ) ?? dataset.produksi.provinsi.rows[0];

  const periodLabel = useMemo(() => {
    if (effectiveMapPeriod === "total2026") return "Total 2026 (Jan–Nov)";
    if (effectiveMapPeriod === "total2025")
      return "Total Tahun 2025 (Cabai Rawit)";
    return `${MONTH_LABELS[effectiveMapPeriod]} 2026`;
  }, [effectiveMapPeriod]);

  // Hitung data Produksi (Total) & Harga (Rata-rata 5 Area) untuk seluruh 15 Kab/Kota
  const mapRegionsData: MapRegionDatum[] = useMemo(() => {
    const hargaByRegionId = new Map<string, number>();

    dataset.harga.kabkot.forEach((hReg) => {
      const hRow = hReg.rows.find((r) => r.commodityId === mapCommodityId);
      if (!hRow) return;
      const hVal =
        effectiveMapPeriod === "total2026" || effectiveMapPeriod === "total2025"
          ? getAverage(hRow.values)
          : hRow.values[effectiveMapPeriod];
      if (hVal !== null && hVal > 0) {
        hargaByRegionId.set(hReg.regionId, hVal);
      }
    });

    // Ambil 5 area Kab/Kota dengan data Harga
    const top5HargaList = Array.from(hargaByRegionId.entries())
      .map(([regionId, val]) => ({ regionId, val }))
      .sort((a, b) => b.val - a.val)
      .slice(0, 5);

    const top5HargaMap = new Map<string, { val: number; rank: number }>();
    top5HargaList.forEach((item, idx) => {
      top5HargaMap.set(item.regionId, { val: item.val, rank: idx + 1 });
    });

    const rawItems = sortedKabkot.map((reg) => {
      let prodVal: number | null = null;
      if (
        mapCommodityId === "cabai-rawit" &&
        effectiveMapPeriod === "total2025"
      ) {
        const comp = dataset.produksi.cabaiRawitComparison.find(
          (c) => c.regionId === reg.regionId
        );
        prodVal = comp && comp.total2025 > 0 ? comp.total2025 : null;
      } else {
        const row = reg.rows.find((r) => r.commodityId === mapCommodityId);
        if (row) {
          prodVal =
            effectiveMapPeriod === "total2026"
              ? getSum(row.values)
              : effectiveMapPeriod === "total2025"
              ? null
              : row.values[effectiveMapPeriod];
        }
      }

      const hargaEntry = top5HargaMap.get(reg.regionId);

      return {
        topoName: reg.topoName ?? reg.regionName,
        regionId: reg.regionId,
        displayName: reg.displayName,
        value: prodVal,
        isPrimaryList: Boolean(reg.isPrimaryList),
        hargaValue: hargaEntry ? hargaEntry.val : null,
        hargaRank: hargaEntry ? hargaEntry.rank : null,
        inTop5Harga: Boolean(hargaEntry),
      };
    });

    const totalProdSum = rawItems.reduce(
      (acc, item) => acc + (item.value ?? 0),
      0
    );

    const sortedProdWithVal = [...rawItems]
      .filter((x) => x.value !== null && x.value > 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    const top5ProdIds = new Set(
      sortedProdWithVal.slice(0, 5).map((x) => x.regionId)
    );

    return rawItems.map((item) => {
      const rankIdx = sortedProdWithVal.findIndex(
        (x) => x.regionId === item.regionId
      );
      return {
        ...item,
        sharePct:
          item.value !== null && totalProdSum > 0
            ? (item.value / totalProdSum) * 100
            : null,
        rank: rankIdx >= 0 ? rankIdx + 1 : null,
        inTop5Prod: top5ProdIds.has(item.regionId),
      };
    });
  }, [dataset, sortedKabkot, mapCommodityId, effectiveMapPeriod]);

  const rankedRegions = useMemo(() => {
    return [...mapRegionsData]
      .filter((r) => r.value !== null)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  }, [mapRegionsData]);

  const rankedHargaRegions = useMemo(() => {
    return [...mapRegionsData]
      .filter((r) => r.inTop5Harga && r.hargaValue !== null)
      .sort((a, b) => (b.hargaValue ?? 0) - (a.hargaValue ?? 0));
  }, [mapRegionsData]);

  // Data Produksi untuk daftar Kab/Kota yang sama dengan Area Harga
  const produksiForHargaAreas = useMemo(() => {
    return [...rankedHargaRegions].sort(
      (a, b) => (b.value ?? -1) - (a.value ?? -1)
    );
  }, [rankedHargaRegions]);

  const provTotalForSelected = useMemo(() => {
    if (
      mapCommodityId === "cabai-rawit" &&
      effectiveMapPeriod === "total2025"
    ) {
      const sum2025 = dataset.produksi.cabaiRawitComparison.reduce(
        (acc, c) => acc + c.total2025,
        0
      );
      return sum2025 > 0 ? sum2025 : null;
    }
    const provRow = dataset.produksi.provinsi.rows.find(
      (r) => r.commodityId === mapCommodityId
    );
    if (!provRow) return null;
    if (effectiveMapPeriod === "total2026") return getSum(provRow.values);
    if (effectiveMapPeriod === "total2025") return null;
    return provRow.values[effectiveMapPeriod];
  }, [dataset, mapCommodityId, effectiveMapPeriod]);

  const provAvgHargaForSelected = useMemo(() => {
    const provHargaRow = dataset.harga.provinsi.rows.find(
      (r) => r.commodityId === mapCommodityId
    );
    if (!provHargaRow) return null;
    if (
      effectiveMapPeriod === "total2026" ||
      effectiveMapPeriod === "total2025"
    ) {
      return getAverage(provHargaRow.values);
    }
    return provHargaRow.values[effectiveMapPeriod];
  }, [dataset, mapCommodityId, effectiveMapPeriod]);

  const provinceMapDatum: ProvinceMapDatum = useMemo(
    () => ({
      regionId: dataset.produksi.provinsi.regionId,
      displayName: dataset.produksi.provinsi.displayName,
      value: provTotalForSelected,
      hargaValue: provAvgHargaForSelected,
    }),
    [
      dataset.produksi.provinsi.regionId,
      dataset.produksi.provinsi.displayName,
      provTotalForSelected,
      provAvgHargaForSelected,
    ]
  );

  const sortedCabaiComparison = useMemo(() => {
    return [...dataset.produksi.cabaiRawitComparison].sort(
      (a, b) => getRegionOfficialOrder(a) - getRegionOfficialOrder(b)
    );
  }, [dataset]);

  const cabaiBarData = useMemo(() => {
    return sortedCabaiComparison.map((c) => ({
      name: c.topoName
        .replace("Bolaang Mongondow ", "Bolmong ")
        .replace("Kepulauan ", "Kep. ")
        .replace("Siau Tagulandang Biaro", "Sitaro")
        .replace("Minahasa ", "Min. "),
      "2025": Number(c.total2025.toFixed(2)),
      "2026": Number(c.total2026.toFixed(2)),
    }));
  }, [sortedCabaiComparison]);

  const activeCompleteness = getBlockCompleteness(activeRegion);
  const provRegionId = dataset.produksi.provinsi.regionId;

  return (
    <div className="space-y-6">
      {/* Level Selector Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700">
                <Layers className="h-3.5 w-3.5" />
                Hirarki Wilayah Data Produksi (2 Level)
              </div>
              <h2 className="mt-1 text-lg font-bold text-slate-900">
                {activeRegion.displayName}
              </h2>
              <p className="text-xs text-slate-500">
                Kelengkapan data wilayah ini:{" "}
                <span className="font-semibold text-slate-700">
                  {activeCompleteness.filledRows}/{activeCompleteness.totalRows}{" "}
                  komoditas
                </span>{" "}
                memiliki catatan angka • Klik peta atau tombol wilayah di bawah
                untuk berpindah level &amp; memfokuskan peta
              </p>
            </div>

            {/* Level 1 */}
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Level 1:
              </span>
              <button
                type="button"
                onClick={() => handleSelectRegion(provRegionId)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                  selectedRegionId === provRegionId
                    ? "bg-teal-700 text-white shadow-sm ring-2 ring-teal-600/20"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <Building2 className="h-3.5 w-3.5" />
                1. Provinsi Sulawesi Utara
              </button>
            </div>
          </div>

          {/* Level 2: 15 Kabupaten/Kota sesuai urutan wilayah */}
          <div className="border-t border-slate-100 pt-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Level 2 — 15 Kabupaten / Kota :
              </span>
              <span className="text-[11px] text-slate-400">
                Menampilkan data riil sesuai sheet Produksi pada sumber data
                aktif
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sortedKabkot.map((reg, idx) => {
                const active = selectedRegionId === reg.regionId;
                return (
                  <button
                    key={reg.regionId}
                    type="button"
                    onClick={() => handleSelectRegion(reg.regionId)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? "bg-slate-900 text-white shadow-sm"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:bg-teal-50/40"
                    }`}
                  >
                    <MapPin className="h-3 w-3 opacity-70" />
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

      {/* Thematic Map (Full-Width Landscape) + Ranking Panel */}
      <div className="space-y-4">
        {/* Map Filter Controls */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="prod-map-comm"
                className="text-xs font-semibold text-slate-600"
              >
                Komoditas Peta:
              </label>
              <select
                id="prod-map-comm"
                value={mapCommodityId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setMapCommodityId(nextId);
                  if (nextId !== "cabai-rawit" && mapPeriod === "total2025") {
                    setMapPeriod("total2026");
                  }
                  if (nextId === "beras" && mapMode !== "harga") {
                    setMapPeriod("total2026");
                  }
                }}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
              >
                {dataset.produksi.provinsi.rows.map((r) => (
                  <option key={r.commodityId} value={r.commodityId}>
                    {r.no}. {r.commodityName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="prod-map-period"
                className="text-xs font-semibold text-slate-600"
              >
                Periode:
              </label>
              <select
                id="prod-map-period"
                value={effectiveMapPeriod}
                onChange={(e) =>
                  setMapPeriod(
                    e.target.value as "total2026" | "total2025" | MonthKey
                  )
                }
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-teal-600 focus:bg-white focus:outline-none"
              >
                <option value="total2026">
                  {isBerasProdOnlyMode
                    ? "Total 2026 (Hanya Total Tahunan)"
                    : "Total / Rata-rata 2026 (Jan–Nov)"}
                </option>
                {mapCommodityId === "cabai-rawit" && (
                  <option value="total2025">Total 2025 (Pembanding)</option>
                )}
                {MONTH_KEYS.map((mk) => (
                  <option
                    key={mk}
                    value={mk}
                    disabled={isBerasProdOnlyMode}
                  >
                    {MONTH_LABELS[mk]} 2026
                    {isBerasProdOnlyMode ? " (Hanya Total)" : ""}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {(mapMode === "produksi" || mapMode === "harga-produksi") && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Total Produksi Sulut:</span>
                <span className="rounded-lg bg-teal-50 px-2.5 py-1 font-bold tabular-nums text-teal-800">
                  {provTotalForSelected !== null
                    ? `${formatNumberID(provTotalForSelected)} ${
                        activeCommodityDef.unit || "kuintal"
                      }`
                    : "Belum tersedia"}
                </span>
              </div>
            )}

            {(mapMode === "harga" || mapMode === "harga-produksi") && (
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">Rata-rata Harga Sulut:</span>
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-bold tabular-nums text-amber-800">
                  {provAvgHargaForSelected !== null
                    ? formatRupiah(provAvgHargaForSelected)
                    : "Belum tersedia"}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Notice if selected commodity lacks Kab/Kota breakdown */}
        {mapMode !== "harga" && rankedRegions.length === 0 && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div>
              <span className="font-semibold">
                Rincian Kabupaten/Kota untuk {activeCommodityDef.commodityName}{" "}
                belum diisi pada sheet Produksi.
              </span>{" "}
              {provTotalForSelected !== null
                ? `Angka agregat Provinsi Sulawesi Utara tercatat sebesar ${formatNumberID(
                    provTotalForSelected
                  )} ${activeCommodityDef.unit || "kuintal"}.`
                : activeCommodityDef.note ??
                  "Peta tematik dan peringkat akan otomatis terisi setelah angka kabupaten/kota ditambahkan di spreadsheet."}
            </div>
          </div>
        )}

        {/* Map: Full-Width Landscape */}
        <div className="w-full">
          <SulutThematicMap
            provinceDatum={provinceMapDatum}
            regionsData={mapRegionsData}
            selectedRegionId={selectedRegionId}
            focusVersion={focusVersion}
            onSelectRegion={handleSelectRegion}
            onResetToProvince={() => handleSelectRegion(provRegionId)}
            commodityName={activeCommodityDef.commodityName}
            periodLabel={periodLabel}
            unit={activeCommodityDef.unit || "kuintal"}
            mapMode={mapMode}
            onChangeMapMode={(nextMode) => {
              setMapMode(nextMode);
              if (mapCommodityId === "beras" && nextMode !== "harga") {
                setMapPeriod("total2026");
              }
            }}
          />
        </div>

        {/* Regional Ranking / Summary Panel */}
        {mapMode === "harga" ? (
          <div className="w-full rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Provinsi &amp; 5 Area Pemantauan Harga (Rata-rata) —{" "}
                  {activeCommodityDef.commodityName}
                </h3>
                <span className="hidden text-xs text-slate-400 sm:inline">
                  ({periodLabel})
                </span>
              </div>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                Provinsi + {rankedHargaRegions.length}/5 area harga
              </span>
            </div>

            {rankedHargaRegions.length === 0 &&
            provAvgHargaForSelected === null ? (
              <div className="flex flex-col items-center justify-center p-6 text-center">
                <AlertCircle className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-600">
                  Belum ada data harga untuk {activeCommodityDef.commodityName}
                </p>
              </div>
            ) : (
              <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                {/* Kartu Area Provinsi Sulawesi Utara */}
                <button
                  type="button"
                  onClick={() => handleSelectRegion(provRegionId)}
                  className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                    selectedRegionId === provRegionId
                      ? "border-amber-600 bg-amber-50/90 ring-1 ring-amber-600/30"
                      : "border-amber-200/80 bg-amber-50/40 hover:border-amber-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 truncate">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span className="truncate text-xs font-bold text-slate-900">
                        Provinsi Sulawesi Utara
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold tabular-nums text-amber-800">
                      {provAvgHargaForSelected !== null
                        ? formatRupiah(provAvgHargaForSelected)
                        : "—"}
                    </span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-900">
                      Provinsi
                    </span>
                  </div>

                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/70">
                    <div
                      className="h-full rounded-full bg-amber-600"
                      style={{
                        width: provAvgHargaForSelected !== null ? "100%" : "0%",
                      }}
                    />
                  </div>
                </button>

                {/* 5 Area Kab/Kota Harga */}
                {rankedHargaRegions.map((item) => {
                  const maxH = rankedHargaRegions[0]?.hargaValue || 1;
                  const barPct =
                    item.hargaValue && maxH > 0
                      ? (item.hargaValue / maxH) * 100
                      : 0;
                  const isSel = item.regionId === selectedRegionId;

                  return (
                    <button
                      key={item.regionId}
                      type="button"
                      onClick={() => handleSelectRegion(item.regionId)}
                      className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                        isSel
                          ? "border-amber-600 bg-amber-50/70 ring-1 ring-amber-600/20"
                          : "border-slate-100 bg-slate-50/60 hover:border-amber-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                            item.hargaRank === 1
                              ? "bg-amber-200 text-amber-900"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {item.hargaRank}
                        </span>
                        <span className="truncate text-xs font-semibold text-slate-800">
                          {item.displayName}
                        </span>
                      </div>

                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold tabular-nums text-amber-800">
                          {formatRupiah(item.hargaValue)}
                        </span>
                        <span className="text-[10px] font-medium text-slate-500">
                          Rata-rata
                        </span>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-amber-500"
                          style={{ width: `${Math.max(barPct, 4)}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        ) : mapMode === "harga-produksi" ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Provinsi + Area Kab/Kota yang sama dengan Area Harga (Total Produksi) */}
            <div className="rounded-2xl border border-teal-200/80 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-teal-600" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Area Produksi — Provinsi &amp; 5 Pemantauan (Total)
                  </h3>
                </div>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                  Provinsi + {produksiForHargaAreas.length}/5 area
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {/* Provinsi Sulawesi Utara */}
                <button
                  type="button"
                  onClick={() => handleSelectRegion(provRegionId)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    selectedRegionId === provRegionId
                      ? "border-teal-600 bg-teal-50/90 ring-1 ring-teal-600/20"
                      : "border-teal-200/80 bg-teal-50/40 hover:border-teal-400"
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Building2 className="h-4 w-4 shrink-0 text-teal-700" />
                    <span className="truncate font-bold text-slate-900">
                      Provinsi Sulawesi Utara
                    </span>
                    <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-teal-900">
                      Provinsi
                    </span>
                  </div>
                  <span className="ml-2 shrink-0 font-bold tabular-nums text-teal-900">
                    {provTotalForSelected !== null
                      ? `${formatNumberID(provTotalForSelected)} ${
                          activeCommodityDef.unit || "kuintal"
                        }`
                      : "Belum tersedia"}
                  </span>
                </button>

                {produksiForHargaAreas.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    Belum ada area pemantauan harga/produksi kabupaten/kota
                  </p>
                ) : (
                  produksiForHargaAreas.map((item, idx) => {
                    const isSel = item.regionId === selectedRegionId;
                    const hasProd = item.value !== null;
                    return (
                      <button
                        key={item.regionId}
                        type="button"
                        onClick={() => handleSelectRegion(item.regionId)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          isSel
                            ? "border-teal-600 bg-teal-50/70"
                            : "border-slate-100 bg-slate-50/60 hover:border-teal-200"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span
                            className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                              hasProd
                                ? "bg-teal-100 text-teal-800"
                                : "bg-slate-200 text-slate-500"
                            }`}
                          >
                            {hasProd ? idx + 1 : "—"}
                          </span>
                          <span className="truncate font-semibold text-slate-800">
                            {item.displayName}
                          </span>
                        </div>
                        <span
                          className={`ml-2 shrink-0 tabular-nums ${
                            hasProd
                              ? "font-bold text-teal-800"
                              : "font-medium text-slate-400"
                          }`}
                        >
                          {hasProd
                            ? `${formatNumberID(item.value)} ${
                                activeCommodityDef.unit || "kuintal"
                              }`
                            : "Belum tersedia"}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Provinsi + 5 Area Harga (Rata-rata) */}
            <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-amber-500" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Area Harga — Provinsi &amp; 5 Pemantauan (Rata-rata)
                  </h3>
                </div>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                  Provinsi + {rankedHargaRegions.length}/5 area
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {/* Provinsi Sulawesi Utara */}
                <button
                  type="button"
                  onClick={() => handleSelectRegion(provRegionId)}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                    selectedRegionId === provRegionId
                      ? "border-amber-600 bg-amber-50/90 ring-1 ring-amber-600/20"
                      : "border-amber-200/80 bg-amber-50/40 hover:border-amber-400"
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <Building2 className="h-4 w-4 shrink-0 text-amber-700" />
                    <span className="truncate font-bold text-slate-900">
                      Provinsi Sulawesi Utara
                    </span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-900">
                      Provinsi
                    </span>
                  </div>
                  <span className="ml-2 shrink-0 font-bold tabular-nums text-amber-900">
                    {provAvgHargaForSelected !== null
                      ? formatRupiah(provAvgHargaForSelected)
                      : "Belum tersedia"}
                  </span>
                </button>

                {rankedHargaRegions.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    Belum ada data harga kabupaten/kota
                  </p>
                ) : (
                  rankedHargaRegions.map((item) => {
                    const isSel = item.regionId === selectedRegionId;
                    return (
                      <button
                        key={item.regionId}
                        type="button"
                        onClick={() => handleSelectRegion(item.regionId)}
                        className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                          isSel
                            ? "border-amber-600 bg-amber-50/70"
                            : "border-slate-100 bg-slate-50/60 hover:border-amber-200"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-800">
                            {item.hargaRank}
                          </span>
                          <span className="truncate font-semibold text-slate-800">
                            {item.displayName}
                          </span>
                        </div>
                        <span className="ml-2 shrink-0 font-bold tabular-nums text-amber-800">
                          {formatRupiah(item.hargaValue)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Peringkat Produksi Provinsi &amp; Kab/Kota —{" "}
                  {activeCommodityDef.commodityName}
                </h3>
                <span className="hidden text-xs text-slate-400 sm:inline">
                  ({periodLabel})
                </span>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                Provinsi + {rankedRegions.length}/15 Kab/Kota terisi
              </span>
            </div>

            {rankedRegions.length === 0 && provTotalForSelected === null ? (
              <div className="flex flex-col items-center justify-center p-6 text-center">
                <AlertCircle className="h-8 w-8 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-600">
                  Belum ada data produksi untuk{" "}
                  {activeCommodityDef.commodityName}
                </p>
              </div>
            ) : (
              <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {/* Kartu Provinsi Sulawesi Utara */}
                <button
                  type="button"
                  onClick={() => handleSelectRegion(provRegionId)}
                  className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                    selectedRegionId === provRegionId
                      ? "border-teal-600 bg-teal-50/90 ring-1 ring-teal-600/30"
                      : "border-teal-200/80 bg-teal-50/40 hover:border-teal-400"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 shrink-0 text-teal-700" />
                    <span className="truncate text-xs font-bold text-slate-900">
                      Provinsi Sulawesi Utara
                    </span>
                  </div>

                  <div className="mt-2 flex items-baseline justify-between gap-2">
                    <span className="text-xs font-bold tabular-nums text-teal-900">
                      {provTotalForSelected !== null
                        ? formatNumberID(provTotalForSelected)
                        : "—"}
                    </span>
                    <span className="rounded bg-teal-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-teal-900">
                      Provinsi
                    </span>
                  </div>

                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-teal-200/70">
                    <div
                      className="h-full rounded-full bg-teal-700"
                      style={{
                        width: provTotalForSelected !== null ? "100%" : "0%",
                      }}
                    />
                  </div>
                </button>

                {/* Kartu Peringkat Kab/Kota */}
                {rankedRegions.map((item) => {
                  const barPct = item.sharePct ?? 0;
                  const isSel = item.regionId === selectedRegionId;

                  return (
                    <button
                      key={item.regionId}
                      type="button"
                      onClick={() => handleSelectRegion(item.regionId)}
                      title={`${item.displayName} — ${formatNumberID(
                        item.value
                      )} ${activeCommodityDef.unit || "kuintal"}`}
                      className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                        isSel
                          ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600/20"
                          : "border-slate-100 bg-slate-50/60 hover:border-teal-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                            item.rank === 1
                              ? "bg-amber-100 text-amber-800"
                              : item.rank && item.rank <= 3
                              ? "bg-teal-100 text-teal-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {item.rank}
                        </span>
                        <span className="truncate text-xs font-semibold text-slate-800">
                          {item.displayName}
                        </span>
                      </div>

                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <span className="text-xs font-bold tabular-nums text-teal-800">
                          {formatNumberID(item.value)}
                        </span>
                        <span className="text-[10px] font-medium tabular-nums text-slate-500">
                          {item.sharePct !== null
                            ? `${item.sharePct.toFixed(1).replace(".", ",")}%`
                            : "—"}
                        </span>
                      </div>

                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{ width: `${Math.max(barPct, 2)}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tables Section */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <div className="flex items-center gap-2">
              <Table2 className="h-4 w-4 text-teal-600" />
              <h3 className="text-base font-bold text-slate-900">
                {tableView === "region"
                  ? `Tabel Data Produksi — ${activeRegion.displayName}`
                  : tableView === "matrix"
                  ? `Matriks Produksi Kab/Kota — ${activeCommodityDef.commodityName}`
                  : "Perbandingan Produksi Cabai Rawit 2025 vs 2026"}
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Sumber utama: Sipedas • Satuan: kuintal • Bagian kosong mengikuti
              kondisi spreadsheet
            </p>
          </div>

          <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setTableView("region")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tableView === "region"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              10 Komoditas (
              {activeRegion.level === "provinsi" ? "Provinsi" : "Wilayah"})
            </button>
            <button
              type="button"
              onClick={() => setTableView("matrix")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tableView === "matrix"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Matriks Kab/Kota
            </button>
            <button
              type="button"
              onClick={() => setTableView("cabai-compare")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tableView === "cabai-compare"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Cabai Rawit 2025 vs 2026
            </button>
          </div>
        </div>

        {editMode && tableView === "region" && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-800">
            <Edit3 className="h-3.5 w-3.5" />
            Mode Edit Aktif: Anda dapat mengisi atau memperbarui angka produksi
            langsung di sel tabel di bawah.
          </div>
        )}

        {tableView === "region" && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1140px] border-collapse text-left text-xs">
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
                  <th className="bg-teal-50/60 px-3 py-3 text-right text-teal-900">
                    Total
                  </th>
                  <th className="px-3 py-3">Sumber / Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeRegion.rows.map((row) => {
                  const total = getSum(row.values);
                  const avg = getAverage(row.values);
                  const hasAny = total !== null;
                  const isBeras = row.commodityId === "beras";
                  const hideBerasMonthly = isBeras && hasAny && !editMode;

                  return (
                    <tr
                      key={row.commodityId}
                      onClick={() => {
                        if (!editMode) {
                          setMapCommodityId(row.commodityId);
                          if (row.commodityId === "beras" && mapMode !== "harga") {
                            setMapPeriod("total2026");
                          }
                        }
                      }}
                      className={`transition-colors hover:bg-teal-50/30 ${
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
                              hasAny ? "bg-teal-600" : "bg-slate-300"
                            }`}
                          />
                          <span>{row.commodityName}</span>
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5 text-slate-500">
                        {row.unit || <span className="text-slate-300">—</span>}
                      </td>

                      {hideBerasMonthly ? (
                        <td
                          colSpan={12}
                          className="bg-slate-50/70 px-3 py-2.5 text-center"
                        >
                          <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200/80 bg-white px-3 py-1 text-[11px] font-medium text-slate-600">
                            <Info className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                            <span>
                              {row.note &&
                              !row.note
                                .toLowerCase()
                                .includes("belum tersedia")
                                ? row.note
                                : "data berasal dari BRS Padi, merupakan total produksi beras dari bulan Januari hingga September 2026 dalam ton"}
                            </span>
                          </span>
                        </td>
                      ) : (
                        MONTH_KEYS.map((mk) => {
                          const val = row.values[mk];
                          return (
                            <td
                              key={mk}
                              className={`px-2.5 py-2.5 text-right tabular-nums ${
                                val === null
                                  ? "text-slate-300"
                                  : "text-slate-700"
                              }`}
                            >
                              {editMode ? (
                                <input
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
                                      parsed
                                    );
                                  }}
                                  className="w-16 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-right text-xs text-slate-800 focus:border-teal-600 focus:outline-none"
                                />
                              ) : val !== null ? (
                                formatNumberID(val)
                              ) : (
                                "—"
                              )}
                            </td>
                          );
                        })
                      )}

                      <td className="bg-teal-50/40 px-3 py-2.5 text-right font-bold tabular-nums text-teal-900">
                        {total !== null ? (
                          <div>
                            <div>{formatNumberID(total)}</div>
                            {!isBeras && avg !== null && (
                              <div className="text-[10px] font-normal text-teal-700/80">
                                ø {formatNumberID(avg)}/bln
                              </div>
                            )}
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="max-w-[260px] px-3 py-2.5">
                        {isBeras && hasAny ? (
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700">
                            BPS
                          </span>
                        ) : row.note ? (
                          <span className="inline-block rounded-lg bg-amber-50 px-2 py-1 text-[11px] leading-snug text-amber-800">
                            {row.note}
                          </span>
                        ) : row.source ? (
                          <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-700">
                            {row.source}
                          </span>
                        ) : (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500">
                            Belum lengkap
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tableView === "matrix" && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1140px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="sticky left-0 z-10 bg-slate-50 px-3 py-3">
                    Kabupaten / Kota
                  </th>
                  {MONTH_KEYS.map((mk) => (
                    <th key={mk} className="px-2.5 py-3 text-right">
                      {MONTH_LABELS[mk]}
                    </th>
                  ))}
                  <th className="bg-teal-50/60 px-3 py-3 text-right text-teal-900">
                    Total 2026
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sortedKabkot.map((reg) => {
                  const row = reg.rows.find(
                    (r) => r.commodityId === mapCommodityId
                  );
                  const total = row ? getSum(row.values) : null;
                  const isSel = reg.regionId === selectedRegionId;
                  const hideBerasMatrixMonthly =
                    mapCommodityId === "beras" && total !== null;

                  return (
                    <tr
                      key={reg.regionId}
                      onClick={() => handleSelectRegion(reg.regionId)}
                      className={`cursor-pointer transition-colors hover:bg-teal-50/40 ${
                        isSel ? "bg-teal-50/60" : ""
                      }`}
                    >
                      <td className="sticky left-0 z-10 bg-white px-3 py-2.5 font-semibold text-slate-900">
                        <span>{reg.displayName}</span>
                      </td>
                      {hideBerasMatrixMonthly ? (
                        <td
                          colSpan={12}
                          className="bg-slate-50/70 px-3 py-2.5 text-center text-[11px] text-slate-500"
                        >
                          Rincian per bulan disembunyikan — hanya menampilkan
                          total tahunan
                        </td>
                      ) : (
                        MONTH_KEYS.map((mk) => {
                          const val = row ? row.values[mk] : null;
                          return (
                            <td
                              key={mk}
                              className={`px-2.5 py-2.5 text-right tabular-nums ${
                                val === null
                                  ? "text-slate-300"
                                  : "text-slate-700"
                              }`}
                            >
                              {val !== null ? formatNumberID(val) : "—"}
                            </td>
                          );
                        })
                      )}
                      <td className="bg-teal-50/40 px-3 py-2.5 text-right font-bold tabular-nums text-teal-900">
                        {total !== null ? formatNumberID(total) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {tableView === "cabai-compare" && (
          <div className="space-y-6 p-4 sm:p-5">
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={cabaiBarData}
                  margin={{ top: 10, right: 16, left: 10, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="name"
                    angle={-25}
                    textAnchor="end"
                    height={60}
                    tick={{ fontSize: 10, fill: "#475569" }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickFormatter={(v) =>
                      `${Math.round(Number(v) / 1000)}rb`
                    }
                  />
                  <Tooltip
                    formatter={(val, name) => [
                      `${formatNumberID(Number(val))} kuintal`,
                      `Tahun ${name}`,
                    ]}
                    contentStyle={{ borderRadius: "12px", fontSize: "12px" }}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px" }} />
                  <Bar
                    dataKey="2025"
                    fill="#94a3b8"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="2026"
                    fill="#0d9488"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-2.5">Kabupaten / Kota</th>
                    <th className="px-3 py-2.5 text-right">
                      Total 2025 (kuintal)
                    </th>
                    <th className="px-3 py-2.5 text-right">
                      Total 2026 Jan–Nov (kuintal)
                    </th>
                    <th className="px-3 py-2.5 text-right">Selisih</th>
                    <th className="px-3 py-2.5 text-right">Perubahan (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sortedCabaiComparison.map((c) => {
                    const diff = c.total2026 - c.total2025;
                    const pct =
                      c.total2025 > 0 ? (diff / c.total2025) * 100 : null;
                    return (
                      <tr
                        key={c.regionId}
                        onClick={() => handleSelectRegion(c.regionId)}
                        className="cursor-pointer hover:bg-teal-50/40"
                      >
                        <td className="px-3 py-2 font-semibold text-slate-900">
                          {c.regionName}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-600">
                          {formatNumberID(c.total2025)}
                        </td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums text-teal-800">
                          {formatNumberID(c.total2026)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-medium tabular-nums ${
                            diff >= 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {diff >= 0 ? "+" : ""}
                          {formatNumberID(diff)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              (pct ?? 0) >= 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {formatPercent(pct)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}