'use client';

import { OptionLeg, OptionType, Direction } from '@/lib/types';
import { generateId } from '@/lib/utils';
import { Trash2, Plus } from 'lucide-react';

interface LegBuilderProps {
  legs: OptionLeg[];
  onChange: (legs: OptionLeg[]) => void;
  spotPrice: number;
  defaultIV?: number;
  defaultDTE?: number;
}

export function createDefaultLeg(spotPrice: number, iv: number = 30, dte: number = 30): OptionLeg {
  return {
    id: generateId(),
    type: 'call',
    direction: 'buy',
    strike: Math.round(spotPrice),
    premium: 0,
    quantity: 1,
    iv,
    dte,
  };
}

export default function LegBuilder({
  legs,
  onChange,
  spotPrice,
  defaultIV = 30,
  defaultDTE = 30,
}: LegBuilderProps) {
  const updateLeg = (id: string, field: keyof OptionLeg, value: string | number) => {
    onChange(
      legs.map((leg) => (leg.id === id ? { ...leg, [field]: value } : leg)),
    );
  };

  const addLeg = () => {
    onChange([...legs, createDefaultLeg(spotPrice, defaultIV, defaultDTE)]);
  };

  const removeLeg = (id: string) => {
    onChange(legs.filter((leg) => leg.id !== id));
  };

  return (
    <div className="space-y-2">
      {/* Header */}
      <div className="grid grid-cols-[80px_80px_100px_100px_70px_80px_80px_36px] gap-2 text-[10px] uppercase tracking-wider text-slate-500 px-1">
        <div>Type</div>
        <div>Side</div>
        <div>Strike</div>
        <div>Premium</div>
        <div>Qty</div>
        <div>IV %</div>
        <div>DTE</div>
        <div />
      </div>

      {/* Legs */}
      {legs.map((leg) => (
        <div
          key={leg.id}
          className="grid grid-cols-[80px_80px_100px_100px_70px_80px_80px_36px] gap-2 items-center"
        >
          {/* Type */}
          <select
            value={leg.type}
            onChange={(e) => updateLeg(leg.id, 'type', e.target.value as OptionType)}
            className="bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          >
            <option value="call">Call</option>
            <option value="put">Put</option>
          </select>

          {/* Direction */}
          <select
            value={leg.direction}
            onChange={(e) => updateLeg(leg.id, 'direction', e.target.value as Direction)}
            className={`border rounded px-2 py-1.5 text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500 ${
              leg.direction === 'buy'
                ? 'bg-emerald-900/30 border-emerald-700/50 text-emerald-400'
                : 'bg-rose-900/30 border-rose-700/50 text-rose-400'
            }`}
          >
            <option value="buy">Buy</option>
            <option value="sell">Sell</option>
          </select>

          {/* Strike */}
          <input
            type="number"
            value={leg.strike}
            onChange={(e) => updateLeg(leg.id, 'strike', parseFloat(e.target.value) || 0)}
            className="bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            step="1"
          />

          {/* Premium */}
          <input
            type="number"
            value={leg.premium}
            onChange={(e) => updateLeg(leg.id, 'premium', parseFloat(e.target.value) || 0)}
            className="bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            step="0.01"
          />

          {/* Quantity */}
          <input
            type="number"
            value={leg.quantity}
            onChange={(e) => updateLeg(leg.id, 'quantity', parseInt(e.target.value) || 1)}
            className="bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            min="1"
          />

          {/* IV */}
          <input
            type="number"
            value={leg.iv}
            onChange={(e) => updateLeg(leg.id, 'iv', parseFloat(e.target.value) || 0)}
            className="bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            step="0.5"
          />

          {/* DTE */}
          <input
            type="number"
            value={leg.dte}
            onChange={(e) => updateLeg(leg.id, 'dte', parseInt(e.target.value) || 0)}
            className="bg-slate-800 border border-slate-600 rounded px-2 py-1.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            min="0"
          />

          {/* Delete */}
          <button
            onClick={() => removeLeg(leg.id)}
            className="p-1.5 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 transition-colors"
          >
            <Trash2 size={14} />
          </button>
        </div>
      ))}

      {/* Add Leg Button */}
      <button
        onClick={addLeg}
        className="flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-slate-600 text-sm text-slate-400 hover:text-blue-400 hover:border-blue-500/50 transition-colors w-full justify-center mt-2"
      >
        <Plus size={14} />
        Add Leg
      </button>
    </div>
  );
}
