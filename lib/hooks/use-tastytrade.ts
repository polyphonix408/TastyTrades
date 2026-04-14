'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../auth-context';
import type {
  OptionChainExpiration,
  BrokerPosition,
  AccountBalance,
  SymbolSearchResult,
  MarketMetric,
} from '../types';

// --- useQuote (free, no auth required — uses Yahoo Finance) ---
export function useQuote(symbol: string | null) {
  const [price, setPrice] = useState<number | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!symbol) { setPrice(null); setName(null); return; }
    let cancelled = false;
    setIsLoading(true);

    fetch(`/api/quote/${encodeURIComponent(symbol)}`)
      .then(async (res) => {
        if (cancelled || !res.ok) return;
        const json = await res.json();
        setPrice(json.data?.price ?? null);
        setName(json.data?.name ?? null);
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setIsLoading(false); });

    return () => { cancelled = true; };
  }, [symbol]);

  return { price, name, isLoading };
}

// --- useSymbolSearch ---
export function useSymbolSearch(query: string) {
  const [results, setResults] = useState<SymbolSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { isConnected } = useAuth();

  useEffect(() => {
    if (!query || query.length < 1 || !isConnected) {
      setResults([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const res = await fetch(`/api/tastytrade/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const json = await res.json();
          setResults(json.data ?? []);
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, isConnected]);

  return { results, isLoading };
}

// --- useOptionChain ---
export function useOptionChain(symbol: string | null) {
  const [chain, setChain] = useState<OptionChainExpiration[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isConnected } = useAuth();

  useEffect(() => {
    if (!symbol || !isConnected) {
      setChain([]);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setError(null);

    fetch(`/api/tastytrade/chain/${encodeURIComponent(symbol)}`)
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) throw new Error(`Failed to load chain (${res.status})`);
        const json = await res.json();
        setChain(json.data ?? []);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [symbol, isConnected]);

  return { chain, isLoading, error };
}

// --- useMarketMetrics ---
export function useMarketMetrics(symbols: string[]) {
  const [metrics, setMetrics] = useState<MarketMetric[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const { isConnected } = useAuth();

  useEffect(() => {
    if (!symbols.length || !isConnected) {
      setMetrics([]);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    fetch(`/api/tastytrade/quotes?symbols=${symbols.join(',')}`)
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          const json = await res.json();
          setMetrics(json.data ?? []);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [symbols.join(','), isConnected]);

  return { metrics, isLoading };
}

// --- usePositions ---
export function usePositions() {
  const [positions, setPositions] = useState<BrokerPosition[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isConnected, selectedAccount } = useAuth();

  const refetch = useCallback(async () => {
    if (!selectedAccount || !isConnected) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tastytrade/positions/${selectedAccount}`);
      if (!res.ok) throw new Error(`Failed (${res.status})`);
      const json = await res.json();
      setPositions(json.data ?? []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [selectedAccount, isConnected]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { positions, isLoading, error, refetch };
}

// --- useBalance ---
export function useBalance() {
  const [balance, setBalance] = useState<AccountBalance | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { isConnected, selectedAccount } = useAuth();

  useEffect(() => {
    if (!selectedAccount || !isConnected) return;
    let cancelled = false;
    setIsLoading(true);

    fetch(`/api/tastytrade/balances/${selectedAccount}`)
      .then(async (res) => {
        if (cancelled) return;
        if (res.ok) {
          const json = await res.json();
          setBalance(json.data ?? null);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => { cancelled = true; };
  }, [selectedAccount, isConnected]);

  return { balance, isLoading };
}
