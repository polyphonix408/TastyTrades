'use client';

import { BSResult } from '@/lib/types';
import { formatNumber, formatCurrency } from '@/lib/utils';

interface GreeksDisplayProps {
  greeks: BSResult;
  showPrice?: boolean;
  compact?: boolean;
}

const GREEK_INFO: { key: keyof BSResult; label: string; description: string; colorFn: (v: number) => string }[] = [
  {
    key: 'delta',
    label: 'Delta',
    description: 'Price sensitivity to $1 move in underlying',
    colorFn: (v) => (v > 0 ? '#22c55e' : v < 0 ? '#ef4444' : '#94a3b8'),
  },
  {
    key: 'gamma',
    label: 'Gamma',
    description: 'Rate of change of delta per $1 move',
    colorFn: (v) => (v > 0 ? '#a855f7' : '#94a3b8'),
  },
  {
    key: 'theta',
    label: 'Theta',
    description: 'Time decay per day',
    colorFn: (v) => (v > 0 ? '#22c55e' : '#ef4444'),
  },
  {
    key: 'vega',
    label: 'Vega',
    description: 'Sensitivity to 1% IV change',
    colorFn: (v) => (v > 0 ? '#06b6d4' : '#94a3b8'),
  },
  {
    key: 'rho',
    label: 'Rho',
    description: 'Sensitivity to 1% rate change',
    colorFn: (v) => '#64748b',
  },
];

export default function GreeksDisplay({ greeks, showPrice = true, compact = false }: GreeksDisplayProps) {
  if (compact) {
    return (
      <div className="flex flex-wrap gap-4">
        {showPrice && (
          <div>
            <span className="text-[10px] uppercase text-slate-500">Value</span>
            <div className="text-sm font-semibold text-white">{formatCurrency(greeks.price)}</div>
          </div>
        )}
        {GREEK_INFO.map(({ key, label, colorFn }) => (
          <div key={key}>
            <span className="text-[10px] uppercase text-slate-500">{label}</span>
            <div className="text-sm font-semibold" style={{ color: colorFn(greeks[key]) }}>
              {formatNumber(greeks[key], key === 'gamma' ? 4 : 3)}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {showPrice && (
        <div className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-800/80">
          <div>
            <div className="text-xs text-slate-400">Theoretical Value</div>
          </div>
          <div className="text-lg font-bold text-white">{formatCurrency(greeks.price)}</div>
        </div>
      )}
      {GREEK_INFO.map(({ key, label, description, colorFn }) => (
        <div
          key={key}
          className="flex items-center justify-between py-2 px-3 rounded-lg bg-slate-800/50 hover:bg-slate-800/80 transition-colors"
        >
          <div>
            <div className="text-sm font-medium text-slate-200">{label}</div>
            <div className="text-[10px] text-slate-500">{description}</div>
          </div>
          <div
            className="text-base font-semibold tabular-nums"
            style={{ color: colorFn(greeks[key]) }}
          >
            {formatNumber(greeks[key], key === 'gamma' ? 4 : 3)}
          </div>
        </div>
      ))}
    </div>
  );
}
