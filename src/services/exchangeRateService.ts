import { SUPPORTED_CURRENCY_CODES, type CurrencyCode } from '../types/splitsmart';
import { convertWithExchangeRate, getCrossRate } from '../utils/currency';

export type ExchangeRateSource = 'live' | 'cached' | 'fallback';

export interface ExchangeRateSnapshot {
  base: 'USD';
  rates: Record<CurrencyCode, number>;
  source: ExchangeRateSource;
  updatedAt: string;
  fetchedAt: number;
}

const FX_STORAGE_KEY = 'splitsmart_fx_rates_v1';
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export const FALLBACK_USD_RATES: Record<CurrencyCode, number> = {
  USD: 1,
  INR: 84.5,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 151.0,
  AUD: 1.53,
  CAD: 1.39,
  SGD: 1.34,
  AED: 3.6725,
  THB: 34.4,
  CHF: 0.88,
  MYR: 4.42,
};

function mergeRatesWithFallback(rawRates: Record<string, unknown>): Record<CurrencyCode, number> {
  const merged = { ...FALLBACK_USD_RATES };
  for (const code of SUPPORTED_CURRENCY_CODES) {
    if (code === 'USD') {
      merged.USD = 1;
      continue;
    }
    const candidate = rawRates[code];
    if (typeof candidate === 'number' && Number.isFinite(candidate) && candidate > 0) {
      merged[code] = candidate;
    }
  }
  return merged;
}

export function getDefaultExchangeRateSnapshot(): ExchangeRateSnapshot {
  return {
    base: 'USD',
    rates: { ...FALLBACK_USD_RATES },
    source: 'fallback',
    updatedAt: 'Reference fallback rates',
    fetchedAt: 0,
  };
}

export function readCachedExchangeRates(): ExchangeRateSnapshot | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(FX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ExchangeRateSnapshot>;
    if (!parsed || typeof parsed.rates !== 'object' || !parsed.rates) return null;
    if (typeof parsed.fetchedAt !== 'number') return null;

    return {
      base: 'USD',
      rates: mergeRatesWithFallback(parsed.rates as Record<string, unknown>),
      source: 'cached',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : 'Cached FX rates',
      fetchedAt: parsed.fetchedAt,
    };
  } catch {
    return null;
  }
}

function writeCachedExchangeRates(snapshot: ExchangeRateSnapshot): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota / privacy mode failures
  }
}

async function fetchFromPrimaryApi(): Promise<ExchangeRateSnapshot> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`FX API HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      result?: string;
      time_last_update_utc?: string;
      rates?: Record<string, unknown>;
    };
    if (!data?.rates || typeof data.rates !== 'object') {
      throw new Error('Invalid FX payload');
    }
    return {
      base: 'USD',
      rates: mergeRatesWithFallback(data.rates),
      source: 'live',
      updatedAt: data.time_last_update_utc || new Date().toUTCString(),
      fetchedAt: Date.now(),
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchFromSecondaryApi(): Promise<ExchangeRateSnapshot> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch('https://api.frankfurter.dev/v1/latest?base=USD', {
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Secondary FX API HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      date?: string;
      rates?: Record<string, unknown>;
    };
    if (!data?.rates || typeof data.rates !== 'object') {
      throw new Error('Invalid secondary FX payload');
    }
    return {
      base: 'USD',
      rates: mergeRatesWithFallback(data.rates),
      source: 'live',
      updatedAt: data.date ? `ECB ${data.date}` : new Date().toUTCString(),
      fetchedAt: Date.now(),
    };
  } finally {
    clearTimeout(timeout);
  }
}

let inFlightFetch: Promise<ExchangeRateSnapshot> | null = null;

export async function fetchExchangeRates(forceRefresh = false): Promise<ExchangeRateSnapshot> {
  const cached = readCachedExchangeRates();
  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached;
  }

  if (inFlightFetch && !forceRefresh) {
    return inFlightFetch;
  }

  inFlightFetch = (async () => {
    try {
      const live = await fetchFromPrimaryApi();
      writeCachedExchangeRates(live);
      return live;
    } catch {
      try {
        const secondary = await fetchFromSecondaryApi();
        writeCachedExchangeRates(secondary);
        return secondary;
      } catch {
        return cached ?? getDefaultExchangeRateSnapshot();
      }
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

export function lookupExchangeRate(
  from: CurrencyCode,
  to: CurrencyCode,
  snapshot: ExchangeRateSnapshot
): number {
  return getCrossRate(from, to, snapshot.rates);
}

export function convertCurrencyAmount(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  snapshot: ExchangeRateSnapshot
): number {
  if (from === to) return amount;
  const rate = lookupExchangeRate(from, to, snapshot);
  return convertWithExchangeRate(amount, rate);
}
