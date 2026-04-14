'use client';

import { useState } from 'react';
import type { JournalEntry, JournalLeg, OptionType, Direction } from '@/lib/types';
import { generateId } from '@/lib/utils';
import { Plus, Trash2 } from 'lucide-react';

interface JournalEntryFormProps {
  onSubmit: (entry: Omit<JournalEntry, 'id'>) => void;
  onCancel: () => void;
}

export default function JournalEntryForm({ onSubmit, onCancel }: JournalEntryFormProps) {
  const [symbol, setSymbol] = useState('');
  const [strategy, setStrategy] = useState('');
  const [entryDate, setEntryDate] = useState(new Date().toISOString().split('T')[0]);
  const [exitDate, setExitDate] = useState(new Date().toISOString().split('T')[0]);
  const [entryPrice, setEntryPrice] = useState(0);
  const [exitPrice, setExitPrice] = useState(0);
  const [realizedPnL, setRealizedPnL] = useState(0);
  const [notes, setNotes] = useState('');
  const [tagsStr, setTagsStr] = useState('');
  const [underlyingAtEntry, setUnderlyingAtEntry] = useState(0);
  const [underlyingAtExit, setUnderlyingAtExit] = useState(0);
  const [legs, setLegs] = useState<JournalLeg[]>([]);

  const addLeg = () => {
    setLegs((prev) => [
      ...prev,
      { type: 'call', direction: 'buy', strike: 0, expiration: '', entryPremium: 0, exitPremium: 0, quantity: 1 },
    ]);
  };

  const updateLeg = (idx: number, field: keyof JournalLeg, value: any) => {
    setLegs((prev) => prev.map((l, i) => (i === idx ? { ...l, [field]: value } : l)));
  };

  const removeLeg = (idx: number) => {
    setLegs((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = () => {
    if (!symbol.trim()) return;
    onSubmit({
      symbol: symbol.toUpperCase(),
      strategy: strategy || 'Custom',
      legs,
      entryDate,
      exitDate,
      entryPrice,
      exitPrice,
      realizedPnL,
      notes,
      tags: tagsStr.split(',').map((t) => t.trim()).filter(Boolean),
      underlyingPriceAtEntry: underlyingAtEntry,
      underlyingPriceAtExit: underlyingAtExit,
    });
  };

  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
      <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-5">
        Add Trade to Journal
      </h2>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Symbol</label>
          <input type="text" value={symbol} onChange={(e) => setSymbol(e.target.value)}
            placeholder="AAPL"
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 uppercase focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Strategy</label>
          <input type="text" value={strategy} onChange={(e) => setStrategy(e.target.value)}
            placeholder="Iron Condor, Long Call..."
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Entry Date</label>
          <input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Exit Date</label>
          <input type="date" value={exitDate} onChange={(e) => setExitDate(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Entry Net Debit/Credit</label>
          <input type="number" step="0.01" value={entryPrice} onChange={(e) => setEntryPrice(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Exit Net Debit/Credit</label>
          <input type="number" step="0.01" value={exitPrice} onChange={(e) => setExitPrice(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Realized P/L</label>
          <input type="number" step="0.01" value={realizedPnL} onChange={(e) => setRealizedPnL(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Underlying at Entry</label>
          <input type="number" step="0.01" value={underlyingAtEntry} onChange={(e) => setUnderlyingAtEntry(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Underlying at Exit</label>
          <input type="number" step="0.01" value={underlyingAtExit} onChange={(e) => setUnderlyingAtExit(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
      </div>

      {/* Legs */}
      {legs.length > 0 && (
        <div className="mb-4">
          <h3 className="text-xs uppercase text-slate-400 tracking-wider mb-2">Legs</h3>
          <div className="space-y-2">
            {legs.map((leg, i) => (
              <div key={i} className="flex items-center gap-2">
                <select value={leg.type} onChange={(e) => updateLeg(i, 'type', e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded text-xs text-slate-300 px-2 py-1.5">
                  <option value="call">Call</option>
                  <option value="put">Put</option>
                </select>
                <select value={leg.direction} onChange={(e) => updateLeg(i, 'direction', e.target.value)}
                  className="bg-slate-800 border border-slate-700 rounded text-xs text-slate-300 px-2 py-1.5">
                  <option value="buy">Buy</option>
                  <option value="sell">Sell</option>
                </select>
                <input type="number" placeholder="Strike" value={leg.strike || ''} onChange={(e) => updateLeg(i, 'strike', parseFloat(e.target.value) || 0)}
                  className="w-20 bg-slate-800 border border-slate-700 rounded text-xs text-slate-200 px-2 py-1.5" />
                <input type="number" placeholder="Entry $" step="0.01" value={leg.entryPremium || ''} onChange={(e) => updateLeg(i, 'entryPremium', parseFloat(e.target.value) || 0)}
                  className="w-20 bg-slate-800 border border-slate-700 rounded text-xs text-slate-200 px-2 py-1.5" />
                <input type="number" placeholder="Exit $" step="0.01" value={leg.exitPremium || ''} onChange={(e) => updateLeg(i, 'exitPremium', parseFloat(e.target.value) || 0)}
                  className="w-20 bg-slate-800 border border-slate-700 rounded text-xs text-slate-200 px-2 py-1.5" />
                <input type="number" placeholder="Qty" value={leg.quantity || ''} onChange={(e) => updateLeg(i, 'quantity', parseInt(e.target.value) || 1)}
                  className="w-14 bg-slate-800 border border-slate-700 rounded text-xs text-slate-200 px-2 py-1.5" />
                <button onClick={() => removeLeg(i)} className="p-1 text-slate-600 hover:text-rose-400">
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      <button onClick={addLeg} className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 mb-4">
        <Plus size={12} /> Add Leg
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-5">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Notes</label>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="Trade rationale, lessons learned..."
            rows={2}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none" />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1">Tags (comma-separated)</label>
          <input type="text" value={tagsStr} onChange={(e) => setTagsStr(e.target.value)}
            placeholder="earnings, winner, iron-condor"
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500" />
        </div>
      </div>

      <div className="flex gap-3">
        <button onClick={handleSubmit} disabled={!symbol.trim()}
          className="px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white text-sm font-medium transition-colors">
          Add to Journal
        </button>
        <button onClick={onCancel}
          className="px-6 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors">
          Cancel
        </button>
      </div>
    </div>
  );
}
