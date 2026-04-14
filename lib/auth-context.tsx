'use client';

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import type { TastyTradeAccount } from './types';

interface AuthState {
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
  userName: string | null;
  accounts: TastyTradeAccount[];
  selectedAccount: string | null;
  selectAccount: (accountNumber: string) => void;
  refresh: () => void;
}

const AuthContext = createContext<AuthState>({
  isConnected: false,
  isLoading: true,
  error: null,
  userName: null,
  accounts: [],
  selectedAccount: null,
  selectAccount: () => {},
  refresh: () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<TastyTradeAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string | null>(null);

  const checkAuth = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/tastytrade/auth/me');
      if (res.ok) {
        const data = await res.json();
        setIsConnected(true);
        setUserName(data.user.name);
        setAccounts(data.accounts);
        if (data.accounts.length > 0 && !selectedAccount) {
          setSelectedAccount(data.accounts[0].accountNumber);
        }
        setError(null);
      } else if (res.status === 503) {
        setIsConnected(false);
        setError('TastyTrade credentials not configured');
      } else {
        setIsConnected(false);
        setError('Connection failed');
      }
    } catch {
      setIsConnected(false);
      setError('Unable to reach server');
    } finally {
      setIsLoading(false);
    }
  }, [selectedAccount]);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  return (
    <AuthContext.Provider
      value={{
        isConnected,
        isLoading,
        error,
        userName,
        accounts,
        selectedAccount,
        selectAccount: setSelectedAccount,
        refresh: checkAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
