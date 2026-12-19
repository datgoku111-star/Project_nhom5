export type CurrencyType = "USD" | "VND";

export const CURRENCY_COOKIE_NAME = "site-currency";
export const CURRENCY_STORAGE_KEY = "currency";
export const DEFAULT_CURRENCY: CurrencyType = "USD";
export const EXCHANGE_RATE = 26320;

export function isCurrencyType(value: unknown): value is CurrencyType {
  return value === "USD" || value === "VND";
}
