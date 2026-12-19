"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { useRouter } from "next/navigation";
import DashboardLayout from "../dashboard/layout";
import Link from "next/link";
import type { Booking } from "@/types/hotel";
import { Route } from "@/routers/types";
import { Eye, Calendar, User as UserIcon, Search, ArrowRight, RefreshCw, Filter, CreditCard, Users, Car, AlertTriangle } from "lucide-react";
import { useTranslation } from "react-i18next";
import Input from "@/shared/Input";
import { Dialog, Transition } from "@headlessui/react";
import ButtonPrimary from "@/shared/ButtonPrimary";
import ButtonSecondary from "@/shared/ButtonSecondary";
import { XCircle } from "lucide-react";
import { DEFAULT_LANGUAGE, isAppLanguage, toFormattingLocale } from "@/lib/locale";
import { useCurrency } from "@/hooks/useCurrency";
import {
  isExperienceOrCarBooking,
  normalizeUnitPriceToVnd,
  parseBookingMeta,
} from "@/lib/booking-meta";

export default function BookingsPage() {
  const { t, i18n } = useTranslation();
  const { formatPrice: formatCurrencyPrice } = useCurrency();
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSearching, setIsSearching] = useState(false);

  const [carLoading, setCarLoading] = useState(false);

  const handleReturnVehicle = async (cbId: string) => {
    if (!confirm(t("bookingsReturnVehicleConfirm"))) return;
    try {
      const res = await fetch(`/api/car-bookings?id=${cbId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: "IN_PROGRESS",
          status_text: "return requested",
        }),
      });
      if (res.ok) {
        alert(t("bookingsReturnVehicleSuccess"));
        } else {
        alert(t("bookingsReturnVehicleFailed"));
      }
    } catch (err) {
      console.error(err);
      alert(t("bookingsGenericError"));
    }
  };

  // Filters
  const [statusTab, setStatusTab] = useState<string>("ALL");
  const [searchKeyword, setSearchKeyword] = useState<string>("");

  // Cancel Modal State
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [bookingToCancel, setBookingToCancel] = useState<Booking | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  
  // Confirm State
  const [isConfirming, setIsConfirming] = useState<string | null>(null);

  const [cancelReason, setCancelReason] = useState("");

  useEffect(() => {
    if (!isLoading && !user) {
      router.push("/login?callbackUrl=/bookings" as Route);
    } else if (user) {
      fetchBookings();
      }
  }, [user, isLoading, router]);

  const fetchBookings = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/bookings");
      if (res.ok) {
        const data = await res.json();
        let filtered = data.filter(
          (b: any) => !isExperienceOrCarBooking(b.special_requests)
        );
        if (user?.role === "CUSTOMER") {
          filtered = filtered.filter((b: any) => b.user_id === user.id);
        }
        setBookings(filtered);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = async (query: string, status: string) => {
    setIsSearching(true);
    try {
      let url = `/api/bookings/search?query=${encodeURIComponent(query.trim())}`;
      if (status && status !== "ALL") {
        url += `&status=${status}`;
      }
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        let filtered = Array.isArray(data) ? data : [];
        filtered = filtered.filter(
          (b: any) => !isExperienceOrCarBooking(b.special_requests)
        );
        if (user?.role === "CUSTOMER") {
          filtered = filtered.filter((b: any) => b.user_id === user.id);
        }
        setBookings(filtered);
      }
    } catch (err) {
      console.error("Search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleStatusChange = (newStatus: string) => {
    setStatusTab(newStatus);
    if (searchKeyword.trim() || newStatus !== "ALL") {
      handleSearch(searchKeyword, newStatus);
    } else {
      fetchBookings();
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchKeyword.trim() || statusTab !== "ALL") {
      handleSearch(searchKeyword, statusTab);
    } else {
      fetchBookings();
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200";
      case "CONFIRMED":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border-green-200";
      case "CHECKED_IN":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200";
      case "CHECKED_OUT":
        return "bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300 border-neutral-300";
      case "CANCELLED":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const isStaff = ["ADMIN", "RECEPTIONIST"].includes(user?.role || "");

  const handleCancelBooking = async () => {
    if (!bookingToCancel) return;
    if (isStaff && !cancelReason.trim()) {
      alert(t("bookingsCancellationReasonRequired"));
      return;
    }

    setIsCancelling(true);
    try {
      const res = await fetch(`/api/bookings/${bookingToCancel.id}/cancel`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason })
      });
      if (res.ok) {
        setCancelModalOpen(false);
        setBookingToCancel(null);
        fetchBookings();
      } else {
        const err = await res.json();
        alert(err.error || t("bookingsCancelFailed"));
      }
    } catch (err) {
      console.error("Cancel error:", err);
      alert(t("bookingsCancelError"));
    } finally {
      setIsCancelling(false);
    }
  };

  const handleConfirmBooking = async (bookingId: string) => {
    setIsConfirming(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/confirm`, {
        method: "POST",
      });
      if (res.ok) {
        fetchBookings();
      } else {
        const err = await res.json();
        alert(err.error || t("bookingsConfirmFailed"));
      }
    } catch (err) {
      console.error("Confirm error:", err);
      alert(t("bookingsConfirmError"));
    } finally {
      setIsConfirming(null);
    }
  };

  const activeLanguage = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const formatMoney = (val: number) =>
    formatCurrencyPrice(normalizeUnitPriceToVnd(val), "VND");

  const statusLabels: Record<string, string> = {
    PENDING: t("bookingsStatusPending"),
    CONFIRMED: t("bookingsStatusConfirmed"),
    CHECKED_IN: t("bookingsStatusCheckedIn"),
    CHECKED_OUT: t("bookingsStatusCheckedOut"),
    CANCELLED: t("bookingsStatusCancelled"),
  };

  const statusTabs = [
    { id: "ALL", label: t("bookingsAllShort", { defaultValue: "All" }) },
    { id: "PENDING", label: t("bookingsStatusPending") },
    { id: "CONFIRMED", label: t("bookingsStatusConfirmed") },
    {
      id: "CHECKED_IN",
      label: t("bookingsCheckedInShort", { defaultValue: "Checked in" }),
    },
    { id: "CHECKED_OUT", label: t("bookingsStatusCheckedOut") },
    { id: "CANCELLED", label: t("bookingsStatusCancelled") },
  ];

  const renderBookingActions = (
    booking: Booking,
    isExp: boolean,
    isCar: boolean,
    mobileLayout = false
  ) => (
    <div
      className={
        mobileLayout
          ? "flex flex-wrap items-center gap-2 pt-3 border-t border-neutral-100 dark:border-neutral-800"
          : "flex flex-wrap items-center justify-end gap-2"
      }
    >
      {isStaff && booking.status === "PENDING" && (
        <button
          onClick={() => handleConfirmBooking(booking.id)}
          disabled={isConfirming === booking.id}
          className="inline-flex items-center px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all disabled:opacity-50"
        >
          <span>
            {isConfirming === booking.id
              ? t("bookingsConfirming")
              : t("bookingsConfirm")}
          </span>
        </button>
      )}
      {isStaff &&
        (booking.status === "CONFIRMED" || booking.status === "PENDING") && (
          <Link
            href={`/checkin?bookingId=${booking.id}`}
            className="inline-flex items-center px-3 py-1.5 rounded-xl bg-primary-6000 hover:bg-primary-700 text-white font-bold text-xs shadow-sm transition-all"
          >
            <span>{t("bookingsCheckIn")}</span>
          </Link>
        )}
      {isStaff && booking.status === "CHECKED_IN" && (
        <Link
          href={`/checkin?bookingId=${booking.id}&mode=checkout`}
          className="inline-flex items-center px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm transition-all"
        >
          <span>{t("bookingsSettleCheckout")}</span>
        </Link>
      )}
      <Link
        href={`/bookings/${booking.id}` as Route}
        className="inline-flex items-center px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 font-semibold text-xs transition-all"
      >
        <Eye className="w-3.5 h-3.5 mr-1" /> {t("bookingsViewDetails")}
      </Link>
      {!isStaff &&
        !isExp &&
        !isCar &&
        ["CONFIRMED", "CHECKED_IN"].includes(booking.status) && (
          <Link
            href={`/bookings/${booking.id}#incident-section` as Route}
            className="inline-flex items-center px-3 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/30 hover:bg-amber-200 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 font-semibold text-xs transition-all"
          >
            <AlertTriangle className="w-3.5 h-3.5 mr-1" /> {t("incShortBtn")}
          </Link>
        )}
      {(booking.status === "PENDING" ||
        (!isStaff && booking.status === "CONFIRMED")) && (
        <button
          onClick={() => {
            setBookingToCancel(booking);
            setCancelModalOpen(true);
          }}
          className="inline-flex items-center px-3 py-1.5 rounded-xl bg-red-100 dark:bg-red-900/30 hover:bg-red-200 dark:hover:bg-red-900/50 text-red-700 dark:text-red-400 font-semibold text-xs transition-all"
        >
          <XCircle className="w-3.5 h-3.5 mr-1" /> {t("bookingsCancel")}
        </button>
      )}
    </div>
  );

  const parseBookingDisplay = (booking: Booking) => {
    const { meta, cancelReason: cancelReasonText } = parseBookingMeta(
      booking.special_requests
    );
    const isExp = Boolean(meta?.isExperience);
    const isCar = Boolean(meta?.isCar);
    const isUSD = isExp || isCar;
    const displayPrice = isUSD
      ? formatCurrencyPrice(Number(booking.total_amount || 0), "USD")
      : formatMoney(booking.total_amount);
    return { meta, cancelReasonText, isExp, isCar, displayPrice };
  };

  if (isLoading || loading) {
    return (
      <div className="container py-20 text-center">
        <div className="w-8 h-8 border-4 border-primary-6000 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-neutral-500 font-medium">{t("bookingsLoading")}</p>
      </div>
    );
  }

  return (
    <DashboardLayout>
      <div className="container py-6 sm:py-12 pb-24 md:pb-12 mb-6 md:mb-16 space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-700 pb-5 sm:pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-neutral-900 dark:text-white">
            {user?.role === "CUSTOMER" ? t("bookingsCustomerTitle") : t("bookingsStaffTitle")}
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-1">
            {isStaff
              ? t("bookingsStaffSubtitle")
              : t("bookingsCustomerSubtitle")}
          </p>
        </div>

        {isStaff && (
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <Link
              href="/checkin?mode=walkin"
              className="px-4 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              <span>{t("bookingsInstantWalkIn")}</span>
            </Link>
            <Link
              href="/checkin"
              className="px-4 py-2.5 rounded-xl bg-primary-6000 hover:bg-primary-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all"
            >
              <span>{t("bookingsCheckInOutDesk")}</span>
            </Link>
          </div>
        )}
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="space-y-3 sm:space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-2 py-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap">
            {statusTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleStatusChange(tab.id)}
                className={`whitespace-nowrap shrink-0 px-3.5 py-2 rounded-full text-xs font-semibold border transition-all ${
                  statusTab === tab.id
                    ? "bg-primary-6000 text-white border-primary-6000 shadow-sm"
                    : "bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700 hover:border-neutral-300 dark:hover:border-neutral-600 hover:text-neutral-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full sm:w-auto sm:min-w-[300px]">
            <div className="relative flex-1 min-w-0">
              <Input
                placeholder={t("bookingsSearchPlaceholder")}
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                className="pl-9 h-10 text-sm rounded-xl w-full"
              />
              <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
            <button
              type="submit"
              className="shrink-0 px-4 h-10 bg-primary-6000 hover:bg-primary-700 text-white font-bold text-xs rounded-xl transition-all"
            >
              {t("bookingsSearch")}
            </button>
          </form>
        </div>
      </div>

      {/* Mobile Booking Cards */}
      <div className="md:hidden space-y-3">
        {bookings.length === 0 ? (
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl px-4 py-12 text-center text-sm text-neutral-400">
            {t("bookingsNoResults")}
          </div>
        ) : (
          bookings.map((booking) => {
            const { meta, cancelReasonText, isExp, isCar, displayPrice } =
              parseBookingDisplay(booking);

            return (
              <div
                key={booking.id}
                className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    <span className="font-mono text-sm font-bold text-neutral-900 dark:text-white">
                      {booking.id.split("-")[0].toUpperCase()}
                    </span>
                    {isExp && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                        {t("bookingsExperience")}
                      </span>
                    )}
                    {isCar && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                        {t("bookingsCarRental")}
                      </span>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-bold border ${getStatusBadge(
                      booking.status
                    )}`}
                  >
                    {statusLabels[booking.status] || booking.status}
                  </span>
                </div>

                <div>
                  {isExp ? (
                    <>
                      <div className="text-sm font-extrabold text-neutral-900 dark:text-white capitalize">
                        🧗 {meta?.title || t("bookingsExperienceFallback")}
                      </div>
                      <div className="text-xs text-neutral-500">
                        {t("bookingsExperienceService")}
                      </div>
                    </>
                  ) : isCar ? (
                    <>
                      <div className="text-sm font-extrabold text-neutral-900 dark:text-white">
                        🚗 {meta?.title || t("bookingsCarRental")}
                      </div>
                      <div className="text-xs text-neutral-500">
                        {t("bookingsSelfDriveService")}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-sm font-extrabold text-neutral-900 dark:text-white">
                        {t("bookingsRoomNumber", {
                          number: booking.room?.room_number,
                        })}
                      </div>
                      <div className="text-xs text-neutral-500">
                        {booking.room?.room_type?.name}
                      </div>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <UserIcon className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                    <span className="font-semibold text-neutral-900 dark:text-white truncate">
                      {booking.user?.full_name ||
                        booking.guest?.full_name ||
                        t("bookingsGuest")}
                    </span>
                    {booking.user?.phone && (
                      <span className="text-neutral-400 font-mono shrink-0">
                        · {booking.user.phone}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-medium text-neutral-700 dark:text-neutral-300">
                      <Calendar className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      <span>
                        {booking.check_in_date} &rarr; {booking.check_out_date}
                      </span>
                    </div>
                    <span className="text-sm font-extrabold text-neutral-900 dark:text-white shrink-0">
                      {displayPrice}
                    </span>
                  </div>
                </div>

                {booking.status === "CANCELLED" && cancelReasonText && (
                  <div className="text-[11px] text-red-600 dark:text-red-400 font-medium italic break-words bg-red-50 dark:bg-red-950/30 rounded-xl px-3 py-2">
                    {t("bookingsCancellationReason")}: {cancelReasonText}
                  </div>
                )}

                {renderBookingActions(booking, isExp, isCar, true)}
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Bookings Table */}
      <div className="hidden md:block bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-neutral-600 dark:text-neutral-300">
            <thead className="bg-neutral-50 dark:bg-neutral-800/80 text-neutral-800 dark:text-neutral-200 border-b border-neutral-200 dark:border-neutral-800">
              <tr>
                <th className="px-6 py-4 font-extrabold">{t("bookingsBookingId")}</th>
                <th className="px-6 py-4 font-extrabold">{t("bookingsRoom")}</th>
                <th className="px-6 py-4 font-extrabold">{t("bookingsGuestInfo")}</th>
                <th className="px-6 py-4 font-extrabold">{t("bookingsDates")}</th>
                <th className="px-6 py-4 font-extrabold">{t("bookingsStatus")}</th>
                <th className="px-6 py-4 font-extrabold">{t("bookingsTotalAmount")}</th>
                <th className="px-6 py-4 font-extrabold text-right">{t("bookingsQuickOperations")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-16 text-center text-neutral-400">
                    {t("bookingsNoResults")}
                  </td>
                </tr>
              ) : (
                bookings.map((booking) => {
                  const { meta, cancelReasonText, isExp, isCar, displayPrice } =
                    parseBookingDisplay(booking);

                  return (
                    <tr key={booking.id} className="hover:bg-neutral-50/80 dark:hover:bg-neutral-800/50 transition-colors">
                      <td className="px-6 py-4 font-mono font-bold text-neutral-900 dark:text-white">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{booking.id.split("-")[0].toUpperCase()}</span>
                          {isExp && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                              {t("bookingsExperience")}
                            </span>
                          )}
                          {isCar && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                              {t("bookingsCarRental")}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {isExp ? (
                          <>
                            <div className="font-extrabold text-neutral-900 dark:text-white capitalize">
                              🧗 {meta?.title || t("bookingsExperienceFallback")}
                            </div>
                            <div className="text-xs text-neutral-500">{t("bookingsExperienceService")}</div>
                          </>
                        ) : isCar ? (
                          <>
                            <div className="font-extrabold text-neutral-900 dark:text-white">
                              🚗 {meta?.title || t("bookingsCarRental")}
                            </div>
                            <div className="text-xs text-neutral-500">{t("bookingsSelfDriveService")}</div>
                          </>
                        ) : (
                          <>
                            <div className="font-extrabold text-neutral-900 dark:text-white">
                              {t("bookingsRoomNumber", { number: booking.room?.room_number })}
                            </div>
                            <div className="text-xs text-neutral-500">{booking.room?.room_type?.name}</div>
                          </>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
                          <UserIcon className="w-3.5 h-3.5 text-neutral-400" />
                          <span>{booking.user?.full_name || booking.guest?.full_name || t("bookingsGuest")}</span>
                        </div>
                        {booking.user?.phone && (
                          <div className="text-xs text-neutral-400 font-mono mt-0.5">{booking.user.phone}</div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1 font-semibold text-neutral-800 dark:text-neutral-200">
                          <Calendar className="w-3.5 h-3.5 text-neutral-400" />
                          <span>{booking.check_in_date}</span>
                        </div>
                        <div className="text-xs text-neutral-400 ml-5">&rarr; {booking.check_out_date}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center whitespace-nowrap px-2.5 py-1 rounded-lg text-xs font-bold border ${getStatusBadge(booking.status)}`}
                        >
                          {statusLabels[booking.status] || booking.status}
                        </span>
                        {booking.status === "CANCELLED" && cancelReasonText && (
                          <div className="text-[10px] text-red-600 dark:text-red-400 mt-2 font-medium italic break-words max-w-[150px]">
                            {t("bookingsCancellationReason")}: {cancelReasonText}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 font-extrabold text-neutral-900 dark:text-white">
                        {displayPrice}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {renderBookingActions(booking, isExp, isCar, false)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>


      </div>

      {/* CANCEL MODAL */}
      <Transition appear show={cancelModalOpen} as={React.Fragment}>
        <Dialog as="div" className="fixed inset-0 z-50 overflow-y-auto" onClose={() => !isCancelling && setCancelModalOpen(false)}>
          <div className="min-h-screen px-4 text-center">
            <Transition.Child
              as={React.Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0"
              enterTo="opacity-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
            >
              <Dialog.Overlay className="fixed inset-0 bg-black bg-opacity-40" />
            </Transition.Child>

            <span className="inline-block h-screen align-middle" aria-hidden="true">&#8203;</span>

            <Transition.Child
              as={React.Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <div className="inline-block w-full max-w-md p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white dark:bg-neutral-900 shadow-xl rounded-2xl">
                <Dialog.Title as="h3" className="text-lg font-medium leading-6 text-gray-900 dark:text-white">
                  {t("bookingsConfirmCancellationTitle")}
                </Dialog.Title>
                <div className="mt-2 text-sm text-gray-500 dark:text-neutral-400">
                  {t("bookingsConfirmCancellationQuestion")}{" "}
                  <span className="font-bold text-gray-800 dark:text-gray-200">
                    {bookingToCancel?.id.split("-")[0].toUpperCase()}
                  </span>
                  ?
                  {isStaff ? (
                    <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 rounded-xl font-medium text-left">
                      {t("bookingsStaffRefundNote")}
                      <textarea
                        className="w-full mt-3 p-2 rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-neutral-900 text-sm font-normal text-neutral-700 dark:text-neutral-300"
                        placeholder={t("bookingsCancellationReasonPlaceholder")}
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        rows={3}
                      />
                    </div>
                  ) : (
                    <div className="mt-4 p-3 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 rounded-xl font-medium">
                      {t("bookingsCustomerCancellationNotePrefix")}{" "}
                      <span className="font-bold">
                        {formatCurrencyPrice(
                          Math.round(
                            normalizeUnitPriceToVnd(bookingToCancel?.total_amount) * 0.1
                          ),
                          "VND"
                        )}
                      </span>
                      ). {t("bookingsCancellationIrreversible")}
                    </div>
                  )}
                </div>

                <div className="mt-6 flex justify-end gap-3">
                  <ButtonSecondary onClick={() => setCancelModalOpen(false)} disabled={isCancelling}>
                    {t("bookingsKeepBooking")}
                  </ButtonSecondary>
                  <ButtonPrimary onClick={handleCancelBooking} loading={isCancelling} className="bg-red-600 hover:bg-red-700">
                    {t("bookingsConfirmCancel")}
                  </ButtonPrimary>
                </div>
              </div>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition>

    </DashboardLayout>
  );
}
