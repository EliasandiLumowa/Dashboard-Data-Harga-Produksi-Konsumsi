import { NextRequest, NextResponse } from "next/server";
import {
  extractSpreadsheetId,
  parseWorkbookBufferToDataset,
} from "../../lib/excel-io";

export async function GET(req: NextRequest) {
  try {
    const customUrl = req.nextUrl.searchParams.get("url");
    const rawSource = customUrl || process.env.GOOGLE_SHEETS_URL || "";
    const sheetId = extractSpreadsheetId(rawSource);

    if (!sheetId) {
      return NextResponse.json(
        {
          error:
            "GOOGLE_SHEETS_URL belum diatur di .env.local atau link spreadsheet tidak valid.",
        },
        { status: 400 }
      );
    }

    const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;
    const response = await fetch(exportUrl, {
      cache: "no-store",
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            "Gagal mengakses Google Spreadsheet. Pastikan akses berbagi disetel ke 'Siapa saja yang memiliki link'.",
        },
        { status: response.status }
      );
    }

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("text/html")) {
      return NextResponse.json(
        {
          error:
            "Spreadsheet masih tertutup. Ubah akses berbagi menjadi 'Siapa saja yang memiliki link'.",
        },
        { status: 403 }
      );
    }

    const buffer = await response.arrayBuffer();
    const { dataset, summary } = parseWorkbookBufferToDataset(buffer);

    return NextResponse.json(
      {
        dataset,
        summary,
        syncedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat membaca Google Spreadsheet.",
      },
      { status: 500 }
    );
  }
}