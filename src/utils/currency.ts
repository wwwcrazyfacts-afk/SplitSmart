import { SUPPORTED_CURRENCIES, type CurrencyCode } from '../types/splitsmart';

const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { name: string; locale: string; symbol: string; decimals: number }
> = SUPPORTED_CURRENCIES.reduce(
  (acc, item) => {
    acc[item.code] = {
      name: item.name,
      locale: item.locale,
      symbol: item.symbol,
      decimals: item.decimals,
    };
    return acc;
  },
  {} as Record<CurrencyCode, { name: string; locale: string; symbol: string; decimals: number }>
);

export function isSupportedCurrency(code: unknown): code is CurrencyCode {
  return typeof code === 'string' && code in CURRENCY_CONFIG;
}

export function getCurrencyInfo(currency: CurrencyCode = 'INR') {
  return CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.INR;
}

export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  const sign = amount < 0 ? -1 : 1;
  return sign * Math.round(Math.abs(Number((amount * 100).toFixed(6))));
}

export function fromMinorUnits(minor: number): number {
  if (!Number.isFinite(minor)) return 0;
  return Math.round(minor) / 100;
}

export function sumAmounts(amounts: number[]): number {
  let totalMinor = 0;
  for (const amt of amounts) {
    totalMinor += toMinorUnits(amt);
  }
  return fromMinorUnits(totalMinor);
}

export function convertWithExchangeRate(amount: number, exchangeRate: number): number {
  if (!Number.isFinite(amount) || !Number.isFinite(exchangeRate) || exchangeRate <= 0) {
    return 0;
  }
  const scaled = Number((amount * exchangeRate).toFixed(6));
  return fromMinorUnits(toMinorUnits(scaled));
}

export function getCrossRate(
  from: CurrencyCode,
  to: CurrencyCode,
  ratesFromUsd: Partial<Record<CurrencyCode, number>>
): number {
  if (from === to) return 1;
  const fromPerUsd = from === 'USD' ? 1 : ratesFromUsd[from];
  const toPerUsd = to === 'USD' ? 1 : ratesFromUsd[to];
  if (
    typeof fromPerUsd !== 'number' ||
    typeof toPerUsd !== 'number' ||
    !Number.isFinite(fromPerUsd) ||
    !Number.isFinite(toPerUsd) ||
    fromPerUsd <= 0 ||
    toPerUsd <= 0
  ) {
    return 1;
  }
  return Number((toPerUsd / fromPerUsd).toFixed(6));
}

export function getCurrencySymbol(currency: CurrencyCode = 'INR'): string {
  return CURRENCY_CONFIG[currency]?.symbol ?? '₹';
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'INR',
  options?: { compact?: boolean; showSign?: boolean }
): string {
  const cfg = CURRENCY_CONFIG[currency] ?? CURRENCY_CONFIG.INR;
  const safeCurrency: CurrencyCode = currency in CURRENCY_CONFIG ? currency : 'INR';
  const abs = Math.abs(amount);
  const hasFraction = Math.abs(abs - Math.round(abs)) >= 0.005;

  const formatted = new Intl.NumberFormat(cfg.locale, {
    style: 'currency',
    currency: safeCurrency,
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : cfg.decimals === 0 ? 0 : 2,
    notation: options?.compact ? 'compact' : 'standard',
  }).format(abs);

  if (options?.showSign) {
    if (amount > 0.004) return `+${formatted}`;
    if (amount < -0.004) return `-${formatted}`;
  } else if (amount < -0.004) {
    return `-${formatted}`;
  }
  return formatted;
}
