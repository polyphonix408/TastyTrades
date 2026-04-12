'use client';

import { useState, useEffect, useCallback } from 'react';

// ============================================================
// Formatting
// ============================================================

export function formatCurrency(value: number): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPercent(value: number, decimals: number = 1): string {
  return `${value >= 0 ? '' : ''}${value.toFixed(decimals)}%`;
}

export function formatNumber(value: number, decimals: number = 4): string {
  return value.toFixed(decimals);
}

export function formatCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}K`;
  return value.toFixed(2);
}

// ============================================================
// ID Generation
// ============================================================

let counter = 0;
export function generateId(): string {
  counter += 1;
  return `${Date.now()}-${counter}-${Math.random().toString(36).slice(2, 8)}`;
}

// ============================================================
// Color Helpers
// ============================================================

/** P/L color: green for profit, red for loss */
export function pnlColor(value: number): string {
  if (value > 0) return '#22c55e';
  if (value < 0) return '#ef4444';
  return '#94a3b8';
}

/** Heatmap color: red → dark → green */
export function heatmapColor(value: number, min: number, max: number): string {
  if (max === min) return 'rgb(30,41,59)';

  if (value >= 0) {
    const intensity = max > 0 ? Math.min(value / max, 1) : 0;
    const r = Math.round(30 + (1 - intensity) * 14);
    const g = Math.round(41 + intensity * 155);
    const b = Math.round(59 - intensity * 30);
    return `rgb(${r},${g},${b})`;
  } else {
    const intensity = min < 0 ? Math.min(-value / -min, 1) : 0;
    const r = Math.round(30 + intensity * 200);
    const g = Math.round(41 - intensity * 10);
    const b = Math.round(59 - intensity * 20);
    return `rgb(${r},${g},${b})`;
  }
}

// ============================================================
// Hooks
// ============================================================

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const stored = window.localStorage.getItem(key);
      return stored ? (JSON.parse(stored) as T) : initialValue;
    } catch {
      return initialValue;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch {
      /* quota exceeded – ignore */
    }
  }, [key, state]);

  return [state, setState];
}

/** Debounced value */
export function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

// ============================================================
// Math Helpers
// ============================================================

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function linspace(start: number, end: number, n: number): number[] {
  const step = (end - start) / (n - 1);
  return Array.from({ length: n }, (_, i) => start + i * step);
}
