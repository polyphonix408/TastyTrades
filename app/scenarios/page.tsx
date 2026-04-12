'use client';

import { useState, useMemo, useCallback } from 'react';
import { OptionLeg } from '@/lib/types';
import {
  strategyPayoffAtExpiry,
  strategyPnLAtTime,
  blackScholes,
} from '@/lib/options-math';
import {
  STRATEGY_TEMPLATES,
  buildLegsFromTemplate,
} from '@/lib/strategies';
import LegBuilder from '@/components/LegBuilder';
import HeatmapChart from '@/components/HeatmapChart';
import { linspace } from '@/lib/utils';

type YAxisMode = 'dte' | 'iv';

export default function ScenariosPage() {
  const [spotPrice, setSpotPrice] = useState(100);
  const [baseIV, setBaseIV] = useState(30);
  const [baseDTE, setBaseDTE] = useState(30);
  const [rate, setRate] = useState(5);
  const [legs, setLegs] = useState<OptionLeg[]>([]);
  const [yAxis, setYAxis] = useState<YAxisMode>('dte');
  const [priceRange, setPriceRange] = useState(30);
  const [selectedTemplate, setSelectedTemplate] = useState('');

  const applyTemplate = useCallback(
    (name: string) => {
      setSelectedTemplate(name);
      const template = STRATEGY_TEMPLATES.find((t) => t.name === name);
      if (!template) return;
      setLegs(buildLegsFromTemplate(template, spotPrice, baseDTE, baseIV, rate / 100));
    },
    [spotPrice, baseDTE, baseIV, rate],
  );

  // Compute heatmap data
  const { xValues, yValues, data } = useMemo(() => {
    if (legs.length === 0) return { xValues: [], yValues: [], data: [] };

    const maxDTE = Math.max(...legs.map((l) => l.dte));
    const lo = spotPrice * (1 - priceRange / 100);
    const hi = spotPrice * (1 + priceRange / 100);
    const xCount = 50;
    const yCount = 30;
    const xValues = linspace(lo, hi, xCount);

    let yValues: number[];
    if (yAxis === 'dte') {
      yValues = linspace(0, maxDTE, yCount).map(Math.round);
    } else {
      yValues = linspace(Math.max(baseIV * 0.3, 5), baseIV * 2.5, yCount).map(
        (v) => Math.round(v * 10) / 10,
      );
    }

    const data: number[][] = [];
    for (let yi = 0; yi < yValues.length; yi++) {
      const row: number[] = [];
      for (let xi = 0; xi < xValues.length; xi++) {
        const s = xValues[xi];
        if (yAxis === 'dte') {
          const dteRemaining = yValues[yi];
          if (dteRemaining <= 0) {
            row.push(strategyPayoffAtExpiry(legs, s));
          } else {
            row.push(strategyPnLAtTime(legs, s, dteRemaining, rate / 100));
          }
        } else {
          // IV scenario: recalc premiums at this IV then check payoff at this price
          // We compute theoretical value of each leg at the new IV and original DTE
          let totalPnL = 0;
          for (const leg of legs) {
            const T = leg.dte / 365;
            const newIV = yValues[yi] / 100;
            const currentValue = blackScholes(s, leg.strike, T, rate / 100, newIV, leg.type).price;
            const mult = leg.direction === 'buy' ? 1 : -1;
            totalPnL += mult * (currentValue - leg.premium) * leg.quantity * 100;
          }
          row.push(totalPnL);
        }
      }
      data.push(row);
    }

    return { xValues, yValues, data };
  }, [legs, spotPrice, priceRange, yAxis, baseIV, baseDTE, rate]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Scenario Analysis</h1>
      <p className="text-slate-400 text-sm mb-8">
        Visualise P/L across two dimensions with interactive heatmaps.
      </p>

      {/* Controls */}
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
          <label className="block text-xs text-slate-400 mb-1.5">Base IV %</label>
          <input
            type="number"
            value={baseIV}
            onChange={(e) => setBaseIV(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            step={0.5}
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">DTE</label>
          <input
            type="number"
            value={baseDTE}
            onChange={(e) => setBaseDTE(parseInt(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Price Range %</label>
          <input
            type="number"
            value={priceRange}
            onChange={(e) => setPriceRange(parseInt(e.target.value) || 10)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            min={5}
            max={80}
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Y-Axis</label>
          <select
            value={yAxis}
            onChange={(e) => setYAxis(e.target.value as YAxisMode)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="dte">Days to Expiry</option>
            <option value="iv">Implied Volatility %</option>
          </select>
        </div>
      </div>

      {/* Quick Template Selector */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 mb-6">
        <div className="text-xs text-slate-500 mb-2">Quick Load Strategy</div>
        <div className="flex flex-wrap gap-2">
          {STRATEGY_TEMPLATES.map((t) => (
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
      </div>

      {/* Leg Builder */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Option Legs
        </h2>
        <LegBuilder legs={legs} onChange={setLegs} spotPrice={spotPrice} defaultIV={baseIV} defaultDTE={baseDTE} />
      </div>

      {/* Heatmap */}
      {legs.length > 0 && data.length > 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
            P/L Heatmap — Spot Price vs {yAxis === 'dte' ? 'DTE' : 'IV %'}
          </h2>
          <HeatmapChart
            xValues={xValues}
            yValues={yValues}
            data={data}
            xLabel="Spot Price"
            yLabel={yAxis === 'dte' ? 'Days to Expiry' : 'IV %'}
            formatX={(v) => `$${v.toFixed(0)}`}
            formatY={(v) => (yAxis === 'dte' ? `${v}d` : `${v.toFixed(1)}%`)}
          />
        </div>
      )}
    </div>
  );
}
