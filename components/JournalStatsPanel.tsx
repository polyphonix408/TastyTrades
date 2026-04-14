'use client';

import type { JournalStats } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

export default function JournalStatsPanel({ stats }: { stats: JournalStats }) {
  const items = [
    { label: 'Total Trades', value: stats.totalTrades.toString(), color: 'text-white' },
    {
      label: 'Win Rate',
      value: stats.totalTrades > 0 ? `${stats.winRate.toFixed(1)}%` : '—',
      color: stats.winRate >= 50 ? 'text-emerald-400' : 'text-red-400',
    },
    {
      label: 'Total P/L',
      value: formatCurrency(stats.totalPnL),
      color: stats.totalPnL >= 0 ? 'text-emerald-400' : 'text-red-400',
    },
    {
      label: 'Profit Factor',
      value: stats.profitFactor === Infinity ? 'Perfect' : stats.profitFactor > 0 ? stats.profitFactor.toFixed(2) : '—',
      color: stats.profitFactor >= 1 ? 'text-emerald-400' : 'text-red-400',
    },
    {
      label: 'Avg Win',
      value: stats.averageWin > 0 ? formatCurrency(stats.averageWin) : '—',
      color: 'text-emerald-400',
    },
    {
      label: 'Avg Loss',
      value: stats.averageLoss < 0 ? formatCurrency(stats.averageLoss) : '—',
      color: 'text-red-400',
    },
    {
      label: 'Largest Win',
      value: stats.largestWin > 0 ? formatCurrency(stats.largestWin) : '—',
      color: 'text-emerald-400',
    },
    {
      label: 'Largest Loss',
      value: stats.largestLoss < 0 ? formatCurrency(stats.largestLoss) : '—',
      color: 'text-red-400',
    },
    {
      label: 'Avg Hold (days)',
      value: stats.averageHoldingDays > 0 ? stats.averageHoldingDays.toFixed(1) : '—',
      color: 'text-slate-300',
    },
    {
      label: 'W / L',
      value: `${stats.winningTrades} / ${stats.losingTrades}`,
      color: 'text-slate-300',
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {items.map((item) => (
        <div key={item.label} className="bg-slate-800/50 rounded-lg px-4 py-3">
          <div className="text-[11px] text-slate-500 uppercase tracking-wider">{item.label}</div>
          <div className={`text-lg font-semibold mt-0.5 ${item.color}`}>{item.value}</div>
        </div>
      ))}
    </div>
  );
}
