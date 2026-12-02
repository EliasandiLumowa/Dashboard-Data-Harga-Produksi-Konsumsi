import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dashboard Analisis Produksi Konsumsi Harga — Sulawesi Utara 2026",
  description:
    "Dashboard Analisis Data Harga, Produksi, dan Konsumsi 10 Komoditas Pendorong Inflasi Provinsi Sulawesi Utara",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
