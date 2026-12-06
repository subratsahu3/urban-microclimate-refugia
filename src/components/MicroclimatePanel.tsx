import { useEffect, useMemo, useRef, useState } from 'react';
import { Bug, Download, RotateCcw, SunMedium } from 'lucide-react';
import {
  INSECT_GUILDS,
  createDefaultMicroclimateParams,
  microclimateToCsv,
  simulateMicroclimateRefugia,
  type InsectGuildId,
  type MicroclimateParams,
} from '../models/microclimateModel';
import { ScientificPlot } from './ScientificPlot';
import { downloadTextFile, setupHiDpiCanvas, useElementWidth } from '../utils/ioUtils';

function tempToColor(tempC: number): string {
  const t = Math.min(1, Math.max(0, (tempC - 26) / 28));
  if (t < 0.35) {
    const k = t / 0.35;
    return `rgb(${Math.round(20 + 30 * k)}, ${Math.round(140 + 60 * k)}, ${Math.round(220 - 50 * k)})`;
  }
  if (t < 0.7) {
    const k = (t - 0.35) / 0.35;
    return `rgb(${Math.round(50 + 195 * k)}, ${Math.round(200 - 20 * k)}, ${Math.round(170 - 130 * k)})`;
  }
  const k = (t - 0.7) / 0.3;
  return `rgb(${Math.round(245)}, ${Math.round(180 - 125 * k)}, ${Math.round(40 + 30 * k)})`;
}

