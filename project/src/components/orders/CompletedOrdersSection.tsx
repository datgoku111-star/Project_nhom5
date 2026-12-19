"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  Loader2,
  Search,
  X,
} from "lucide-react";
import type { Route } from "@/routers/types";
import type { ServiceOrder } from "@/types/hotel";
import { useCurrency } from "@/hooks/useCurrency";
import {
  DEFAULT_LANGUAGE,
  isAppLanguage,
  toFormattingLocale,
} from "@/lib/locale";

interface CompletedOrdersResponse {
  orders: ServiceOrder[];
  total: number;
  from: number;
  limit: number;
  hasMore: boolean;
}

export interface CompletedOrdersSectionProps {
  /** Optional category filter such as "FOOD,BEVERAGE" */
  category?: string;
  /** Layout density variant */
  layout?: "grid" | "column";
  /** Increment this counter when an order is completed to refresh the list */
  refreshKey?: number;
  /** Page size per request */
  pageSize?: number;
  className?: string;
}

const DEFAULT_PAGE_SIZE = 10;

function getLocalTodayBounds(): { startIso: string; endIso: string } {
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );
  const end = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  );
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

function cleanOrderNotes(notes?: string | null): string {
  if (!notes) return "";
  return notes
    .replace(/\[FORWARDED_TO_KITCHEN\]/g, "")
    .replace(/\[EST_TIME:[^\]]+\]/g, "")
    .replace(/\[DELIVERED_WAITING_CONFIRM\]/g, "")
    .replace(/\[CUSTOMER_NOT_RECEIVED\]/g, "")
    .replace(/\[REDO_REQUESTED_BY_RECEPTIONIST\]/g, "")
    .replace(/\[CUSTOMER_CONFIRMED\]/g, "")
    .trim();
}

