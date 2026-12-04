"use client";

import React from "react";
import { CheckCircle2, Clock, Edit3, Table2 } from "lucide-react";
import {
  MONTH_KEYS,
  MONTH_LABELS,
  MonthKey,
  PkhDataset,
} from "../lib/pkh-types";
import {
  BASE_DATA_YEAR,
  formatNumberID,
  getRowValuesByYear,
  parseLocalizedNumber,
} from "../lib/pkh-utils";

interface KonsumsiSectionProps {
  dataset: PkhDataset;
  editMode: boolean;
  selectedYear?: number;
  onToggleEditMode: () => void;
  onOpenUpload: () => void;
  onUpdateCell: (
    commodityId: string,
    month: MonthKey,
    value: number | null,
    year?: number
  ) => void;
  onUpdateUnit: (commodityId: string, unit: string) => void;
}

export default function KonsumsiSection({
  dataset,
  editMode,
  selectedYear = BASE_DATA_YEAR,
  onUpdateCell,
  onUpdateUnit,
}: KonsumsiSectionProps) {
  const block = dataset.konsumsi.provinsi;

  // Ambil nilai tahunan dari bulan Maret (atau nilai pertama yang tersedia jika Mar kosong)
  const getAnnualConsumptionValue = (
    values: Record<MonthKey, number | null>
  ): number | null => {
    if (values.mar !== null && values.mar !== undefined) {
      return values.mar;
    }
    for (const mk of MONTH_KEYS) {
      if (values[mk] !== null && values[mk] !== undefined) {
        return values[mk];
      }
    }
    return null;
  };

  const filledRowsCount = block.rows.filter((r) => {
    const vals = getRowValuesByYear(r, selectedYear);
    return getAnnualConsumptionValue(vals) !== null;
  }).length;
  const totalRowsCount = block.rows.length;
  const completenessPct =
    totalRowsCount > 0
      ? Math.round((filledRowsCount / totalRowsCount) * 100)
      : 0;
  const sourcesCount = block.rows.filter((r) => Boolean(r.source)).length;

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-white to-slate-50 p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
              <Clock className="h-3 w-3" />
              Status Sheet Konsumsi: {filledRowsCount}/{totalRowsCount}{" "}
              Komoditas Terisi ({completenessPct}%)
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Data Konsumsi 10 Komoditas Pendorong Inflasi — Sulawesi Utara
            </h2>
            <p className="max-w-3xl text-xs leading-relaxed text-slate-600">
              ({sourcesCount}/10 komoditas tercatat bersumber dari{" "}
              <span className="font-semibold text-slate-800">BPS</span>) • Data
              sensus tahunan dicatat pada bulan{" "}
              <span className="font-semibold text-indigo-700">Maret (Mar)</span>
              ; tampilan bulan Jan–Feb dan Apr–Des disembunyikan pada tabel ini.
            </p>
          </div>
        </div>
      </div>

      {/* Main Consumption Table */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-2 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-indigo-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Tabel Data Konsumsi — Provinsi Sulawesi Utara ({selectedYear})
              </h3>
              <p className="text-xs text-slate-500">
                Periode Sensus Tahunan Maret {selectedYear}
              </p>
            </div>
          </div>
        </div>

        {editMode && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-800">
            <Edit3 className="h-3.5 w-3.5" />
            Mode Edit Aktif: Ubah angka pada kolom Mar (otomatis diselaraskan
            untuk kebutuhan grafik tahunan).
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1160px] border-collapse text-left text-xs">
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
                  <th
                    key={mk}
                    className={`px-2.5 py-3 text-right ${
                      mk === "mar" ? "bg-indigo-50/70 text-indigo-800" : ""
                    }`}
                  >
                    {MONTH_LABELS[mk]}
                  </th>
                ))}
                <th className="bg-indigo-50/60 px-3 py-3 text-right text-indigo-900">
                  Total
                </th>
                <th className="px-3 py-3 text-right">Rata-rata</th>
                <th className="px-3 py-3">Sumber</th>
                <th className="px-3 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {block.rows.map((row) => {
                const rowValues = getRowValuesByYear(row, selectedYear);
                const annualVal = getAnnualConsumptionValue(rowValues);
                const isReady = annualVal !== null;

                return (
                  <tr
                    key={row.commodityId}
                    className="transition-colors hover:bg-indigo-50/30"
                  >
                    <td className="sticky left-0 z-10 bg-white px-3 py-2.5 text-center font-medium text-slate-500">
                      {row.no}
                    </td>
                    <td className="sticky left-10 z-10 bg-white px-3 py-2.5 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isReady ? "bg-indigo-600" : "bg-slate-300"
                          }`}
                        />
                        <span>{row.commodityName}</span>
                      </div>
                    </td>
                    <td className="px-2.5 py-2.5 text-slate-600">
                      {editMode ? (
                        <input
                          type="text"
                          defaultValue={row.unit}
                          placeholder="Satuan..."
                          onBlur={(e) =>
                            onUpdateUnit(row.commodityId, e.target.value.trim())
                          }
                          className="w-24 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                        />
                      ) : row.unit ? (
                        row.unit
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    {MONTH_KEYS.map((mk) => {
                      const isMarch = mk === "mar";
                      // Sembunyikan data Jan-Feb dan Apr-Des di tabel web
                      const displayVal = isMarch ? annualVal : null;

                      return (
                        <td
                          key={mk}
                          className={`px-2.5 py-2.5 text-right tabular-nums ${
                            displayVal === null
                              ? "text-slate-300"
                              : "bg-indigo-50/30 font-semibold text-slate-800"
                          }`}
                        >
                          {editMode && isMarch ? (
                            <input
                              key={`${row.commodityId}-${mk}-${selectedYear}`}
                              type="text"
                              defaultValue={displayVal ?? ""}
                              placeholder="—"
                              onBlur={(e) => {
                                const parsed = parseLocalizedNumber(
                                  e.target.value
                                );
                                // Selaraskan seluruh bulan di state agar grafik tetap mengikuti nilai tahunan
                                MONTH_KEYS.forEach((m) => {
                                  onUpdateCell(
                                    row.commodityId,
                                    m,
                                    parsed,
                                    selectedYear
                                  );
                                });
                              }}
                              className="w-20 rounded border border-indigo-300 bg-white px-1.5 py-0.5 text-right text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                            />
                          ) : displayVal !== null ? (
                            formatNumberID(displayVal)
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                    <td className="bg-indigo-50/40 px-3 py-2.5 text-right font-bold tabular-nums text-indigo-900">
                      {annualVal !== null ? formatNumberID(annualVal) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                      {annualVal !== null ? formatNumberID(annualVal) : "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      {row.source ? (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {row.source}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {isReady ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Tahunan (Mar)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          Menunggu Data
                        </span>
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