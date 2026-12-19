"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import DashboardLayout from "../dashboard/layout";
import { useRouter } from "next/navigation";
import {
  Shirt,
  Clock,
  Check,
  X,
  Search,
  AlertCircle,
  User,
  Calendar,
  Clipboard,
  RefreshCw,
  Truck,
  DoorOpen,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_LANGUAGE,
  isAppLanguage,
  toFormattingLocale,
} from "@/lib/locale";
import { useCurrency } from "@/hooks/useCurrency";

export default function LaundryOrdersHubPage() {
  const { t, i18n } = useTranslation();
  const { formatPrice } = useCurrency();
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [laundryOrders, setLaundryOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<
    "ALL" | "PENDING" | "ACTIVE" | "COMPLETED"
  >("ALL");

  const fetchLaundryOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/laundry-bookings");
      if (res.ok) {
        const data = await res.json();
        setLaundryOrders(data || []);
      }
    } catch (err) {
      console.error("Failed to fetch laundry orders:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isLoading) {
      if (
        !user ||
        !["ADMIN", "RECEPTIONIST", "HOUSEKEEPING"].includes(user.role)
      ) {
        router.push("/dashboard");
      } else {
        fetchLaundryOrders();
        const interval = setInterval(fetchLaundryOrders, 10000);
        return () => clearInterval(interval);
      }
    }
  }, [user, isLoading, router, fetchLaundryOrders]);

  const handleUpdateStatus = async (
    id: string,
    status: string,
    statusText: string
  ) => {
    if (
      statusText === "rejected" &&
      !confirm(t("laundryOrdersRejectConfirm"))
    ) {
      return;
    }

    try {
      const res = await fetch(`/api/laundry-bookings?id=${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, status_text: statusText }),
      });
      if (res.ok) {
        fetchLaundryOrders();
      } else {
        alert(t("carOrdersUpdateFailed"));
      }
    } catch (e) {
      console.error(e);
      alert(t("carOrdersUpdateError"));
    }
  };

  if (isLoading || loading) {
    return (
      <DashboardLayout>
        <div className="container py-20 text-center">
          <div className="w-10 h-10 border-4 border-primary-6000 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-neutral-500 dark:text-neutral-400 font-semibold">
            {t("laundryOrdersLoading")}
          </p>
        </div>
      </DashboardLayout>
    );
  }

  const filteredOrders = laundryOrders.filter((order) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      (order.room_number || "").toLowerCase().includes(query) ||
      (order.booking?.room?.room_number || "").toLowerCase().includes(query) ||
      (order.booking?.user?.full_name || "").toLowerCase().includes(query) ||
      (order.booking?.guest?.full_name || "").toLowerCase().includes(query) ||
      (order.service_type || "").toLowerCase().includes(query);

    if (!matchesSearch) return false;

    if (activeTab === "PENDING") {
      return order.status_text === "pending";
    }
    if (activeTab === "ACTIVE") {
      return [
        "assigned",
        "washing",
        "washed",
        "ready_to_receive",
        "delivering",
      ].includes(order.status_text);
    }
    if (activeTab === "COMPLETED") {
      return ["delivered", "rejected"].includes(order.status_text);
    }
    return true;
  });

  const activeLanguage = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const formattingLocale = toFormattingLocale(activeLanguage);

  const getStatusBadge = (statusText: string) => {
    switch (statusText) {
      case "pending":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-700/60">
            ⏳ {t("laundryOrdersStatusPending")}
          </span>
        );
      case "assigned":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200 dark:bg-purple-900/40 dark:text-purple-200 dark:border-purple-700/60">
            👤 {t("laundryOrdersStatusAssigned")}
          </span>
        );
      case "washing":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-700/60 animate-pulse">
            🌀 {t("laundryOrdersStatusWashing")}
          </span>
        );
      case "washed":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-200 dark:border-indigo-700/60">
            👕 {t("laundryOrdersStatusWashed")}
          </span>
        );
      case "ready_to_receive":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200 dark:bg-orange-900/40 dark:text-orange-200 dark:border-orange-700/60 animate-pulse">
            🚪 {t("laundryOrdersStatusReady")}
          </span>
        );
      case "delivering":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-900/40 dark:text-sky-200 dark:border-sky-700/60">
            🚚 {t("laundryOrdersStatusDelivering")}
          </span>
        );
      case "delivered":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-700/60">
            ✅ {t("laundryOrdersStatusDelivered")}
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/40 dark:text-red-200 dark:border-red-700/60">
            ❌ {t("carOrdersStatusRejected")}
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-neutral-100 text-neutral-800 border border-neutral-200 dark:bg-neutral-700 dark:text-neutral-200 dark:border-neutral-600">
            {statusText}
          </span>
        );
    }
  };

  return (
    <DashboardLayout>
      <div className="container py-6 sm:py-10 px-4 sm:px-6 pb-28 max-w-7xl mx-auto space-y-5 sm:space-y-6">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-neutral-800 p-4 sm:p-6 rounded-3xl border border-neutral-200 dark:border-neutral-700 shadow-sm">
          <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
            <div className="w-11 h-11 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-primary-50 dark:bg-primary-900/40 text-primary-6000 dark:text-primary-400 flex items-center justify-center">
              <Shirt className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-neutral-900 dark:text-white leading-tight">
                {t("laundryOrdersTitle")}
              </h1>
              <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                {t("laundryOrdersSubtitle")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={fetchLaundryOrders}
            className="self-start md:self-auto px-4 py-2.5 bg-neutral-50 dark:bg-neutral-900/60 hover:bg-neutral-100 dark:hover:bg-neutral-700 border border-neutral-200 dark:border-neutral-600 rounded-xl text-xs font-bold transition-colors flex items-center gap-2 text-neutral-700 dark:text-neutral-200 shrink-0"
          >
            <RefreshCw className="w-4 h-4 shrink-0" />
            <span>{t("carOrdersReload")}</span>
          </button>
        </div>

        {/* Tab Controls and Search Bar */}
        <div className="flex flex-col md:flex-row gap-3 sm:gap-4 items-stretch md:items-center justify-between">
          <div className="flex bg-neutral-100 dark:bg-neutral-800 p-1.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 w-full md:w-fit max-w-full overflow-x-auto hiddenScrollbar gap-1">
            {[
              { id: "ALL", name: t("laundryOrdersTabAll") },
              { id: "PENDING", name: t("laundryOrdersTabPending") },
              { id: "ACTIVE", name: t("laundryOrdersTabActive") },
              { id: "COMPLETED", name: t("laundryOrdersTabHistory") },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3.5 sm:px-4 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? "bg-primary-6000 text-white shadow-sm"
                    : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-neutral-700/70"
                }`}
              >
                {tab.name}
              </button>
            ))}
          </div>

          <div className="relative flex-grow md:max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
            <input
              type="text"
              placeholder={t("laundryOrdersSearchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder-neutral-400 dark:placeholder-neutral-400 text-sm focus:ring-primary-500 focus:border-primary-500 shadow-sm"
            />
          </div>
        </div>

        {/* Grid List */}
        {filteredOrders.length === 0 ? (
          <div className="py-16 sm:py-20 px-4 text-center bg-white dark:bg-neutral-800 rounded-3xl border border-neutral-200 dark:border-neutral-700 shadow-sm">
            <AlertCircle className="w-12 h-12 text-neutral-400 mx-auto mb-3" />
            <p className="text-neutral-600 dark:text-neutral-300 font-medium text-base sm:text-lg">
              {t("laundryOrdersNoResults")}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
            {filteredOrders.map((order) => {
              const formattedPrice = formatPrice(
                Number(order.total_amount || 0),
                "VND"
              );
              const formattedDate = new Date(order.created_at).toLocaleString(
                formattingLocale,
                {
                  hour: "2-digit",
                  minute: "2-digit",
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                }
              );

              return (
                <div
                  key={order.id}
                  className="bg-white dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-3xl border border-neutral-200 dark:border-neutral-700 p-4 sm:p-6 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md transition-shadow"
                >
                  <div className="space-y-4">
                    {/* Top Info Line */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="inline-flex items-center gap-1.5 bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-200 border border-primary-100 dark:border-primary-700/50 font-bold px-3 py-1 rounded-full text-xs whitespace-nowrap">
                          <DoorOpen className="w-3.5 h-3.5 shrink-0" />
                          {t("bookingsRoomNumber", {
                            number:
                              order.booking?.room?.room_number ||
                              order.room_number ||
                              "—",
                          })}
                        </span>
                        <span className="text-xs font-mono font-semibold text-neutral-500 dark:text-neutral-400">
                          #{order.id.split("-")[0].toUpperCase()}
                        </span>
                      </div>
                      {getStatusBadge(order.status_text)}
                    </div>

                    {/* Customer & Order Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 bg-neutral-50 dark:bg-neutral-900/60 p-4 rounded-2xl border border-neutral-200/70 dark:border-neutral-700/80 text-sm">
                      <div className="space-y-1 min-w-0">
                        <span className="text-neutral-500 dark:text-neutral-400 font-semibold text-[11px] uppercase tracking-wide block">
                          {t("carOrdersCustomer")}:
                        </span>
                        <span className="font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5 truncate">
                          <User className="w-4 h-4 text-neutral-400 shrink-0" />
                          <span className="truncate">
                            {order.booking?.user?.full_name ||
                              order.booking?.guest?.full_name ||
                              t("carOrdersAnonymous")}
                          </span>
                        </span>
                      </div>
                      <div className="space-y-1 min-w-0">
                        <span className="text-neutral-500 dark:text-neutral-400 font-semibold text-[11px] uppercase tracking-wide block">
                          {t("laundryOrdersServiceType")}:
                        </span>
                        <span className="font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5 truncate">
                          <Shirt className="w-4 h-4 text-neutral-400 shrink-0" />
                          <span className="truncate">
                            {order.service_type === "Wash & Fold"
                              ? t("laundryOrdersWashFold")
                              : order.service_type === "Dry Cleaning"
                                ? t("laundryOrdersDryCleaning")
                                : t("laundryOrdersPressingOnly")}
                          </span>
                        </span>
                      </div>
                      <div className="col-span-1 sm:col-span-2 border-t border-neutral-200/70 dark:border-neutral-700/80 pt-3 flex flex-wrap items-end justify-between gap-2">
                        <div className="space-y-0.5">
                          <span className="text-neutral-500 dark:text-neutral-400 font-semibold text-[11px] uppercase tracking-wide block">
                            {t("laundryOrdersOrderedAt")}:
                          </span>
                          <span className="font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 text-xs sm:text-sm tabular-nums">
                            <Calendar className="w-4 h-4 text-neutral-400 shrink-0" />
                            {formattedDate}
                          </span>
                        </div>
                        <div className="text-right space-y-0.5">
                          <span className="text-neutral-500 dark:text-neutral-400 font-semibold text-[11px] uppercase tracking-wide block">
                            {t("carOrdersTotalServiceFee")}:
                          </span>
                          <span className="font-extrabold text-rose-600 dark:text-rose-400 text-base tabular-nums">
                            {formattedPrice}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Clothing Items List */}
                    <div className="bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200/70 dark:border-neutral-700/80 p-4 rounded-2xl space-y-2.5">
                      <span className="text-[11px] text-neutral-500 dark:text-neutral-400 uppercase font-bold tracking-wide block">
                        {t("laundryOrdersClothingList")}:
                      </span>
                      <div className="space-y-1.5">
                        {order.items?.map((item: any, idx: number) => (
                          <div
                            key={idx}
                            className="flex justify-between items-center gap-3 text-xs sm:text-sm text-neutral-800 dark:text-neutral-200"
                          >
                            <span className="font-semibold min-w-0 truncate">
                              {item.quantity}x{" "}
                              {item.service?.name.replace("Laundry - ", "")}
                            </span>
                            <span className="font-mono text-xs text-neutral-500 dark:text-neutral-400 shrink-0 tabular-nums">
                              (
                              {t("laundryOrdersPricePerItem", {
                                price: formatPrice(
                                  Number(item.unit_price || 0),
                                  "VND"
                                ),
                              })}
                              )
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Customer Notes */}
                    {order.customer_notes && (
                      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700/50 p-3.5 rounded-2xl text-xs text-neutral-800 dark:text-neutral-200 flex items-start gap-2">
                        <Clipboard className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <strong className="font-bold text-amber-800 dark:text-amber-300">
                            {t("laundryOrdersCustomerNotes")}:
                          </strong>{" "}
                          {order.customer_notes}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Actions Buttons */}
                  <div className="flex flex-wrap justify-end items-center gap-2 sm:gap-3 pt-4 border-t border-neutral-200/70 dark:border-neutral-700 w-full">
                    {user?.role === "HOUSEKEEPING" ? (
                      <>
                        {order.status_text === "pending" && (
                          <span className="text-xs text-neutral-500 dark:text-neutral-400 italic">
                            ⏳ {t("laundryOrdersWaitingApproval")}
                          </span>
                        )}

                        {order.status_text === "assigned" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStatus(
                                order.id,
                                "IN_PROGRESS",
                                "washing"
                              )
                            }
                            className="px-5 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/30 dark:hover:bg-red-900/50 dark:text-red-300 border border-red-200 dark:border-red-700/60 rounded-xl font-bold text-xs transition-colors"
                          >
                            🌀 {t("laundryOrdersStartWashing")}
                          </button>
                        )}

                        {order.status_text === "washing" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStatus(
                                order.id,
                                "IN_PROGRESS",
                                "washed"
                              )
                            }
                            className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs shadow-sm transition-colors"
                          >
                            👕 {t("laundryOrdersMarkWashed")}
                          </button>
                        )}

                        {order.status_text === "washed" && (
                          <span className="text-xs text-neutral-500 dark:text-neutral-400 italic flex items-center gap-1.5">
                            ⏳ {t("laundryOrdersWaitingCustomerReady")}
                          </span>
                        )}

                        {order.status_text === "ready_to_receive" && (
                          <span className="text-xs text-neutral-500 dark:text-neutral-400 italic">
                            ⏳ {t("laundryOrdersWaitingDeliveryApproval")}
                          </span>
                        )}

                        {order.status_text === "delivering" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStatus(
                                order.id,
                                "COMPLETED",
                                "delivered"
                              )
                            }
                            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-sm transition-colors flex items-center gap-1.5"
                          >
                            <Truck className="w-4 h-4" />{" "}
                            {t("laundryOrdersMarkDelivered")}
                          </button>
                        )}

                        {order.status_text === "delivered" && (
                          <span className="text-xs text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
                            ✅ {t("laundryOrdersDeliveredAndCharged")}
                          </span>
                        )}

                        {order.status_text === "rejected" && (
                          <span className="text-xs text-red-600 dark:text-red-400 font-bold">
                            {t("laundryOrdersRejected")}
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        {order.status_text === "pending" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateStatus(
                                  order.id,
                                  "CANCELLED",
                                  "rejected"
                                )
                              }
                              className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-600 hover:bg-neutral-50 dark:hover:bg-neutral-700 text-red-600 dark:text-red-400 font-bold text-xs transition-colors flex items-center gap-1"
                            >
                              <X className="w-3.5 h-3.5" />{" "}
                              {t("carOrdersReject")}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateStatus(
                                  order.id,
                                  "IN_PROGRESS",
                                  "assigned"
                                )
                              }
                              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs shadow-sm transition-colors flex items-center gap-1.5"
                            >
                              <Check className="w-4 h-4" />{" "}
                              {t("laundryOrdersApproveAndAssign")}
                            </button>
                          </>
                        )}

                        {order.status_text === "assigned" && (
                          <span className="text-xs text-neutral-500 dark:text-neutral-400 italic flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-purple-500 animate-spin" />{" "}
                            {t("laundryOrdersAssignedWaitingPickup", {
                              room:
                                order.booking?.room?.room_number ||
                                order.room_number ||
                                "—",
                            })}
                          </span>
                        )}

                        {order.status_text === "washing" && (
                          <span className="text-xs text-amber-700 dark:text-amber-300 font-bold flex items-center gap-1.5">
                            <Clock className="w-4 h-4 text-amber-500 animate-spin" />{" "}
                            {t("laundryOrdersHousekeepingWashing")}
                          </span>
                        )}

                        {order.status_text === "washed" && (
                          <span className="text-xs text-indigo-700 dark:text-indigo-300 font-bold flex items-center gap-1.5">
                            <Truck className="w-4 h-4 text-indigo-500" />{" "}
                            {t("laundryOrdersWaitingCustomerReady")}
                          </span>
                        )}

                        {order.status_text === "ready_to_receive" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateStatus(
                                order.id,
                                "IN_PROGRESS",
                                "delivering"
                              )
                            }
                            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-xs shadow-sm transition-colors flex items-center gap-1.5"
                          >
                            <Check className="w-4 h-4" />{" "}
                            {t("laundryOrdersApproveDelivery")}
                          </button>
                        )}

                        {order.status_text === "delivering" && (
                          <span className="text-xs text-blue-700 dark:text-blue-300 font-bold flex items-center gap-1.5">
                            🚚 {t("laundryOrdersReturningItems")}
                          </span>
                        )}

                        {order.status_text === "delivered" && (
                          <span className="text-xs text-emerald-700 dark:text-emerald-300 font-bold flex items-center gap-1.5">
                            ✅ {t("laundryOrdersDeliveredAndCharged")}
                          </span>
                        )}

                        {order.status_text === "rejected" && (
                          <span className="text-xs text-red-600 dark:text-red-400 font-bold">
                            {t("laundryOrdersRejected")}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
