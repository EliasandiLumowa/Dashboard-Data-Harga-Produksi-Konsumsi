import * as XLSX from "xlsx";
import { INITIAL_PKH_DATASET } from "./pkh-data";
import {
  CommodityRow,
  MONTH_KEYS,
  MONTH_LABELS,
  MonthKey,
  PkhDataset,
  RegionBlock,
} from "./pkh-types";
import { getSum, parseLocalizedNumber } from "./pkh-utils";

function cloneDataset(ds: PkhDataset): PkhDataset {
  return JSON.parse(JSON.stringify(ds)) as PkhDataset;
}

function normalizeText(val: unknown): string {
  return String(val ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function parseSheetCellNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  const cleaned = String(raw)
    .replace(/rp\.?/gi, "")
    .trim();
  if (!cleaned || cleaned === "-" || cleaned === "—") return null;

  // Tangani pemisah ribuan titik tanpa koma (mis. "33.768" atau "141.538")
  if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    const n = Number(cleaned.replace(/\./g, ""));
    return Number.isFinite(n) ? n : null;
  }

  return parseLocalizedNumber(cleaned);
}

export function extractSpreadsheetId(urlOrId: string): string | null {
  const trimmed = urlOrId.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match?.[1]) return match[1];
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) return trimmed;
  return null;
}

function matchCommodityId(rawName: unknown): string | null {
  const s = normalizeText(rawName);
  if (!s) return null;
  if (s.includes("cabai rawit")) return "cabai-rawit";
  if (s.includes("tomat")) return "tomat";
  if (s.includes("bawang merah")) return "bawang-merah";
  if (s.includes("beras")) return "beras";
  if (s.includes("daun bawang")) return "daun-bawang";
  if (s.includes("cabai merah")) return "cabai-merah";
  if (s.includes("bawang putih")) return "bawang-putih";
  if (s.includes("cakalang") || s.includes("sisik")) return "ikan-cakalang";
  if (s.includes("malalugis") || s.includes("sorihi")) return "ikan-malalugis";
  if (s.includes("selar") || s.includes("tude")) return "ikan-selar";
  return null;
}

function matchRegionId(
  rawHeader: unknown,
  candidates: RegionBlock[]
): string | null {
  const s = normalizeText(rawHeader);
  if (!s || s.startsWith("data ") || s.startsWith("produksi cabai")) return null;

  if (
    s === "provinsi" ||
    s === "provinsi sulawesi utara" ||
    s === "sulawesi utara"
  ) {
    return "sulawesi-utara";
  }

  for (const reg of candidates) {
    const aliases = [
      normalizeText(reg.regionName),
      normalizeText(reg.displayName),
      normalizeText(reg.topoName ?? ""),
      normalizeText(reg.displayName.replace(/^(kabupaten|kota)\s+/i, "")),
    ].filter(Boolean);

    if (aliases.some((a) => s === a)) {
      return reg.regionId;
    }
  }
  return null;
}

function detectMonthColumns(row: unknown[]): Partial<Record<MonthKey, number>> {
  const map: Partial<Record<MonthKey, number>> = {};
  row.forEach((cell, idx) => {
    const s = normalizeText(cell);
    if (s === "jan" || s === "januari") map.jan = idx;
    else if (s === "feb" || s === "februari") map.feb = idx;
    else if (s === "mar" || s === "maret") map.mar = idx;
    else if (s === "apr" || s === "april") map.apr = idx;
    else if (s === "mei") map.mei = idx;
    else if (s === "jun" || s === "juni") map.jun = idx;
    else if (s === "jul" || s === "juli") map.jul = idx;
    else if (s === "agt" || s === "ags" || s === "agustus") map.ags = idx;
    else if (s === "sep" || s === "september") map.sep = idx;
    else if (s === "okt" || s === "oktober") map.okt = idx;
    else if (s === "nov" || s === "november") map.nov = idx;
    else if (s === "des" || s === "desember") map.des = idx;
  });
  return map;
}

