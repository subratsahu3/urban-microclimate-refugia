export type InsectGuildId = 'honeybee' | 'bumblebee' | 'hoverfly' | 'solitary_bee';

export interface InsectThermalProfile {
  id: InsectGuildId;
  name: string;
  tOptC: number;
  ctMaxC: number;
  maxForageDistCells: number;
}

export const INSECT_GUILDS: Record<InsectGuildId, InsectThermalProfile> = {
  honeybee: { id: 'honeybee', name: 'Apis mellifera (Honeybee)', tOptC: 31.5, ctMaxC: 46.5, maxForageDistCells: 6 },
  bumblebee: { id: 'bumblebee', name: 'Bombus terrestris (Bumblebee)', tOptC: 24.5, ctMaxC: 41.2, maxForageDistCells: 5 },
  hoverfly: { id: 'hoverfly', name: 'Episyrphus balteatus (Hoverfly)', tOptC: 27.0, ctMaxC: 43.0, maxForageDistCells: 4 },
  solitary_bee: { id: 'solitary_bee', name: 'Osmia bicornis (Mason Bee)', tOptC: 28.0, ctMaxC: 44.0, maxForageDistCells: 3 },
};

export type TileType = 'asphalt' | 'wall_crevice' | 'utility_margin' | 'planter' | 'shade_sail';

export interface MicroclimateParams {
  guild: InsectGuildId;
  ambientHeatwaveC: number; // 32..46
  solarIrradianceWm2: number; // 400..1050
  windSpeedMs: number; // 0.3..5.0
  retrofitCells: [number, number][]; // [row, col] upgraded with cheap shade/crevice baffles
}

export interface MicroclimateCell {
  row: number;
  col: number;
  baseType: TileType;
  hasRetrofit: boolean;
  surfaceTempC: number;
  airMicroTempC: number;
  isRefugium: boolean;
  pollinatorSuitability: number; // 0..1
}

export interface MicroclimateResult {
  rows: number;
  cols: number;
  grid: MicroclimateCell[][];
  meanSurfaceTempC: number;
  refugiumCount: number;
  refugiumFractionPct: number;
  pollinatorSurvivalPct: number;
  connectivityScore: number; // 0..100
  retrofitCostUsd: number;
  transectX: number[];
  transectBeforeC: number[];
  transectAfterC: number[];
}

function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo;
}

const ROWS = 12;
const COLS = 16;

function baseLayout(r: number, c: number): TileType {
  if ((r === 2 || r === 9) && c >= 2 && c <= 13) return 'wall_crevice';
  if ((r === 4 || r === 7) && (c === 3 || c === 11)) return 'utility_margin';
  if ((r === 5 || r === 6) && (c === 7 || c === 8)) return 'planter';
  return 'asphalt';
}

export function createDefaultMicroclimateParams(): MicroclimateParams {
  return {
    guild: 'bumblebee',
    ambientHeatwaveC: 39.5,
    solarIrradianceWm2: 880,
    windSpeedMs: 1.4,
    retrofitCells: [
      [3, 4],
      [3, 5],
      [8, 10],
      [8, 11],
    ],
  };
}

function computeCellTemp(
  baseType: TileType,
  hasRetrofit: boolean,
  ambientC: number,
  solar: number,
  wind: number
): number {
  const solarFactor = solar / 900;
  const windCooling = Math.min(3.5, wind * 0.75);
  let delta = 0;

  if (baseType === 'asphalt') {
    delta = 12.8 * solarFactor - windCooling;
  } else if (baseType === 'wall_crevice') {
    delta = 1.6 * solarFactor - 3.8 - windCooling * 0.35;
  } else if (baseType === 'utility_margin') {
    // Utility box radiates waste heat on sunlit side, but narrow shaded gap creates cool edge
    delta = 4.2 * solarFactor - 1.9 - windCooling * 0.4;
  } else if (baseType === 'planter') {
    delta = 2.4 * solarFactor - 4.2 - windCooling * 0.5;
  } else {
    delta = 1.2 * solarFactor - 5.5 - windCooling * 0.5;
  }

  if (hasRetrofit) {
    // Low-cost shade sail + reflective/ceramic baffle blocks direct SW radiation and cools below ambient
    delta = Math.min(delta - (12.4 * solarFactor + 1.8), -2.2 - windCooling * 0.4);
  }

  return clamp(ambientC + delta, 18, 66);
}

