'use client';

import { useState, useMemo } from 'react';
import { Position, OptionLeg } from '@/lib/types';
import { strategyGreeks, strategyPayoffAtExpiry, findBreakevens } from '@/lib/options-math';
import LegBuilder, { createDefaultLeg } from '@/components/LegBuilder';
import PayoffChart from '@/components/PayoffChart';
import GreeksDisplay from '@/components/GreeksDisplay';
import { useLocalStorage, generateId, formatCurrency, formatNumber } from '@/lib/utils';
import { Trash2, ChevronDown, ChevronRight, Plus } from 'lucide-react';

export default function PositionsPage() {
  const [positions, setPositions] = useLocalStorage<Position[]>('optionslab-positions', []);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [rate] = useState(5);

  // New position form state
  const [newSymbol, setNewSymbol] = useState('');
  const [newSpot, setNewSpot] = useState(100);
  const [newLegs, setNewLegs] = useState<OptionLeg[]>([]);
  const [newNotes, setNewNotes] = useState('');

  const addPosition = () => {
    if (!newSymbol.trim() || newLegs.length === 0) return;
    const pos: Position = {
      id: generateId(),
      symbol: newSymbol.toUpperCase(),
      legs: newLegs,
      underlyingPrice: newSpot,
      openDate: new Date().toISOString().split('T')[0],
      notes: newNotes,
    };
    setPositions((prev) => [...prev, pos]);
    setNewSymbol('');
    setNewLegs([]);
    setNewNotes('');
    setShowAddForm(false);
  };

  const removePosition = (id: string) => {
    setPositions((prev) => prev.filter((p) => p.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  // Aggregate portfolio Greeks
  const portfolioGreeks = useMemo(() => {
    const agg = { price: 0, delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 };
    for (const pos of positions) {
      const g = strategyGreeks(pos.legs, pos.underlyingPrice, rate / 100);
      agg.price += g.price;
      agg.delta += g.delta;
      agg.gamma += g.gamma;
      agg.theta += g.theta;
      agg.vega += g.vega;
      agg.rho += g.rho;
    }
    return agg;
  }, [positions, rate]);

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Position Manager</h1>
      <p className="text-slate-400 text-sm mb-8">
        Track open positions, view aggregate portfolio Greeks, and analyze each position.
      </p>

      {/* Portfolio Summary */}
      {positions.length > 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
            Portfolio Greeks ({positions.length} position{positions.length !== 1 ? 's' : ''})
          </h2>
          <GreeksDisplay greeks={portfolioGreeks} compact showPrice />
        </div>
      )}

      {/* Positions List */}
      {positions.length > 0 && (
        <div className="space-y-3 mb-6">
          {positions.map((pos) => {
            const isExpanded = expandedId === pos.id;
            const greeks = strategyGreeks(pos.legs, pos.underlyingPrice, rate / 100);
            const breakevens = findBreakevens(pos.legs, pos.underlyingPrice);

            return (
              <div
                key={pos.id}
                className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden"
              >
                {/* Header */}
                <div
                  className="flex items-center justify-between px-6 py-4 cursor-pointer hover:bg-slate-800/30 transition-colors"
                  onClick={() => setExpandedId(isExpanded ? null : pos.id)}
                >
                  <div className="flex items-center gap-4">
                    {isExpanded ? (
                      <ChevronDown size={16} className="text-slate-500" />
                    ) : (
                      <ChevronRight size={16} className="text-slate-500" />
                    )}
                    <div>
                      <div className="font-semibold text-white">{pos.symbol}</div>
                      <div className="text-xs text-slate-500">
                        {pos.legs.length} leg{pos.legs.length !== 1 ? 's' : ''} | Opened {pos.openDate} | Spot: ${pos.underlyingPrice}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Net Delta</div>
                      <div className="text-sm font-semibold" style={{ color: greeks.delta >= 0 ? '#22c55e' : '#ef4444' }}>
                        {formatNumber(greeks.delta, 2)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-slate-500">Theta/Day</div>
                      <div className="text-sm font-semibold" style={{ color: greeks.theta >= 0 ? '#22c55e' : '#ef4444' }}>
                        {formatCurrency(greeks.theta)}
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removePosition(pos.id);
                      }}
                      className="p-2 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {/* Expanded Detail */}
                {isExpanded && (
                  <div className="px-6 pb-6 border-t border-slate-800">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
                      <div>
                        <h3 className="text-xs uppercase text-slate-500 tracking-wider mb-3">
                          Position Greeks
                        </h3>
                        <GreeksDisplay greeks={greeks} showPrice />
                        {breakevens.length > 0 && (
                          <div className="mt-3 text-xs text-slate-400">
                            Breakeven{breakevens.length > 1 ? 's' : ''}:{' '}
                            {breakevens.map((b) => `$${b.toFixed(2)}`).join(', ')}
                          </div>
                        )}
                        {pos.notes && (
                          <div className="mt-3 text-xs text-slate-500 italic">
                            {pos.notes}
                          </div>
                        )}
                      </div>
                      <div>
                        <h3 className="text-xs uppercase text-slate-500 tracking-wider mb-3">
                          Payoff Diagram
                        </h3>
                        <PayoffChart
                          legs={pos.legs}
                          spotPrice={pos.underlyingPrice}
                          riskFreeRate={rate / 100}
                          showDTELines={false}
                        />
                      </div>
                    </div>

                    {/* Legs table */}
                    <div className="mt-4">
                      <h3 className="text-xs uppercase text-slate-500 tracking-wider mb-2">Legs</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-slate-500 border-b border-slate-800">
                              <th className="text-left py-2 px-2">Type</th>
                              <th className="text-left py-2 px-2">Side</th>
                              <th className="text-right py-2 px-2">Strike</th>
                              <th className="text-right py-2 px-2">Premium</th>
                              <th className="text-right py-2 px-2">Qty</th>
                              <th className="text-right py-2 px-2">IV</th>
                              <th className="text-right py-2 px-2">DTE</th>
                            </tr>
                          </thead>
                          <tbody>
                            {pos.legs.map((leg) => (
                              <tr key={leg.id} className="border-b border-slate-800/50">
                                <td className="py-2 px-2 capitalize text-slate-300">{leg.type}</td>
                                <td className={`py-2 px-2 capitalize font-medium ${leg.direction === 'buy' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                  {leg.direction}
                                </td>
                                <td className="py-2 px-2 text-right text-slate-300">${leg.strike}</td>
                                <td className="py-2 px-2 text-right text-slate-300">${leg.premium}</td>
                                <td className="py-2 px-2 text-right text-slate-300">{leg.quantity}</td>
                                <td className="py-2 px-2 text-right text-slate-300">{leg.iv}%</td>
                                <td className="py-2 px-2 text-right text-slate-300">{leg.dte}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add Position Form */}
      {showAddForm ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-5">
            New Position
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Symbol</label>
              <input
                type="text"
                value={newSymbol}
                onChange={(e) => setNewSymbol(e.target.value)}
                placeholder="AAPL"
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 uppercase"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Underlying Price</label>
              <input
                type="number"
                value={newSpot}
                onChange={(e) => setNewSpot(parseFloat(e.target.value) || 0)}
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div className="col-span-2 lg:col-span-1">
              <label className="block text-xs text-slate-400 mb-1.5">Notes (optional)</label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Earnings play, hedging, etc."
                className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="mb-5">
            <LegBuilder legs={newLegs} onChange={setNewLegs} spotPrice={newSpot} />
          </div>

          <div className="flex gap-3">
            <button
              onClick={addPosition}
              disabled={!newSymbol.trim() || newLegs.length === 0}
              className="px-6 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:text-slate-500 text-white text-sm font-medium transition-colors"
            >
              Save Position
            </button>
            <button
              onClick={() => {
                setShowAddForm(false);
                setNewLegs([]);
                setNewSymbol('');
                setNewNotes('');
              }}
              className="px-6 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 px-5 py-3 rounded-xl border border-dashed border-slate-600 text-sm text-slate-400 hover:text-blue-400 hover:border-blue-500/50 transition-colors w-full justify-center"
        >
          <Plus size={16} />
          Add New Position
        </button>
      )}

      {/* Empty State */}
      {positions.length === 0 && !showAddForm && (
        <div className="text-center py-16 text-slate-500">
          <p className="text-lg mb-2">No positions tracked yet</p>
          <p className="text-sm">Add your first position to start tracking portfolio Greeks and P/L.</p>
        </div>
      )}
    </div>
  );
}
