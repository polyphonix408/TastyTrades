'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { OptionLeg } from '@/lib/types';
import {
  strategyPayoffAtExpiry,
  strategyGreeks,
  findBreakevens,
  estimatePOP,
  blackScholes,
} from '@/lib/options-math';
import { STRATEGY_TEMPLATES, buildLegsFromTemplate, CATEGORY_COLORS, CATEGORY_LABELS } from '@/lib/strategies';
import LegBuilder, { createDefaultLeg } from '@/components/LegBuilder';
import PayoffChart from '@/components/PayoffChart';
import GreeksChart from '@/components/GreeksChart';
import GreeksDisplay from '@/components/GreeksDisplay';
import SymbolSearch from '@/components/SymbolSearch';
import OptionChainPicker from '@/components/OptionChainPicker';
import { useAuth } from '@/lib/auth-context';
import { useMarketMetrics, useQuote } from '@/lib/hooks/use-tastytrade';
import { formatCurrency, linspace, generateId } from '@/lib/utils';
import { ChevronRight } from 'lucide-react';

export default function StrategyPage() {
  const [spotPrice, setSpotPrice] = useState(100);
  const [baseIV, setBaseIV] = useState(30);
  const [baseDTE, setBaseDTE] = useState(30);
  const [rate, setRate] = useState(5);
  const [legs, setLegs] = useState<OptionLeg[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [activeTab, setActiveTab] = useState<'payoff' | 'greeks'>('payoff');
  const [ticker, setTicker] = useState<string | null>(null);
  const [showChain, setShowChain] = useState(false);
  const { isConnected } = useAuth();
  const { metrics } = useMarketMetrics(ticker ? [ticker] : []);
  const { price: livePrice, name: tickerName } = useQuote(ticker);

  const handleTickerSelect = useCallback((symbol: string) => {
    setTicker(symbol);
    setShowChain(true);
  }, []);

  const handleChainSelect = useCallback((opt: any) => {
    const leg: OptionLeg = {
      id: generateId(),
      type: opt.type,
      direction: opt.direction,
      strike: opt.strike,
      premium: parseFloat(opt.premium.toFixed(2)),
      quantity: 1,
      iv: parseFloat((opt.iv * 100).toFixed(1)),
      dte: opt.dte,
    };
    setLegs((prev) => [...prev, leg]);
    setSelectedTemplate('');
  }, []);

  // Auto-update spot price and IV when ticker changes
  useEffect(() => {
    if (livePrice && livePrice > 0) {
      setSpotPrice(parseFloat(livePrice.toFixed(2)));
    }
  }, [livePrice]);

  useEffect(() => {
    if (metrics.length > 0 && metrics[0].impliedVolatilityIndex > 0) {
      setBaseIV(parseFloat((metrics[0].impliedVolatilityIndex * 100).toFixed(1)));
    }
  }, [metrics]);

  const applyTemplate = useCallback(
    (name: string) => {
      setSelectedTemplate(name);
      const template = STRATEGY_TEMPLATES.find((t) => t.name === name);
      if (!template) return;
      const newLegs = buildLegsFromTemplate(template, spotPrice, baseDTE, baseIV, rate / 100);
      setLegs(newLegs);
    },
    [spotPrice, baseDTE, baseIV, rate],
  );

  const recalcPremiums = useCallback(() => {
    setLegs((prev) =>
      prev.map((leg) => {
        const T = leg.dte / 365;
        const bs = blackScholes(spotPrice, leg.strike, T, rate / 100, leg.iv / 100, leg.type);
        return { ...leg, premium: Math.round(bs.price * 100) / 100 };
      }),
    );
  }, [spotPrice, rate]);

  // === Derived calculations ===
  const greeks = useMemo(() => {
    if (legs.length === 0) return null;
    return strategyGreeks(legs, spotPrice, rate / 100);
  }, [legs, spotPrice, rate]);

  const breakevens = useMemo(() => {
    if (legs.length === 0) return [];
    return findBreakevens(legs, spotPrice);
  }, [legs, spotPrice]);

  const { maxProfit, maxLoss } = useMemo(() => {
    if (legs.length === 0) return { maxProfit: 0, maxLoss: 0 };
    const prices = linspace(spotPrice * 0.01, spotPrice * 3, 2000);
    let maxP = -Infinity;
    let maxL = Infinity;
    for (const p of prices) {
      const pnl = strategyPayoffAtExpiry(legs, p);
      if (pnl > maxP) maxP = pnl;
      if (pnl < maxL) maxL = pnl;
    }
    return { maxProfit: maxP, maxLoss: maxL };
  }, [legs, spotPrice]);

  const pop = useMemo(() => {
    if (legs.length === 0) return 0;
    const avgIV = legs.reduce((s, l) => s + l.iv, 0) / legs.length;
    const maxDTE = Math.max(...legs.map((l) => l.dte));
    return estimatePOP(legs, spotPrice, maxDTE, rate / 100, avgIV);
  }, [legs, spotPrice, rate]);

  const netDebit = useMemo(() => {
    return legs.reduce((sum, leg) => {
      const mult = leg.direction === 'buy' ? -1 : 1;
      return sum + mult * leg.premium * leg.quantity * 100;
    }, 0);
  }, [legs]);

  const categories = ['bullish', 'bearish', 'neutral', 'volatile'] as const;

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Strategy Builder</h1>
      <p className="text-slate-400 text-sm mb-8">
        Build multi-leg options strategies. Choose a template or build from scratch.
      </p>

      {/* Ticker Search */}
      {isConnected && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 mb-6">
          <div className="flex items-center gap-4">
            <div className="flex-1 max-w-sm">
              <label className="block text-xs text-slate-400 mb-1.5">Load from real ticker</label>
              <SymbolSearch onSelect={handleTickerSelect} placeholder="Search ticker (e.g. AAPL, SPY)..." />
            </div>
            {ticker && (
              <div className="pt-5">
                <span className="text-sm font-semibold text-blue-400">{ticker}</span>
                {livePrice && <span className="text-sm text-white ml-2">${livePrice.toFixed(2)}</span>}
                {metrics.length > 0 && metrics[0].impliedVolatilityIndex > 0 && (
                  <span className="text-xs text-slate-500 ml-2">
                    IV: {(metrics[0].impliedVolatilityIndex * 100).toFixed(1)}%
                  </span>
                )}
                {tickerName && <div className="text-[10px] text-slate-600 mt-0.5">{tickerName}</div>}
              </div>
            )}
          </div>
          {showChain && ticker && (
            <div className="mt-4 pt-4 border-t border-slate-700/50">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-slate-400">Click options to add them as legs to your strategy</p>
                <button onClick={() => setShowChain(false)} className="text-xs text-slate-500 hover:text-slate-300">Hide chain</button>
              </div>
              <OptionChainPicker symbol={ticker} onSelectOption={handleChainSelect} spotPrice={spotPrice} />
            </div>
          )}
          {ticker && !showChain && (
            <button onClick={() => setShowChain(true)} className="mt-2 text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1">
              <ChevronRight size={12} /> Show option chain
            </button>
          )}
        </div>
      )}

      {/* Top Controls */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Spot Price</label>
          <input
            type="number"
            value={spotPrice}
            onChange={(e) => setSpotPrice(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Base IV %</label>
          <input
            type="number"
            value={baseIV}
            onChange={(e) => setBaseIV(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            step={0.5}
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">DTE</label>
          <input
            type="number"
            value={baseDTE}
            onChange={(e) => setBaseDTE(parseInt(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-400 mb-1.5">Rate %</label>
          <input
            type="number"
            value={rate}
            onChange={(e) => setRate(parseFloat(e.target.value) || 0)}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg py-2 px-3 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            step={0.25}
          />
        </div>
      </div>

      {/* Strategy Templates */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Strategy Templates
        </h2>
        {categories.map((cat) => (
          <div key={cat} className="mb-4 last:mb-0">
            <div
              className="text-xs font-semibold uppercase tracking-wider mb-2"
              style={{ color: CATEGORY_COLORS[cat] }}
            >
              {CATEGORY_LABELS[cat]}
            </div>
            <div className="flex flex-wrap gap-2">
              {STRATEGY_TEMPLATES.filter((t) => t.category === cat).map((t) => (
                <button
                  key={t.name}
                  onClick={() => applyTemplate(t.name)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                    selectedTemplate === t.name
                      ? 'border-blue-500/50 bg-blue-500/15 text-blue-400'
                      : 'border-slate-700 bg-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                  }`}
                  title={t.description}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Leg Builder */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
            Option Legs
          </h2>
          <button
            onClick={recalcPremiums}
            className="text-xs text-blue-400 hover:text-blue-300 transition-colors"
          >
            Recalculate Premiums
          </button>
        </div>
        <LegBuilder
          legs={legs}
          onChange={setLegs}
          spotPrice={spotPrice}
          defaultIV={baseIV}
          defaultDTE={baseDTE}
        />
      </div>

      {/* Results */}
      {legs.length > 0 && (
        <>
          {/* Metrics Summary */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
            <MetricCard
              label="Max Profit"
              value={maxProfit > 1e8 ? 'Unlimited' : formatCurrency(maxProfit)}
              color={maxProfit > 0 ? '#22c55e' : '#ef4444'}
            />
            <MetricCard
              label="Max Loss"
              value={maxLoss < -1e8 ? 'Unlimited' : formatCurrency(maxLoss)}
              color={maxLoss < 0 ? '#ef4444' : '#22c55e'}
            />
            <MetricCard
              label="Net Debit/Credit"
              value={formatCurrency(netDebit)}
              color={netDebit >= 0 ? '#22c55e' : '#ef4444'}
            />
            <MetricCard
              label="Prob. of Profit"
              value={`${(pop * 100).toFixed(1)}%`}
              color={pop > 0.5 ? '#22c55e' : '#f59e0b'}
            />
            <MetricCard
              label="Breakeven(s)"
              value={breakevens.length > 0 ? breakevens.map((b) => `$${b.toFixed(1)}`).join(', ') : 'None'}
              color="#3b82f6"
            />
            <MetricCard
              label="Risk/Reward"
              value={
                maxLoss !== 0 && Math.abs(maxLoss) < 1e8 && maxProfit < 1e8
                  ? `1:${Math.abs(maxProfit / maxLoss).toFixed(2)}`
                  : 'N/A'
              }
              color="#a855f7"
            />
          </div>

          {/* Chart Tabs */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
            <div className="flex gap-2 mb-5">
              {(['payoff', 'greeks'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all ${
                    activeTab === tab
                      ? 'bg-blue-500/15 text-blue-400 border border-blue-500/30'
                      : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {tab === 'payoff' ? 'Payoff Diagram' : 'Greeks Profile'}
                </button>
              ))}
            </div>

            {activeTab === 'payoff' ? (
              <PayoffChart legs={legs} spotPrice={spotPrice} riskFreeRate={rate / 100} showDTELines />
            ) : (
              <GreeksChart legs={legs} spotPrice={spotPrice} riskFreeRate={rate / 100} />
            )}
          </div>

          {/* Net Greeks */}
          {greeks && (
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
              <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
                Net Position Greeks
              </h2>
              <GreeksDisplay greeks={greeks} compact />
            </div>
          )}
        </>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
      <div className="text-[10px] uppercase text-slate-500 tracking-wider mb-1">{label}</div>
      <div className="text-sm font-bold truncate" style={{ color }}>
        {value}
      </div>
    </div>
  );
}
