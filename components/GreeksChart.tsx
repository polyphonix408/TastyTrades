'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import { OptionLeg } from '@/lib/types';
import { strategyGreeks } from '@/lib/options-math';
import { linspace, formatNumber } from '@/lib/utils';

interface GreeksChartProps {
  legs: OptionLeg[];
  spotPrice: number;
  riskFreeRate?: number;
}

const GREEKS = ['delta', 'gamma', 'theta', 'vega'] as const;
const GREEK_COLORS: Record<string, string> = {
  delta: '#3b82f6',
  gamma: '#a855f7',
  theta: '#ef4444',
  vega: '#22c55e',
};

export default function GreeksChart({
  legs,
  spotPrice,
  riskFreeRate = 0.05,
}: GreeksChartProps) {
  const [mounted, setMounted] = useState(false);
  const [activeGreek, setActiveGreek] = useState<(typeof GREEKS)[number]>('delta');
  useEffect(() => { setMounted(true); }, []);

  const data = useMemo(() => {
    if (legs.length === 0) return [];
    const lo = spotPrice * 0.7;
    const hi = spotPrice * 1.3;
    const prices = linspace(lo, hi, 150);

    return prices.map((s) => {
      const g = strategyGreeks(legs, s, riskFreeRate);
      return {
        spotPrice: Math.round(s * 100) / 100,
        delta: g.delta,
        gamma: g.gamma,
        theta: g.theta,
        vega: g.vega,
      };
    });
  }, [legs, spotPrice, riskFreeRate]);

  if (!mounted) return <div className="h-[300px] bg-slate-800/50 rounded-lg animate-pulse" />;
  if (legs.length === 0) {
    return (
      <div className="h-[300px] bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-500">
        Add option legs to see Greeks
      </div>
    );
  }

  return (
    <div>
      {/* Greek Selector Tabs */}
      <div className="flex gap-1 mb-3">
        {GREEKS.map((g) => (
          <button
            key={g}
            onClick={() => setActiveGreek(g)}
            className={`px-3 py-1.5 rounded text-xs font-medium capitalize transition-colors ${
              activeGreek === g
                ? 'text-white'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200'
            }`}
            style={activeGreek === g ? { backgroundColor: GREEK_COLORS[g] + '30', color: GREEK_COLORS[g] } : {}}
          >
            {g}
          </button>
        ))}
      </div>

      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data} margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis
            dataKey="spotPrice"
            stroke="#64748b"
            fontSize={11}
            tickFormatter={(v) => `$${v}`}
          />
          <YAxis stroke="#64748b" fontSize={11} tickFormatter={(v) => formatNumber(v, 2)} />
          <Tooltip
            contentStyle={{
              backgroundColor: '#1e293b',
              border: '1px solid #334155',
              borderRadius: '8px',
              fontSize: 12,
            }}
            labelFormatter={(v) => `Spot: $${v}`}
            formatter={(value: number) => [formatNumber(value, 4), activeGreek]}
          />
          <ReferenceLine y={0} stroke="#475569" strokeWidth={1} />
          <ReferenceLine x={spotPrice} stroke="#475569" strokeDasharray="4 4" />
          <Line
            type="monotone"
            dataKey={activeGreek}
            stroke={GREEK_COLORS[activeGreek]}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
