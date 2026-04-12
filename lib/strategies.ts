import { StrategyTemplate, OptionLeg } from './types';
import { blackScholes } from './options-math';

// ============================================================
// Strategy Templates
// ============================================================

export const STRATEGY_TEMPLATES: StrategyTemplate[] = [
  // --- Bullish ---
  {
    name: 'Long Call',
    category: 'bullish',
    description: 'Buy a call. Unlimited upside, risk limited to premium.',
    legs: [{ type: 'call', direction: 'buy', strikeOffset: 0, quantityMultiplier: 1 }],
  },
  {
    name: 'Bull Call Spread',
    category: 'bullish',
    description: 'Buy lower-strike call, sell higher-strike call. Defined risk/reward.',
    legs: [
      { type: 'call', direction: 'buy', strikeOffset: -5, quantityMultiplier: 1 },
      { type: 'call', direction: 'sell', strikeOffset: 5, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Bull Put Spread',
    category: 'bullish',
    description: 'Sell higher-strike put, buy lower-strike put. Credit spread.',
    legs: [
      { type: 'put', direction: 'sell', strikeOffset: 0, quantityMultiplier: 1 },
      { type: 'put', direction: 'buy', strikeOffset: -10, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Cash-Secured Put',
    category: 'bullish',
    description: 'Sell a put. Profit from premium if stock stays above strike.',
    legs: [{ type: 'put', direction: 'sell', strikeOffset: -5, quantityMultiplier: 1 }],
  },
  {
    name: 'Call Ratio Backspread',
    category: 'bullish',
    description: 'Sell 1 lower call, buy 2 higher calls. Profits from big moves up.',
    legs: [
      { type: 'call', direction: 'sell', strikeOffset: -5, quantityMultiplier: 1 },
      { type: 'call', direction: 'buy', strikeOffset: 5, quantityMultiplier: 2 },
    ],
  },

  // --- Bearish ---
  {
    name: 'Long Put',
    category: 'bearish',
    description: 'Buy a put. Profits as stock drops, risk limited to premium.',
    legs: [{ type: 'put', direction: 'buy', strikeOffset: 0, quantityMultiplier: 1 }],
  },
  {
    name: 'Bear Put Spread',
    category: 'bearish',
    description: 'Buy higher-strike put, sell lower-strike put. Defined risk/reward.',
    legs: [
      { type: 'put', direction: 'buy', strikeOffset: 5, quantityMultiplier: 1 },
      { type: 'put', direction: 'sell', strikeOffset: -5, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Bear Call Spread',
    category: 'bearish',
    description: 'Sell lower-strike call, buy higher-strike call. Credit spread.',
    legs: [
      { type: 'call', direction: 'sell', strikeOffset: 0, quantityMultiplier: 1 },
      { type: 'call', direction: 'buy', strikeOffset: 10, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Put Ratio Backspread',
    category: 'bearish',
    description: 'Sell 1 higher put, buy 2 lower puts. Profits from big moves down.',
    legs: [
      { type: 'put', direction: 'sell', strikeOffset: 5, quantityMultiplier: 1 },
      { type: 'put', direction: 'buy', strikeOffset: -5, quantityMultiplier: 2 },
    ],
  },

  // --- Neutral ---
  {
    name: 'Iron Condor',
    category: 'neutral',
    description: 'Sell OTM call spread + OTM put spread. Profit if stock stays in range.',
    legs: [
      { type: 'put', direction: 'buy', strikeOffset: -15, quantityMultiplier: 1 },
      { type: 'put', direction: 'sell', strikeOffset: -5, quantityMultiplier: 1 },
      { type: 'call', direction: 'sell', strikeOffset: 5, quantityMultiplier: 1 },
      { type: 'call', direction: 'buy', strikeOffset: 15, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Iron Butterfly',
    category: 'neutral',
    description: 'Sell ATM straddle + buy OTM strangle. Max profit at strike.',
    legs: [
      { type: 'put', direction: 'buy', strikeOffset: -10, quantityMultiplier: 1 },
      { type: 'put', direction: 'sell', strikeOffset: 0, quantityMultiplier: 1 },
      { type: 'call', direction: 'sell', strikeOffset: 0, quantityMultiplier: 1 },
      { type: 'call', direction: 'buy', strikeOffset: 10, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Short Straddle',
    category: 'neutral',
    description: 'Sell ATM call + put. Max profit if stock stays at strike. Undefined risk.',
    legs: [
      { type: 'call', direction: 'sell', strikeOffset: 0, quantityMultiplier: 1 },
      { type: 'put', direction: 'sell', strikeOffset: 0, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Short Strangle',
    category: 'neutral',
    description: 'Sell OTM call + put. Profit if stock stays in range. Undefined risk.',
    legs: [
      { type: 'call', direction: 'sell', strikeOffset: 5, quantityMultiplier: 1 },
      { type: 'put', direction: 'sell', strikeOffset: -5, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Call Butterfly',
    category: 'neutral',
    description: 'Buy 1 low call, sell 2 mid calls, buy 1 high call. Max profit at mid strike.',
    legs: [
      { type: 'call', direction: 'buy', strikeOffset: -10, quantityMultiplier: 1 },
      { type: 'call', direction: 'sell', strikeOffset: 0, quantityMultiplier: 2 },
      { type: 'call', direction: 'buy', strikeOffset: 10, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Put Butterfly',
    category: 'neutral',
    description: 'Buy 1 high put, sell 2 mid puts, buy 1 low put. Max profit at mid strike.',
    legs: [
      { type: 'put', direction: 'buy', strikeOffset: 10, quantityMultiplier: 1 },
      { type: 'put', direction: 'sell', strikeOffset: 0, quantityMultiplier: 2 },
      { type: 'put', direction: 'buy', strikeOffset: -10, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Jade Lizard',
    category: 'neutral',
    description: 'Sell OTM put + sell OTM call spread. No upside risk if structured correctly.',
    legs: [
      { type: 'put', direction: 'sell', strikeOffset: -5, quantityMultiplier: 1 },
      { type: 'call', direction: 'sell', strikeOffset: 5, quantityMultiplier: 1 },
      { type: 'call', direction: 'buy', strikeOffset: 15, quantityMultiplier: 1 },
    ],
  },

  // --- Volatile ---
  {
    name: 'Long Straddle',
    category: 'volatile',
    description: 'Buy ATM call + put. Profit from large move in either direction.',
    legs: [
      { type: 'call', direction: 'buy', strikeOffset: 0, quantityMultiplier: 1 },
      { type: 'put', direction: 'buy', strikeOffset: 0, quantityMultiplier: 1 },
    ],
  },
  {
    name: 'Long Strangle',
    category: 'volatile',
    description: 'Buy OTM call + put. Cheaper than straddle, needs bigger move.',
    legs: [
      { type: 'call', direction: 'buy', strikeOffset: 5, quantityMultiplier: 1 },
      { type: 'put', direction: 'buy', strikeOffset: -5, quantityMultiplier: 1 },
    ],
  },
];

// ============================================================
// Build Legs from Template
// ============================================================

/**
 * Generate concrete OptionLeg[] from a template + base parameters.
 * Premiums are auto-calculated via Black-Scholes.
 */
export function buildLegsFromTemplate(
  template: StrategyTemplate,
  spotPrice: number,
  baseDTE: number,
  baseIV: number,
  riskFreeRate: number = 0.05,
): OptionLeg[] {
  const T = baseDTE / 365;
  const sigma = baseIV / 100;

  return template.legs.map((tpl, i) => {
    const strike = Math.round(spotPrice + tpl.strikeOffset);
    const bs = blackScholes(spotPrice, strike, T, riskFreeRate, sigma, tpl.type);
    return {
      id: `leg-${Date.now()}-${i}`,
      type: tpl.type,
      direction: tpl.direction,
      strike,
      premium: Math.round(bs.price * 100) / 100,
      quantity: tpl.quantityMultiplier,
      iv: baseIV,
      dte: baseDTE,
    };
  });
}

// ============================================================
// Strategy Category Helpers
// ============================================================

export const CATEGORY_COLORS: Record<string, string> = {
  bullish: '#22c55e',
  bearish: '#ef4444',
  neutral: '#3b82f6',
  volatile: '#a855f7',
};

export const CATEGORY_LABELS: Record<string, string> = {
  bullish: 'Bullish',
  bearish: 'Bearish',
  neutral: 'Neutral',
  volatile: 'Volatile',
};