function applyRowsToBlock(
  block: RegionBlock,
  sheetRows: unknown[][],
  startIdx: number,
  endIdx: number
) {
  let monthCols: Partial<Record<MonthKey, number>> = {};
  let sourceCol = -1;

  for (let r = startIdx; r < endIdx; r++) {
    const row = sheetRows[r] || [];
    const detected = detectMonthColumns(row);
    if (Object.keys(detected).length >= 3) {
      monthCols = detected;
      row.forEach((cell, idx) => {
        if (normalizeText(cell).includes("sumber")) sourceCol = idx;
      });
      continue;
    }

    const commodityId = matchCommodityId(row[1]) ?? matchCommodityId(row[0]);
    if (!commodityId) continue;

    const targetRow = block.rows.find(
      (item) => item.commodityId === commodityId
    );
    if (!targetRow) continue;

    const unitText = String(row[2] ?? "").trim();
    if (unitText && unitText.toLowerCase() !== "satuan") {
      targetRow.unit = unitText;
    }

    if (Object.keys(monthCols).length > 0) {
      for (const mk of MONTH_KEYS) {
        const colIdx = monthCols[mk];
        if (colIdx !== undefined) {
          targetRow.values[mk] = parseSheetCellNumber(row[colIdx]);
        }
      }
    } else {
      MONTH_KEYS.forEach((mk, i) => {
        targetRow.values[mk] = parseSheetCellNumber(row[3 + i]);
      });
    }

    if (sourceCol >= 0) {
      const srcVal = String(row[sourceCol] ?? "").trim();
      if (srcVal) {
        if (srcVal.toLowerCase().includes("tidak ada produksi")) {
          targetRow.note = srcVal;
          targetRow.source = "Sipedas";
        } else {
          targetRow.source = srcVal;
        }
      }
    }
  }
}

function parseSheetBlocks(
  sheetRows: unknown[][],
  blocks: RegionBlock[],
  defaultSingleBlock?: RegionBlock
): number {
  const markers: { rowIdx: number; regionId: string }[] = [];

  sheetRows.forEach((row, idx) => {
    const firstNonEmpty = row.find((c) => String(c ?? "").trim() !== "");
    if (!firstNonEmpty) return;
    const regionId = matchRegionId(firstNonEmpty, blocks);
    if (regionId) {
      markers.push({ rowIdx: idx, regionId });
    }
  });

  if (markers.length === 0 && defaultSingleBlock) {
    applyRowsToBlock(defaultSingleBlock, sheetRows, 0, sheetRows.length);
    return 1;
  }

  let updatedRegions = 0;
  for (let i = 0; i < markers.length; i++) {
    const current = markers[i];
    const nextRow =
      i + 1 < markers.length ? markers[i + 1].rowIdx : sheetRows.length;
    const targetBlock = blocks.find((b) => b.regionId === current.regionId);
    if (targetBlock) {
      applyRowsToBlock(targetBlock, sheetRows, current.rowIdx + 1, nextRow);
      updatedRegions += 1;
    }
  }
  return updatedRegions;
}

function parseCabaiAttachmentSheet(
  sheetRows: unknown[][],
  dataset: PkhDataset
): boolean {
  let activeYear: 2025 | 2026 | null = null;
  let monthCols: Partial<Record<MonthKey, number>> = {};
  let updated = false;

  for (const row of sheetRows) {
    const firstCell = normalizeText(row[0]);
    if (firstCell === "2025") {
      activeYear = 2025;
      monthCols = {};
      continue;
    }
    if (firstCell === "2026") {
      activeYear = 2026;
      monthCols = {};
      continue;
    }

    const detected = detectMonthColumns(row);
    if (Object.keys(detected).length >= 6) {
      monthCols = detected;
      continue;
    }

    if (!activeYear || Object.keys(monthCols).length === 0) continue;

    const regionId = matchRegionId(row[0], dataset.produksi.kabkot);
    if (!regionId) continue;

    const compRow = dataset.produksi.cabaiRawitComparison.find(
      (c) => c.regionId === regionId
    );
    if (!compRow) continue;

    const targetValues =
      activeYear === 2025 ? compRow.values2025 : compRow.values2026;

    for (const mk of MONTH_KEYS) {
      const colIdx = monthCols[mk];
      if (colIdx !== undefined) {
        targetValues[mk] = parseSheetCellNumber(row[colIdx]);
      }
    }

    const computedSum = getSum(targetValues) ?? 0;
    if (activeYear === 2025) {
      compRow.total2025 = computedSum;
    } else {
      compRow.total2026 = computedSum;
      const kabBlock = dataset.produksi.kabkot.find(
        (k) => k.regionId === regionId
      );
      const cabaiRow = kabBlock?.rows.find(
        (r) => r.commodityId === "cabai-rawit"
      );
      if (cabaiRow) {
        cabaiRow.values = { ...targetValues };
      }
    }
    updated = true;
  }

  return updated;
}

