'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { blackScholes, impliedVolatility } from '@/lib/options-math';
import { OptionType } from '@/lib/types';
import GreeksDisplay from '@/components/GreeksDisplay';
import GreeksChart from '@/components/GreeksChart';
import SymbolSearch from '@/components/SymbolSearch';
import OptionChainPicker from '@/components/OptionChainPicker';
import { useAuth } from '@/lib/auth-context';
import { useMarketMetrics, useQuote } from '@/lib/hooks/use-tastytrade';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { createDefaultLeg } from '@/components/LegBuilder';
import { ChevronDown, ChevronRight } from 'lucide-react';

export default function PricingPage() {
  const [spotPrice, setSpotPrice] = useState(100);
  const [strike, setStrike] = useState(100);
  const [dte, setDte] = useState(30);
  const [iv, setIv] = useState(30);
  const [rate, setRate] = useState(5);
  const [optionType, setOptionType] = useState<OptionType>('call');
  const [ticker, setTicker] = useState<string | null>(null);
  const [showChain, setShowChain] = useState(false);
  const { isConnected } = useAuth();
  const { metrics } = useMarketMetrics(ticker ? [ticker] : []);
  const { price: livePrice, name: tickerName } = useQuote(ticker);

  // IV Calculator state
  const [ivMarketPrice, setIvMarketPrice] = useState(5);

  const handleTickerSelect = useCallback((symbol: string) => {
    setTicker(symbol);
    setShowChain(true);
  }, []);

  const handleChainSelect = useCallback((opt: any) => {
    setStrike(opt.strike);
    setIv(parseFloat((opt.iv * 100).toFixed(1)));
    setDte(opt.dte);
    setOptionType(opt.type);
    setIvMarketPrice(parseFloat(opt.premium.toFixed(2)));
    setShowChain(false);
  }, []);

  // Auto-update spot price and IV when ticker changes
  useEffect(() => {
    if (livePrice && livePrice > 0) {
      setSpotPrice(parseFloat(livePrice.toFixed(2)));
      setStrike(parseFloat(livePrice.toFixed(0)));
    }
  }, [livePrice]);

  useEffect(() => {
    if (metrics.length > 0 && metrics[0].impliedVolatilityIndex > 0) {
      setIv(parseFloat((metrics[0].impliedVolatilityIndex * 100).toFixed(1)));
    }
  }, [metrics]);

  const result = useMemo(
    () => blackScholes(spotPrice, strike, dte / 365, rate / 100, iv / 100, optionType),
    [spotPrice, strike, dte, iv, rate, optionType],
  );

  const calculatedIV = useMemo(
    () => impliedVolatility(ivMarketPrice, spotPrice, strike, dte / 365, rate / 100, optionType),
    [ivMarketPrice, spotPrice, strike, dte, rate, optionType],
  );

  // Build a single-leg for the Greeks chart
  const singleLeg = useMemo(
    () => [
      {
        ...createDefaultLeg(spotPrice, iv, dte),
        type: optionType,
        direction: 'buy' as const,
        strike,
        premium: result.price,
        iv,
        dte,
        quantity: 1,
      },
    ],
    [spotPrice, strike, iv, dte, optionType, result.price],
  );

  return (
    <div>
      <h1 className="text-2xl font-bold text-white mb-1">Options Pricer</h1>
      <p className="text-slate-400 text-sm mb-8">
        Black-Scholes pricing with full Greeks and implied volatility solver.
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
                <p className="text-xs text-slate-400">Click any option to load its strike, IV, DTE, and premium</p>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Input Panel */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-5">
            Parameters
          </h2>

          {/* Option Type Toggle */}
          <div className="flex gap-2 mb-5">
            {(['call', 'put'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setOptionType(t)}
                className={`flex-1 py-2 rounded-lg text-sm font-semibold capitalize transition-all ${
                  optionType === t
                    ? t === 'call'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <Field label="Spot Price" value={spotPrice} onChange={setSpotPrice} prefix="$" step={1} />
            <Field label="Strike Price" value={strike} onChange={setStrike} prefix="$" step={1} />
            <Field label="Days to Expiry" value={dte} onChange={setDte} suffix="days" step={1} min={0} />
            <Field label="Implied Volatility" value={iv} onChange={setIv} suffix="%" step={0.5} min={0.1} />
            <Field label="Risk-Free Rate" value={rate} onChange={setRate} suffix="%" step={0.25} />
          </div>
        </div>

        {/* Results Panel */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-5">
            Results
          </h2>
          <GreeksDisplay greeks={result} showPrice={true} />

          {/* Additional metrics */}
          <div className="mt-5 pt-5 border-t border-slate-800 grid grid-cols-2 gap-4">
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Intrinsic</div>
              <div className="text-sm font-semibold text-slate-200">
                {formatCurrency(
                  optionType === 'call'
                    ? Math.max(spotPrice - strike, 0)
                    : Math.max(strike - spotPrice, 0),
                )}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Extrinsic</div>
              <div className="text-sm font-semibold text-slate-200">
                {formatCurrency(
                  result.price -
                    (optionType === 'call'
                      ? Math.max(spotPrice - strike, 0)
                      : Math.max(strike - spotPrice, 0)),
                )}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Leverage Ratio</div>
              <div className="text-sm font-semibold text-slate-200">
                {result.price > 0
                  ? formatNumber((spotPrice * Math.abs(result.delta)) / result.price, 1) + 'x'
                  : 'N/A'}
              </div>
            </div>
            <div className="bg-slate-800/50 rounded-lg p-3">
              <div className="text-[10px] uppercase text-slate-500 mb-1">Break-Even</div>
              <div className="text-sm font-semibold text-slate-200">
                {formatCurrency(
                  optionType === 'call'
                    ? strike + result.price
                    : strike - result.price,
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Greeks Profile Chart */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6 mb-6">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Greeks Across Spot Price
        </h2>
        <GreeksChart legs={singleLeg} spotPrice={spotPrice} riskFreeRate={rate / 100} />
      </div>

      {/* IV Calculator */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-6">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-5">
          Implied Volatility Calculator
        </h2>
        <p className="text-xs text-slate-500 mb-4">
          Enter the market price of the option to solve for IV. Uses the spot, strike, DTE, and rate from above.
        </p>
        <div className="flex items-end gap-6">
          <div className="flex-1 max-w-xs">
            <Field
              label="Market Price"
              value={ivMarketPrice}
              onChange={setIvMarketPrice}
              prefix="$"
              step={0.1}
              min={0.01}
            />
          </div>
          <div className="pb-1">
            <div className="text-[10px] uppercase text-slate-500 mb-1">Implied Volatility</div>
            <div className="text-2xl font-bold text-amber-400">
              {calculatedIV !== null ? `${(calculatedIV * 100).toFixed(2)}%` : 'N/A'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Reusable Input Field
// ============================================================

function Field({
  label,
  value,
  onChange,
  prefix,
  suffix,
  step = 1,
  min,
  max,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  step?: number;
  min?: number;
  max?: number;
}) {
  return (
    <div>
      <label className="block text-xs text-slate-400 mb-1.5">{label}</label>
      <div className="relative">
        {prefix && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">
            {prefix}
          </span>
        )}
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          className={`w-full bg-slate-800 border border-slate-700 rounded-lg py-2 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-blue-500 ${
            prefix ? 'pl-7 pr-3' : 'px-3'
          } ${suffix ? 'pr-12' : ''}`}
          step={step}
          min={min}
          max={max}
        />
        {suffix && (
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 text-sm">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}
