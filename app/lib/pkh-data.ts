import {
  CabaiRawitComparisonRow,
  CommodityDef,
  CommodityRow,
  MONTH_KEYS,
  MonthlyValues,
  PkhDataset,
  RegionBlock,
} from "./pkh-types";

export const COMMODITIES: CommodityDef[] = [
  {
    no: 1,
    id: "cabai-rawit",
    name: "Cabai Rawit",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 2,
    id: "tomat",
    name: "Tomat",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 3,
    id: "bawang-merah",
    name: "Bawang Merah",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 4,
    id: "beras",
    name: "Beras",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 5,
    id: "daun-bawang",
    name: "Daun Bawang",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 6,
    id: "cabai-merah",
    name: "Cabai Merah",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 7,
    id: "bawang-putih",
    name: "Bawang Putih",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 8,
    id: "ikan-cakalang",
    name: "Ikan Cakalang/Ikan Sisik",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 9,
    id: "ikan-malalugis",
    name: "Ikan Malalugis/Ikan Sorihi",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
  {
    no: 10,
    id: "ikan-selar",
    name: "Ikan Selar/Ikan Tude",
    defaultPriceUnit: "Rp/Kg",
    defaultProdUnit: "kuintal",
    defaultConsUnit: "Kg/Kapita",
  },
];

function mv(arr: (number | null)[]): MonthlyValues {
  const out = {} as MonthlyValues;
  MONTH_KEYS.forEach((k, idx) => {
    out[k] = arr[idx] ?? null;
  });
  return out;
}

function emptyMv(): MonthlyValues {
  return mv([null, null, null, null, null, null, null, null, null, null, null, null]);
}

function makePriceRows(
  series: (number | null)[][],
  sources: (string | undefined)[] = []
): CommodityRow[] {
  return COMMODITIES.map((c, i) => ({
    no: c.no,
    commodityId: c.id,
    commodityName: c.name,
    unit: c.defaultPriceUnit,
    values: mv(series[i] ?? []),
    source: sources[i],
  }));
}

function makeEmptyProdRows(
  cabaiRawit2026?: MonthlyValues,
  cabaiNote?: string
): CommodityRow[] {
  return COMMODITIES.map((c) => {
    if (c.id === "cabai-rawit" && cabaiRawit2026) {
      return {
        no: c.no,
        commodityId: c.id,
        commodityName: c.name,
        unit: "kuintal",
        values: { ...cabaiRawit2026 },
        source: "Sipedas (Lampiran Cabai Rawit)",
        note: cabaiNote,
      };
    }
    const hasKuintalUnit = [
      "cabai-rawit",
      "tomat",
      "bawang-merah",
      "daun-bawang",
      "cabai-merah",
      "bawang-putih",
    ].includes(c.id);
    return {
      no: c.no,
      commodityId: c.id,
      commodityName: c.name,
      unit: hasKuintalUnit ? "kuintal" : "",
      values: emptyMv(),
      note:
        c.id === "bawang-putih"
          ? "Menunggu data / uji coba di Sulut"
          : undefined,
    };
  });
}

const CABAI_RAWIT_COMPARISON: CabaiRawitComparisonRow[] = [
  {
    regionId: "bolaang-mongondow",
    regionName: "Kabupaten Bolaang Mongondow",
    topoName: "Bolaang Mongondow",
    level: "kabkot",
    values2025: mv([87.12, 85.25, 153.25, 194, 163, 183.2, 139.5, 175, 143.4, 175, 153, 195.1]),
    total2025: 1846.82,
    values2026: mv([3760.12, 3152.7, 3215.56, 869, 2167, 1097, 1558, 1468.5, 397.9, 180.5, 47, null]),
    total2026: 17913.28,
  },
  {
    regionId: "minahasa",
    regionName: "Kabupaten Minahasa",
    topoName: "Minahasa",
    level: "kabkot",
    values2025: mv([1256.33, 1609.3, 1357.03, 1465.4, 1020.85, 5282.63, 1959.43, 884, 4171.2, 696.2, 898.5, 1577.15]),
    total2025: 22178.02,
    values2026: mv([977.7, 986.75, 1084.14, 1637.11, 1845.45, 2365.04, 1287.34, 1567.41, 1778.1, 673.2, 220, null]),
    total2026: 14422.24,
  },
  {
    regionId: "kep-sangihe",
    regionName: "Kabupaten Kepulauan Sangihe",
    topoName: "Kepulauan Sangihe",
    level: "kabkot",
    values2025: mv([32.5, 23.5, 43, 13.8, 15.5, 18.3, 48, 28.1, 29, 94, 26.5, 40.32]),
    total2025: 412.52,
    values2026: mv([68.3, 49.44, 51.08, 192.57, 63.4, 53.3, 50.85, 25.05, 138.4, 32.15, 0, null]),
    total2026: 724.54,
  },
  {
    regionId: "kep-talaud",
    regionName: "Kabupaten Kepulauan Talaud",
    topoName: "Kepulauan Talaud",
    level: "kabkot",
    values2025: mv([441, 384, 324, 372, 399, 426, 447, 444, 459, 474, 492, 453]),
    total2025: 5115,
    values2026: mv([56, 39.2, 52, 609, 56.5, 43, 28, 54.6, 103.2, 27.2, 52.7, null]),
    total2026: 1121.4,
  },
  {
    regionId: "minahasa-selatan",
    regionName: "Kabupaten Minahasa Selatan",
    topoName: "Minahasa Selatan",
    level: "kabkot",
    values2025: mv([3501.9, 2791.78, 5953.47, 5023, 3921.1, 3230.18, 3207.78, 3634.82, 3224.28, 3236.5, 4827, 2863.1]),
    total2025: 45414.91,
    values2026: mv([4910.4, 4162.45, 3919.11, 5407.6, 6249.44, 7675.02, 5285.42, 6545, 4803.36, 3876.7, 4052.7, null]),
    total2026: 56887.2,
  },
  {
    regionId: "minahasa-utara",
    regionName: "Kabupaten Minahasa Utara",
    topoName: "Minahasa Utara",
    level: "kabkot",
    values2025: mv([354.89, 319.35, 226.2, 207.5, 280.83, 360.95, 139.27, 282.81, 173.2, 184.06, 140.33, 131.33]),
    total2025: 2800.72,
    values2026: mv([1458.28, 570.05, 551.22, 980.3, 1005.98, 1031.1, 967.34, 277.03, 643.33, 109.75, 0, null]),
    total2026: 7594.38,
  },
  {
    regionId: "bolaang-mongondow-utara",
    regionName: "Kabupaten Bolaang Mongondow Utara",
    topoName: "Bolaang Mongondow Utara",
    level: "kabkot",
    values2025: mv([3.5, 1, 12.54, 18.5, 19.28, 15.57, 43.47, 8.48, 15.12, 52.97, 68.63, 13.14]),
    total2025: 272.2,
    values2026: mv([63.7, 39.85, 57.55, 6, 2, 1.91, 19.06, 5, 8.02, 6.1, 7, null]),
    total2026: 216.19,
  },
  {
    regionId: "kep-sitaro",
    regionName: "Kabupaten Kepulauan Siau Tagulandang Biaro",
    topoName: "Siau Tagulandang Biaro",
    level: "kabkot",
    values2025: mv([13.1, 13.8, 11.9, 12.22, 10.4, 10, 9.35, 7.9, 8.4, 8.7, 8.6, 7.6]),
    total2025: 121.97,
    values2026: mv([11.9, 11.4, 21, 27.1, 22.6, 30.95, 21, 9, 7, 7.43, 2.5, null]),
    total2026: 171.88,
  },
  {
    regionId: "minahasa-tenggara",
    regionName: "Kabupaten Minahasa Tenggara",
    topoName: "Minahasa Tenggara",
    level: "kabkot",
    values2025: mv([239.3, 185.75, 282.05, 410.05, 451.05, 402.3, 401.3, 405.8, 387.1, 450.6, 301.3, 302.95]),
    total2025: 4219.55,
    values2026: mv([832.93, 506, 387.85, 442.62, 415, 692.57, 635.12, 437.8, 251.97, 305.85, 62.65, null]),
    total2026: 4970.36,
  },
  {
    regionId: "bolaang-mongondow-selatan",
    regionName: "Kabupaten Bolaang Mongondow Selatan",
    topoName: "Bolaang Mongondow Selatan",
    level: "kabkot",
    values2025: mv([1146, 811, 547, 796, 1018, 978, 1075, 1319, 1502, 602, 553, 468]),
    total2025: 10815,
    values2026: mv([579, 566, 481, 921.5, 917, 991, 1149.82, 1043.74, 1204.88, 912.88, 615.2, null]),
    total2026: 9382.02,
  },
  {
    regionId: "bolaang-mongondow-timur",
    regionName: "Kabupaten Bolaang Mongondow Timur",
    topoName: "Bolaang Mongondow Timur",
    level: "kabkot",
    values2025: mv([1231.16, 1499.75, 1105.08, 802.26, 1391.02, 1186.5, 815.64, 868.18, 1270.64, 1213.74, 1312.88, 1189.35]),
    total2025: 13886.2,
    values2026: mv([280.34, 238.14, 551.26, 692.61, 4227.67, 8057.59, 6872.6, 6259.2, 918.1, 811.1, 0, null]),
    total2026: 28908.61,
  },
  {
    regionId: "manado",
    regionName: "Kota Manado",
    topoName: "Manado",
    level: "kabkot",
    values2025: mv([88.6, 163.5, 112, 105.2, 115, 115, 119.25, 107.84, 102.7, 106.5, 98.4, 71]),
    total2025: 1304.99,
    values2026: mv([76.2, 60, 100, 80.8, 150.2, 166.5, 85.75, 95, 81.5, 80, 0, null]),
    total2026: 975.95,
  },
  {
    regionId: "bitung",
    regionName: "Kota Bitung",
    topoName: "Bitung",
    level: "kabkot",
    values2025: mv([162.25, 147.65, 140.15, 127, 150, 149, 142.9, 169, 170.7, 289.2, 346.2, 352.2]),
    total2025: 2346.25,
    values2026: mv([284, 260.7, 246.2, 238.4, 338.55, 252.8, 150.5, 50, 3.08, 2.82, 0, null]),
    total2026: 1827.05,
  },
  {
    regionId: "tomohon",
    regionName: "Kota Tomohon",
    topoName: "Tomohon",
    level: "kabkot",
    values2025: mv([1264.74, 1187.74, 1210.5, 1285.8, 1686.58, 1105.1, 1144.4, 1117.2, 1075.14, 1070.76, 1061.52, 1163.7]),
    total2025: 14373.18,
    values2026: mv([1026.06, 1119.26, 1059.54, 1252.34, 1349.04, 1368.94, 1384.58, 1364.08, 581.65, 394.1, 0, null]),
    total2026: 10899.59,
  },
  {
    regionId: "kotamobagu",
    regionName: "Kota Kotamobagu",
    topoName: "Kotamobagu",
    level: "kabkot",
    values2025: mv([267.5, 272.5, 102.66, 38, 134.87, 153.62, 103.9, 54.41, 74.14, 65.35, 128.66, 166.64]),
    total2025: 1562.25,
    values2026: mv([130.25, 111, 49.08, 34.5, 59.58, 56.5, 52.5, 21.55, 22.4, 19.92, 0, null]),
    total2026: 557.28,
  },
];

const cabaiById = new Map(CABAI_RAWIT_COMPARISON.map((r) => [r.regionId, r]));

const PRIMARY_13_PROD_REGIONS: {
  regionId: string;
  regionName: string;
  displayName: string;
  topoName: string;
}[] = [
  { regionId: "bolaang-mongondow", regionName: "Bolaang Mongondow", displayName: "Kabupaten Bolaang Mongondow", topoName: "Bolaang Mongondow" },
  { regionId: "minahasa", regionName: "Minahasa", displayName: "Kabupaten Minahasa", topoName: "Minahasa" },
  { regionId: "kep-sangihe", regionName: "Kep. Sangihe", displayName: "Kabupaten Kepulauan Sangihe", topoName: "Kepulauan Sangihe" },
  { regionId: "kep-talaud", regionName: "Kep. Talaud", displayName: "Kabupaten Kepulauan Talaud", topoName: "Kepulauan Talaud" },
  { regionId: "minahasa-selatan", regionName: "Minahasa Selatan", displayName: "Kabupaten Minahasa Selatan", topoName: "Minahasa Selatan" },
  { regionId: "minahasa-utara", regionName: "Minahasa Utara", displayName: "Kabupaten Minahasa Utara", topoName: "Minahasa Utara" },
  { regionId: "bolaang-mongondow-utara", regionName: "Bolaang Mongondow Utara", displayName: "Kabupaten Bolaang Mongondow Utara", topoName: "Bolaang Mongondow Utara" },
  { regionId: "kep-sitaro", regionName: "Kep. Siau Tagulandang Biaro", displayName: "Kabupaten Kepulauan Siau Tagulandang Biaro", topoName: "Siau Tagulandang Biaro" },
  { regionId: "bolaang-mongondow-timur", regionName: "Bolaang Mongondow Timur", displayName: "Kabupaten Bolaang Mongondow Timur", topoName: "Bolaang Mongondow Timur" },
  { regionId: "manado", regionName: "Manado", displayName: "Kota Manado", topoName: "Manado" },
  { regionId: "bitung", regionName: "Bitung", displayName: "Kota Bitung", topoName: "Bitung" },
  { regionId: "tomohon", regionName: "Tomohon", displayName: "Kota Tomohon", topoName: "Tomohon" },
  { regionId: "kotamobagu", regionName: "Kotamobagu", displayName: "Kota Kotamobagu", topoName: "Kotamobagu" },
];

const EXTRA_2_PROD_REGIONS: {
  regionId: string;
  regionName: string;
  displayName: string;
  topoName: string;
}[] = [
  { regionId: "minahasa-tenggara", regionName: "Minahasa Tenggara", displayName: "Kabupaten Minahasa Tenggara", topoName: "Minahasa Tenggara" },
  { regionId: "bolaang-mongondow-selatan", regionName: "Bolaang Mongondow Selatan", displayName: "Kabupaten Bolaang Mongondow Selatan", topoName: "Bolaang Mongondow Selatan" },
];

const produksiKabkotBlocks: RegionBlock[] = [
  ...PRIMARY_13_PROD_REGIONS.map((reg) => ({
    regionId: reg.regionId,
    regionName: reg.regionName,
    displayName: reg.displayName,
    level: "kabkot" as const,
    topoName: reg.topoName,
    isPrimaryList: true,
    rows: makeEmptyProdRows(
      cabaiById.get(reg.regionId)?.values2026,
      "Cabai Rawit 2026 bersumber dari lampiran data Produksi Cabai Rawit; komoditas lainnya menunggu kelengkapan sheet."
    ),
  })),
  ...EXTRA_2_PROD_REGIONS.map((reg) => ({
    regionId: reg.regionId,
    regionName: reg.regionName,
    displayName: reg.displayName,
    level: "kabkot" as const,
    topoName: reg.topoName,
    isPrimaryList: false,
    rows: makeEmptyProdRows(
      cabaiById.get(reg.regionId)?.values2026,
      "Wilayah tambahan dari lampiran Produksi Cabai Rawit 2026 (melengkapi cakupan 15 Kab/Kota Sulawesi Utara pada peta tematik)."
    ),
  })),
];

export const INITIAL_PKH_DATASET: PkhDataset = {
  title: "10 Komoditas Pendorong Inflasi — Sulawesi Utara 2026",
  updatedAt: "2026-12-02",
  harga: {
    provinsi: {
      regionId: "sulawesi-utara",
      regionName: "Provinsi",
      displayName: "Provinsi Sulawesi Utara",
      level: "provinsi",
      rows: makePriceRows(
        [
          [33768, 58580, 67073, 70811, 49414, 92292, 54015, 66522, 141538, 134333, 130065, null],
          [10509, 12955, 8725, 15446, 17950, 17805, 14090, 6072, 10806, 16087, 14947, null],
          [54576, 47440, 51380, 54788, 49784, 71091, 50283, 44610, 44226, 42823, 42555, null],
          [14830, 14812, 14886, 14940, 15081, 15604, 15872, 15906, 16457, 16151, 15946, null],
          [22440, 30587, 27626, 22809, 20267, 23941, 26210, 29248, 35171, 34902, 29029, null],
          [20278, 24224, 32730, 39400, 46369, 59591, 32339, 50469, 92570, 113827, 107195, null],
          [43006, 42772, 41805, 41449, 41147, 44932, 48099, 42763, 42987, 40567, 40885, null],
          [31111, 30441, 33177, 34025, 32400, 32175, 33335, 34754, 35102, 32297, 32263, null],
          [34841, 35849, 36715, 37010, 34839, 35384, 38032, 36969, 39742, 37649, 32779, null],
          [41555, 39680, 40081, 39992, 37465, 40383, 40151, 38815, 41078, 38655, 36210, null],
        ],
        ["BPS", "BPS", "BPS", "BPS", "BPS"]
      ),
    },
    kabkot: [
      {
        regionId: "manado",
        regionName: "Kota Manado",
        displayName: "Kota Manado",
        level: "kabkot",
        topoName: "Manado",
        isPrimaryList: true,
        rows: makePriceRows([
          [31263, 55295, 60488, 59893, 44957, 79622, 46454, 60723, 148346, 133249, 142656, null],
          [10143, 12868, 8613, 15526, 17724, 18037, 13722, 6738, 11883, 18587, 16447, null],
          [53321, 45672, 51788, 53295, 49264, 68614, 46766, 40485, 43645, 41092, 41010, null],
          [15105, 14928, 14988, 15158, 15234, 15602, 15910, 15872, 16091, 16201, 15518, null],
          [29542, 37560, 38185, 27655, 21808, 30319, 34873, 32525, 36367, 42087, 32360, null],
          [17234, 23641, 32921, 38873, 51191, 56985, 27871, 56566, 100776, 120892, 113197, null],
          [41376, 41486, 40681, 40430, 39542, 42926, 47863, 42365, 39859, 38587, 39238, null],
          [32404, 31179, 31179, 31179, 30000, 30000, 31179, 31850, 32404, 29580, 28462, null],
          [32237, 32404, 36002, 37857, 31674, 33504, 38730, 35803, 39868, 36042, 31721, null],
          [42212, 41806, 40970, 44860, 39261, 44110, 42194, 38535, 46201, 36188, 33590, null],
        ]),
      },
      {
        regionId: "kotamobagu",
        regionName: "Kota Kotamobagu",
        displayName: "Kota Kotamobagu",
        level: "kabkot",
        topoName: "Kotamobagu",
        isPrimaryList: true,
        rows: makePriceRows([
          [32970, 52957, 64875, 71522, 51002, 93673, 59064, 59676, 145570, 153284, 148834, null],
          [8501, 11496, 9253, 14933, 16781, 17571, 14339, 5769, 8228, 14546, 15611, null],
          [57868, 49345, 51690, 56922, 50597, 74317, 54902, 44537, 44550, 42202, 41436, null],
          [14694, 14625, 14688, 14825, 15411, 15693, 16041, 16612, 17114, 16830, 16333, null],
          [25196, 31535, 30402, 25443, 25764, 31007, 31774, 32634, 38804, 41185, 34928, null],
          [20435, 22486, 29686, 38249, 41076, 55198, 37151, 43516, 82334, 91416, 101973, null],
          [47131, 46958, 46855, 47006, 46713, 47179, 48481, 46714, 45803, 45291, 45162, null],
          [32476, 30000, 37948, 38908, 36279, 35249, 38222, 42190, 38264, 35146, 37830, null],
          [33158, 35977, 36204, 34477, 36206, 40017, 40854, 35235, 41483, 35660, 35616, null],
          [38940, 36594, 37640, 35877, 36996, 44427, 42247, 40711, 38964, 35162, 35066, null],
        ]),
      },
      {
        regionId: "minahasa-selatan",
        regionName: "Kabupaten Minahasa Selatan",
        displayName: "Kabupaten Minahasa Selatan",
        level: "kabkot",
        topoName: "Minahasa Selatan",
        isPrimaryList: true,
        rows: makePriceRows([
          [37207, 63280, 71925, 79525, 50830, 96398, 51814, 74619, 118953, 132801, 121513, null],
          [11152, 13894, 9008, 15874, 19369, 17957, 14730, 6595, 8568, 13892, 14764, null],
          [52360, 50563, 52632, 56380, 51420, 71655, 50521, 48140, 46508, 45200, 44910, null],
          [15000, 15097, 15170, 14045, 14963, 15880, 16207, 15810, 15795, 15987, 16075, null],
          [19872, 24654, 19352, 18238, 18321, 18603, 22993, 26754, 24327, 26031, 23744, null],
          [27366, 28879, 36304, 42934, 48018, 69084, 37286, 54061, 95751, 120731, 106149, null],
          [43128, 42688, 40316, 39544, 39914, 45570, 49592, 42355, 40994, 41602, 41401, null],
          [29118, 30140, 33133, 35482, 32778, 32907, 33418, 34455, 34593, 33937, 32238, null],
          [33995, 34760, 35543, 38259, 33019, 33019, 35543, 34112, 42140, 43089, 31688, null],
          [33933, 34713, 37921, 39276, 32879, 34630, 36547, 34547, 43984, 40872, 35389, null],
        ]),
      },
      {
        regionId: "minahasa-utara",
        regionName: "Kabupaten Minahasa Utara",
        displayName: "Kabupaten Minahasa Utara",
        level: "kabkot",
        topoName: "Minahasa Utara",
        isPrimaryList: true,
        rows: makePriceRows([
          [33629, 62788, 71005, 72306, 50868, 99474, 58727, 71071, 153284, 117998, 107256, null],
          [12242, 13564, 8024, 15453, 17926, 17657, 13568, 5088, 14546, 17321, 12967, null],
          [54754, 44178, 49408, 52554, 47853, 69777, 48943, 45276, 42202, 42799, 42863, null],
          [14521, 14596, 14700, 14732, 14716, 15240, 15328, 15328, 16830, 15587, 15858, null],
          [15148, 28599, 22567, 19900, 15177, 15832, 15200, 25076, 41185, 30304, 25084, null],
          [16077, 21890, 32011, 37546, 45191, 57097, 27047, 47733, 94416, 122267, 107462, null],
          [40389, 39957, 39367, 38817, 38418, 44052, 46462, 39617, 45291, 36788, 37740, null],
          [30446, 30446, 30446, 30532, 30543, 30543, 30522, 30522, 35146, 30522, 30522, null],
          [39972, 40256, 39113, 37449, 38456, 34995, 37002, 42726, 35660, 35806, 32092, null],
          [51136, 45608, 43795, 39955, 40723, 38363, 39617, 41465, 35162, 42399, 40795, null],
        ]),
      },
    ],
  },
  produksi: {
    provinsi: {
      regionId: "sulawesi-utara",
      regionName: "Sulawesi Utara",
      displayName: "Provinsi Sulawesi Utara",
      level: "provinsi",
      rows: [
        {
          no: 1,
          commodityId: "cabai-rawit",
          commodityName: "Cabai Rawit",
          unit: "kuintal",
          values: mv([14515.18, 11872.94, 11826.59, 13391.45, 18869.41, 23883.22, 19547.88, 19222.96, 10942.89, 7439.7, 5059.75, null]),
          source: "Sipedas",
        },
        {
          no: 2,
          commodityId: "tomat",
          commodityName: "Tomat",
          unit: "kuintal",
          values: mv([31002.82, 30750.04, 26926.56, 31905.08, 33016.91, 41748.95, 38830.72, 35788.81, 28340.93, 22891.05, 4976.6, null]),
          source: "Sipedas",
        },
        {
          no: 3,
          commodityId: "bawang-merah",
          commodityName: "Bawang Merah",
          unit: "kuintal",
          values: mv([1100.66, 3092.18, 1680.26, 1889.0, 2667.9, 1705.0, 3578.25, 2028.0, 2985.5, 1224.5, 340.0, null]),
          source: "Sipedas",
        },
        {
          no: 4,
          commodityId: "beras",
          commodityName: "Beras",
          unit: "",
          values: emptyMv(),
          note: "Data belum tersedia di sheet Produksi",
        },
        {
          no: 5,
          commodityId: "daun-bawang",
          commodityName: "Daun Bawang",
          unit: "kuintal",
          values: mv([23949.4, 28040.8, 28212.36, 23323.99, 30158.4, 28399.35, 28127.5, 28460.75, 21988.45, 18754.0, 14000.0, null]),
          source: "Sipedas",
        },
        {
          no: 6,
          commodityId: "cabai-merah",
          commodityName: "Cabai Merah",
          unit: "kuintal",
          values: mv([5358.56, 4458.23, 4912.57, 5795.55, 5664.52, 6983.82, 6403.57, 5360.44, 3776.2, 2669.25, 538.9, null]),
          source: "Sipedas",
        },
        {
          no: 7,
          commodityId: "bawang-putih",
          commodityName: "Bawang Putih",
          unit: "kuintal",
          values: emptyMv(),
          source: "Sipedas",
          note: "Sipedas: tidak ada produksi bawang putih di Sulawesi Utara (sementara dilakukan uji coba)",
        },
        {
          no: 8,
          commodityId: "ikan-cakalang",
          commodityName: "Ikan Cakalang/Ikan Sisik",
          unit: "",
          values: emptyMv(),
          note: "Data belum tersedia di sheet Produksi",
        },
        {
          no: 9,
          commodityId: "ikan-malalugis",
          commodityName: "Ikan Malalugis/Ikan Sorihi",
          unit: "",
          values: emptyMv(),
          note: "Data belum tersedia di sheet Produksi",
        },
        {
          no: 10,
          commodityId: "ikan-selar",
          commodityName: "Ikan Selar/Ikan Tude",
          unit: "",
          values: emptyMv(),
          note: "Data belum tersedia di sheet Produksi",
        },
      ],
    },
    kabkot: produksiKabkotBlocks,
    cabaiRawitComparison: CABAI_RAWIT_COMPARISON,
  },
  konsumsi: {
    provinsi: {
      regionId: "sulawesi-utara",
      regionName: "Provinsi Sulawesi Utara",
      displayName: "Provinsi Sulawesi Utara",
      level: "provinsi",
      rows: COMMODITIES.map((c, idx) => ({
        no: c.no,
        commodityId: c.id,
        commodityName: c.name,
        unit: "",
        values: emptyMv(),
        source: idx < 8 ? "BPS" : undefined,
        note: "Menunggu kelengkapan data sheet Konsumsi",
      })),
    },
  },
};
