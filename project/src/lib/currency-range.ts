import type { CurrencyType } from "@/hooks/useCurrency";

export interface CurrencySliderConfig {
  min: number;
  max: number;
  step: number;
}

export interface PriceRangeSpec {
  minUsd: number;
  maxUsd: number;
  stepUsd: number;
  stepVnd: number;
}

/**
 * Compute slider bounds and step sizes in the active display currency while
 * preserving clean, human-readable rounding for large-unit currencies like VND.
 */
export function getCurrencySliderConfig(
  spec: PriceRangeSpec,
  currency: CurrencyType,
  exchangeRate: number
): CurrencySliderConfig {
  if (currency === "VND") {
    const rawMax = spec.maxUsd * exchangeRate;
    const roundedMax = Math.ceil(rawMax / spec.stepVnd) * spec.stepVnd;
    return {
      min: 0,
      max: roundedMax,
      step: spec.stepVnd,
    };
  }

  return {
    min: spec.minUsd,
    max: spec.maxUsd,
    step: spec.stepUsd,
  };
}

/**
 * Convert a canonical USD range `[minUsd, maxUsd]` into display-currency slider units.
 */
export function convertUsdRangeToDisplay(
  rangeUsd: number[],
  currency: CurrencyType,
  exchangeRate: number,
  config: CurrencySliderConfig
): [number, number] {
  const minUsd = rangeUsd.length === 2 ? rangeUsd[0] : 0;
  const maxUsd = rangeUsd.length === 2 ? rangeUsd[1] : config.max / (currency === "VND" ? exchangeRate : 1);

  if (currency === "VND") {
    const displayMin = Math.max(
      config.min,
      Math.min(config.max, Math.round((minUsd * exchangeRate) / config.step) * config.step)
    );
    const displayMax = Math.max(
      displayMin,
      Math.min(config.max, Math.round((maxUsd * exchangeRate) / config.step) * config.step)
    );
    return [displayMin, displayMax];
  }

  const displayMin = Math.max(config.min, Math.min(config.max, roundToStep(minUsd, config.step)));
  const displayMax = Math.max(displayMin, Math.min(config.max, roundToStep(maxUsd, config.step)));
  return [displayMin, displayMax];
}

/**
 * Convert a display-currency range `[minDisplay, maxDisplay]` back to canonical USD
 * so filtering comparisons never break when switching currency.
 */
export function convertDisplayRangeToUsd(
  rangeDisplay: [number, number],
  currency: CurrencyType,
  exchangeRate: number
): [number, number] {
  if (currency === "VND") {
    const minUsd = roundCurrency(rangeDisplay[0] / exchangeRate);
    const maxUsd = roundCurrency(rangeDisplay[1] / exchangeRate);
    return [minUsd, Math.max(minUsd, maxUsd)];
  }
  const minUsd = roundCurrency(rangeDisplay[0]);
  const maxUsd = roundCurrency(rangeDisplay[1]);
  return [minUsd, Math.max(minUsd, maxUsd)];
}

export function formatDisplayAmount(amountDisplay: number, currency: CurrencyType): string {
  if (currency === "VND") {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Math.round(amountDisplay));
  }
  const hasDecimals = Math.abs(amountDisplay - Math.round(amountDisplay)) > 0.001;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  }).format(amountDisplay);
}

export function getCurrencySymbol(currency: CurrencyType): string {
  return currency === "VND" ? "₫" : "$";
}

export function parsePriceUsd(raw: string | number | null | undefined): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (!raw) return 0;
  const parsed = parseFloat(String(raw).replace(/[^0-9.]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundToStep(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(value / step) * step;
}

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
