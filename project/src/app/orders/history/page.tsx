"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Filter,
  History,
  Loader2,
  Search,
  Utensils,
  X,
} from "lucide-react";
import DashboardLayout from "@/app/dashboard/layout";
import { useAuth } from "@/lib/auth-context";
import { useCurrency } from "@/hooks/useCurrency";
import type { Route } from "@/routers/types";
import type { ServiceOrder } from "@/types/hotel";
import {
  DEFAULT_LANGUAGE,
  isAppLanguage,
  toFormattingLocale,
} from "@/lib/locale";

type DatePreset = "today" | "yesterday" | "last7" | "custom";
type CategoryFilter = "ALL" | "FOOD_BEVERAGE";

const PAGE_SIZE = 20;

interface CompletedOrdersResponse {
  orders: ServiceOrder[];
  total: number;
  from: number;
  limit: number;
  hasMore: boolean;
}

function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getLocalPresetBounds(
  preset: DatePreset,
  customStart: string,
  customEnd: string
): { startIso?: string; endIso?: string } {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );
  const endOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    23,
    59,
    59,
    999
  );

  if (preset === "today") {
    return {
      startIso: startOfToday.toISOString(),
      endIso: endOfToday.toISOString(),
    };
  }
  if (preset === "yesterday") {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 1);
    const end = new Date(endOfToday);
    end.setDate(end.getDate() - 1);
    return { startIso: start.toISOString(), endIso: end.toISOString() };
  }
  if (preset === "last7") {
    const start = new Date(startOfToday);
    start.setDate(start.getDate() - 6);
    return { startIso: start.toISOString(), endIso: endOfToday.toISOString() };
  }

  // Custom date range
  let startIso: string | undefined;
  let endIso: string | undefined;
  if (customStart) {
    const parsed = new Date(`${customStart}T00:00:00.000`);
    if (!Number.isNaN(parsed.getTime())) startIso = parsed.toISOString();
  }
  if (customEnd) {
    const parsed = new Date(`${customEnd}T23:59:59.999`);
    if (!Number.isNaN(parsed.getTime())) endIso = parsed.toISOString();
  }
  return { startIso, endIso };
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

