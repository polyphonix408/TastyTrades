// Server-only module — do NOT import from 'use client' components
import type {
  TastyTradeAccount,
  Quote,
  OptionChainExpiration,
  OptionChainStrike,
  OptionChainEntry,
  BrokerPosition,
  AccountBalance,
  SymbolSearchResult,
  MarketMetric,
} from './types';

const API_BASE = process.env.TASTYTRADE_API_BASE || 'https://api.tastyworks.com';

// --- Token management (module-level singleton) ---

let cachedAccessToken: string | null = null;
let tokenExpiresAt = 0;

async function getAccessToken(): Promise<string> {
  if (cachedAccessToken && Date.now() < tokenExpiresAt - 30_000) {
    return cachedAccessToken;
  }

  const clientSecret = process.env.TASTYTRADE_CLIENT_SECRET;
  const refreshToken = process.env.TASTYTRADE_REFRESH_TOKEN;

  if (!clientSecret || !refreshToken) {
    throw new Error('TASTYTRADE_CLIENT_SECRET and TASTYTRADE_REFRESH_TOKEN must be set in .env.local');
  }

  const res = await fetch(`${API_BASE}/oauth/token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'OptionsLab/1.0',
    },
    body: JSON.stringify({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_secret: clientSecret,
      scope: 'read trade openid',
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`OAuth token refresh failed (${res.status}): ${errBody}`);
  }

  const json = await res.json();
  cachedAccessToken = json.access_token;
  const expiresIn = json.expires_in ?? 900;
  tokenExpiresAt = Date.now() + expiresIn * 1000;

  if (!cachedAccessToken) {
    throw new Error('No access token in OAuth response');
  }

  return cachedAccessToken;
}

// --- HTTP helpers ---

async function apiGet(path: string, params?: Record<string, string>): Promise<any> {
  const token = await getAccessToken();
  const url = new URL(path, API_BASE);
  if (params) {
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  }
  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
      'User-Agent': 'OptionsLab/1.0',
    },
  });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Unauthorized — token may have expired');
  }
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`TastyTrade API error ${res.status}: ${body}`);
  }
  return res.json();
}

function camelCase(s: string): string {
  return s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

function camelizeKeys(obj: any): any {
  if (Array.isArray(obj)) return obj.map(camelizeKeys);
  if (obj && typeof obj === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      out[camelCase(k)] = camelizeKeys(v);
    }
    return out;
  }
  return obj;
}

// --- Public API functions ---

export async function checkConnection(): Promise<{ email: string; name: string }> {
  const json = await apiGet('/customers/me');
  const d = json.data;
  return { email: d.email, name: `${d['first-name']} ${d['last-name']}` };
}

export async function getAccounts(): Promise<TastyTradeAccount[]> {
  const json = await apiGet('/customers/me/accounts');
  const items = json.data?.items ?? [];
  return items.map((item: any) => {
    const a = item.account ?? item;
    return {
      accountNumber: a['account-number'],
      accountTypeName: a['account-type-name'] ?? '',
      nickname: a.nickname ?? a['account-number'],
      isClosed: a['is-closed'] ?? false,
      marginOrCash: a['margin-or-cash'] ?? '',
    } satisfies TastyTradeAccount;
  });
}

export async function getPositions(accountNumber: string): Promise<BrokerPosition[]> {
  const json = await apiGet(`/accounts/${accountNumber}/positions`);
  const items = json.data?.items ?? [];
  return items.map((item: any): BrokerPosition => ({
    symbol: item.symbol,
    underlyingSymbol: item['underlying-symbol'],
    instrumentType: item['instrument-type'],
    quantity: Number(item.quantity),
    quantityDirection: item['quantity-direction'],
    averageOpenPrice: Number(item['average-open-price'] ?? 0),
    mark: Number(item.mark ?? 0),
    markPrice: Number(item['mark-price'] ?? item.mark ?? 0),
    closePrice: Number(item['close-price'] ?? 0),
    multiplier: Number(item.multiplier ?? 1),
    realizedDayGain: Number(item['realized-day-gain'] ?? 0),
    expiresAt: item['expires-at'],
    strikePrice: item['strike-price'] ? Number(item['strike-price']) : undefined,
    optionType: item['option-type'],
    createdAt: item['created-at'] ?? '',
    updatedAt: item['updated-at'] ?? '',
  }));
}

export async function getBalance(accountNumber: string): Promise<AccountBalance> {
  const json = await apiGet(`/accounts/${accountNumber}/balances`);
  const d = json.data;
  return {
    accountNumber: d['account-number'],
    cashBalance: Number(d['cash-balance'] ?? 0),
    netLiquidatingValue: Number(d['net-liquidating-value'] ?? 0),
    equityBuyingPower: Number(d['equity-buying-power'] ?? 0),
    derivativeBuyingPower: Number(d['derivative-buying-power'] ?? 0),
    dayTradingBuyingPower: Number(d['day-trading-buying-power'] ?? 0),
    maintenanceRequirement: Number(d['maintenance-requirement'] ?? 0),
    pendingCash: Number(d['pending-cash'] ?? 0),
    closedPl: Number(d['closed-pl'] ?? 0),
  };
}

export async function getOptionChainNested(symbol: string): Promise<OptionChainExpiration[]> {
  // Fetch chain structure and market metrics in parallel
  const [chainJson, metricsJson] = await Promise.all([
    apiGet(`/option-chains/${encodeURIComponent(symbol)}/nested`),
    apiGet(`/market-metrics?symbols=${encodeURIComponent(symbol)}`),
  ]);

  const chainItems = chainJson.data?.items ?? [];
  if (chainItems.length === 0) return [];

  // Build IV lookup by expiration date from market metrics
  const ivByExpiration: Record<string, number> = {};
  const metricsItems = metricsJson.data?.items ?? [];
  if (metricsItems.length > 0) {
    const expIVs = metricsItems[0]['option-expiration-implied-volatilities'] ?? [];
    for (const eiv of expIVs) {
      ivByExpiration[eiv['expiration-date']] = Number(eiv['implied-volatility'] ?? 0);
    }
  }

  // The nested response wraps expirations inside items[0].expirations
  const root = chainItems[0];
  const expirations = root.expirations ?? [];

  return expirations.map((exp: any): OptionChainExpiration => {
    const expirationDate = exp['expiration-date'];
    const daysToExpiration = exp['days-to-expiration'];
    const expirationType = exp['expiration-type'] ?? 'Regular';
    const expIV = ivByExpiration[expirationDate] ?? 0;

    const strikes: OptionChainStrike[] = (exp.strikes ?? []).map((s: any) => {
      const strikePrice = Number(s['strike-price']);

      // call/put are OCC symbol strings, not objects with bid/ask
      // We create entries with the symbol + per-expiration IV
      const makeEntry = (sym: string | undefined, streamer: string | undefined, optType: 'call' | 'put'): OptionChainEntry | undefined => {
        if (!sym) return undefined;
        return {
          symbol: sym,
          streamerSymbol: streamer ?? '',
          bid: 0,
          ask: 0,
          mid: 0,
          volume: 0,
          openInterest: 0,
          iv: expIV,
          delta: 0,
          gamma: 0,
          theta: 0,
          vega: 0,
          rho: 0,
        };
      };

      return {
        strikePrice,
        call: makeEntry(s.call, s['call-streamer-symbol'], 'call'),
        put: makeEntry(s.put, s['put-streamer-symbol'], 'put'),
      } satisfies OptionChainStrike;
    });

    return { expirationDate, daysToExpiration, expirationType, strikes };
  });
}

export async function searchSymbols(query: string): Promise<SymbolSearchResult[]> {
  const json = await apiGet(`/symbols/search/${encodeURIComponent(query)}`);
  const items = json.data?.items ?? [];
  return items.map((item: any): SymbolSearchResult => ({
    symbol: item.symbol,
    description: item.description ?? '',
  }));
}

export async function getMarketMetrics(symbols: string[]): Promise<MarketMetric[]> {
  const json = await apiGet('/market-metrics', { symbols: symbols.join(',') });
  const items = json.data?.items ?? [];
  return items.map((item: any): MarketMetric => ({
    symbol: item.symbol,
    impliedVolatilityIndex: Number(item['implied-volatility-index'] ?? 0),
    impliedVolatilityIndex5DayChange: Number(item['implied-volatility-index-5-day-change'] ?? 0),
    impliedVolatilityIndexRank: Number(item['implied-volatility-index-rank'] ?? 0),
    impliedVolatilityPercentile: Number(item['implied-volatility-percentile'] ?? 0),
    liquidity: Number(item.liquidity ?? 0),
    liquidityRank: Number(item['liquidity-rank'] ?? 0),
    liquidityRating: Number(item['liquidity-rating'] ?? 0),
    earningsExpectedMove: item['earnings-expected-move'] ? Number(item['earnings-expected-move']) : undefined,
    earningsDate: item['earnings-date'],
  }));
}

export async function getQuoteToken(): Promise<{ token: string; streamerUrl: string }> {
  const json = await apiGet('/api-quote-tokens');
  const d = json.data;
  return {
    token: d.token ?? d['dxlink-url'] ?? '',
    streamerUrl: d['dxlink-url'] ?? d['streamer-url'] ?? '',
  };
}
