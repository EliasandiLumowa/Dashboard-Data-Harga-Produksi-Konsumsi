"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import {
  Compass,
  Focus,
  Info,
  Maximize2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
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
  focusVersion?: number;
  onSelectRegion: (regionId: string) => void;
  onResetToProvince?: () => void;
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
type TierKey = "low" | "medium" | "high";

interface LegendTier {
  key: TierKey;
  label: string;
  color: string;
  badgeClass: string;
  rangeText: string;
}

const PRESET_BOUNDS: Record<
  ViewPreset,
  { minLon: number; maxLon: number; minLat: number; maxLat: number }
> = {
  all: { minLon: 123.0, maxLon: 127.3, minLat: 0.15, maxLat: 5.7 },
  mainland: { minLon: 123.05, maxLon: 125.35, minLat: 0.22, maxLat: 1.95 },
  islands: { minLon: 125.0, maxLon: 127.3, minLat: 1.95, maxLat: 5.7 },
};

const TIER_STYLES: Record<
  TierKey,
  { label: string; color: string; badgeClass: string }
> = {
  low: {
    label: "Rendah",
    color: "#99f6e4", // teal-200
    badgeClass: "bg-teal-50 text-teal-800 border-teal-200",
  },
  medium: {
    label: "Menengah",
    color: "#14b8a6", // teal-500
    badgeClass: "bg-teal-100 text-teal-900 border-teal-300",
  },
  high: {
    label: "Tinggi",
    color: "#115e59", // teal-800
    badgeClass: "bg-teal-800 text-white border-teal-900",
  },
};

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