function CompletedOrdersHistoryContent() {
  const { t, i18n } = useTranslation();
  const { user, isLoading } = useAuth();
  const { formatPrice } = useCurrency();
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeLanguage = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const formattingLocale = toFormattingLocale(activeLanguage);

  const todayStr = toDateInputValue(new Date());
  const weekAgoDate = new Date();
  weekAgoDate.setDate(weekAgoDate.getDate() - 6);
  const weekAgoStr = toDateInputValue(weekAgoDate);

  const initialCategory: CategoryFilter =
    searchParams?.get("category")?.toUpperCase().includes("FOOD")
      ? "FOOD_BEVERAGE"
      : "ALL";

  const [datePreset, setDatePreset] = useState<DatePreset>("today");
  const [customStartDate, setCustomStartDate] = useState(weekAgoStr);
  const [customEndDate, setCustomEndDate] = useState(todayStr);
  const [categoryFilter, setCategoryFilter] =
    useState<CategoryFilter>(initialCategory);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (user?.role === "KITCHEN") {
      setCategoryFilter("FOOD_BEVERAGE");
    }
  }, [user?.role]);

  useEffect(() => {
    if (!isLoading && (!user || !["ADMIN", "KITCHEN", "RECEPTIONIST"].includes(user.role))) {
      router.push("/dashboard");
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchHistory = useCallback(async () => {
    if (!user || !["ADMIN", "KITCHEN", "RECEPTIONIST"].includes(user.role)) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const from = (page - 1) * PAGE_SIZE;
      const { startIso, endIso } = getLocalPresetBounds(
        datePreset,
        customStartDate,
        customEndDate
      );

      const params = new URLSearchParams({
        scope: "completed",
        from: String(from),
        limit: String(PAGE_SIZE),
      });
      if (startIso) params.set("startIso", startIso);
      if (endIso) params.set("endIso", endIso);
      if (categoryFilter === "FOOD_BEVERAGE") {
        params.set("category", "FOOD,BEVERAGE");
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
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setTotal(typeof data.total === "number" ? data.total : 0);
    } catch (err: any) {
      setError(err?.message || t("ordersCompletedLoadError"));
      setOrders([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [
    categoryFilter,
    customEndDate,
    customStartDate,
    datePreset,
    debouncedSearch,
    page,
    t,
    user,
  ]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const handlePresetChange = (preset: DatePreset) => {
    setDatePreset(preset);
    setPage(1);
  };

  const toggleExpand = (orderId: string) => {
    setExpandedIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(total, page * PAGE_SIZE);
  const backHref = (
    user?.role === "KITCHEN" ? "/dashboard/kitchen" : "/orders"
  ) as Route;

  const formatCompletedAt = (iso?: string) => {
    if (!iso) return "—";
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString(formattingLocale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
  };

  if (isLoading || !user) {
    return (
      <DashboardLayout>
        <div className="container py-20 flex items-center justify-center gap-2 text-neutral-500">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>{t("ordersLoading")}</span>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="container py-6 sm:py-10 px-4 sm:px-6 pb-24 space-y-6">
        {/* Header */}
        <div className="space-y-2">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-neutral-600 hover:text-primary-6000 dark:text-neutral-300 dark:hover:text-primary-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t("ordersHistoryBack")}</span>
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white flex items-center gap-2.5">
                <History className="w-7 h-7 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{t("ordersHistoryTitle")}</span>
              </h1>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                {t("ordersHistorySubtitle")}
              </p>
            </div>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 w-fit tabular-nums">
              {t("ordersHistoryTotalBadge", { count: total })}
            </span>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white dark:bg-neutral-800 rounded-3xl border border-neutral-200 dark:border-neutral-700 p-4 sm:p-5 space-y-4 shadow-sm">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Date presets */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <Calendar className="w-4 h-4 text-neutral-400 mr-1 shrink-0" />
              {(
                [
                  { id: "today", label: t("ordersHistoryDateToday") },
                  { id: "yesterday", label: t("ordersHistoryDateYesterday") },
                  { id: "last7", label: t("ordersHistoryDateLast7") },
                  { id: "custom", label: t("ordersHistoryDateCustom") },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePresetChange(opt.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                    datePreset === opt.id
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "bg-neutral-100 dark:bg-neutral-900 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Category filter */}
            {user.role !== "KITCHEN" && (
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-neutral-400 shrink-0" />
                <div className="flex bg-neutral-100 dark:bg-neutral-900 rounded-xl p-1 border border-neutral-200 dark:border-neutral-700">
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter("ALL");
                      setPage(1);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                      categoryFilter === "ALL"
                        ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm"
                        : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                    }`}
                  >
                    {t("ordersAllServices")}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter("FOOD_BEVERAGE");
                      setPage(1);
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1 ${
                      categoryFilter === "FOOD_BEVERAGE"
                        ? "bg-orange-600 text-white shadow-sm"
                        : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                    }`}
                  >
                    <Utensils className="w-3 h-3" />
                    <span>{t("ordersKitchenFoodOnly")}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {datePreset === "custom" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  {t("ordersHistoryFromDate")}
                </label>
                <input
                  type="date"
                  value={customStartDate}
                  max={customEndDate || undefined}
                  onChange={(e) => {
                    setCustomStartDate(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-neutral-500 mb-1">
                  {t("ordersHistoryToDate")}
                </label>
                <input
                  type="date"
                  value={customEndDate}
                  min={customStartDate || undefined}
                  onChange={(e) => {
                    setCustomEndDate(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={t("ordersHistorySearchPlaceholder")}
              aria-label={t("ordersHistorySearchPlaceholder")}
              className="w-full pl-9 pr-9 py-2.5 text-sm rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 text-neutral-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                aria-label={t("ordersCompletedClearSearch")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void fetchHistory()}
              className="font-bold underline shrink-0"
            >
              {t("ordersCompletedRetry")}
            </button>
          </div>
        )}

        {/* Desktop Table */}
        <div className="hidden md:block bg-white dark:bg-neutral-800 rounded-3xl border border-neutral-200 dark:border-neutral-700 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-neutral-200 dark:divide-neutral-700 text-left text-sm">
              <thead className="bg-neutral-50 dark:bg-neutral-900/60 text-xs font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                <tr>
                  <th className="px-5 py-3.5">{t("ordersHistoryColOrder")}</th>
                  <th className="px-5 py-3.5">{t("ordersHistoryColRoom")}</th>
                  <th className="px-5 py-3.5">{t("ordersHistoryColItems")}</th>
                  <th className="px-5 py-3.5 text-right">{t("ordersHistoryColTotal")}</th>
                  <th className="px-5 py-3.5 text-right">{t("ordersHistoryColCompletedAt")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-neutral-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {t("ordersCompletedLoading")}
                      </span>
                    </td>
                  </tr>
                ) : orders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-neutral-500">
                      {t("ordersHistoryEmpty")}
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => {
                    const isExpanded = Boolean(expandedIds[order.id]);
                    const items = Array.isArray(order.items) ? order.items : [];
                    const itemCount = items.reduce(
                      (sum, it: any) => sum + Number(it?.quantity || 0),
                      0
                    );
                    const itemsSummary = items
                      .map(
                        (it: any) =>
                          `${it.service?.name || t("kitchenFallbackServiceItem")} x${it.quantity}`
                      )
                      .join(", ");
                    const cleanedNote = cleanOrderNotes(order.notes);
                    const roomNumber =
                      (order.booking as any)?.room?.room_number || "—";

                    return (
                      <React.Fragment key={order.id}>
                        <tr
                          onClick={() => toggleExpand(order.id)}
                          className="cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900/40 transition-colors"
                        >
                          <td className="px-5 py-3.5 font-mono font-bold text-neutral-900 dark:text-white whitespace-nowrap">
                            #{order.id.slice(-6)}
                          </td>
                          <td className="px-5 py-3.5 font-bold whitespace-nowrap">
                            {t("kitchenRoom")} {roomNumber}
                          </td>
                          <td className="px-5 py-3.5 max-w-md">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 shrink-0 tabular-nums">
                                {t("ordersCompletedItemCount", { count: itemCount })}
                              </span>
                              <span className="truncate text-neutral-600 dark:text-neutral-300 text-xs">
                                {itemsSummary || t("ordersCompletedNoItems")}
                              </span>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 text-right font-extrabold text-emerald-700 dark:text-emerald-400 whitespace-nowrap tabular-nums">
                            {formatPrice(Number(order.total_amount || 0), "VND")}
                          </td>
                          <td className="px-5 py-3.5 text-right text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                              {formatCompletedAt(order.updated_at || order.created_at)}
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4" />
                              ) : (
                                <ChevronDown className="w-4 h-4" />
                              )}
                            </span>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-neutral-50/80 dark:bg-neutral-900/50">
                            <td colSpan={5} className="px-5 py-3.5 text-xs space-y-2">
                              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-neutral-500">
                                <span className="font-mono">ID: {order.id}</span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {items.map((it: any, idx: number) => (
                                  <div
                                    key={it.id || idx}
                                    className="flex items-center justify-between gap-2 bg-white dark:bg-neutral-800 px-3 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700"
                                  >
                                    <span className="font-medium truncate">
                                      {it.service?.name ||
                                        t("kitchenFallbackServiceItem")}
                                    </span>
                                    <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                                      x{it.quantity}
                                    </span>
                                  </div>
                                ))}
                              </div>
                              {cleanedNote && (
                                <p className="italic text-neutral-500">
                                  {t("ordersNoteLabel")} {cleanedNote}
                                </p>
                              )}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="md:hidden space-y-3">
          {loading ? (
            <div className="bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-8 text-center text-sm text-neutral-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t("ordersCompletedLoading")}</span>
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 p-8 text-center text-sm text-neutral-500">
              {t("ordersHistoryEmpty")}
            </div>
          ) : (
            orders.map((order) => {
              const isExpanded = Boolean(expandedIds[order.id]);
              const items = Array.isArray(order.items) ? order.items : [];
              const itemCount = items.reduce(
                (sum, it: any) => sum + Number(it?.quantity || 0),
                0
              );
              const cleanedNote = cleanOrderNotes(order.notes);
              const roomNumber =
                (order.booking as any)?.room?.room_number || "—";

              return (
                <div
                  key={order.id}
                  className="bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 overflow-hidden shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => toggleExpand(order.id)}
                    aria-expanded={isExpanded}
                    className="w-full p-3.5 text-left flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-neutral-900 dark:text-white">
                          {t("kitchenRoom")} {roomNumber}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-neutral-500">
                          #{order.id.slice(-6)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-neutral-500">
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatCompletedAt(order.updated_at || order.created_at)}
                        </span>
                        <span className="tabular-nums">
                          {t("ordersCompletedItemCount", { count: itemCount })}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {formatPrice(Number(order.total_amount || 0), "VND")}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-neutral-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-neutral-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-neutral-100 dark:border-neutral-700 space-y-1.5 text-xs">
                      {items.map((it: any, idx: number) => (
                        <div
                          key={it.id || idx}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium">
                            {it.service?.name || t("kitchenFallbackServiceItem")}
                          </span>
                          <span className="font-bold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                            x{it.quantity}
                          </span>
                        </div>
                      ))}
                      {cleanedNote && (
                        <p className="text-[11px] italic text-neutral-500 pt-1">
                          {t("ordersNoteLabel")} {cleanedNote}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        {total > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 px-4 py-3 text-xs">
            <span className="text-neutral-500 dark:text-neutral-400 tabular-nums">
              {t("ordersHistoryShowingRange", {
                from: rangeStart,
                to: rangeEnd,
                total,
              })}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{t("ordersHistoryPrevPage")}</span>
              </button>
              <span className="font-bold text-neutral-700 dark:text-neutral-200 px-2 tabular-nums">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl font-bold border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <span>{t("ordersHistoryNextPage")}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

export default function CompletedOrdersHistoryPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="container py-20 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
          </div>
        </DashboardLayout>
      }
    >
      <CompletedOrdersHistoryContent />
    </Suspense>
  );
}
