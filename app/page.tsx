'use client';

import Link from 'next/link';
import {
  Calculator,
  Layers,
  Grid3X3,
  Activity,
  TrendingUp,
  Briefcase,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { useBalance } from '@/lib/hooks/use-tastytrade';
import { formatCurrency } from '@/lib/utils';

const tools = [
  {
    href: '/pricing',
    title: 'Options Pricer',
    description:
      'Black-Scholes pricing with full Greeks. Solve for implied volatility. Visualise Greeks across a range of spot prices.',
    icon: Calculator,
    color: 'blue',
  },
  {
    href: '/strategies',
    title: 'Strategy Builder',
    description:
      'Build multi-leg strategies from templates or scratch. Live payoff diagrams at multiple DTE, Greeks profiles, and key metrics.',
    icon: Layers,
    color: 'purple',
  },
  {
    href: '/scenarios',
    title: 'Scenario Analysis',
    description:
      'P/L heatmaps across two dimensions — spot price vs DTE, spot vs IV. Stress-test your positions under any conditions.',
    icon: Grid3X3,
    color: 'cyan',
  },
  {
    href: '/simulator',
    title: 'Monte Carlo Simulator',
    description:
      'Simulate thousands of GBM price paths. View path distribution, P/L histogram, and key statistics for any strategy.',
    icon: Activity,
    color: 'amber',
  },
  {
    href: '/volatility',
    title: 'Volatility Lab',
    description:
      'Calculate IV Rank, IV Percentile, historical volatility at multiple windows, expected moves, and HV vs IV comparisons.',
    icon: TrendingUp,
    color: 'green',
  },
  {
    href: '/positions',
    title: 'Position Manager',
    description:
      'Track open positions with synced TastyTrade data or manual entry. View aggregate portfolio Greeks and live P/L.',
    icon: Briefcase,
    color: 'rose',
  },
  {
    href: '/journal',
    title: 'Trade Journal',
    description:
      'Log closed trades, track realized P/L, win rate, profit factor, and build your equity curve over time.',
    icon: BookOpen,
    color: 'indigo',
  },
];

const colorMap: Record<string, { bg: string; border: string; text: string; icon: string }> = {
  blue:   { bg: 'bg-blue-500/5',   border: 'border-blue-500/20',   text: 'text-blue-400',   icon: 'bg-blue-500/15' },
  purple: { bg: 'bg-purple-500/5', border: 'border-purple-500/20', text: 'text-purple-400', icon: 'bg-purple-500/15' },
  cyan:   { bg: 'bg-cyan-500/5',   border: 'border-cyan-500/20',   text: 'text-cyan-400',   icon: 'bg-cyan-500/15' },
  amber:  { bg: 'bg-amber-500/5',  border: 'border-amber-500/20',  text: 'text-amber-400',  icon: 'bg-amber-500/15' },
  green:  { bg: 'bg-green-500/5',  border: 'border-green-500/20',  text: 'text-green-400',  icon: 'bg-green-500/15' },
  rose:   { bg: 'bg-rose-500/5',   border: 'border-rose-500/20',   text: 'text-rose-400',   icon: 'bg-rose-500/15' },
  indigo: { bg: 'bg-indigo-500/5', border: 'border-indigo-500/20', text: 'text-indigo-400', icon: 'bg-indigo-500/15' },
};

export default function DashboardPage() {
  const { isConnected, userName } = useAuth();
  const { balance } = useBalance();

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white tracking-tight">
          Options<span className="text-blue-400">Lab</span>
        </h1>
        <p className="text-slate-400 mt-2 text-lg">
          Your comprehensive options analysis toolkit. Choose a tool to get started.
        </p>
      </div>

      {/* Account Summary (when connected) */}
      {isConnected && balance && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">
              TastyTrade Account
            </h2>
            <span className="text-xs text-emerald-400 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Connected as {userName}
            </span>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <div className="text-[11px] text-slate-500 uppercase">Net Liq</div>
              <div className="text-xl font-semibold text-white mt-0.5">
                {formatCurrency(balance.netLiquidatingValue)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 uppercase">Buying Power</div>
              <div className="text-xl font-semibold text-white mt-0.5">
                {formatCurrency(balance.equityBuyingPower)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 uppercase">Cash Balance</div>
              <div className="text-xl font-semibold text-white mt-0.5">
                {formatCurrency(balance.cashBalance)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 uppercase">Today's P/L</div>
              <div className={`text-xl font-semibold mt-0.5 ${
                balance.closedPl >= 0 ? 'text-emerald-400' : 'text-red-400'
              }`}>
                {balance.closedPl >= 0 ? '+' : ''}{formatCurrency(balance.closedPl)}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tool Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {tools.map((tool) => {
          const c = colorMap[tool.color];
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className={`group block p-6 rounded-xl border ${c.bg} ${c.border} hover:border-opacity-60 transition-all hover:scale-[1.01]`}
            >
              <div className={`w-10 h-10 rounded-lg ${c.icon} flex items-center justify-center mb-4`}>
                <Icon size={20} className={c.text} />
              </div>
              <h2 className={`text-lg font-semibold ${c.text} mb-2`}>
                {tool.title}
              </h2>
              <p className="text-sm text-slate-400 leading-relaxed">
                {tool.description}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Quick Reference */}
      <div className="mt-12 p-6 rounded-xl bg-slate-900/60 border border-slate-800">
        <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider mb-4">
          Quick Reference
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
          <div>
            <div className="text-slate-500 mb-1">Delta</div>
            <div className="text-slate-300">Price sensitivity per $1 move</div>
          </div>
          <div>
            <div className="text-slate-500 mb-1">Gamma</div>
            <div className="text-slate-300">Rate of delta change per $1</div>
          </div>
          <div>
            <div className="text-slate-500 mb-1">Theta</div>
            <div className="text-slate-300">Time decay per day</div>
          </div>
          <div>
            <div className="text-slate-500 mb-1">Vega</div>
            <div className="text-slate-300">Sensitivity to 1% IV change</div>
          </div>
        </div>
      </div>
    </div>
  );
}