function getFeatureBounds(geom: GeoFeature["geometry"]): {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
} {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  const scanRing = (ring: number[][]) => {
    for (const pt of ring) {
      const lon = pt[0];
      const lat = pt[1];
      if (lon < minLon) minLon = lon;
      if (lon > maxLon) maxLon = lon;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  };

  if (geom.type === "Polygon") {
    (geom.coordinates as number[][][]).forEach(scanRing);
  } else {
    (geom.coordinates as number[][][][]).forEach((poly) =>
      poly.forEach(scanRing)
    );
  }

  if (!Number.isFinite(minLon)) {
    return PRESET_BOUNDS.mainland;
  }

  // Batas minimum span agar wilayah kota yang kecil (seperti Kotamobagu/Tomohon) tetap proporsional
  const minSpan = 0.16;
  const centerLon = (minLon + maxLon) / 2;
  const centerLat = (minLat + maxLat) / 2;
  const lonSpan = Math.max(maxLon - minLon, minSpan);
  const latSpan = Math.max(maxLat - minLat, minSpan);

  // Margin 24% di sekeliling wilayah terpilih
  const padLon = lonSpan * 0.24;
  const padLat = latSpan * 0.24;

  return {
    minLon: centerLon - lonSpan / 2 - padLon,
    maxLon: centerLon + lonSpan / 2 + padLon,
    minLat: centerLat - latSpan / 2 - padLat,
    maxLat: centerLat + latSpan / 2 + padLat,
  };
}

export default function SulutThematicMap({
  regionsData,
  selectedRegionId,
  focusVersion = 0,
  onSelectRegion,
  onResetToProvince,
  commodityName,
  periodLabel,
  unit,
}: SulutThematicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [features, setFeatures] = useState<GeoFeature[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [viewPreset, setViewPreset] = useState<ViewPreset>("mainland");
  const [focusOnSelected, setFocusOnSelected] = useState<boolean>(false);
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

  const selectedDatum = useMemo(
    () => regionsData.find((d) => d.regionId === selectedRegionId) ?? null,
    [regionsData, selectedRegionId]
  );

  // Otomatis fokus ke Kab/Kota saat dipilih dari filter, atau kembali ke tampilan provinsi saat level 1 dipilih
  useEffect(() => {
    if (selectedDatum) {
      setFocusOnSelected(true);
      setZoomScale(1);
    } else {
      setFocusOnSelected(false);
      setZoomScale(1);
    }
  }, [selectedRegionId, focusVersion, selectedDatum]);

  const selectedFeature = useMemo(() => {
    if (!selectedDatum) return null;
    return (
      features.find((f) => f.properties.kabkot === selectedDatum.topoName) ??
      null
    );
  }, [features, selectedDatum]);

  const isRegionFocused = Boolean(
    focusOnSelected && selectedDatum && selectedFeature
  );

  // Compute 3-tier classification (Rendah, Menengah, Tinggi) & exact ranges
  const { lowMax, midMax, legendTiers } = useMemo(() => {
    const positives = regionsData
      .map((d) => d.value)
      .filter((v): v is number => v !== null && v > 0)
      .sort((a, b) => a - b);

    const unitLabel = unit || "kuintal";

    if (positives.length === 0) {
      return {
        lowMax: 0,
        midMax: 0,
        legendTiers: [] as LegendTier[],
      };
    }

    const min = positives[0];
    const max = positives[positives.length - 1];

    if (min === max) {
      return {
        lowMax: min,
        midMax: max,
        legendTiers: [
          {
            key: "medium",
            ...TIER_STYLES.medium,
            rangeText: `${formatNumberID(min)} ${unitLabel}`,
          },
        ] as LegendTier[],
      };
    }

    const lowIdx = Math.max(0, Math.floor(positives.length / 3) - 1);
    const midIdx = Math.max(
      lowIdx + 1,
      Math.floor((2 * positives.length) / 3) - 1
    );

    let computedLowMax = positives[lowIdx];
    let computedMidMax = positives[Math.min(positives.length - 1, midIdx)];

    if (computedLowMax >= computedMidMax || computedMidMax >= max) {
      const step = (max - min) / 3;
      computedLowMax = min + step;
      computedMidMax = min + step * 2;
    }

    const tiers: LegendTier[] = [
      {
        key: "low",
        ...TIER_STYLES.low,
        rangeText: `${formatNumberID(min)} – ${formatNumberID(computedLowMax)} ${unitLabel}`,
      },
      {
        key: "medium",
        ...TIER_STYLES.medium,
        rangeText: `> ${formatNumberID(computedLowMax)} – ${formatNumberID(computedMidMax)} ${unitLabel}`,
      },
      {
        key: "high",
        ...TIER_STYLES.high,
        rangeText: `> ${formatNumberID(computedMidMax)} – ${formatNumberID(max)} ${unitLabel}`,
      },
    ];

    return {
      lowMax: computedLowMax,
      midMax: computedMidMax,
      legendTiers: tiers,
    };
  }, [regionsData, unit]);

  const getTierForValue = (val: number | null | undefined): TierKey | null => {
    if (val === null || val === undefined || val <= 0) return null;
    if (legendTiers.length === 1) return legendTiers[0].key;
    if (val <= lowMax) return "low";
    if (val <= midMax) return "medium";
    return "high";
  };

  const getColorForValue = (val: number | null | undefined): string => {
    if (val === null || val === undefined) return "#f1f5f9";
    if (val <= 0) return "#f0fdfa";
    const tier = getTierForValue(val);
    return tier ? TIER_STYLES[tier].color : TIER_STYLES.medium.color;
  };

  const SVG_W = 880;
  const SVG_H = 480;

  const projectPoint = useMemo(() => {
    const bounds =
      isRegionFocused && selectedFeature
        ? getFeatureBounds(selectedFeature.geometry)
        : PRESET_BOUNDS[viewPreset];

    const cosLat = Math.cos(
      ((bounds.minLat + bounds.maxLat) / 2) * (Math.PI / 180)
    );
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
  }, [isRegionFocused, selectedFeature, viewPreset, zoomScale]);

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
  const hoveredTier = hoveredDatum ? getTierForValue(hoveredDatum.value) : null;

  const containerWidth = containerRef.current?.clientWidth ?? 900;

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header & View Controls */}
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Compass className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Peta Tematik Produksi — {commodityName}
              {isRegionFocused && selectedDatum
                ? ` (${selectedDatum.displayName})`
                : ""}
            </h3>
            {isRegionFocused && selectedDatum && (
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-600/20">
                <Focus className="h-3 w-3" />
                Fokus Wilayah
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Periode:{" "}
            <span className="font-semibold text-slate-700">{periodLabel}</span>{" "}
            •{" "}
            {isRegionFocused
              ? "Menampilkan fokus wilayah terpilih • Klik preset tampilan atau level Provinsi untuk melihat semua wilayah"
              : "Klik wilayah pada peta untuk memfokuskan tampilan & detail tabel"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isRegionFocused && onResetToProvince && (
            <button
              type="button"
              onClick={onResetToProvince}
              className="rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 transition hover:bg-teal-100"
            >
              Semua Wilayah
            </button>
          )}

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: "mainland", label: "Daratan Utama" },
                { id: "islands", label: "Kepulauan" },
                { id: "all", label: "Seluruh Sulut" },
              ] as const
            ).map((p) => {
              const active = !isRegionFocused && viewPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setFocusOnSelected(false);
                    setViewPreset(p.id);
                    setZoomScale(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    active
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              title="Perbesar"
              onClick={() =>
                setZoomScale((z) => Math.min(2.4, +(z + 0.25).toFixed(2)))
              }
              className="rounded-lg p-1 text-slate-600 hover:bg-slate-100"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              title="Perkecil"
              onClick={() =>
                setZoomScale((z) => Math.max(0.8, +(z - 0.25).toFixed(2)))
              }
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

      {/* SVG Map Canvas + Bottom-Left Range Legend Card */}
      <div
        ref={containerRef}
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
              const isDimmed = isRegionFocused && !isSelected;
              const dPath = geometryToPath(feat.geometry);

              if (isLake) {
                return (
                  <path
                    key={topoName}
                    d={dPath}
                    fill="#bae6fd"
                    stroke="#38bdf8"
                    strokeWidth={0.8}
                    opacity={isRegionFocused ? 0.5 : 1}
                    pointerEvents="none"
                  />
                );
              }

              const hasValue = datum && datum.value !== null;
              const fillColor = isDimmed
                ? "#f8fafc"
                : hasValue
                ? getColorForValue(datum.value)
                : isSelected
                ? "#ccfbf1"
                : "url(#sulut-nodata-hatch)";

              return (
                <path
                  key={topoName}
                  d={dPath}
                  fill={fillColor}
                  stroke={
                    isSelected
                      ? "#0f172a"
                      : isDimmed
                      ? "#cbd5e1"
                      : isHovered
                      ? "#0f766e"
                      : "#64748b"
                  }
                  strokeWidth={
                    isSelected ? 2.4 : isDimmed ? 0.6 : isHovered ? 1.6 : 0.75
                  }
                  strokeLinejoin="round"
                  className="cursor-pointer transition-all duration-150"
                  opacity={
                    isDimmed
                      ? isHovered
                        ? 0.65
                        : 0.35
                      : hoveredTopoName && !isHovered && !isSelected
                      ? 0.85
                      : 1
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

              const datum = dataByTopoName.get(topoName);
              const isSelected = datum?.regionId === selectedRegionId;

              // Saat fokus ke 1 Kab/Kota, hanya tampilkan label wilayah yang dipilih
              if (isRegionFocused && !isSelected) return null;

              const [lon, lat] = getFeatureCenter(feat.geometry);
              const [x, y] = projectPoint(lon, lat);
              if (x < 10 || x > SVG_W - 10 || y < 10 || y > SVG_H - 10) {
                return null;
              }

              const labelText = isRegionFocused
                ? datum?.displayName ?? SHORT_LABELS[topoName] ?? topoName
                : SHORT_LABELS[topoName] ?? topoName;

              return (
                <g
                  key={`lbl-${topoName}`}
                  pointerEvents="none"
                  transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                >
                  <text
                    textAnchor="middle"
                    dy="0.3em"
                    className={`${
                      isRegionFocused
                        ? "text-xs font-extrabold fill-slate-950"
                        : isSelected
                        ? "text-[9.5px] font-bold fill-slate-950"
                        : "text-[9.5px] font-bold fill-slate-800"
                    } tracking-tight`}
                    style={{
                      paintOrder: "stroke",
                      stroke: "rgba(255,255,255,0.95)",
                      strokeWidth: isRegionFocused ? "4px" : "3px",
                      strokeLinejoin: "round",
                    }}
                  >
                    {labelText}
                  </text>
                </g>
              );
            })}
          </svg>
        )}

        {/* Bottom-Left Range Legend Card (Inside Map Canvas) */}
        <div className="m-3 rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-md backdrop-blur-sm sm:absolute sm:bottom-3 sm:left-3 sm:z-10 sm:m-0 sm:min-w-[265px]">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wide text-slate-800">
              Keterangan Produksi
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
              {unit || "kuintal"}
            </span>
          </div>

          {legendTiers.length > 0 ? (
            <div className="mt-2 space-y-1.5 text-[11px]">
              {legendTiers.map((tier) => (
                <div
                  key={tier.key}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded border border-slate-300"
                      style={{ backgroundColor: tier.color }}
                    />
                    <span className="font-semibold text-slate-800">
                      {tier.label}
                    </span>
                  </div>
                  <span className="tabular-nums font-medium text-slate-600">
                    {tier.rangeText}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>Data kab/kota belum tersedia</span>
            </div>
          )}

          <div className="mt-2 flex items-center justify-between gap-3 border-t border-slate-100 pt-1.5 text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-slate-300 bg-slate-100" />
              Belum tersedia
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded border border-sky-400 bg-sky-200" />
              Danau Tondano
            </span>
          </div>
        </div>

        {/* Floating Tooltip */}
        {hoveredTopoName && hoveredTopoName.toLowerCase() !== "danau" && (
          <div
            className="pointer-events-none absolute z-20 min-w-[215px] rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm"
            style={{
              left: Math.min(
                pointerPos.x + 14,
                Math.max(containerWidth - 235, 16)
              ),
              top: Math.max(pointerPos.y - 14, 10),
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900">
                {hoveredDatum?.displayName ?? hoveredTopoName}
              </span>
              {hoveredTier && (
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${TIER_STYLES[hoveredTier].badgeClass}`}
                >
                  {TIER_STYLES[hoveredTier].label}
                </span>
              )}
            </div>
            <div className="mt-1.5 flex items-baseline justify-between gap-3">
              <span className="text-[11px] text-slate-500">Produksi:</span>
              <span className="text-xs font-bold tabular-nums text-teal-700">
                {hoveredDatum?.value !== null &&
                hoveredDatum?.value !== undefined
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
            {hoveredDatum?.rank !== null &&
              hoveredDatum?.rank !== undefined && (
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

      {/* Summary Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-500">
        <span>
          Klasifikasi kuantil 3 kelas berdasarkan sebaran produksi kabupaten/kota
          terisi (
          {regionsData.filter((r) => r.value !== null && r.value > 0).length}
          /15 wilayah)
        </span>
        <span className="font-medium text-slate-600">
          Sumber: BPS / Sipedas Provinsi Sulawesi Utara
        </span>
      </div>
    </div>
  );
}