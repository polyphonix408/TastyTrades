'use client';

import { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { OptionLeg, SimulationResult } from '@/lib/types';
import { monteCarloSimulation } from '@/lib/options-math';
import {
  STRATEGY_TEMPLATES,
  buildLegsFromTemplate,
} from '@/lib/strategies';
import LegBuilder from '@/components/LegBuilder';
import DistributionChart from '@/components/DistributionChart';
import { formatCurrency, formatNumber, formatPercent } from '@/lib/utils';

export default function SimulatorPage() {
  const [spotPrice, setSpotPrice] = useState(100);
  const [volatility, setVolatility] = useState(30);
  const [riskFreeRate, setRiskFreeRate] = useState(5);
  const [days, setDays] = useState(30);
  const [numPaths, setNumPaths] = useState(5000);
  const [legs, setLegs] = useState<OptionLeg[]>([]);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [running, setRunning] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const applyTemplate = useCallback(
    (name: string) => {
      setSelectedTemplate(name);
      const template = STRATEGY_TEMPLATES.find((t) => t.name === name);
      if (!template) return;
      setLegs(
        buildLegsFromTemplate(template, spotPrice, days, volatility, riskFreeRate / 100),
      );
    },
    [spotPrice, days, volatility, riskFreeRate],
  );

  const runSimulation = useCallback(() => {
    setRunning(true);
    // Use setTimeout to let the UI update before heavy computation
    setTimeout(() => {
      const sim = monteCarloSimulation(
        spotPrice,
        volatility / 100,
        riskFreeRate / 100,
        days,
        numPaths,
        legs.length > 0 ? legs : undefined,
      );
      setResult(sim);
      setRunning(false);
    }, 50);
  }, [spotPrice, volatility, riskFreeRate, days, numPaths, legs]);

  // Draw paths on canvas
  useEffect(() => {
    if (!result || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    // Find price bounds
    let minP = Infinity;
    let maxP = -Infinity;
    for (const path of result.paths) {
      for (const p of path) {
        if (p < minP) minP = p;
        if (p > maxP) maxP = p;
      }
    }
    const padding = (maxP - minP) * 0.05;
    minP -= padding;
    maxP += padding;

    const numSteps = result.paths[0]?.length || 1;

    // Draw grid
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 4; i++) {
      const y = (h * i) / 4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Draw starting price reference
    const startY = h - ((spotPrice - minP) / (maxP - minP)) * h;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, startY);
    ctx.lineTo(w, startY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw paths
    for (const path of result.paths) {
      const finalPrice = path[path.length - 1];
      const isProfit = legs.length > 0
        ? (() => {
            const pnl = path[path.length - 1];
            return finalPrice > spotPrice;
          })()
        : finalPrice > spotPrice;

      ctx.strokeStyle = isProfit ? 'rgba(34,197,94,0.15)' : 'rgba(239,68,68,0.15)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let i = 0; i < path.length; i++) {
        const x = (i / (numSteps - 1)) * w;
        const y = h - ((path[i] - minP) / (maxP - minP)) * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Draw axis labels
    ctx.fillStyle = '#64748b';
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`$${maxP.toFixed(0)}`, 4, 14);
    ctx.fillText(`$${minP.toFixed(0)}`, 4, h - 4);
    ctx.fillText(`$${spotPrice.toFixed(0)}`, 4, startY - 4);
    ctx.textAlign = 'right';
    ctx.fillText('Day 0', 4, h - 4);
    ctx.fillText(`Day ${days}`, w - 4, h - 4);
  }, [result, spotPrice, days, legs]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Monte Carlo Simulator</h1>
      <p className="text-slate-400 text-sm mb-8">
        Simulate price paths using Geometric Brownian Motion and analyze P/L distributions.
      </p>

      {/* Parameters */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Spot Price</label>
          <input
            type="number"
            value={spotPrice}
            onChange={(e) => setSpotPrice(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Volatility %</label>
          <input
            type="number"
            value={volatility}
            onChange={(e) => setVolatility(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            step={0.5}
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Risk-Free Rate %</label>
          <input
            type="number"
            value={riskFreeRate}
            onChange={(e) => setRiskFreeRate(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            step={0.25}
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Days</label>
          <input
            type="number"
            value={days}
            onChange={(e) => setDays(parseInt(e.target.value) || 1)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            min={1}
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Paths</label>
          <input
            type="number"
            value={numPaths}
            onChange={(e) => setNumPaths(parseInt(e.target.value) || 100)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            min={100}
            step={1000}
          />
        </div>
      </div>

      {/* Optional Strategy */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 mb-6">
        <div className="text-xs text-slate-500 mb-2">
          Optional: Add strategy legs to calculate P/L distribution (leave empty for stock-only simulation)
        </div>
        <div className="flex flex-wrap gap-2 mb-3">
          <button
            onClick={() => { setLegs([]); setSelectedTemplate(''); }}
            className={`px-2.5 py-1 rounded text-xs transition-all ${
              selectedTemplate === '' ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-800 text-slate-500 hover:text-slate-300'
            }`}
          >
            Stock Only
          </button>
          {STRATEGY_TEMPLATES.slice(0, 10).map((t) => (
            <button
              key={t.name}
              onClick={() => applyTemplate(t.name)}
              className={`px-2.5 py-1 rounded text-xs transition-all ${
                selectedTemplate === t.name
                  ? 'bg-blue-500/20 text-blue-400'
                  : 'bg-slate-800 text-slate-500 hover:text-slate-300'
              }`}
            >
              {t.name}
            </button>
          ))}
        </div>
        {legs.length > 0 && (
          <LegBuilder legs={legs} onChange={setLegs} spotPrice={spotPrice} defaultIV={volatility} defaultDTE={days} />
        )}
      </div>

      {/* Run Button */}
      <button
        onClick={runSimulation}
        disabled={running}
        className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-semibold text-sm transition-colors mb-8"
      >
        {running ? 'Simulating...' : `Run Simulation (${numPaths.toLocaleString()} paths)`}
      </button>

      {/* Results */}
      {result && (
        <>
          {/* Statistics */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-6">
            <StatCard label="Mean P/L" value={formatCurrency(result.stats.mean)} color={result.stats.mean >= 0 ? '#22c55e' : '#ef4444'} />
            <StatCard label="Median P/L" value={formatCurrency(result.stats.median)} color={result.stats.median >= 0 ? '#22c55e' : '#ef4444'} />
            <StatCard label="Std Dev" value={formatCurrency(result.stats.stdDev)} color="#64748b" />
            <StatCard label="P(Profit)" value={formatPercent(result.stats.probabilityOfProfit * 100)} color={result.stats.probabilityOfProfit > 0.5 ? '#22c55e' : '#f59e0b'} />
            <StatCard label="Sharpe (ann.)" value={formatNumber(result.stats.mean / result.stats.stdDev * Math.sqrt(252 / days), 2)} color="#a855f7" />
          </div>

          {/* Percentile table */}
          <div className="grid grid-cols-5 gap-3 mb-6">
            <StatCard label="5th %ile" value={formatCurrency(result.stats.percentile5)} color="#ef4444" />
            <StatCard label="25th %ile" value={formatCurrency(result.stats.percentile25)} color={result.stats.percentile25 >= 0 ? '#22c55e' : '#ef4444'} />
            <StatCard label="Min" value={formatCurrency(result.stats.min)} color="#ef4444" />
            <StatCard label="75th %ile" value={formatCurrency(result.stats.percentile75)} color="#22c55e" />
            <StatCard label="95th %ile" value={formatCurrency(result.stats.percentile95)} color="#22c55e" />
          </div>

          {/* Price Paths */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
              Simulated Price Paths ({Math.min(result.paths.length, 100)} shown)
            </h2>
            <canvas
              ref={canvasRef}
              className="w-full h-[300px] rounded-lg"
              style={{ imageRendering: 'auto' }}
            />
          </div>

          {/* P/L Distribution */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
              P/L Distribution
            </h2>
            <DistributionChart values={result.pnls} bins={60} />
          </div>
        </>
      )}
    </div>
  );
}

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3">
      <div className="text-[10px] uppercase text-slate-500 tracking-wider mb-1">{label}</div>
      <div className="text-sm font-bold truncate" style={{ color }}>
        {value}
      </div>
    </div>
  );
}
