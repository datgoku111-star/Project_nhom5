"use client";

import {
  useCurrencyContext,
  type CurrencyType,
} from "@/lib/currency-context";

export type { CurrencyType };

export const useCurrency = () => useCurrencyContext();
