'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  Calculator,
  Layers,
  Grid3X3,
  Activity,
  TrendingUp,
  Briefcase,
  LayoutDashboard,
  BookOpen,
} from 'lucide-react';
import AuthStatus from './AuthStatus';

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/pricing', label: 'Options Pricer', icon: Calculator },
  { href: '/strategies', label: 'Strategy Builder', icon: Layers },
  { href: '/scenarios', label: 'Scenario Analysis', icon: Grid3X3 },
  { href: '/simulator', label: 'Monte Carlo', icon: Activity },
  { href: '/volatility', label: 'Volatility Lab', icon: TrendingUp },
  { href: '/positions', label: 'Positions', icon: Briefcase },
  { href: '/journal', label: 'Trade Journal', icon: BookOpen },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-700/60 h-screen fixed left-0 top-0 flex flex-col z-50">
      {/* Brand */}
      <div className="px-6 py-5 border-b border-slate-700/60">
        <h1 className="text-xl font-bold tracking-tight text-white">
          Options<span className="text-blue-400">Lab</span>
        </h1>
        <p className="text-[11px] text-slate-500 mt-0.5 tracking-wide uppercase">
          Analysis Suite
        </p>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                isActive
                  ? 'bg-blue-500/15 text-blue-400'
                  : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <Icon size={18} strokeWidth={isActive ? 2.2 : 1.8} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* TastyTrade Connection */}
      <div className="border-t border-slate-700/60">
        <AuthStatus />
      </div>

      {/* Footer */}
      <div className="px-6 py-3 border-t border-slate-700/60">
        <p className="text-[10px] text-slate-600 uppercase tracking-wider">
          All calculations are theoretical
        </p>
      </div>
    </aside>
  );
}
