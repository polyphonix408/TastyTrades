'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import { formatCurrency } from '@/lib/utils';

interface DistributionChartProps {
  values: number[];
  bins?: number;
  xLabel?: string;
}

export default function DistributionChart({
  values,
  bins = 60,
  xLabel = 'P/L',
}: DistributionChartProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const data = useMemo(() => {
    if (values.length === 0) return [];
    const min = values[0];
    const max = values[values.length - 1];
    if (min === max) return [{ binCenter: min, count: values.length }];

    const binWidth = (max - min) / bins;
    const histogram = Array.from({ length: bins }, (_, i) => ({
      binCenter: min + (i + 0.5) * binWidth,
      count: 0,
    }));

    for (const v of values) {
      let idx = Math.floor((v - min) / binWidth);
      if (idx >= bins) idx = bins - 1;
      if (idx < 0) idx = 0;
      histogram[idx].count++;
    }
    return histogram;
  }, [values, bins]);

  if (!mounted) return <div className="h-[300px] bg-slate-800/50 rounded-lg animate-pulse" />;
  if (values.length === 0) {
    return (
      <div className="h-[300px] bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-500">
        Run simulation to see distribution
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 10, right: 20, left: 20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis
          dataKey="binCenter"
          stroke="#64748b"
          fontSize={10}
          tickFormatter={(v) => formatCurrency(v)}
          interval="preserveStartEnd"
        />
        <YAxis stroke="#64748b" fontSize={10} />
        <Tooltip
          contentStyle={{
            backgroundColor: '#1e293b',
            border: '1px solid #334155',
            borderRadius: '8px',
            fontSize: 12,
          }}
          formatter={(value: number) => [value, 'Count']}
          labelFormatter={(v) => `P/L: ${formatCurrency(v)}`}
        />
        <ReferenceLine x={0} stroke="#f59e0b" strokeWidth={2} />
        <Bar dataKey="count" radius={[2, 2, 0, 0]}>
          {data.map((entry, i) => (
            <Cell
              key={i}
              fill={entry.binCenter >= 0 ? '#22c55e' : '#ef4444'}
              fillOpacity={0.7}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
