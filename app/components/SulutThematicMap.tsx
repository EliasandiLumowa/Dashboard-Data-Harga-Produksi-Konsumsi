"use client";

import React, { useEffect, useMemo, useState } from "react";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import { Compass, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { formatNumberID } from "../lib/pkh-utils";

export interface MapRegionDatum {
  topoName: string;
  regionId: string;
  displayName: string;
  value: number | null;
  sharePct: number | null;
  rank: number | null;
  isPrimaryList: boolean;
}

interface SulutThematicMapProps {
  regionsData: MapRegionDatum[];
  selectedRegionId: string;
  onSelectRegion: (regionId: string) => void;
  commodityName: string;
  periodLabel: string;
  unit: string;
}

interface GeoFeature {
  type: "Feature";
  properties: {
    provinsi?: string;
    kabkot?: string;
  };
  geometry: {
    type: "Polygon" | "MultiPolygon";
    coordinates: number[][][] | number[][][][];
  };
}

type ViewPreset = "all" | "mainland" | "islands";

const PRESET_BOUNDS: Record<
  ViewPreset,
  { minLon: number; maxLon: number; minLat: number; maxLat: number }
> = {
  all: { minLon: 123.0, maxLon: 127.3, minLat: 0.15, maxLat: 5.7 },
  mainland: { minLon: 123.05, maxLon: 125.35, minLat: 0.22, maxLat: 1.95 },
  islands: { minLon: 125.0, maxLon: 127.3, minLat: 1.95, maxLat: 5.7 },
};

const CHOROPLETH_STEPS = [
  "#ccfbf1", // tier 1 (lowest > 0)
  "#5eead4", // tier 2
  "#14b8a6", // tier 3
  "#0f766e", // tier 4
  "#115e59", // tier 5 (highest)
];

const SHORT_LABELS: Record<string, string> = {
  "Bolaang Mongondow": "Bolmong",
  Minahasa: "Minahasa",
  "Kepulauan Sangihe": "Sangihe",
  "Kepulauan Talaud": "Talaud",
  "Minahasa Selatan": "Minsel",
  "Minahasa Utara": "Minut",
  "Bolaang Mongondow Utara": "Bolmut",
  "Siau Tagulandang Biaro": "Sitaro",
  "Minahasa Tenggara": "Mitra",
  "Bolaang Mongondow Selatan": "Bolsel",
  "Bolaang Mongondow Timur": "Boltim",
  Manado: "Manado",
  Bitung: "Bitung",
  Tomohon: "Tomohon",
  Kotamobagu: "Kotamobagu",
};

function getRingAreaAndCentroid(ring: number[][]): {
  area: number;
  cx: number;
  cy: number;
} {
  let minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  let sumX = 0,
    sumY = 0;
  for (const pt of ring) {
    const x = pt[0];
    const y = pt[1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    sumX += x;
    sumY += y;
  }
  const len = Math.max(ring.length, 1);
  return {
    area: (maxX - minX) * (maxY - minY),
    cx: sumX / len,
    cy: sumY / len,
  };
}

function getFeatureCenter(geom: GeoFeature["geometry"]): [number, number] {
  const rings: number[][][] =
    geom.type === "Polygon"
      ? (geom.coordinates as number[][][])
      : (geom.coordinates as number[][][][]).map((poly) => poly[0]);

  let best = { area: -1, cx: 124.5, cy: 1.2 };
  for (const r of rings) {
    if (!r || r.length === 0) continue;
    const stats = getRingAreaAndCentroid(r);
    if (stats.area > best.area) best = stats;
  }
  return [best.cx, best.cy];
}

export default function SulutThematicMap({
  regionsData,
  selectedRegionId,
  onSelectRegion,
  commodityName,
  periodLabel,
  unit,
}: SulutThematicMapProps) {
  const [features, setFeatures] = useState<GeoFeature[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewPreset, setViewPreset] = useState<ViewPreset>("mainland");
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [hoveredTopoName, setHoveredTopoName] = useState<string | null>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  useEffect(() => {
    let active = true;
    fetch("/geo/sulawesi-utara-topo.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((topo: Topology<{ "sulawesi-utara": GeometryCollection }>) => {
        if (!active) return;
        const fc = feature(topo, topo.objects["sulawesi-utara"]) as unknown as {
          features: GeoFeature[];
        };
        setFeatures(fc.features);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error ? err.message : "Gagal memuat peta GeoJSON"
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const dataByTopoName = useMemo(() => {
    const map = new Map<string, MapRegionDatum>();
    regionsData.forEach((d) => map.set(d.topoName, d));
    return map;
  }, [regionsData]);

  // Compute thresholds for positive values
  const { minVal, maxVal, thresholds } = useMemo(() => {
    const positives = regionsData
      .map((d) => d.value)
      .filter((v): v is number => v !== null && v > 0)
      .sort((a, b) => a - b);

    if (positives.length === 0) {
      return { minVal: 0, maxVal: 0, thresholds: [] as number[] };
    }
    const min = positives[0];
    const max = positives[positives.length - 1];
    // Quantile-ish 5 buckets
    const q = (p: number) =>
      positives[Math.min(positives.length - 1, Math.floor(p * positives.length))];
    return {
      minVal: min,
      maxVal: max,
      thresholds: [q(0.2), q(0.4), q(0.6), q(0.8), max],
    };
  }, [regionsData]);

  const getColorForValue = (val: number | null | undefined): string => {
    if (val === null || val === undefined) return "#f1f5f9";
    if (val <= 0) return "#f0fdfa";
    if (thresholds.length === 0 || maxVal === minVal) return CHOROPLETH_STEPS[2];
    for (let i = 0; i < 4; i++) {
      if (val <= thresholds[i]) return CHOROPLETH_STEPS[i];
    }
    return CHOROPLETH_STEPS[4];
  };

  const SVG_W = 760;
  const SVG_H = 520;

  const projectPoint = useMemo(() => {
    const bounds = PRESET_BOUNDS[viewPreset];
    const cosLat = Math.cos(((bounds.minLat + bounds.maxLat) / 2) * (Math.PI / 180));
    const lonSpan = (bounds.maxLon - bounds.minLon) * cosLat;
    const latSpan = bounds.maxLat - bounds.minLat;

    const pad = 28;
    const availW = SVG_W - pad * 2;
    const availH = SVG_H - pad * 2;
    const scale = Math.min(availW / lonSpan, availH / latSpan) * zoomScale;

    const centerLon = (bounds.minLon + bounds.maxLon) / 2;
    const centerLat = (bounds.minLat + bounds.maxLat) / 2;

    return (lon: number, lat: number): [number, number] => {
      const x = SVG_W / 2 + (lon - centerLon) * cosLat * scale;
      const y = SVG_H / 2 - (lat - centerLat) * scale;
      return [x, y];
    };
  }, [viewPreset, zoomScale]);

  const ringToPath = (ring: number[][]) => {
    if (!ring || ring.length === 0) return "";
    return (
      ring
        .map((pt, idx) => {
          const [x, y] = projectPoint(pt[0], pt[1]);
          return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ") + " Z"
    );
  };

  const geometryToPath = (geom: GeoFeature["geometry"]) => {
    if (geom.type === "Polygon") {
      return (geom.coordinates as number[][][]).map(ringToPath).join(" ");
    }
    return (geom.coordinates as number[][][][])
      .map((poly) => poly.map(ringToPath).join(" "))
      .join(" ");
  };

  const hoveredDatum = hoveredTopoName
    ? dataByTopoName.get(hoveredTopoName)
    : null;

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header & View Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Peta Tematik Produksi — {commodityName}
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Periode: <span className="font-semibold text-slate-700">{periodLabel}</span> • Klik wilayah pada peta untuk melihat detail tabel
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: "mainland", label: "Daratan Utama" },
                { id: "islands", label: "Kepulauan" },
                { id: "all", label: "Seluruh Sulut" },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setViewPreset(p.id);
                  setZoomScale(1);
                }}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  viewPreset === p.id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              title="Perbesar"
              onClick={() => setZoomScale((z) => Math.min(2.4, +(z + 0.25).toFixed(2)))}
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Perkecil"
              onClick={() => setZoomScale((z) => Math.max(0.8, +(z - 0.25).toFixed(2)))}
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Reset Zoom"
              onClick={() => setZoomScale(1)}
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* SVG Map Canvas */}
      <div
        className="relative overflow-hidden bg-gradient-to-b from-sky-50/70 via-slate-50/40 to-sky-50/60"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setPointerPos({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
          });
        }}
        onMouseLeave={() => setHoveredTopoName(null)}
      >
        {loadError ? (
          <div className="flex h-[420px] items-center justify-center p-6 text-center text-xs text-rose-600">
            Gagal memuat batas wilayah Sulawesi Utara: {loadError}
          </div>
        ) : features.length === 0 ? (
          <div className="flex h-[420px] items-center justify-center text-xs text-slate-400">
            Memuat peta tematik Provinsi Sulawesi Utara...
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${SVG_W} ${SVG_H}`}
            className="h-[420px] w-full select-none sm:h-[460px]"
            role="img"
            aria-label={`Peta Tematik ${commodityName} Sulawesi Utara`}
          >
            {/* Subtle coordinate graticule */}
            <defs>
              <pattern
                id="sulut-nodata-hatch"
                width="6"
                height="6"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="6" height="6" fill="#f1f5f9" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="6"
                  stroke="#cbd5e1"
                  strokeWidth="1.5"
                />
              </pattern>
            </defs>

            {features.map((feat, idx) => {
              const topoName = feat.properties.kabkot ?? `area-${idx}`;
              const isLake = topoName.toLowerCase() === "danau";
              const datum = dataByTopoName.get(topoName);
              const isSelected = datum?.regionId === selectedRegionId;
              const isHovered = hoveredTopoName === topoName;
              const dPath = geometryToPath(feat.geometry);

              if (isLake) {
                return (
                  <path
                    key={topoName}
                    d={dPath}
                    fill="#bae6fd"
                    stroke="#38bdf8"
                    strokeWidth={0.8}
                    pointerEvents="none"
                  />
                );
              }

              const hasValue = datum && datum.value !== null;
              const fillColor = hasValue
                ? getColorForValue(datum.value)
                : "url(#sulut-nodata-hatch)";

              return (
                <path
                  key={topoName}
                  d={dPath}
                  fill={fillColor}
                  stroke={
                    isSelected
                      ? "#0f172a"
                      : isHovered
                      ? "#0f766e"
                      : "#64748b"
                  }
                  strokeWidth={isSelected ? 2.2 : isHovered ? 1.6 : 0.75}
                  strokeLinejoin="round"
                  className="cursor-pointer transition-opacity duration-150"
                  opacity={
                    hoveredTopoName && !isHovered && !isSelected ? 0.85 : 1
                  }
                  onMouseEnter={() => setHoveredTopoName(topoName)}
                  onClick={() => {
                    if (datum) onSelectRegion(datum.regionId);
                  }}
                />
              );
            })}

            {/* Region Labels */}
            {features.map((feat) => {
              const topoName = feat.properties.kabkot ?? "";
              if (!topoName || topoName.toLowerCase() === "danau") return null;
              const [lon, lat] = getFeatureCenter(feat.geometry);
              const [x, y] = projectPoint(lon, lat);
              if (x < 10 || x > SVG_W - 10 || y < 10 || y > SVG_H - 10) {
                return null;
              }
              const datum = dataByTopoName.get(topoName);
              const isSelected = datum?.regionId === selectedRegionId;
              const shortName = SHORT_LABELS[topoName] ?? topoName;

              return (
                <g
                  key={`lbl-${topoName}`}
                  pointerEvents="none"
                  transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                >
                  <text
                    textAnchor="middle"
                    dy="0.3em"
                    className={`text-[9.5px] font-bold tracking-tight ${
                      isSelected ? "fill-slate-950" : "fill-slate-800"
                    }`}
                    style={{
                      paintOrder: "stroke",
                      stroke: "rgba(255,255,255,0.92)",
                      strokeWidth: "3px",
                      strokeLinejoin: "round",
                    }}
                  >
                    {shortName}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {/* Floating Tooltip */}
        {hoveredTopoName && hoveredTopoName.toLowerCase() !== "danau" && (
          <div
            className="pointer-events-none absolute z-20 min-w-[205px] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm"
            style={{
              left: Math.min(pointerPos.x + 14, 480),
              top: Math.max(pointerPos.y - 14, 10),
            }}
          >
            <div className="text-xs font-bold text-slate-900">
              {hoveredDatum?.displayName ?? hoveredTopoName}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-3">
              <span className="text-[11px] text-slate-500">Produksi:</span>
              <span className="text-xs font-bold tabular-nums text-teal-700">
                {hoveredDatum?.value !== null && hoveredDatum?.value !== undefined
                  ? `${formatNumberID(hoveredDatum.value)} ${unit || "kuintal"}`
                  : "Belum tersedia"}
              </span>
            </div>
            {hoveredDatum?.sharePct !== null &&
              hoveredDatum?.sharePct !== undefined && (
                <div className="mt-0.5 flex items-baseline justify-between gap-3">
                  <span className="text-[11px] text-slate-500">
                    Kontribusi Sulut:
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-slate-700">
                    {hoveredDatum.sharePct.toFixed(1).replace(".", ",")}%
                  </span>
                </div>
              )}
            {hoveredDatum?.rank !== null && hoveredDatum?.rank !== undefined && (
              <div className="mt-0.5 flex items-baseline justify-between gap-3">
                <span className="text-[11px] text-slate-500">Peringkat:</span>
                <span className="text-[11px] font-semibold text-slate-700">
                  #{hoveredDatum.rank} dari 15 Kab/Kota
                </span>
              </div>
            )}
            {hoveredDatum && !hoveredDatum.isPrimaryList && (
              <div className="mt-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
                Wilayah tambahan dari Lampiran Cabai Rawit
              </div>
            )}
          </div>
        )}
      </div>

      {/* Legend Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-[11px] text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-slate-700">Legenda ({unit || "kuintal"}):</span>
          {thresholds.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-3 w-3 rounded border border-slate-300"
                  style={{ backgroundColor: CHOROPLETH_STEPS[0] }}
                />
                Rendah ({formatNumberID(minVal, 0)})
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-3 w-3 rounded border border-slate-300"
                  style={{ backgroundColor: CHOROPLETH_STEPS[2] }}
                />
                Menengah
              </span>
              <span className="inline-flex items-center gap-1">
                <span
                  className="h-3 w-3 rounded border border-slate-300"
                  style={{ backgroundColor: CHOROPLETH_STEPS[4] }}
                />
                Tinggi ({formatNumberID(maxVal, 0)})
              </span>
            </div>
          ) : (
            <span className="text-slate-400">
              Menunggu data kabupaten/kota untuk komoditas ini
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-slate-300 bg-slate-100" />
            Belum tersedia
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-3 w-3 rounded border border-sky-400 bg-sky-200" />
            Danau Tondano
          </span>
        </div>
      </div>
    </div>
  );
}