export function MicroclimatePanel() {
  const [params, setParams] = useState<MicroclimateParams>(() => createDefaultMicroclimateParams());
  const result = useMemo(() => simulateMicroclimateRefugia(params), [params]);

  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const width = useElementWidth(boxRef, 680);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const h = 320;
    const ctx = setupHiDpiCanvas(canvas, width, h);
    if (!ctx) return;

    ctx.fillStyle = '#060a12';
    ctx.fillRect(0, 0, width, h);

    const cellW = width / result.cols;
    const cellH = h / result.rows;

    for (let r = 0; r < result.rows; r++) {
      for (let c = 0; c < result.cols; c++) {
        const cell = result.grid[r][c];
        const x = c * cellW;
        const y = r * cellH;
        ctx.fillStyle = tempToColor(cell.surfaceTempC);
        ctx.fillRect(x + 1, y + 1, cellW - 2, cellH - 2);

        if (cell.isRefugium) {
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(x + 2, y + 2, cellW - 4, cellH - 4);
        }

        if (cell.hasRetrofit) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
          ctx.fillRect(x + 4, y + 4, 14, 12);
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 9px "JetBrains Mono", monospace';
          ctx.fillText('SH', x + 5, y + 13);
        }

        ctx.fillStyle = 'rgba(6, 10, 18, 0.85)';
        ctx.font = '10px "JetBrains Mono", monospace';
        ctx.fillText(`${cell.surfaceTempC.toFixed(0)}°`, x + 5, y + cellH - 6);
      }
    }
  }, [width, result]);

  const handleTileClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const col = Math.min(result.cols - 1, Math.max(0, Math.floor(((e.clientX - rect.left) / rect.width) * result.cols)));
    const row = Math.min(result.rows - 1, Math.max(0, Math.floor(((e.clientY - rect.top) / rect.height) * result.rows)));

    setParams((prev) => {
      const exists = prev.retrofitCells.some(([r, c]) => r === row && c === col);
      return {
        ...prev,
        retrofitCells: exists
          ? prev.retrofitCells.filter(([r, c]) => !(r === row && c === col))
          : [...prev.retrofitCells, [row, col]],
      };
    });
  };

  return (
    <div className="module-grid">
      <aside className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">
              <SunMedium size={17} />
              Thermal Survey &amp; Retrofit Controls
            </h2>
            <p className="panel-subtitle">UAV LWIR orthomosaic energy balance</p>
          </div>
        </div>

        <div className="control-group">
          <label className="control-label">Pollinator Indicator Guild</label>
          <select
            value={params.guild}
            onChange={(e) => setParams((p) => ({ ...p, guild: e.target.value as InsectGuildId }))}
          >
            {Object.values(INSECT_GUILDS).map((g) => (
              <option key={g.id} value={g.id}>
                {g.name} (CTmax {g.ctMaxC}°C)
              </option>
            ))}
          </select>
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Heatwave Ambient Air Temp</span>
            <span className="control-value">{params.ambientHeatwaveC.toFixed(1)} °C</span>
          </div>
          <input
            type="range"
            min={32}
            max={46}
            step={0.5}
            value={params.ambientHeatwaveC}
            onChange={(e) => setParams((p) => ({ ...p, ambientHeatwaveC: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Peak Solar Irradiance</span>
            <span className="control-value">{params.solarIrradianceWm2} W/m²</span>
          </div>
          <input
            type="range"
            min={400}
            max={1050}
            step={25}
            value={params.solarIrradianceWm2}
            onChange={(e) => setParams((p) => ({ ...p, solarIrradianceWm2: Number(e.target.value) }))}
          />
        </div>

        <div className="control-group">
          <div className="control-label">
            <span>Canyon Wind Ventilation</span>
            <span className="control-value">{params.windSpeedMs.toFixed(1)} m/s</span>
          </div>
          <input
            type="range"
            min={0.3}
            max={5.0}
            step={0.1}
            value={params.windSpeedMs}
            onChange={(e) => setParams((p) => ({ ...p, windSpeedMs: Number(e.target.value) }))}
          />
        </div>

        <div className="panel" style={{ background: 'var(--bg-card)', marginBottom: '0.85rem', padding: '0.75rem' }}>
          <div className="kpi-label">Interactive Shading Deployment</div>
          <p className="panel-subtitle" style={{ marginTop: '0.35rem' }}>
            Click grid cells on the thermal drone map to toggle low-cost shade sails / masonry crevice baffles (\$42/cell).
          </p>
        </div>

        <div className="btn-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => downloadTextFile('urban_microclimate_refugia.csv', microclimateToCsv(result))}
          >
            <Download size={14} />
            Export Grid CSV
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setParams(createDefaultMicroclimateParams())}
          >
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
      </aside>

      <section className="canvas-stack">
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">Mean Surface Temp</div>
            <div className="kpi-value">{result.meanSurfaceTempC.toFixed(1)} °C</div>
            <div className="kpi-sub">Block thermal load</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Active Refugia Cells</div>
            <div className="kpi-value">
              {result.refugiumCount} ({result.refugiumFractionPct.toFixed(0)}%)
            </div>
            <div className="kpi-sub">Below CTmax − 2°C</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Pollinator Survival</div>
            <div className="kpi-value">{result.pollinatorSurvivalPct.toFixed(1)}%</div>
            <div className="kpi-sub">Connectivity {result.connectivityScore.toFixed(0)}/100</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">Retrofit Budget</div>
            <div className="kpi-value">${result.retrofitCostUsd}</div>
            <div className="kpi-sub">{params.retrofitCells.length} shade units</div>
          </div>
        </div>

        <div className="canvas-box">
          <div className="panel-header" style={{ marginBottom: '0.55rem' }}>
            <div>
              <h3 className="panel-title">
                <Bug size={16} />
                Thermal Drone Orthomosaic (Click Cells to Toggle Shade Retrofits)
              </h3>
              <p className="panel-subtitle">
                Green outlines mark viable insect thermal refugia; SH marks deployed shade sails
              </p>
            </div>
            <span className="badge badge-info">2.5 m/cell LWIR</span>
          </div>
          <div className="canvas-wrapper" ref={boxRef}>
            <canvas
              ref={canvasRef}
              style={{ height: '320px', cursor: 'pointer' }}
              onClick={handleTileClick}
            />
          </div>
        </div>

        <ScientificPlot
          title="Street Canyon Thermal Transect (Row 3): Baseline vs. Shade Retrofit"
          subtitle="Surface temperature reduction along urban wall-crevice corridor"
          xLabel="Transect Distance (m)"
          yLabel="Surface Temperature (°C)"
          exportFilename="thermal_transect.png"
          series={[
            {
              label: 'Baseline Unshaded (°C)',
              x: result.transectX,
              y: result.transectBeforeC,
              color: '#fb7185',
              dashed: true,
            },
            {
              label: 'With Shade Retrofits (°C)',
              x: result.transectX,
              y: result.transectAfterC,
              color: '#34d399',
              lineWidth: 2.2,
            },
          ]}
        />
      </section>
    </div>
  );
}
