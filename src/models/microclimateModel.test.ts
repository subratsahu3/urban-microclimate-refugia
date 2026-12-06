import { describe, expect, it } from 'vitest';
import {
  createDefaultMicroclimateParams,
  microclimateToCsv,
  simulateMicroclimateRefugia,
} from './microclimateModel';

describe('urban microclimate refugia model', () => {
  it('reduces mean surface temperature and increases refugia when retrofits are added', () => {
    const base = createDefaultMicroclimateParams();
    const noRetrofit = simulateMicroclimateRefugia({ ...base, retrofitCells: [] });
    const withRetrofit = simulateMicroclimateRefugia({
      ...base,
      retrofitCells: [
        [3, 4],
        [3, 5],
        [3, 6],
        [4, 4],
        [4, 5],
        [8, 10],
      ],
    });

    expect(withRetrofit.meanSurfaceTempC).toBeLessThan(noRetrofit.meanSurfaceTempC);
    expect(withRetrofit.refugiumCount).toBeGreaterThanOrEqual(noRetrofit.refugiumCount);
    expect(withRetrofit.pollinatorSurvivalPct).toBeGreaterThan(noRetrofit.pollinatorSurvivalPct);
  });

  it('exports full 12x16 grid CSV', () => {
    const res = simulateMicroclimateRefugia(createDefaultMicroclimateParams());
    const csv = microclimateToCsv(res);
    expect(csv.trim().split('\n').length).toBe(12 * 16 + 1);
  });
});
