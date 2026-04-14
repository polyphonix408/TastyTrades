'use client';

import { useState } from 'react';
import { useJournal } from '@/lib/hooks/use-journal';
import JournalStatsPanel from '@/components/JournalStatsPanel';
import EquityCurveChart from '@/components/EquityCurveChart';
import JournalTable from '@/components/JournalTable';
import JournalEntryForm from '@/components/JournalEntryForm';
import { Plus } from 'lucide-react';

export default function JournalPage() {
  const { entries, addEntry, deleteEntry, stats } = useJournal();
  const [showAddForm, setShowAddForm] = useState(false);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h1 className="text-2xl font-bold text-white">Trade Journal</h1>
        {!showAddForm && (
          <button
            onClick={() => setShowAddForm(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition-colors"
          >
            <Plus size={14} />
            Add Trade
          </button>
        )}
      </div>
      <p className="text-slate-400 text-sm mb-8">
        Track your closed trades, analyze performance, and build your equity curve.
      </p>

      {/* Stats Panel */}
      {entries.length > 0 && (
        <div className="mb-6">
          <JournalStatsPanel stats={stats} />
        </div>
      )}

      {/* Equity Curve */}
      {entries.length > 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
            Equity Curve
          </h2>
          <EquityCurveChart data={stats.equityCurve} />
        </div>
      )}

      {/* Add Trade Form */}
      {showAddForm && (
        <div className="mb-6">
          <JournalEntryForm
            onSubmit={(entry) => {
              addEntry(entry);
              setShowAddForm(false);
            }}
            onCancel={() => setShowAddForm(false)}
          />
        </div>
      )}

      {/* Trade History */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Trade History
        </h2>
        <JournalTable entries={entries} onDelete={deleteEntry} />
      </div>
    </div>
  );
}
