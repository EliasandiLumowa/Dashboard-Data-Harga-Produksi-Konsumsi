"use client";

import React, { useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  BarChart3,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  Map as MapIcon,
  RotateCcw,
  Table2,
  Upload,
  X,
} from "lucide-react";
import { INITIAL_PKH_DATASET } from "../lib/pkh-data";
import { MonthKey, PkhDataset, SheetTab } from "../lib/pkh-types";
import { getDatasetCompleteness } from "../lib/pkh-utils";
import {
  exportDatasetToExcel,
  parseExcelFileToDataset,
} from "../lib/excel-io";
import HargaSection from "./HargaSection";
import ProduksiSection from "./ProduksiSection";
import KonsumsiSection from "./KonsumsiSection";

const STORAGE_KEY = "pkh-sulut-dataset-v1";
const STORAGE_EVENT = "pkh-sulut-storage-update";

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getStorageSnapshot(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerSnapshot(): string | null {
  return null;
}

export default function DashboardClient() {
  const storedRaw = useSyncExternalStore(
    subscribeStorage,
    getStorageSnapshot,
    getServerSnapshot
  );

  const { dataset, isCustomData } = useMemo(() => {
    if (!storedRaw) {
      return { dataset: INITIAL_PKH_DATASET, isCustomData: false };
    }
    try {
      const parsed = JSON.parse(storedRaw) as PkhDataset;
      if (parsed && parsed.harga && parsed.produksi && parsed.konsumsi) {
        return { dataset: parsed, isCustomData: true };
      }
    } catch {
      // Ignore malformed storage
    }
    return { dataset: INITIAL_PKH_DATASET, isCustomData: false };
  }, [storedRaw]);

  const [activeTab, setActiveTab] = useState<SheetTab>("harga");
  const [editMode, setEditMode] = useState(false);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{
    type: "success" | "error";
    messages: string[];
  } | null>(null);
  const [isParsingFile, setIsParsingFile] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const persistDataset = (next: PkhDataset) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleResetDataset = () => {
    setEditMode(false);
    setUploadStatus(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
      window.dispatchEvent(new Event(STORAGE_EVENT));
    } catch {
      // Ignore
    }
  };

  const handleUpdateHargaCell = (
    regionId: string,
    commodityId: string,
    month: MonthKey,
    value: number | null
  ) => {
    const next = JSON.parse(JSON.stringify(dataset)) as PkhDataset;
    const block =
      next.harga.provinsi.regionId === regionId
        ? next.harga.provinsi
        : next.harga.kabkot.find((r) => r.regionId === regionId);
    const row = block?.rows.find((r) => r.commodityId === commodityId);
    if (row) {
      row.values[month] = value;
      next.updatedAt = new Date().toISOString().slice(0, 10);
      persistDataset(next);
    }
  };

  const handleUpdateProduksiCell = (
    regionId: string,
    commodityId: string,
    month: MonthKey,
    value: number | null
  ) => {
    const next = JSON.parse(JSON.stringify(dataset)) as PkhDataset;
    const block =
      next.produksi.provinsi.regionId === regionId
        ? next.produksi.provinsi
        : next.produksi.kabkot.find((r) => r.regionId === regionId);
    const row = block?.rows.find((r) => r.commodityId === commodityId);
    if (row) {
      row.values[month] = value;
      next.updatedAt = new Date().toISOString().slice(0, 10);
      persistDataset(next);
    }
  };

  const handleUpdateKonsumsiCell = (
    commodityId: string,
    month: MonthKey,
    value: number | null
  ) => {
    const next = JSON.parse(JSON.stringify(dataset)) as PkhDataset;
    const row = next.konsumsi.provinsi.rows.find(
      (r) => r.commodityId === commodityId
    );
    if (row) {
      row.values[month] = value;
      next.updatedAt = new Date().toISOString().slice(0, 10);
      persistDataset(next);
    }
  };

  const handleUpdateKonsumsiUnit = (commodityId: string, unit: string) => {
    const next = JSON.parse(JSON.stringify(dataset)) as PkhDataset;
    const row = next.konsumsi.provinsi.rows.find(
      (r) => r.commodityId === commodityId
    );
    if (row) {
      row.unit = unit;
      next.updatedAt = new Date().toISOString().slice(0, 10);
      persistDataset(next);
    }
  };

  const handleFileUpload = async (file: File) => {
    setIsParsingFile(true);
    setUploadStatus(null);
    try {
      const { dataset: parsed, summary } = await parseExcelFileToDataset(
        file,
        dataset
      );
      persistDataset(parsed);
      setUploadStatus({
        type: "success",
        messages:
          summary.length > 0
            ? summary
            : ["File berhasil dibaca dan data diperbarui."],
      });
    } catch (err) {
      setUploadStatus({
        type: "error",
        messages: [
          err instanceof Error
            ? `Gagal membaca file Excel: ${err.message}`
            : "Gagal membaca file Excel.",
        ],
      });
    } finally {
      setIsParsingFile(false);
    }
  };

  const completeness = useMemo(() => getDatasetCompleteness(dataset), [dataset]);

  const tabs: {
    id: SheetTab;
    label: string;
    subtitle: string;
    badge: string;
    icon: React.ReactNode;
    activeClass: string;
  }[] = [
    {
      id: "harga",
      label: "Harga",
      subtitle: "Tabel & Grafik",
      badge: `${completeness.hargaPct}%`,
      icon: <BarChart3 className="h-4 w-4" />,
      activeClass: "border-blue-600 bg-blue-600 text-white shadow-sm",
    },
    {
      id: "produksi",
      label: "Produksi",
      subtitle: "Tabel & Peta Tematik",
      badge: `Prov ${completeness.produksiProvPct}%`,
      icon: <MapIcon className="h-4 w-4" />,
      activeClass: "border-teal-700 bg-teal-700 text-white shadow-sm",
    },
    {
      id: "konsumsi",
      label: "Konsumsi",
      subtitle: "Tabel",
      badge: `${completeness.konsumsiPct}%`,
      icon: <Table2 className="h-4 w-4" />,
      activeClass: "border-indigo-600 bg-indigo-600 text-white shadow-sm",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Institutional Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-[1440px] px-4 py-3.5 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 via-blue-800 to-teal-700 text-white shadow-sm">
                <FileSpreadsheet className="h-5 w-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-base font-extrabold tracking-tight text-slate-900 sm:text-lg">
                    Dashboard Analisis PKH — Provinsi Sulawesi Utara
                  </h1>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    2026
                  </span>
                  {isCustomData && (
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                      Data Diperbarui Lokal
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Pemantauan Harga, Produksi, &amp; Konsumsi 10 Komoditas
                  Pendorong Inflasi • Sumber: BPS &amp; Sipedas
                </p>
              </div>
            </div>

            {/* Action Toolbar */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEditMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  editMode
                    ? "border-amber-400 bg-amber-50 text-amber-900 shadow-sm"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Edit3 className="h-3.5 w-3.5" />
                {editMode ? "Mode Edit: Aktif" : "Mode Edit"}
              </button>

              <button
                type="button"
                onClick={() => setUploadModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5" />
                Upload Excel (.xlsx)
              </button>

              <button
                type="button"
                onClick={() => exportDatasetToExcel(dataset)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export Excel
              </button>

              {isCustomData && (
                <button
                  type="button"
                  onClick={handleResetDataset}
                  title="Kembalikan ke data awal bawaan"
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Primary Sheet Switcher Tabs */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2.5 rounded-xl border px-4 py-2 text-left transition-all ${
                    active
                      ? tab.activeClass
                      : "border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {tab.icon}
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold leading-none">
                      <span>{tab.label}</span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                          active
                            ? "bg-white/20 text-white"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    </div>
                    <div
                      className={`mt-1 text-[10px] ${
                        active ? "text-white/85" : "text-slate-500"
                      }`}
                    >
                      {tab.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {activeTab === "harga" && (
          <HargaSection
            dataset={dataset}
            editMode={editMode}
            onUpdateCell={handleUpdateHargaCell}
          />
        )}
        {activeTab === "produksi" && (
          <ProduksiSection
            dataset={dataset}
            editMode={editMode}
            onUpdateCell={handleUpdateProduksiCell}
          />
        )}
        {activeTab === "konsumsi" && (
          <KonsumsiSection
            dataset={dataset}
            editMode={editMode}
            onToggleEditMode={() => setEditMode((v) => !v)}
            onOpenUpload={() => setUploadModalOpen(true)}
            onUpdateCell={handleUpdateKonsumsiCell}
            onUpdateUnit={handleUpdateKonsumsiUnit}
          />
        )}
      </main>

      {/* Excel Upload Modal */}
      {uploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Perbarui Data dari File Excel / CSV
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Unggah workbook Excel dengan sheet{" "}
                  <span className="font-semibold text-slate-700">
                    Harga, Produksi,
                  </span>{" "}
                  dan/atau{" "}
                  <span className="font-semibold text-slate-700">Konsumsi</span>{" "}
                  untuk melengkapi data yang masih kosong.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFileUpload(f);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                disabled={isParsingFile}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-blue-500 hover:bg-blue-50/40 disabled:opacity-60"
              >
                <Upload className="h-7 w-7 text-blue-600" />
                <div className="text-xs font-semibold text-slate-800">
                  {isParsingFile
                    ? "Memproses file Excel..."
                    : "Klik untuk memilih file (.xlsx, .xls, .csv)"}
                </div>
                <div className="text-[11px] text-slate-500">
                  Mendukung format angka Indonesia (mis. 14.515,18) &amp; pembaruan parsial per sheet
                </div>
              </button>
            </div>

            {uploadStatus && (
              <div
                className={`mt-4 rounded-xl border p-3 text-xs ${
                  uploadStatus.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-rose-200 bg-rose-50 text-rose-900"
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {uploadStatus.type === "success" && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                  <span>
                    {uploadStatus.type === "success"
                      ? "Berhasil Memperbarui Data"
                      : "Terjadi Kesalahan"}
                  </span>
                </div>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[11px]">
                  {uploadStatus.messages.map((m, i) => (
                    <li key={i}>{m}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => exportDatasetToExcel(dataset)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh Template Excel Saat Ini
              </button>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
