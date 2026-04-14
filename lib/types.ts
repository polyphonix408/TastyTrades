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

// === TastyTrade API Types ===

export interface TastyTradeAccount {
  accountNumber: string;
  accountTypeName: string;
  nickname?: string;
  isClosed: boolean;
  marginOrCash: string;
}

export interface Quote {
  symbol: string;
  bid: number;
  ask: number;
  mid: number;
  last: number;
  volume: number;
  open: number;
  high: number;
  low: number;
  close: number;
  prevClose: number;
  impliedVolatility?: number;
}

export interface OptionChainExpiration {
  expirationDate: string;
  daysToExpiration: number;
  expirationType: string;
  strikes: OptionChainStrike[];
}

export interface OptionChainStrike {
  strikePrice: number;
  call?: OptionChainEntry;
  put?: OptionChainEntry;
}

export interface OptionChainEntry {
  symbol: string;
  streamerSymbol: string;
  bid: number;
  ask: number;
  mid: number;
  volume: number;
  openInterest: number;
  iv: number;
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
  rho: number;
}

export interface BrokerPosition {
  symbol: string;
  underlyingSymbol: string;
  instrumentType: string;
  quantity: number;
  quantityDirection: 'Long' | 'Short';
  averageOpenPrice: number;
  mark: number;
  markPrice: number;
  closePrice: number;
  multiplier: number;
  realizedDayGain: number;
  expiresAt?: string;
  strikePrice?: number;
  optionType?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountBalance {
  accountNumber: string;
  cashBalance: number;
  netLiquidatingValue: number;
  equityBuyingPower: number;
  derivativeBuyingPower: number;
  dayTradingBuyingPower: number;
  maintenanceRequirement: number;
  pendingCash: number;
  closedPl: number;
  dayEquityPl?: number;
}

export interface SymbolSearchResult {
  symbol: string;
  description: string;
}

export interface MarketMetric {
  symbol: string;
  impliedVolatilityIndex: number;
  impliedVolatilityIndex5DayChange: number;
  impliedVolatilityIndexRank: number;
  impliedVolatilityPercentile: number;
  liquidity: number;
  liquidityRank: number;
  liquidityRating: number;
  earningsExpectedMove?: number;
  earningsDate?: string;
}

// === Enhanced Position (extends existing Position) ===

export interface EnhancedPosition extends Position {
  source: 'manual' | 'synced';
  currentPrice?: number;
  unrealizedPnL?: number;
  costBasis?: number;
}

// === Trade Journal Types ===

export interface JournalLeg {
  type: OptionType;
  direction: Direction;
  strike: number;
  expiration: string;
  entryPremium: number;
  exitPremium: number;
  quantity: number;
}

export interface JournalEntry {
  id: string;
  symbol: string;
  strategy: string;
  legs: JournalLeg[];
  entryDate: string;
  exitDate: string;
  entryPrice: number;
  exitPrice: number;
  realizedPnL: number;
  fees?: number;
  notes: string;
  tags: string[];
  underlyingPriceAtEntry: number;
  underlyingPriceAtExit: number;
}

export interface JournalStats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalPnL: number;
  averageWin: number;
  averageLoss: number;
  profitFactor: number;
  largestWin: number;
  largestLoss: number;
  averageHoldingDays: number;
  equityCurve: { date: string; cumulativePnL: number }[];
}