export function simulateMicroclimateRefugia(raw: MicroclimateParams): MicroclimateResult {
  const guild = INSECT_GUILDS[raw.guild] ?? INSECT_GUILDS.bumblebee;
  const ambientC = clamp(raw.ambientHeatwaveC, 32, 46);
  const solar = clamp(raw.solarIrradianceWm2, 400, 1050);
  const wind = clamp(raw.windSpeedMs, 0.3, 5.0);

  const retrofitSet = new Set(raw.retrofitCells.map(([r, c]) => `${r},${c}`));
  const grid: MicroclimateCell[][] = [];
  let sumTemp = 0;
  let refugiumCount = 0;
  let sumSuitability = 0;

  const transectX: number[] = [];
  const transectBeforeC: number[] = [];
  const transectAfterC: number[] = [];

  for (let r = 0; r < ROWS; r++) {
    const rowArr: MicroclimateCell[] = [];
    for (let c = 0; c < COLS; c++) {
      const baseType = baseLayout(r, c);
      const hasRetrofit = retrofitSet.has(`${r},${c}`);
      const tempBefore = computeCellTemp(baseType, false, ambientC, solar, wind);
      const surfaceTempC = computeCellTemp(baseType, hasRetrofit, ambientC, solar, wind);
      const airMicroTempC = ambientC + (surfaceTempC - ambientC) * 0.62;

      const isRefugium = airMicroTempC <= guild.ctMaxC - 2.0;
      const diffOpt = Math.abs(airMicroTempC - guild.tOptC);
      const suitability =
        airMicroTempC >= guild.ctMaxC
          ? 0
          : clamp(Math.exp(-Math.pow(diffOpt / 11.5, 2)), 0, 1);

      if (isRefugium) refugiumCount++;
      sumTemp += surfaceTempC;
      sumSuitability += suitability;

      if (r === 3) {
        transectX.push(c * 2.5);
        transectBeforeC.push(tempBefore);
        transectAfterC.push(surfaceTempC);
      }

      rowArr.push({
        row: r,
        col: c,
        baseType,
        hasRetrofit,
        surfaceTempC,
        airMicroTempC,
        isRefugium,
        pollinatorSuitability: suitability,
      });
    }
    grid.push(rowArr);
  }

  // Connectivity: fraction of refugia within guild foraging distance of another refugium
  const refugiaCells: MicroclimateCell[] = [];
  for (const rowArr of grid) {
    for (const cell of rowArr) {
      if (cell.isRefugium) refugiaCells.push(cell);
    }
  }
  let connectedPairs = 0;
  for (let i = 0; i < refugiaCells.length; i++) {
    let hasNeighbor = false;
    for (let j = 0; j < refugiaCells.length; j++) {
      if (i === j) continue;
      const d = Math.hypot(refugiaCells[i].row - refugiaCells[j].row, refugiaCells[i].col - refugiaCells[j].col);
      if (d <= guild.maxForageDistCells) {
        hasNeighbor = true;
        break;
      }
    }
    if (hasNeighbor) connectedPairs++;
  }

  const totalCells = ROWS * COLS;
  const refugiumFractionPct = (refugiumCount / totalCells) * 100;
  const connectivityScore =
    refugiaCells.length === 0 ? 0 : (connectedPairs / refugiaCells.length) * Math.min(100, refugiumFractionPct * 2.5);
  const pollinatorSurvivalPct = clamp(
    (sumSuitability / totalCells) * 70 + (refugiumFractionPct * 0.9) + (connectivityScore * 0.25),
    0,
    99.5
  );

  return {
    rows: ROWS,
    cols: COLS,
    grid,
    meanSurfaceTempC: sumTemp / totalCells,
    refugiumCount,
    refugiumFractionPct,
    pollinatorSurvivalPct,
    connectivityScore: clamp(connectivityScore, 0, 100),
    retrofitCostUsd: raw.retrofitCells.length * 42,
    transectX,
    transectBeforeC,
    transectAfterC,
  };
}

export function microclimateToCsv(res: MicroclimateResult): string {
  const lines = ['row,col,tile_type,retrofit,surface_temp_c,micro_air_temp_c,is_refugium,suitability'];
  for (const rowArr of res.grid) {
    for (const c of rowArr) {
      lines.push(
        `${c.row},${c.col},${c.baseType},${c.hasRetrofit},${c.surfaceTempC.toFixed(2)},${c.airMicroTempC.toFixed(2)},${c.isRefugium},${c.pollinatorSuitability.toFixed(3)}`
      );
    }
  }
  return lines.join('\n');
}
