'use client';

import { useAuth } from '@/lib/auth-context';
import { Wifi, WifiOff, Loader2, ChevronDown } from 'lucide-react';

export default function AuthStatus() {
  const { isConnected, isLoading, error, userName, accounts, selectedAccount, selectAccount } = useAuth();

  if (isLoading) {
    return (
      <div className="px-4 py-3 flex items-center gap-2 text-slate-500 text-xs">
        <Loader2 size={14} className="animate-spin" />
        Connecting...
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="px-4 py-3 space-y-1">
        <div className="flex items-center gap-2 text-slate-500 text-xs">
          <WifiOff size={14} />
          <span>TastyTrade</span>
        </div>
        <p className="text-[10px] text-slate-600 leading-tight">
          {error?.includes('not configured')
            ? 'Add credentials to .env.local'
            : 'Disconnected'}
        </p>
      </div>
    );
  }

  return (
    <div className="px-4 py-3 space-y-2">
      <div className="flex items-center gap-2 text-emerald-400 text-xs">
        <Wifi size={14} />
        <span className="truncate">{userName}</span>
      </div>
      {accounts.length > 1 && (
        <div className="relative">
          <select
            value={selectedAccount ?? ''}
            onChange={(e) => selectAccount(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded text-[11px] text-slate-300 px-2 py-1 appearance-none cursor-pointer"
          >
            {accounts.map((a) => (
              <option key={a.accountNumber} value={a.accountNumber}>
                {a.nickname || a.accountNumber}
              </option>
            ))}
          </select>
          <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
        </div>
      )}
      {accounts.length === 1 && (
        <p className="text-[10px] text-slate-500 truncate">
          {accounts[0].nickname || accounts[0].accountNumber}
        </p>
      )}
    </div>
  );
}