export function parseWorkbookBufferToDataset(
  buffer: ArrayBuffer,
  baseDataset: PkhDataset = INITIAL_PKH_DATASET
): {
  dataset: PkhDataset;
  summary: string[];
} {
  const workbook = XLSX.read(buffer, { type: "array" });
  const next = cloneDataset(baseDataset);
  const summary: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const ws = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      raw: true,
      defval: null,
    });

    const lower = sheetName.toLowerCase();
    if (lower.includes("harga")) {
      const blocks = [next.harga.provinsi, ...next.harga.kabkot];
      const count = parseSheetBlocks(rows, blocks, next.harga.provinsi);
      summary.push(`Sheet "${sheetName}": ${count} blok wilayah Harga diproses`);
    } else if (lower.includes("produksi")) {
      const blocks = [next.produksi.provinsi, ...next.produksi.kabkot];
      const count = parseSheetBlocks(rows, blocks, next.produksi.provinsi);
      summary.push(
        `Sheet "${sheetName}": ${count} blok wilayah Produksi diproses`
      );
    } else if (lower.includes("konsumsi")) {
      const count = parseSheetBlocks(
        rows,
        [next.konsumsi.provinsi],
        next.konsumsi.provinsi
      );
      summary.push(`Sheet "${sheetName}": ${count} blok Konsumsi diproses`);
    } else if (lower.includes("sheet4") || lower.includes("cabai")) {
      const ok = parseCabaiAttachmentSheet(rows, next);
      if (ok) {
        summary.push(
          `Sheet "${sheetName}": Lampiran Cabai Rawit 2025–2026 disinkronkan`
        );
      }
    }
  }

  next.updatedAt = new Date().toISOString().slice(0, 10);
  return { dataset: next, summary };
}

export async function parseExcelFileToDataset(
  file: File,
  baseDataset: PkhDataset = INITIAL_PKH_DATASET
): Promise<{
  dataset: PkhDataset;
  summary: string[];
}> {
  const buffer = await file.arrayBuffer();
  return parseWorkbookBufferToDataset(buffer, baseDataset);
}

function buildSheetMatrix(
  title: string,
  metricLabel: string,
  blocks: RegionBlock[]
): unknown[][] {
  const matrix: unknown[][] = [[title], []];
  const monthHeaders = MONTH_KEYS.map((k) => MONTH_LABELS[k]);

  blocks.forEach((block) => {
    matrix.push([block.regionName]);
    matrix.push(["No.", "Komoditas", "Satuan", metricLabel]);
    matrix.push(["", "", "", ...monthHeaders, "Sumber", "Catatan"]);
    block.rows.forEach((row: CommodityRow) => {
      matrix.push([
        row.no,
        row.commodityName,
        row.unit,
        ...MONTH_KEYS.map((k) => row.values[k] ?? ""),
        row.source ?? "",
        row.note ?? "",
      ]);
    });
    matrix.push([]);
  });

  return matrix;
}

export function exportDatasetToExcel(dataset: PkhDataset) {
  const wb = XLSX.utils.book_new();

  const hargaMatrix = buildSheetMatrix(
    "Data Harga 10 Komoditas Pendorong Inflasi Tahun 2026",
    "Harga",
    [dataset.harga.provinsi, ...dataset.harga.kabkot]
  );
  const wsHarga = XLSX.utils.aoa_to_sheet(hargaMatrix);
  XLSX.utils.book_append_sheet(wb, wsHarga, "Harga");

  const prodMatrix = buildSheetMatrix(
    "Data Produksi 10 Komoditas Pendorong Inflasi Tahun 2026",
    "Produksi",
    [dataset.produksi.provinsi, ...dataset.produksi.kabkot]
  );
  const wsProd = XLSX.utils.aoa_to_sheet(prodMatrix);
  XLSX.utils.book_append_sheet(wb, wsProd, "Produksi");

  const consMatrix = buildSheetMatrix(
    "Data Konsumsi 10 Komoditas Pendorong Inflasi Tahun 2026",
    "Konsumsi",
    [dataset.konsumsi.provinsi]
  );
  const wsCons = XLSX.utils.aoa_to_sheet(consMatrix);
  XLSX.utils.book_append_sheet(wb, wsCons, "Konsumsi");

  XLSX.writeFile(wb, `Data-PKH-Sulut-${dataset.updatedAt}.xlsx`);
}