import { BSResult, OptionLeg, SimulationResult, SimulationStats } from './types';

// ============================================================
// Normal Distribution
// ============================================================

/** Standard normal CDF — Abramowitz & Stegun approximation (|error| < 7.5e-8) */
export function normalCDF(x: number): number {
  if (x < -10) return 0;
  if (x > 10) return 1;
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1 / (1 + p * absX);
  const y =
    1 -
    ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) *
      t *
      Math.exp((-absX * absX) / 2);
  return 0.5 * (1 + sign * y);
}

/** Standard normal PDF */
export function normalPDF(x: number): number {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

// ============================================================
// Black-Scholes Pricing + Full Greeks
// ============================================================

/**
 * Black-Scholes European option pricing with all Greeks.
 *
 * @param S     Spot price
 * @param K     Strike price
 * @param T     Time to expiry in *years*
 * @param r     Risk-free rate (annualised, e.g. 0.05 = 5 %)
 * @param sigma Implied volatility (annualised, e.g. 0.30 = 30 %)
 * @param type  'call' | 'put'
 *
 * Theta is returned per calendar day.
 * Vega  is returned per 1 % move in IV.
 * Rho   is returned per 1 % move in rate.
 */
export function blackScholes(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number,
  type: 'call' | 'put',
): BSResult {
  // At expiration
  if (T <= 0) {
    const intrinsic =
      type === 'call' ? Math.max(S - K, 0) : Math.max(K - S, 0);
    return {
      price: intrinsic,
      delta: type === 'call' ? (S > K ? 1 : S === K ? 0.5 : 0) : (S < K ? -1 : S === K ? -0.5 : 0),
      gamma: 0,
      theta: 0,
      vega: 0,
      rho: 0,
    };
  }

  // Guard against zero vol
  if (sigma <= 0) {
    const df = Math.exp(-r * T);
    const intrinsic =
      type === 'call'
        ? Math.max(S - K * df, 0)
        : Math.max(K * df - S, 0);
    return {
      price: intrinsic,
      delta: type === 'call' ? (S > K * df ? 1 : 0) : (S < K * df ? -1 : 0),
      gamma: 0,
      theta: 0,
      vega: 0,
      rho: 0,
    };
  }

  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;

  const Nd1 = normalCDF(d1);
  const Nd2 = normalCDF(d2);
  const nd1 = normalPDF(d1);
  const expRT = Math.exp(-r * T);

  let price: number;
  let delta: number;
  let theta: number;
  let rho: number;

  if (type === 'call') {
    price = S * Nd1 - K * expRT * Nd2;
    delta = Nd1;
    theta = (-(S * nd1 * sigma) / (2 * sqrtT)) - r * K * expRT * Nd2;
    rho = K * T * expRT * Nd2;
  } else {
    price = K * expRT * normalCDF(-d2) - S * normalCDF(-d1);
    delta = Nd1 - 1;
    theta = (-(S * nd1 * sigma) / (2 * sqrtT)) + r * K * expRT * normalCDF(-d2);
    rho = -K * T * expRT * normalCDF(-d2);
  }

  const gamma = nd1 / (S * sigma * sqrtT);
  const vega = S * nd1 * sqrtT;

  return {
    price,
    delta,
    gamma,
    theta: theta / 365,   // per calendar day
    vega: vega / 100,     // per 1 % IV move
    rho: rho / 100,       // per 1 % rate move
  };
}

// ============================================================
// Implied Volatility Solver
// ============================================================

/**
 * Newton-Raphson IV solver with bisection fallback.
 * Returns annualised IV (e.g. 0.32 = 32 %).
 */
export function impliedVolatility(
  marketPrice: number,
  S: number,
  K: number,
  T: number,
  r: number,
  type: 'call' | 'put',
): number | null {
  if (T <= 0 || marketPrice <= 0) return null;

  // Intrinsic floor
  const df = Math.exp(-r * T);
  const intrinsic =
    type === 'call' ? Math.max(S - K * df, 0) : Math.max(K * df - S, 0);
  if (marketPrice < intrinsic - 0.01) return null;

  let sigma = 0.3; // initial guess
  const maxIter = 100;
  const tol = 1e-8;

  // Newton-Raphson
  for (let i = 0; i < maxIter; i++) {
    const sqrtT = Math.sqrt(T);
    const d1 =
      (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
    const bsPrice =
      type === 'call'
        ? S * normalCDF(d1) - K * df * normalCDF(d1 - sigma * sqrtT)
        : K * df * normalCDF(-(d1 - sigma * sqrtT)) - S * normalCDF(-d1);
    const diff = bsPrice - marketPrice;
    if (Math.abs(diff) < tol) return sigma;

    const vegaRaw = S * normalPDF(d1) * sqrtT;
    if (vegaRaw < 1e-12) break; // vega too small, switch to bisection
    sigma -= diff / vegaRaw;
    if (sigma <= 0.001) sigma = 0.001;
    if (sigma > 5) sigma = 5;
  }

  // Bisection fallback
  let lo = 0.001;
  let hi = 5.0;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const p = blackScholes(S, K, T, r, mid, type).price;
    if (Math.abs(p - marketPrice) < tol) return mid;
    if (p < marketPrice) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

// ============================================================
// Strategy Payoff Helpers
// ============================================================

/** P/L for a single leg at expiration (per-unit, NOT multiplied by 100) */
export function legPayoffAtExpiry(
  leg: OptionLeg,
  spotAtExpiry: number,
): number {
  const intrinsic =
    leg.type === 'call'
      ? Math.max(spotAtExpiry - leg.strike, 0)
      : Math.max(leg.strike - spotAtExpiry, 0);
  const mult = leg.direction === 'buy' ? 1 : -1;
  return mult * (intrinsic - leg.premium) * leg.quantity * 100;
}

/** Total strategy P/L at expiration */
export function strategyPayoffAtExpiry(
  legs: OptionLeg[],
  spotAtExpiry: number,
): number {
  return legs.reduce((sum, leg) => sum + legPayoffAtExpiry(leg, spotAtExpiry), 0);
}

/**
 * P/L for a single leg at a point in time *before* expiry.
 * Uses Black-Scholes to estimate the theoretical value of the option
 * at the given DTE remaining and IV.
 */
export function legPnLAtTime(
  leg: OptionLeg,
  spotPrice: number,
  dteRemaining: number,
  riskFreeRate: number,
): number {
  const T = dteRemaining / 365;
  const currentValue = blackScholes(spotPrice, leg.strike, T, riskFreeRate, leg.iv / 100, leg.type).price;
  const mult = leg.direction === 'buy' ? 1 : -1;
  return mult * (currentValue - leg.premium) * leg.quantity * 100;
}

/** Total strategy P/L at a given point in time */
export function strategyPnLAtTime(
  legs: OptionLeg[],
  spotPrice: number,
  dteRemaining: number,
  riskFreeRate: number,
): number {
  return legs.reduce(
    (sum, leg) => sum + legPnLAtTime(leg, spotPrice, dteRemaining, riskFreeRate),
    0,
  );
}

/** Net Greeks for a multi-leg strategy */
export function strategyGreeks(
  legs: OptionLeg[],
  spotPrice: number,
  riskFreeRate: number,
): BSResult {
  const result: BSResult = { price: 0, delta: 0, gamma: 0, theta: 0, vega: 0, rho: 0 };
  for (const leg of legs) {
    const T = leg.dte / 365;
    const g = blackScholes(spotPrice, leg.strike, T, riskFreeRate, leg.iv / 100, leg.type);
    const mult = (leg.direction === 'buy' ? 1 : -1) * leg.quantity;
    result.price += g.price * mult * 100;
    result.delta += g.delta * mult * 100;
    result.gamma += g.gamma * mult * 100;
    result.theta += g.theta * mult * 100;
    result.vega += g.vega * mult * 100;
    result.rho += g.rho * mult * 100;
  }
  return result;
}

// ============================================================
// Breakeven Finder
// ============================================================

/** Find breakeven prices by scanning for sign changes in payoff at expiry */
export function findBreakevens(
  legs: OptionLeg[],
  spotPrice: number,
  steps: number = 1000,
): number[] {
  const lo = spotPrice * 0.3;
  const hi = spotPrice * 2.0;
  const step = (hi - lo) / steps;
  const breakevens: number[] = [];
  let prevPnl = strategyPayoffAtExpiry(legs, lo);

  for (let i = 1; i <= steps; i++) {
    const price = lo + i * step;
    const pnl = strategyPayoffAtExpiry(legs, price);
    if ((prevPnl < 0 && pnl >= 0) || (prevPnl >= 0 && pnl < 0)) {
      // Linear interpolation for more accuracy
      const ratio = Math.abs(prevPnl) / (Math.abs(prevPnl) + Math.abs(pnl));
      breakevens.push(price - step + ratio * step);
    }
    prevPnl = pnl;
  }
  return breakevens;
}

// ============================================================
// Probability of Profit (lognormal assumption)
// ============================================================

/**
 * Probability that the stock finishes above a given price,
 * assuming GBM with the given vol and risk-free drift.
 */
export function probAbove(
  S: number,
  target: number,
  T: number,
  r: number,
  sigma: number,
): number {
  if (T <= 0) return S >= target ? 1 : 0;
  const d2 = (Math.log(S / target) + (r - 0.5 * sigma * sigma) * T) / (sigma * Math.sqrt(T));
  return normalCDF(d2);
}

/** Estimate POP for a strategy by checking payoff across final price distribution */
export function estimatePOP(
  legs: OptionLeg[],
  spotPrice: number,
  dte: number,
  riskFreeRate: number,
  iv: number,
): number {
  const T = dte / 365;
  const sigma = iv / 100;
  if (T <= 0) return 0;

  let profitCount = 0;
  const steps = 2000;
  const lo = spotPrice * 0.2;
  const hi = spotPrice * 3.0;
  const step = (hi - lo) / steps;

  for (let i = 0; i <= steps; i++) {
    const price = lo + i * step;
    const d2 =
      (Math.log(spotPrice / price) + (riskFreeRate - 0.5 * sigma * sigma) * T) /
      (sigma * Math.sqrt(T));
    // pdf of lognormal final price
    const pdf =
      normalPDF(
        (Math.log(price / spotPrice) - (riskFreeRate - 0.5 * sigma * sigma) * T) /
          (sigma * Math.sqrt(T)),
      ) /
      (price * sigma * Math.sqrt(T));
    const pnl = strategyPayoffAtExpiry(legs, price);
    if (pnl > 0) profitCount += pdf * step;
  }
  return Math.min(Math.max(profitCount, 0), 1);
}

// ============================================================
// Monte Carlo Simulation
// ============================================================

/** Box-Muller transform for generating standard normal random numbers */
function boxMullerRandom(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

/**
 * Run a Monte Carlo simulation of GBM price paths.
 *
 * @param S0       Starting spot price
 * @param sigma    Annualised volatility (decimal)
 * @param r        Risk-free rate (decimal)
 * @param days     Number of trading days to simulate
 * @param numPaths Number of paths
 * @param legs     Optional strategy legs for P/L calculation
 */
export function monteCarloSimulation(
  S0: number,
  sigma: number,
  r: number,
  days: number,
  numPaths: number,
  legs?: OptionLeg[],
): SimulationResult {
  const dt = 1 / 252;
  const drift = (r - 0.5 * sigma * sigma) * dt;
  const diffusion = sigma * Math.sqrt(dt);

  const paths: number[][] = [];
  const finalPrices: number[] = [];
  const pnls: number[] = [];

  for (let p = 0; p < numPaths; p++) {
    const path = [S0];
    let S = S0;
    for (let t = 0; t < days; t++) {
      S = S * Math.exp(drift + diffusion * boxMullerRandom());
      path.push(S);
    }
    // Only store a subset of paths for visualisation (first 100)
    if (p < 100) paths.push(path);
    finalPrices.push(S);

    if (legs && legs.length > 0) {
      pnls.push(strategyPayoffAtExpiry(legs, S));
    } else {
      pnls.push((S - S0) * 100); // default: P/L on 100 shares
    }
  }

  const sorted = [...pnls].sort((a, b) => a - b);
  const sortedPrices = [...finalPrices].sort((a, b) => a - b);
  const mean = pnls.reduce((a, b) => a + b, 0) / pnls.length;
  const variance =
    pnls.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / pnls.length;

  const stats: SimulationStats = {
    mean,
    median: sorted[Math.floor(sorted.length / 2)],
    stdDev: Math.sqrt(variance),
    min: sorted[0],
    max: sorted[sorted.length - 1],
    percentile5: sorted[Math.floor(sorted.length * 0.05)],
    percentile25: sorted[Math.floor(sorted.length * 0.25)],
    percentile75: sorted[Math.floor(sorted.length * 0.75)],
    percentile95: sorted[Math.floor(sorted.length * 0.95)],
    probabilityOfProfit: pnls.filter((p) => p > 0).length / pnls.length,
  };

  return { paths, finalPrices: sortedPrices, pnls: sorted, stats };
}

// ============================================================
// Historical Volatility
// ============================================================

/** Calculate close-to-close historical volatility for a given window */
export function historicalVolatility(prices: number[], window: number): number | null {
  if (prices.length < window + 1) return null;
  const returns: number[] = [];
  for (let i = prices.length - window; i < prices.length; i++) {
    returns.push(Math.log(prices[i] / prices[i - 1]));
  }
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((sum, r) => sum + (r - mean) * (r - mean), 0) /
    (returns.length - 1);
  return Math.sqrt(variance) * Math.sqrt(252);
}

/** Calculate HV at multiple windows */
export function hvMultiWindow(
  prices: number[],
  windows: number[] = [10, 20, 30, 60, 90],
): { window: number; hv: number | null }[] {
  return windows.map((w) => ({ window: w, hv: historicalVolatility(prices, w) }));
}

/** IV Rank = (current - 52wk low) / (52wk high - 52wk low) */
export function ivRank(current: number, high52: number, low52: number): number {
  if (high52 === low52) return 0;
  return ((current - low52) / (high52 - low52)) * 100;
}

/** IV Percentile: % of observations below current */
export function ivPercentile(current: number, historicalIVs: number[]): number {
  if (historicalIVs.length === 0) return 0;
  const below = historicalIVs.filter((iv) => iv < current).length;
  return (below / historicalIVs.length) * 100;
}

// ============================================================
// Expected Move
// ============================================================

/** Expected move (1 standard deviation) over a period */
export function expectedMove(
  spotPrice: number,
  iv: number,
  dte: number,
): number {
  return spotPrice * (iv / 100) * Math.sqrt(dte / 365);
}
