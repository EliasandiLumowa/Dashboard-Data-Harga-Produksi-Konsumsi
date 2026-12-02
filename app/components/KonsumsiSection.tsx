"use client";

import React from "react";
import {
  CheckCircle2,
  Clock,
  Edit3,
  FileSpreadsheet,
  Table2,
  Upload,
} from "lucide-react";
import {
  MONTH_KEYS,
  MONTH_LABELS,
  MonthKey,
  PkhDataset,
} from "../lib/pkh-types";
import {
  formatNumberID,
  getAverage,
  getBlockCompleteness,
  getRowCompleteness,
  getSum,
  parseLocalizedNumber,
} from "../lib/pkh-utils";

interface KonsumsiSectionProps {
  dataset: PkhDataset;
  editMode: boolean;
  onToggleEditMode: () => void;
  onOpenUpload: () => void;
  onUpdateCell: (
    commodityId: string,
    month: MonthKey,
    value: number | null
  ) => void;
  onUpdateUnit: (commodityId: string, unit: string) => void;
}

export default function KonsumsiSection({
  dataset,
  editMode,
  onToggleEditMode,
  onOpenUpload,
  onUpdateCell,
  onUpdateUnit,
}: KonsumsiSectionProps) {
  const block = dataset.konsumsi.provinsi;
  const completeness = getBlockCompleteness(block);
  const sourcesCount = block.rows.filter((r) => Boolean(r.source)).length;

  return (
    <div className="space-y-6">
      {/* Status Banner for Incomplete Data */}
      <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/90 via-white to-slate-50 p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
              <Clock className="h-3 w-3" />
              Status Sheet Konsumsi: {completeness.filledRows}/{completeness.totalRows} Komoditas Terisi ({completeness.pct}%)
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Data Konsumsi 10 Komoditas Pendorong Inflasi — Sulawesi Utara
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-600">
              Struktur tabel Konsumsi telah disiapkan sesuai format Excel ({sourcesCount}/10 komoditas tercatat bersumber dari{" "}
              <span className="font-semibold text-slate-800">BPS</span>). Saat data konsumsi dilengkapi di Excel, unggah kembali file tersebut atau aktifkan mode edit untuk mengisi angka secara langsung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenUpload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Upload className="h-3.5 w-3.5" />
              Unggah Excel Terbaru
            </button>
            <button
              type="button"
              onClick={onToggleEditMode}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                editMode
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Edit3 className="h-3.5 w-3.5" />
              {editMode ? "Selesai Edit Cepat" : "Isi Data Langsung"}
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-4">
          <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-slate-500">
            <span>Kelengkapan Sel Bulanan (Jan–Des)</span>
            <span className="tabular-nums text-slate-700">
              {completeness.filledCells} / {completeness.totalCells} sel terisi
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${Math.max(completeness.pct, 2)}%` }}
            />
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
                Tabel Data Konsumsi — Provinsi Sulawesi Utara (2026)
              </h3>
              <p className="text-xs text-slate-500">
                Periode Januari – Desember 2026 • Siap menerima pembaruan Excel atau input manual
              </p>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-600">
            <FileSpreadsheet className="h-3.5 w-3.5 text-indigo-600" />
            Sheet: <span className="font-semibold text-slate-800">Konsumsi</span>
          </div>
        </div>

        {editMode && (
          <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-800">
            <Edit3 className="h-3.5 w-3.5" />
            Mode Edit Aktif: Isi kolom Satuan dan angka bulanan langsung di tabel. Perubahan tersimpan otomatis di browser dan dapat diekspor ke Excel.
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
                  <th key={mk} className="px-2.5 py-3 text-right">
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
                const total = getSum(row.values);
                const avg = getAverage(row.values);
                const rowComp = getRowCompleteness(row);
                const isReady = rowComp.filledCount > 0;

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
                      const val = row.values[mk];
                      return (
                        <td
                          key={mk}
                          className={`px-2.5 py-2.5 text-right tabular-nums ${
                            val === null ? "text-slate-300" : "text-slate-700"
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
                                  row.commodityId,
                                  mk,
                                  parsed
                                );
                              }}
                              className="w-16 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-right text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                            />
                          ) : val !== null ? (
                            formatNumberID(val)
                          ) : (
                            "—"
                          )}
                        </td>
                      );
                    })}
                    <td className="bg-indigo-50/40 px-3 py-2.5 text-right font-bold tabular-nums text-indigo-900">
                      {total !== null ? formatNumberID(total) : "—"}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-slate-700">
                      {avg !== null ? formatNumberID(avg) : "—"}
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
                          {rowComp.filledCount}/12 bln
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
