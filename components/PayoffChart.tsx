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
  Legend,
} from 'recharts';
import { OptionLeg } from '@/lib/types';
import {
  strategyPayoffAtExpiry,
  strategyPnLAtTime,
} from '@/lib/options-math';
import { formatCurrency, linspace } from '@/lib/utils';

interface PayoffChartProps {
  legs: OptionLeg[];
  spotPrice: number;
  riskFreeRate?: number;
  showDTELines?: boolean;
}

const DTE_COLORS: Record<string, string> = {
  pnlExpiry: '#3b82f6',
  pnl75: '#8b5cf6',
  pnl50: '#06b6d4',
  pnl25: '#f59e0b',
};

export default function PayoffChart({
  legs,
  spotPrice,
  riskFreeRate = 0.05,
  showDTELines = true,
}: PayoffChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const data = useMemo(() => {
    if (legs.length === 0) return [];
    const maxDTE = Math.max(...legs.map((l) => l.dte));
    const lo = spotPrice * 0.6;
    const hi = spotPrice * 1.4;
    const prices = linspace(lo, hi, 200);

    return prices.map((s) => {
      const point: Record<string, number> = { spotPrice: Math.round(s * 100) / 100 };
      point.pnlExpiry = strategyPayoffAtExpiry(legs, s);

      if (showDTELines && maxDTE > 0) {
        point.pnl75 = strategyPnLAtTime(legs, s, maxDTE * 0.75, riskFreeRate);
        point.pnl50 = strategyPnLAtTime(legs, s, maxDTE * 0.5, riskFreeRate);
        point.pnl25 = strategyPnLAtTime(legs, s, maxDTE * 0.25, riskFreeRate);
      }
      return point;
    });
  }, [legs, spotPrice, riskFreeRate, showDTELines]);

  if (!mounted) return <div className="h-[350px] bg-slate-800/50 rounded-lg animate-pulse" />;
  if (legs.length === 0) {
    return (
      <div className="h-[350px] bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-500">
        Add option legs to see the payoff diagram
      </div>
    );
  }

  const maxDTE = Math.max(...legs.map((l) => l.dte));

  return (
    <ResponsiveContainer width="100%" height={350}>
      <LineChart data={data} margin={{ top: 10, right: 30, left: 20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis
          dataKey="spotPrice"
          stroke="#64748b"
          fontSize={11}
          tickFormatter={(v) => `$${v}`}
        />
        <YAxis
          stroke="#64748b"
          fontSize={11}
          tickFormatter={(v) => formatCurrency(v)}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '8px',
            fontSize: 12,
          }}
          labelFormatter={(v) => `Spot: $${v}`}
          formatter={(value: number, name: string) => {
            const labels: Record<string, string> = {
              pnlExpiry: 'At Expiry',
              pnl75: `${Math.round(maxDTE * 0.75)} DTE`,
              pnl50: `${Math.round(maxDTE * 0.5)} DTE`,
              pnl25: `${Math.round(maxDTE * 0.25)} DTE`,
            };
            return [formatCurrency(value), labels[name] || name];
          }}
        />
        <ReferenceLine y={0} stroke="#475569" strokeWidth={1.5} />
        <ReferenceLine
          x={spotPrice}
          stroke="#475569"
          strokeDasharray="4 4"
          label={{ value: 'Spot', fill: '#64748b', fontSize: 10, position: 'top' }}
        />

        {showDTELines && maxDTE > 0 && (
          <>
            <Line
              type="monotone"
              dataKey="pnl25"
              stroke={DTE_COLORS.pnl25}
              strokeWidth={1.2}
              strokeDasharray="6 3"
              dot={false}
              name="pnl25"
            />
            <Line
              type="monotone"
              dataKey="pnl50"
              stroke={DTE_COLORS.pnl50}
              strokeWidth={1.2}
              strokeDasharray="6 3"
              dot={false}
              name="pnl50"
            />
            <Line
              type="monotone"
              dataKey="pnl75"
              stroke={DTE_COLORS.pnl75}
              strokeWidth={1.2}
              strokeDasharray="4 4"
              dot={false}
              name="pnl75"
            />
          </>
        )}
        <Line
          type="monotone"
          dataKey="pnlExpiry"
          stroke={DTE_COLORS.pnlExpiry}
          strokeWidth={2.5}
          dot={false}
          name="pnlExpiry"
        />
        <Legend
          formatter={(value: string) => {
            const labels: Record<string, string> = {
              pnlExpiry: 'At Expiry',
              pnl75: `75% DTE`,
              pnl50: `50% DTE`,
              pnl25: `25% DTE`,
            };
            return <span className="text-xs text-slate-400">{labels[value] || value}</span>;
          }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
