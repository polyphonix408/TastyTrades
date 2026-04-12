'use client';

import { useState, useMemo, useEffect } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
} from 'recharts';
import {
  historicalVolatility,
  hvMultiWindow,
  ivRank,
  ivPercentile,
  expectedMove,
} from '@/lib/options-math';
import { formatNumber, formatPercent, formatCurrency } from '@/lib/utils';

export default function VolatilityPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  // === IV Rank/Percentile Calculator ===
  const [currentIV, setCurrentIV] = useState(30);
  const [high52, setHigh52] = useState(55);
  const [low52, setLow52] = useState(18);
  const [spotForEM, setSpotForEM] = useState(100);
  const [dteForEM, setDteForEM] = useState(30);

  const rank = useMemo(() => ivRank(currentIV, high52, low52), [currentIV, high52, low52]);
  const em = useMemo(() => expectedMove(spotForEM, currentIV, dteForEM), [spotForEM, currentIV, dteForEM]);

  // === Historical Volatility Calculator ===
  const [priceInput, setPriceInput] = useState('');
  const [prices, setPrices] = useState<number[]>([]);
  const [hvWindows] = useState([5, 10, 20, 30, 60, 90]);

  const parsePrices = () => {
    const parsed = priceInput
      .split(/[\n,]+/)
      .map((s) => parseFloat(s.trim()))
      .filter((n) => !isNaN(n) && n > 0);
    setPrices(parsed);
  };

  const hvData = useMemo(() => {
    if (prices.length < 6) return [];
    return hvMultiWindow(prices, hvWindows);
  }, [prices, hvWindows]);

  // Rolling HV chart data
  const rollingHV = useMemo(() => {
    if (prices.length < 22) return [];
    const window = 20;
    const data: { index: number; hv20: number }[] = [];
    for (let i = window; i < prices.length; i++) {
      const slice = prices.slice(i - window, i + 1);
      const hv = historicalVolatility(slice, window);
      if (hv !== null) {
        data.push({ index: i, hv20: hv * 100 });
      }
    }
    return data;
  }, [prices]);

  // IV vs HV comparison
  const hvBarData = useMemo(() => {
    return hvData
      .filter((d) => d.hv !== null)
      .map((d) => ({
        window: `${d.window}d`,
        hv: Math.round((d.hv! * 100) * 100) / 100,
        iv: currentIV,
      }));
  }, [hvData, currentIV]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Volatility Lab</h1>
      <p className="text-slate-400 text-sm mb-8">
        IV Rank, IV Percentile, historical volatility analysis, and expected move calculator.
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* IV Rank Calculator */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-5">
            IV Rank & Percentile
          </h2>
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Current IV %</label>
              <input
                type="number"
                value={currentIV}
                onChange={(e) => setCurrentIV(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                step={0.5}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">52-Week High IV %</label>
                <input
                  type="number"
                  value={high52}
                  onChange={(e) => setHigh52(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  step={0.5}
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1.5">52-Week Low IV %</label>
                <input
                  type="number"
                  value={low52}
                  onChange={(e) => setLow52(parseFloat(e.target.value) || 0)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  step={0.5}
                />
              </div>
            </div>
          </div>

          {/* Results */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-800/60 rounded-lg p-4">
              <div className="text-[10px] uppercase text-slate-500 mb-1">IV Rank</div>
              <div
                className="text-2xl font-bold"
                style={{
                  color: rank > 50 ? '#ef4444' : rank > 30 ? '#f59e0b' : '#22c55e',
                }}
              >
                {formatPercent(rank)}
              </div>
              <div className="mt-2 w-full bg-slate-700 rounded-full h-2">
                <div
                  className="h-2 rounded-full transition-all"
                  style={{
                    width: `${Math.min(rank, 100)}%`,
                    backgroundColor: rank > 50 ? '#ef4444' : rank > 30 ? '#f59e0b' : '#22c55e',
                  }}
                />
              </div>
            </div>
            <div className="bg-slate-800/60 rounded-lg p-4">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Interpretation</div>
              <div className="text-sm text-slate-300 mt-1">
                {rank > 70
                  ? 'IV is elevated — consider selling premium'
                  : rank > 40
                    ? 'IV is moderate — neutral strategies may work'
                    : 'IV is low — consider buying premium'}
              </div>
            </div>
          </div>
        </div>

        {/* Expected Move Calculator */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-5">
            Expected Move
          </h2>
          <div className="space-y-4 mb-6">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Spot Price</label>
              <input
                type="number"
                value={spotForEM}
                onChange={(e) => setSpotForEM(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">DTE</label>
              <input
                type="number"
                value={dteForEM}
                onChange={(e) => setDteForEM(parseInt(e.target.value) || 1)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                min={1}
              />
            </div>
          </div>

          <div className="bg-slate-800/60 rounded-lg p-4 mb-4">
            <div className="text-[10px] uppercase text-slate-500 mb-1">
              1 Std Dev Expected Move ({dteForEM} days)
            </div>
            <div className="text-2xl font-bold text-amber-400">
              +/- {formatCurrency(em)}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {formatPercent((em / spotForEM) * 100)} of spot price
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Range Low (68%)</div>
              <div className="text-sm font-semibold text-rose-400">
                {formatCurrency(spotForEM - em)}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Range High (68%)</div>
              <div className="text-sm font-semibold text-emerald-400">
                {formatCurrency(spotForEM + em)}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Range Low (95%)</div>
              <div className="text-sm font-semibold text-rose-400">
                {formatCurrency(spotForEM - em * 2)}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Range High (95%)</div>
              <div className="text-sm font-semibold text-emerald-400">
                {formatCurrency(spotForEM + em * 2)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Historical Volatility Section */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Historical Volatility Calculator
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Paste historical closing prices (one per line, or comma-separated). Most recent price last.
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div>
            <textarea
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              rows={8}
              placeholder="150.23&#10;151.45&#10;149.87&#10;152.10&#10;..."
              className="w-full bg-slate-800 border border-slate-700 rounded-lg p-3 text-sm text-slate-200 font-mono focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
            />
            <button
              onClick={parsePrices}
              className="mt-3 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
            >
              Calculate HV ({priceInput.split(/[\n,]+/).filter((s) => s.trim()).length} prices)
            </button>
          </div>

          {/* HV Results */}
          <div>
            {hvData.length > 0 ? (
              <div className="space-y-2">
                {hvData.map((d) => (
                  <div
                    key={d.window}
                    className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-800/50"
                  >
                    <div className="text-sm text-slate-300">{d.window}-Day HV</div>
                    <div className="text-sm font-semibold text-amber-400">
                      {d.hv !== null ? formatPercent(d.hv * 100) : 'Insufficient data'}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-500 text-sm">
                Enter prices and click Calculate
              </div>
            )}
          </div>
        </div>
      </div>

      {/* HV vs IV Comparison Chart */}
      {mounted && hvBarData.length > 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
            Historical Volatility vs Current IV
          </h2>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={hvBarData} margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="window" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `${v}%`} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  fontSize: 12,
                }}
                formatter={(value: number, name: string) => [
                  `${value.toFixed(1)}%`,
                  name === 'hv' ? 'Historical Vol' : 'Current IV',
                ]}
              />
              <Legend
                formatter={(value: string) => (
                  <span className="text-xs text-slate-400">
                    {value === 'hv' ? 'Historical Vol' : 'Current IV'}
                  </span>
                )}
              />
              <Bar dataKey="hv" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="iv" fill="#f59e0b" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Rolling HV Chart */}
      {mounted && rollingHV.length > 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
            Rolling 20-Day Historical Volatility
          </h2>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={rollingHV} margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="index" stroke="#64748b" fontSize={11} label={{ value: 'Trading Day', fill: '#94a3b8', fontSize: 11, position: 'bottom', offset: -5 }} />
              <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => `${v.toFixed(0)}%`} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  fontSize: 12,
                }}
                formatter={(value: number) => [`${value.toFixed(1)}%`, '20-Day HV']}
              />
              <ReferenceLine y={currentIV} stroke="#f59e0b" strokeDasharray="6 3" label={{ value: `IV: ${currentIV}%`, fill: '#f59e0b', fontSize: 10, position: 'right' }} />
              <Line type="monotone" dataKey="hv20" stroke="#3b82f6" strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
