export type OptionType = 'call' | 'put';
export type Direction = 'buy' | 'sell';

export interface OptionLeg {
  id: string;
  type: OptionType;
  direction: Direction;
  strike: number;
  premium: number;
  quantity: number;
  iv: number;
  dte: number;
}

export interface BSResult {
  price: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
}

export interface PayoffPoint {
  spotPrice: number;
  pnl: number;
  [key: string]: number;
}

export interface StrategyMetrics {
  maxProfit: number | null;
  maxLoss: number | null;
  breakevens: number[];
  probabilityOfProfit: number;
  netDebit: number;
  netDelta: number;
  netGamma: number;
  netTheta: number;
  netVega: number;
  netRho: number;
}

export interface SimulationResult {
  paths: number[][];
  finalPrices: number[];
  pnls: number[];
  stats: SimulationStats;
}

export interface SimulationStats {
  mean: number;
  median: number;
  stdDev: number;
  min: number;
  max: number;
  percentile5: number;
  percentile25: number;
  percentile75: number;
  percentile95: number;
  probabilityOfProfit: number;
}

export interface Position {
  id: string;
  symbol: string;
  legs: OptionLeg[];
  underlyingPrice: number;
  openDate: string;
  notes: string;
}

export interface StrategyTemplate {
  name: string;
  category: 'bullish' | 'bearish' | 'neutral' | 'volatile';
  description: string;
  legs: {
    type: OptionType;
    direction: Direction;
    strikeOffset: number;
    quantityMultiplier: number;
  }[];
}

export interface VolatilityData {
  window: number;
  hv: number;
}

export interface HVPoint {
  date: string;
  price: number;
  logReturn?: number;
}
