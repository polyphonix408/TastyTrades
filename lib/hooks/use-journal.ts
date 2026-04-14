'use client';

import { useMemo, useCallback } from 'react';
import { useLocalStorage, generateId } from '../utils';
import type { JournalEntry, JournalStats } from '../types';

export function useJournal() {
  const [entries, setEntries] = useLocalStorage<JournalEntry[]>('optionslab-journal', []);

  const addEntry = useCallback((entry: Omit<JournalEntry, 'id'>) => {
    setEntries((prev) => [...prev, { ...entry, id: generateId() }]);
  }, [setEntries]);

  const updateEntry = useCallback((id: string, partial: Partial<JournalEntry>) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...partial } : e)));
  }, [setEntries]);

  const deleteEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }, [setEntries]);

  const stats = useMemo((): JournalStats => {
    if (entries.length === 0) {
      return {
        totalTrades: 0,
        winningTrades: 0,
        losingTrades: 0,
        winRate: 0,
        totalPnL: 0,
        averageWin: 0,
        averageLoss: 0,
        profitFactor: 0,
        largestWin: 0,
        largestLoss: 0,
        averageHoldingDays: 0,
        equityCurve: [],
      };
    }

    const wins = entries.filter((e) => e.realizedPnL > 0);
    const losses = entries.filter((e) => e.realizedPnL <= 0);

    const totalPnL = entries.reduce((s, e) => s + e.realizedPnL, 0);
    const grossWins = wins.reduce((s, e) => s + e.realizedPnL, 0);
    const grossLosses = Math.abs(losses.reduce((s, e) => s + e.realizedPnL, 0));

    const holdingDays = entries.map((e) => {
      const open = new Date(e.entryDate).getTime();
      const close = new Date(e.exitDate).getTime();
      return Math.max(0, (close - open) / (1000 * 60 * 60 * 24));
    });

    // Build equity curve sorted by exit date
    const sorted = [...entries].sort(
      (a, b) => new Date(a.exitDate).getTime() - new Date(b.exitDate).getTime()
    );
    let cumPnL = 0;
    const equityCurve = sorted.map((e) => {
      cumPnL += e.realizedPnL;
      return { date: e.exitDate, cumulativePnL: cumPnL };
    });

    return {
      totalTrades: entries.length,
      winningTrades: wins.length,
      losingTrades: losses.length,
      winRate: entries.length > 0 ? (wins.length / entries.length) * 100 : 0,
      totalPnL,
      averageWin: wins.length > 0 ? grossWins / wins.length : 0,
      averageLoss: losses.length > 0 ? -grossLosses / losses.length : 0,
      profitFactor: grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? Infinity : 0,
      largestWin: wins.length > 0 ? Math.max(...wins.map((e) => e.realizedPnL)) : 0,
      largestLoss: losses.length > 0 ? Math.min(...losses.map((e) => e.realizedPnL)) : 0,
      averageHoldingDays: holdingDays.length > 0 ? holdingDays.reduce((a, b) => a + b, 0) / holdingDays.length : 0,
      equityCurve,
    };
  }, [entries]);

  return { entries, addEntry, updateEntry, deleteEntry, stats };
}
