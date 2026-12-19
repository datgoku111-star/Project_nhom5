"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  CURRENCY_COOKIE_NAME,
  CURRENCY_STORAGE_KEY,
  DEFAULT_CURRENCY,
  EXCHANGE_RATE,
  isCurrencyType,
  type CurrencyType,
} from "@/lib/currency";

export type { CurrencyType };
export {
  CURRENCY_COOKIE_NAME,
  CURRENCY_STORAGE_KEY,
  DEFAULT_CURRENCY,
  EXCHANGE_RATE,
  isCurrencyType,
};

function writeCurrencyCookie(currency: CurrencyType): void {
  if (typeof document === "undefined") return;
  document.cookie = `${CURRENCY_COOKIE_NAME}=${currency}; path=/; max-age=31536000; samesite=lax`;
}

export interface CurrencyContextValue {
  currency: CurrencyType;
  setCurrency: (newCurrency: CurrencyType) => void;
  convertPrice: (amount: number, inputUnit?: CurrencyType) => number;
  formatPrice: (amount: number, inputUnit?: CurrencyType) => string;
  EXCHANGE_RATE: number;
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: DEFAULT_CURRENCY,
  setCurrency: () => {},
  convertPrice: (amount) => amount,
  formatPrice: (amount) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount),
  EXCHANGE_RATE,
});

interface CurrencyProviderProps {
  children: React.ReactNode;
  initialCurrency?: CurrencyType;
  hasCurrencyCookie?: boolean;
}

export const CurrencyProvider: React.FC<CurrencyProviderProps> = ({
  children,
  initialCurrency = DEFAULT_CURRENCY,
  hasCurrencyCookie = false,
}) => {
  const [currency, setCurrencyState] = useState<CurrencyType>(initialCurrency);

  const setCurrency = useCallback((newCurrency: CurrencyType) => {
    setCurrencyState(newCurrency);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(CURRENCY_STORAGE_KEY, newCurrency);
      } catch {
        // Ignore storage errors (e.g. private mode quota restrictions).
      }
      writeCurrencyCookie(newCurrency);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    let rafId: number | null = null;
    let timerId: number | null = null;

    if (hasCurrencyCookie) {
      // Keep localStorage mirrored to the authoritative cookie value.
      try {
        if (window.localStorage.getItem(CURRENCY_STORAGE_KEY) !== initialCurrency) {
          window.localStorage.setItem(CURRENCY_STORAGE_KEY, initialCurrency);
        }
      } catch {
        // Ignore storage errors.
      }
    } else {
      // Defer legacy localStorage-only migration until after React finishes
      // hydrating sibling/child Suspense boundaries to avoid SSR mismatches.
      let savedCurrency: string | null = null;
      try {
        savedCurrency = window.localStorage.getItem(CURRENCY_STORAGE_KEY);
      } catch {
        savedCurrency = null;
      }

      if (isCurrencyType(savedCurrency) && savedCurrency !== initialCurrency) {
        rafId = window.requestAnimationFrame(() => {
          timerId = window.setTimeout(() => {
            setCurrencyState(savedCurrency as CurrencyType);
            writeCurrencyCookie(savedCurrency as CurrencyType);
          }, 0);
        });
      }
    }

    const handleStorage = (e: StorageEvent) => {
      if (e.key === CURRENCY_STORAGE_KEY && isCurrencyType(e.newValue)) {
        setCurrencyState(e.newValue);
        writeCurrencyCookie(e.newValue);
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [hasCurrencyCookie, initialCurrency]);

  const convertPrice = useCallback(
    (amount: number, inputUnit: CurrencyType = "USD"): number => {
      if (inputUnit === currency) return amount;
      if (inputUnit === "USD" && currency === "VND") {
        return Math.round(amount * EXCHANGE_RATE);
      }
      if (inputUnit === "VND" && currency === "USD") {
        return parseFloat((amount / EXCHANGE_RATE).toFixed(2));
      }
      return amount;
    },
    [currency]
  );

  const formatPrice = useCallback(
    (amount: number, inputUnit: CurrencyType = "USD"): string => {
      const converted = convertPrice(amount, inputUnit);
      if (currency === "VND") {
        return new Intl.NumberFormat("vi-VN", {
          style: "currency",
          currency: "VND",
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        }).format(converted);
      }
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(converted);
    },
    [convertPrice, currency]
  );

  const value = useMemo<CurrencyContextValue>(
    () => ({
      currency,
      setCurrency,
      convertPrice,
      formatPrice,
      EXCHANGE_RATE,
    }),
    [currency, setCurrency, convertPrice, formatPrice]
  );

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  );
};

export const useCurrencyContext = () => useContext(CurrencyContext);
