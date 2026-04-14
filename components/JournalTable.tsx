'use client';

import { useState, useMemo } from 'react';
import type { JournalEntry } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { Trash2, ChevronDown, ChevronUp, Search, Tag } from 'lucide-react';

interface JournalTableProps {
  entries: JournalEntry[];
  onDelete: (id: string) => void;
}

type SortField = 'exitDate' | 'symbol' | 'realizedPnL' | 'strategy';
type SortDir = 'asc' | 'desc';

export default function JournalTable({ entries, onDelete }: JournalTableProps) {
  const [sortField, setSortField] = useState<SortField>('exitDate');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [searchQuery, setSearchQuery] = useState('');
  const [tagFilter, setTagFilter] = useState('');

  const allTags = useMemo(() => {
    const s = new Set<string>();
    entries.forEach((e) => e.tags.forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [entries]);

  const filtered = useMemo(() => {
    let result = entries;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (e) =>
          e.symbol.toLowerCase().includes(q) ||
          e.strategy.toLowerCase().includes(q) ||
          e.notes.toLowerCase().includes(q)
      );
    }

    if (tagFilter) {
      result = result.filter((e) => e.tags.includes(tagFilter));
    }

    result = [...result].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'exitDate':
          cmp = new Date(a.exitDate).getTime() - new Date(b.exitDate).getTime();
          break;
        case 'symbol':
          cmp = a.symbol.localeCompare(b.symbol);
          break;
        case 'realizedPnL':
          cmp = a.realizedPnL - b.realizedPnL;
          break;
        case 'strategy':
          cmp = a.strategy.localeCompare(b.strategy);
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return result;
  }, [entries, searchQuery, tagFilter, sortField, sortDir]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return null;
    return sortDir === 'asc' ? <ChevronUp size={12} /> : <ChevronDown size={12} />;
  };

  if (entries.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500 text-sm">
        No trades in the journal yet. Close a position to log your first trade.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Filters */}
      <div className="flex gap-3 items-center">
        <div className="relative flex-1 max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search symbol, strategy, notes..."
            className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500/30"
          />
        </div>
        {allTags.length > 0 && (
          <div className="flex items-center gap-1">
            <Tag size={12} className="text-slate-500" />
            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="bg-slate-800 border border-slate-700 rounded text-xs text-slate-300 px-2 py-2 focus:outline-none"
            >
              <option value="">All tags</option>
              {allTags.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
        )}
        <span className="text-xs text-slate-500">{filtered.length} trade{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-700/60">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-800/60 text-slate-400">
              <th className="py-2.5 px-4 text-left cursor-pointer hover:text-slate-200" onClick={() => toggleSort('exitDate')}>
                <span className="flex items-center gap-1">Close Date <SortIcon field="exitDate" /></span>
              </th>
              <th className="py-2.5 px-3 text-left cursor-pointer hover:text-slate-200" onClick={() => toggleSort('symbol')}>
                <span className="flex items-center gap-1">Symbol <SortIcon field="symbol" /></span>
              </th>
              <th className="py-2.5 px-3 text-left cursor-pointer hover:text-slate-200" onClick={() => toggleSort('strategy')}>
                <span className="flex items-center gap-1">Strategy <SortIcon field="strategy" /></span>
              </th>
              <th className="py-2.5 px-3 text-right">Entry</th>
              <th className="py-2.5 px-3 text-right">Exit</th>
              <th className="py-2.5 px-3 text-right cursor-pointer hover:text-slate-200" onClick={() => toggleSort('realizedPnL')}>
                <span className="flex items-center gap-1 justify-end">P/L <SortIcon field="realizedPnL" /></span>
              </th>
              <th className="py-2.5 px-3 text-left">Tags</th>
              <th className="py-2.5 px-3 text-right">Days</th>
              <th className="py-2.5 px-3"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((entry) => {
              const holdDays = Math.max(
                0,
                Math.round(
                  (new Date(entry.exitDate).getTime() - new Date(entry.entryDate).getTime()) /
                    (1000 * 60 * 60 * 24)
                )
              );

              return (
                <tr key={entry.id} className="border-b border-slate-800/40 hover:bg-slate-800/20">
                  <td className="py-2.5 px-4 text-slate-300">{entry.exitDate}</td>
                  <td className="py-2.5 px-3 font-semibold text-white">{entry.symbol}</td>
                  <td className="py-2.5 px-3 text-slate-400">{entry.strategy}</td>
                  <td className="py-2.5 px-3 text-right text-slate-400">{formatCurrency(entry.entryPrice)}</td>
                  <td className="py-2.5 px-3 text-right text-slate-400">{formatCurrency(entry.exitPrice)}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-semibold ${
                      entry.realizedPnL >= 0 ? 'text-emerald-400' : 'text-red-400'
                    }`}
                  >
                    {entry.realizedPnL >= 0 ? '+' : ''}{formatCurrency(entry.realizedPnL)}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex gap-1 flex-wrap">
                      {entry.tags.map((t) => (
                        <span
                          key={t}
                          className="px-1.5 py-0.5 bg-slate-700/60 text-slate-400 rounded text-[10px]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-500">{holdDays}</td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => onDelete(entry.id)}
                      className="p-1 rounded text-slate-600 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                    >
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