export default function CompletedOrdersSection({
  category,
  layout = "grid",
  refreshKey = 0,
  pageSize = DEFAULT_PAGE_SIZE,
  className = "",
}: CompletedOrdersSectionProps) {
  const { t, i18n } = useTranslation();
  const { formatPrice } = useCurrency();
  const activeLanguage = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const formattingLocale = toFormattingLocale(activeLanguage);

  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchPage = useCallback(
    async (fromOffset: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const { startIso, endIso } = getLocalTodayBounds();
        const params = new URLSearchParams({
          scope: "completed",
          from: String(fromOffset),
          limit: String(pageSize),
          startIso,
          endIso,
        });
        if (category) {
          params.set("category", category);
        }
        if (debouncedSearch) {
          params.set("search", debouncedSearch);
        }

        const res = await fetch(`/api/orders?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error(t("ordersCompletedLoadError"));
        }

        const data = (await res.json()) as CompletedOrdersResponse;
        const nextOrders = Array.isArray(data.orders) ? data.orders : [];

        setOrders((prev) => {
          if (!append) return nextOrders;
          const existingIds = new Set(prev.map((o) => o.id));
          return [
            ...prev,
            ...nextOrders.filter((o) => !existingIds.has(o.id)),
          ];
        });
        setTotal(typeof data.total === "number" ? data.total : nextOrders.length);
        setHasMore(Boolean(data.hasMore));
      } catch (err: any) {
        setError(err?.message || t("ordersCompletedLoadError"));
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [category, debouncedSearch, pageSize, t]
  );

  useEffect(() => {
    void fetchPage(0, false);
  }, [fetchPage, refreshKey]);

  const toggleExpand = (orderId: string) => {
    setExpandedIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const formatTime = (iso?: string) => {
    if (!iso) return "--:--";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "--:--";
    return date.toLocaleTimeString(formattingLocale, {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  const historyHref = (
    category
      ? `/orders/history?category=${encodeURIComponent(category)}`
      : "/orders/history"
  ) as Route;

  return (
    <div
      className={`bg-white dark:bg-neutral-800 p-4 sm:p-6 rounded-3xl border border-emerald-500/30 shadow-sm space-y-4 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-lg font-bold flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{t("ordersCompleted")}</span>
          </h2>
          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 tabular-nums">
            {t("ordersCompletedTodayBadge", { count: total })}
          </span>
        </div>

        <Link
          href={historyHref}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:bg-neutral-700 dark:hover:bg-neutral-600 dark:text-neutral-200 transition-colors w-fit shrink-0"
        >
          <History className="w-3.5 h-3.5 shrink-0" />
          <span>{t("ordersViewFullHistory")}</span>
        </Link>
      </div>

      {/* Compact quick search */}
      <div className="relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t("ordersCompletedSearchPlaceholder")}
          aria-label={t("ordersCompletedSearchPlaceholder")}
          className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
        />
        {searchInput && (
          <button
            type="button"
            onClick={() => setSearchInput("")}
            aria-label={t("ordersCompletedClearSearch")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void fetchPage(0, false)}
            className="font-bold underline shrink-0"
          >
            {t("ordersCompletedRetry")}
          </button>
        </div>
      )}

      {/* Body */}
      {loading ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t("ordersCompletedLoading")}</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="py-8 px-4 text-center rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700 bg-neutral-50/70 dark:bg-neutral-900/40 space-y-2">
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
            {debouncedSearch
              ? t("ordersCompletedNoMatches")
              : t("ordersCompletedEmptyToday")}
          </p>
          {!debouncedSearch && (
            <Link
              href={historyHref}
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              <History className="w-3.5 h-3.5" />
              <span>{t("ordersViewFullHistory")}</span>
            </Link>
          )}
        </div>
      ) : (
        <div
          className={
            layout === "grid"
              ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-start"
              : "space-y-2.5"
          }
        >
          {orders.map((order) => {
            const isExpanded = Boolean(expandedIds[order.id]);
            const items = Array.isArray(order.items) ? order.items : [];
            const itemCount = items.reduce(
              (sum, it: any) => sum + Number(it?.quantity || 0),
              0
            );
            const displayTime = formatTime(order.updated_at || order.created_at);
            const roomNumber =
              (order.booking as any)?.room?.room_number || "—";
            const cleanedNote = cleanOrderNotes(order.notes);
            const shortCode = order.id.slice(-6);

            return (
              <div
                key={order.id}
                className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/70 border border-neutral-200/80 dark:border-neutral-700/80 overflow-hidden transition-colors hover:border-emerald-400/70"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(order.id)}
                  aria-expanded={isExpanded}
                  className="w-full p-3 text-left flex items-center justify-between gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-extrabold text-sm text-neutral-900 dark:text-white truncate">
                        {t("kitchenRoom")} {roomNumber}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-neutral-500 dark:text-neutral-400 shrink-0">
                        #{shortCode}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3 shrink-0" />
                        {displayTime}
                      </span>
                      <span className="tabular-nums">
                        {t("ordersCompletedItemCount", { count: itemCount })}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs sm:text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                      {formatPrice(Number(order.total_amount || 0), "VND")}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 text-neutral-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-neutral-400 shrink-0" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-neutral-200/70 dark:border-neutral-700/70 space-y-2 text-xs">
                    {items.length > 0 ? (
                      <div className="space-y-1">
                        {items.map((it: any, idx: number) => (
                          <div
                            key={it.id || idx}
                            className="flex items-center justify-between gap-2 text-neutral-700 dark:text-neutral-200"
                          >
                            <span className="truncate font-medium">
                              {it.service?.name ||
                                t("kitchenFallbackServiceItem")}
                            </span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                              x{it.quantity}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-neutral-400 italic">
                        {t("ordersCompletedNoItems")}
                      </p>
                    )}

                    {cleanedNote && (
                      <p className="text-[11px] italic text-neutral-500 dark:text-neutral-400 bg-white dark:bg-neutral-800 px-2.5 py-1.5 rounded-lg border border-neutral-200/60 dark:border-neutral-700 break-words">
                        {t("ordersNoteLabel")} {cleanedNote}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Load More (+10) */}
      {hasMore && !loading && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            disabled={loadingMore}
            onClick={() => void fetchPage(orders.length, true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/30 dark:hover:bg-emerald-900/50 dark:text-emerald-300 dark:border-emerald-700/60 transition-colors disabled:opacity-60"
          >
            {loadingMore ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t("ordersCompletedLoading")}</span>
              </>
            ) : (
              <span>
                {t("ordersCompletedLoadMore", {
                  count: Math.min(pageSize, Math.max(0, total - orders.length)),
                })}
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
