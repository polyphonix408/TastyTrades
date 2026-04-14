'use client';

import { usePositions, useBalance } from '@/lib/hooks/use-tastytrade';
import { useAuth } from '@/lib/auth-context';
import { Loader2, RefreshCw, Wifi } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

export default function BrokerPositions() {
  const { isConnected, selectedAccount } = useAuth();
  const { positions, isLoading, error, refetch } = usePositions();
  const { balance } = useBalance();

  if (!isConnected) {
    return (
      <div className="text-center py-16">
        <Wifi size={32} className="mx-auto mb-3 text-slate-600" />
        <p className="text-slate-400 mb-2">TastyTrade not connected</p>
        <p className="text-xs text-slate-600">
          Add your OAuth credentials to .env.local to sync positions
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 gap-2 text-slate-400">
        <Loader2 size={18} className="animate-spin" />
        Loading positions...
      </div>
    );
  }

  if (error) {
    return <div className="text-center py-8 text-red-400 text-sm">{error}</div>;
  }

  // Group positions by underlying symbol
  const grouped = positions.reduce<Record<string, typeof positions>>((acc, pos) => {
    const key = pos.underlyingSymbol || pos.symbol;
    if (!acc[key]) acc[key] = [];
    acc[key].push(pos);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      {/* Account summary */}
      {balance && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: 'Net Liq', value: formatCurrency(balance.netLiquidatingValue) },
            { label: 'Buying Power', value: formatCurrency(balance.equityBuyingPower) },
            { label: 'Cash Balance', value: formatCurrency(balance.cashBalance) },
            { label: 'Closed P/L', value: formatCurrency(balance.closedPl), color: balance.closedPl >= 0 },
          ].map((item) => (
            <div key={item.label} className="bg-slate-800/50 rounded-lg px-4 py-3">
              <div className="text-[11px] text-slate-500 uppercase tracking-wider">{item.label}</div>
              <div className={`text-lg font-semibold mt-0.5 ${
                item.color !== undefined ? (item.color ? 'text-emerald-400' : 'text-red-400') : 'text-white'
              }`}>
                {item.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Refresh button */}
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-medium text-slate-300">
          {positions.length} position{positions.length !== 1 ? 's' : ''} in {selectedAccount}
        </h3>
        <button onClick={refetch} className="p-1.5 rounded hover:bg-slate-800 text-slate-500 hover:text-slate-300 transition-colors">
          <RefreshCw size={14} />
        </button>
      </div>

      {positions.length === 0 && (
        <div className="text-center py-12 text-slate-500 text-sm">
          No open positions in this account
        </div>
      )}

      {/* Positions grouped by underlying */}
      {Object.entries(grouped).map(([underlying, posGroup]) => {
        const totalPnL = posGroup.reduce((sum, p) => {
          const cost = p.averageOpenPrice * Math.abs(p.quantity) * p.multiplier;
          const current = p.mark * Math.abs(p.quantity) * p.multiplier;
          return sum + (p.quantityDirection === 'Long' ? current - cost : cost - current);
        }, 0);

        return (
          <div key={underlying} className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 py-3 flex items-center justify-between bg-slate-800/30">
              <span className="font-semibold text-white">{underlying}</span>
              <span className={`text-sm font-medium ${totalPnL >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                {totalPnL >= 0 ? '+' : ''}{formatCurrency(totalPnL)}
              </span>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-slate-500 border-b border-slate-800/60">
                  <th className="text-left py-2 px-4">Symbol</th>
                  <th className="text-left py-2 px-2">Type</th>
                  <th className="text-right py-2 px-2">Qty</th>
                  <th className="text-right py-2 px-2">Avg Price</th>
                  <th className="text-right py-2 px-2">Mark</th>
                  <th className="text-right py-2 px-2">P/L</th>
                  <th className="text-right py-2 px-4">Expires</th>
                </tr>
              </thead>
              <tbody>
                {posGroup.map((p) => {
                  const cost = p.averageOpenPrice * Math.abs(p.quantity) * p.multiplier;
                  const current = p.mark * Math.abs(p.quantity) * p.multiplier;
                  const pnl = p.quantityDirection === 'Long' ? current - cost : cost - current;

                  return (
                    <tr key={p.symbol} className="border-b border-slate-800/30 hover:bg-slate-800/20">
                      <td className="py-2 px-4 font-mono text-slate-300">{p.symbol}</td>
                      <td className="py-2 px-2 text-slate-400">
                        {p.instrumentType === 'Equity Option'
                          ? `${p.optionType ?? ''} ${p.strikePrice ?? ''}`
                          : p.instrumentType}
                      </td>
                      <td className={`py-2 px-2 text-right font-medium ${
                        p.quantityDirection === 'Long' ? 'text-emerald-400' : 'text-red-400'
                      }`}>
                        {p.quantityDirection === 'Short' ? '-' : ''}{Math.abs(p.quantity)}
                      </td>
                      <td className="py-2 px-2 text-right text-slate-300">${p.averageOpenPrice.toFixed(2)}</td>
                      <td className="py-2 px-2 text-right text-slate-300">${p.mark.toFixed(2)}</td>
                      <td className={`py-2 px-2 text-right font-medium ${pnl >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {pnl >= 0 ? '+' : ''}{formatCurrency(pnl)}
                      </td>
                      <td className="py-2 px-4 text-right text-slate-500">
                        {p.expiresAt ? p.expiresAt.split('T')[0] : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
