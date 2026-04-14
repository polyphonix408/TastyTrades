'use client';

import { useState, useMemo, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useOptionChain } from '@/lib/hooks/use-tastytrade';
import { blackScholes } from '@/lib/options-math';
import type { OptionType, Direction } from '@/lib/types';

interface SelectedOption {
  symbol: string;
  type: OptionType;
  direction: Direction;
  strike: number;
  premium: number;
  iv: number;
  dte: number;
  expiration: string;
  delta: number;
}

interface OptionChainPickerProps {
  symbol: string | null;
  onSelectOption: (opt: SelectedOption) => void;
  spotPrice?: number;
}

export default function OptionChainPicker({ symbol, onSelectOption, spotPrice: externalSpot }: OptionChainPickerProps) {
  const { chain, isLoading, error } = useOptionChain(symbol);
  // Default to first expiration that has IV data (skip 0 DTE)
  const defaultExpIdx = useMemo(() => {
    for (let i = 0; i < chain.length; i++) {
      const hasIV = chain[i].strikes.some((s) => (s.call?.iv || s.put?.iv || 0) > 0);
      if (hasIV && chain[i].daysToExpiration > 0) return i;
    }
    return 0;
  }, [chain]);
  const [selectedExpIdx, setSelectedExpIdx] = useState(0);
  // Reset to best default when chain changes
  useEffect(() => { setSelectedExpIdx(defaultExpIdx); }, [defaultExpIdx]);
  const [buyOrSell, setBuyOrSell] = useState<Direction>('buy');
  const [spotInput, setSpotInput] = useState<number | null>(null);

  const spotPrice = externalSpot ?? spotInput ?? 0;
  const selectedExpiration = chain[selectedExpIdx] ?? null;

  // Compute theoretical prices + Greeks via Black-Scholes
  const enrichedStrikes = useMemo(() => {
    if (!selectedExpiration || spotPrice <= 0) return [];
    const T = Math.max(selectedExpiration.daysToExpiration, 1) / 365;
    const rate = 0.05;

    return selectedExpiration.strikes.map((s) => {
      const iv = s.call?.iv || s.put?.iv || 0;
      const callBS = iv > 0 ? blackScholes(spotPrice, s.strikePrice, T, rate, iv, 'call') : null;
      const putBS = iv > 0 ? blackScholes(spotPrice, s.strikePrice, T, rate, iv, 'put') : null;

      return {
        strikePrice: s.strikePrice,
        call: s.call ? {
          ...s.call,
          bid: callBS ? callBS.price * 0.97 : 0,
          ask: callBS ? callBS.price * 1.03 : 0,
          mid: callBS ? callBS.price : 0,
          delta: callBS ? callBS.delta : 0,
          gamma: callBS ? callBS.gamma : 0,
          theta: callBS ? callBS.theta : 0,
          vega: callBS ? callBS.vega : 0,
        } : undefined,
        put: s.put ? {
          ...s.put,
          bid: putBS ? putBS.price * 0.97 : 0,
          ask: putBS ? putBS.price * 1.03 : 0,
          mid: putBS ? putBS.price : 0,
          delta: putBS ? putBS.delta : 0,
          gamma: putBS ? putBS.gamma : 0,
          theta: putBS ? putBS.theta : 0,
          vega: putBS ? putBS.vega : 0,
        } : undefined,
        iv,
      };
    }).filter((s) => s.call || s.put);
  }, [selectedExpiration, spotPrice]);

  if (!symbol) {
    return (
      <div className="text-center py-12 text-slate-500 text-sm">
        Search for a ticker above to view the option chain
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 gap-2 text-slate-400">
        <Loader2 size={18} className="animate-spin" />
        Loading chain for {symbol}...
      </div>
    );
  }

  if (error) {
    return <div className="text-center py-8 text-red-400 text-sm">{error}</div>;
  }

  if (chain.length === 0) {
    return <div className="text-center py-8 text-slate-500 text-sm">No options data available for {symbol}</div>;
  }

  const handleClick = (strike: typeof enrichedStrikes[0], type: OptionType) => {
    if (!selectedExpiration) return;
    const entry = type === 'call' ? strike.call : strike.put;
    if (!entry) return;

    onSelectOption({
      symbol: entry.symbol,
      type,
      direction: buyOrSell,
      strike: strike.strikePrice,
      premium: entry.mid,
      iv: strike.iv,
      dte: selectedExpiration.daysToExpiration,
      expiration: selectedExpiration.expirationDate,
      delta: entry.delta,
    });
  };

  const fmtPrice = (n: number) => n > 0.005 ? n.toFixed(2) : '—';
  const fmtDelta = (n: number) => n !== 0 ? n.toFixed(3) : '—';
  const fmtIV = (n: number) => n > 0 ? (n * 100).toFixed(1) + '%' : '—';

  return (
    <div className="space-y-3">
      {/* Spot price input (if not externally provided) */}
      {!externalSpot && (
        <div className="flex items-center gap-3">
          <label className="text-xs text-slate-400">Spot Price (required for theoretical values):</label>
          <input
            type="number"
            value={spotInput ?? ''}
            onChange={(e) => setSpotInput(parseFloat(e.target.value) || null)}
            placeholder="e.g. 150.00"
            className="w-32 bg-slate-800 border border-slate-700 rounded py-1.5 px-2 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
      )}

      {/* Expiration tabs + Buy/Sell toggle */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-1 overflow-x-auto pb-1 flex-1">
          {chain.map((exp, i) => (
            <button
              key={exp.expirationDate}
              onClick={() => setSelectedExpIdx(i)}
              className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap transition-colors ${
                i === selectedExpIdx
                  ? 'bg-blue-500/20 text-blue-400 border border-blue-500/40'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 hover:bg-slate-700/60'
              }`}
            >
              {exp.expirationDate} <span className="text-slate-500">({exp.daysToExpiration}d)</span>
            </button>
          ))}
        </div>
        <div className="flex border border-slate-700 rounded overflow-hidden shrink-0">
          <button
            onClick={() => setBuyOrSell('buy')}
            className={`px-3 py-1.5 text-xs font-medium ${
              buyOrSell === 'buy' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
            }`}
          >
            Buy
          </button>
          <button
            onClick={() => setBuyOrSell('sell')}
            className={`px-3 py-1.5 text-xs font-medium ${
              buyOrSell === 'sell' ? 'bg-red-500/20 text-red-400' : 'bg-slate-800 text-slate-500'
            }`}
          >
            Sell
          </button>
        </div>
      </div>

      {spotPrice <= 0 && (
        <div className="text-center py-6 text-amber-400/80 text-xs">
          Enter the current spot price to see theoretical option values
        </div>
      )}

      {/* Chain table */}
      {enrichedStrikes.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-700/60">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-800/60">
                <th colSpan={4} className="text-center py-2 text-emerald-400 font-semibold border-b border-r border-slate-700/60">
                  CALLS
                </th>
                <th className="py-2 text-slate-300 font-semibold border-b border-slate-700/60 px-3">
                  Strike
                </th>
                <th colSpan={4} className="text-center py-2 text-red-400 font-semibold border-b border-l border-slate-700/60">
                  PUTS
                </th>
              </tr>
              <tr className="bg-slate-800/40 text-slate-500">
                <th className="py-1.5 px-2 text-right font-normal">Bid</th>
                <th className="py-1.5 px-2 text-right font-normal">Ask</th>
                <th className="py-1.5 px-2 text-right font-normal">Delta</th>
                <th className="py-1.5 px-2 text-right font-normal border-r border-slate-700/60">IV</th>
                <th className="py-1.5 px-3 text-center font-normal"></th>
                <th className="py-1.5 px-2 text-right font-normal border-l border-slate-700/60">Bid</th>
                <th className="py-1.5 px-2 text-right font-normal">Ask</th>
                <th className="py-1.5 px-2 text-right font-normal">Delta</th>
                <th className="py-1.5 px-2 text-right font-normal">IV</th>
              </tr>
            </thead>
            <tbody>
              {enrichedStrikes.map((s) => (
                <tr key={s.strikePrice} className="border-b border-slate-800/40 hover:bg-slate-800/30">
                  {/* Call side */}
                  {s.call ? (
                    <td colSpan={4} className="border-r border-slate-700/60">
                      <button
                        onClick={() => handleClick(s, 'call')}
                        className="w-full flex items-center hover:bg-emerald-500/10 px-0 py-1.5 transition-colors"
                      >
                        <span className="px-2 text-right flex-1 text-slate-300">{fmtPrice(s.call.bid)}</span>
                        <span className="px-2 text-right flex-1 text-slate-300">{fmtPrice(s.call.ask)}</span>
                        <span className="px-2 text-right flex-1 text-slate-400">{fmtDelta(s.call.delta)}</span>
                        <span className="px-2 text-right flex-1 text-slate-400">{fmtIV(s.iv)}</span>
                      </button>
                    </td>
                  ) : (
                    <td colSpan={4} className="text-center text-slate-600 border-r border-slate-700/60">—</td>
                  )}

                  {/* Strike */}
                  <td className="text-center font-mono font-semibold text-slate-200 px-3 py-1.5">
                    {s.strikePrice.toFixed(s.strikePrice % 1 === 0 ? 0 : 2)}
                  </td>

                  {/* Put side */}
                  {s.put ? (
                    <td colSpan={4} className="border-l border-slate-700/60">
                      <button
                        onClick={() => handleClick(s, 'put')}
                        className="w-full flex items-center hover:bg-red-500/10 px-0 py-1.5 transition-colors"
                      >
                        <span className="px-2 text-right flex-1 text-slate-300">{fmtPrice(s.put.bid)}</span>
                        <span className="px-2 text-right flex-1 text-slate-300">{fmtPrice(s.put.ask)}</span>
                        <span className="px-2 text-right flex-1 text-slate-400">{fmtDelta(s.put.delta)}</span>
                        <span className="px-2 text-right flex-1 text-slate-400">{fmtIV(s.iv)}</span>
                      </button>
                    </td>
                  ) : (
                    <td colSpan={4} className="text-center text-slate-600 border-l border-slate-700/60">—</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-3 py-1.5 bg-slate-800/30 text-[10px] text-slate-600">
            Prices are theoretical (Black-Scholes). IV sourced from TastyTrade market metrics.
          </div>
        </div>
      )}
    </div>
  );
}
