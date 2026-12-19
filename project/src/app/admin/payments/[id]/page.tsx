"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  BedDouble,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  FileQuestion,
  FileText,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingBag,
  User,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_LANGUAGE,
  isAppLanguage,
  toFormattingLocale,
} from "@/lib/locale";
import { useCurrency } from "@/hooks/useCurrency";
import { normalizeUnitPriceToVnd } from "@/lib/booking-meta";
import type { Route } from "@/routers/types";
import type {
  BookingStatus,
  OrderStatus,
  PaymentMethod,
  ServiceCategory,
  UserRole,
} from "@/types/hotel";
import {
  calculateNights,
  formatDateOnly,
  formatDateTime,
  formatExactVnd,
  formatUsd,
  type PaymentAction,
  type PaymentDetail,
  type PaymentSourceType,
} from "@/lib/admin-payments";
import {
  PaymentCategoryBadge,
  PaymentStatusBadge,
} from "@/components/admin/PaymentBadges";
import { PaymentActionModal } from "@/components/admin/PaymentActionModal";

interface FeedbackBanner {
  type: "success" | "error";
  message: string;
}

export default function AdminPaymentDetailPage() {
  const params = useParams();
  const rawId = params?.id;
  const paymentId = Array.isArray(rawId) ? rawId[0] : rawId || "";

  const { t, i18n } = useTranslation();
  const { currency, formatPrice: formatCurrencyPrice } = useCurrency();
  const language = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const formattingLocale = toFormattingLocale(language);

  const [payment, setPayment] = useState<PaymentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<FeedbackBanner | null>(null);

  const [pendingAction, setPendingAction] = useState<PaymentAction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const fetchPayment = useCallback(async () => {
    if (!paymentId) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setNotFound(false);

    try {
      const res = await fetch(
        `/api/admin/payments/${encodeURIComponent(paymentId)}`,
        { cache: "no-store" }
      );

      if (res.status === 404) {
        setPayment(null);
        setNotFound(true);
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || t("adminPaymentsDetailLoadError"));
      }

      setPayment(data as PaymentDetail);
    } catch (err: any) {
      console.error("Failed to fetch payment detail:", err);
      setError(err?.message || t("adminPaymentsDetailLoadError"));
    } finally {
      setLoading(false);
    }
  }, [paymentId, t]);

  useEffect(() => {
    fetchPayment();
  }, [fetchPayment]);

  const handleCopy = async (key: string, value: string | null | undefined) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch (err) {
      console.error("Failed to copy text:", err);
      setBanner({
        type: "error",
        message: t("adminPaymentsCopyError"),
      });
    }
  };

  const handleConfirmAction = async () => {
    if (!payment || !pendingAction) return;
    setIsSubmitting(true);
    setModalError(null);
    setBanner(null);

    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: payment.id, action: pendingAction }),
      });

      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          result.error ||
            (pendingAction === "approve"
              ? t("adminPaymentsApproveError", { message: "" })
              : t("adminPaymentsRejectError", { message: "" }))
        );
      }

      const completedAction = pendingAction;
      setPendingAction(null);
      setBanner({
        type: "success",
        message:
          completedAction === "approve"
            ? t("adminPaymentsApproveSuccess")
            : t("adminPaymentsRejectSuccess"),
      });
      await fetchPayment();
    } catch (err: any) {
      const message =
        pendingAction === "approve"
          ? t("adminPaymentsApproveError", { message: err.message })
          : t("adminPaymentsRejectError", { message: err.message });
      setModalError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getPaymentMethodLabel = (method: PaymentMethod): string => {
    switch (method) {
      case "TRANSFER":
        return t("adminPaymentsMethodTransfer");
      case "CARD":
        return t("adminPaymentsMethodCard");
      case "CASH":
        return t("adminPaymentsMethodCash");
      case "MOMO":
        return t("adminPaymentsMethodMomo");
      case "VNPAY":
        return t("adminPaymentsMethodVnpay");
      default:
        return method;
    }
  };

  const getSourceLabel = (source: PaymentSourceType): string => {
    switch (source) {
      case "payos_vietqr":
        return t("adminPaymentsSourcePayOS");
      case "checkout":
        return t("adminPaymentsSourceCheckout");
      case "experience_deposit":
        return t("adminPaymentsSourceExperienceDeposit");
      case "manual_confirmation":
        return t("adminPaymentsSourceManualConfirm");
      default:
        return t("adminPaymentsSourceOther");
    }
  };

  const getBookingStatusLabel = (status: BookingStatus): string => {
    switch (status) {
      case "PENDING":
        return t("bookingsStatusPending");
      case "CONFIRMED":
        return t("bookingsStatusConfirmed");
      case "CHECKED_IN":
        return t("bookingsStatusCheckedIn");
      case "CHECKED_OUT":
        return t("bookingsStatusCheckedOut");
      case "CANCELLED":
        return t("bookingsStatusCancelled");
      default:
        return status;
    }
  };

  const getOrderStatusLabel = (status: OrderStatus): string => {
    switch (status) {
      case "PENDING":
        return t("adminPaymentsOrderStatusPending");
      case "IN_PROGRESS":
        return t("adminPaymentsOrderStatusInProgress");
      case "COMPLETED":
        return t("adminPaymentsOrderStatusCompleted");
      case "CANCELLED":
        return t("adminPaymentsOrderStatusCancelled");
      default:
        return status;
    }
  };

  const getServiceCategoryLabel = (category: ServiceCategory): string => {
    switch (category) {
      case "FOOD":
        return t("adminServicesCategoryFood");
      case "BEVERAGE":
        return t("adminServicesCategoryBeverage");
      case "LAUNDRY":
        return t("adminServicesCategoryLaundry");
      case "AMENITY":
        return t("adminServicesCategoryAmenity");
      case "OTHER":
        return t("adminServicesCategoryOther");
      default:
        return category;
    }
  };

  const getUserRoleLabel = (role: UserRole): string => {
    switch (role) {
      case "ADMIN":
        return t("adminPaymentsRoleAdmin");
      case "RECEPTIONIST":
        return t("adminPaymentsRoleReceptionist");
      case "HOUSEKEEPING":
        return t("adminPaymentsRoleHousekeeping");
      case "KITCHEN":
        return t("adminPaymentsRoleKitchen");
      case "CUSTOMER":
        return t("adminPaymentsRoleCustomer");
      default:
        return role;
    }
  };

  const renderCopyButton = (
    copyKey: string,
    value: string | null | undefined,
    ariaLabel: string
  ) => {
    if (!value) return null;
    const isCopied = copiedKey === copyKey;
    return (
      <button
        type="button"
        onClick={() => handleCopy(copyKey, value)}
        aria-label={isCopied ? t("adminPaymentsCopied") : ariaLabel}
        title={isCopied ? t("adminPaymentsCopied") : ariaLabel}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:text-white dark:hover:bg-neutral-700 transition-colors shrink-0"
      >
        {isCopied ? (
          <>
            <Check className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
            <span className="text-green-700 dark:text-green-400">
              {t("adminPaymentsCopied")}
            </span>
          </>
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </button>
    );
  };

  const backLink = (
    <Link
      href={"/admin/payments" as Route}
      className="inline-flex items-center gap-2 text-sm font-semibold text-neutral-600 hover:text-primary-6000 dark:text-neutral-300 dark:hover:text-primary-400 transition-colors"
    >
      <ArrowLeft className="w-4 h-4" />
      <span>{t("adminPaymentsDetailBack")}</span>
    </Link>
  );

  if (loading) {
    return (
      <div className="p-4 sm:p-6 md:p-8 pb-24 lg:pb-12 space-y-6 bg-neutral-50/50 dark:bg-neutral-900/40 min-h-screen animate-pulse">
        <div className="h-5 w-40 bg-neutral-200 dark:bg-neutral-700 rounded-lg" />
        <div className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl p-6 space-y-4">
          <div className="h-7 w-64 bg-neutral-200 dark:bg-neutral-700 rounded-lg" />
          <div className="h-5 w-48 bg-neutral-200 dark:bg-neutral-700 rounded-lg" />
          <div className="h-10 w-44 bg-neutral-200 dark:bg-neutral-700 rounded-lg" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="h-44 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl" />
            <div className="h-64 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl" />
          </div>
          <div className="h-56 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="p-4 sm:p-6 md:p-8 pb-24 lg:pb-12 bg-neutral-50/50 dark:bg-neutral-900/40 min-h-screen space-y-6">
        {backLink}
        <div className="max-w-xl mx-auto bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl p-8 sm:p-10 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-neutral-100 dark:bg-neutral-700/60 flex items-center justify-center mx-auto">
            <FileQuestion className="w-7 h-7 text-neutral-500 dark:text-neutral-300" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-neutral-900 dark:text-white">
            {t("adminPaymentsDetailNotFoundTitle")}
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {t("adminPaymentsDetailNotFoundDesc")}
          </p>
          <div className="pt-2">
            <Link
              href={"/admin/payments" as Route}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold rounded-xl bg-primary-6000 hover:bg-primary-700 text-white transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{t("adminPaymentsDetailBack")}</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (error || !payment) {
    return (
      <div className="p-4 sm:p-6 md:p-8 pb-24 lg:pb-12 bg-neutral-50/50 dark:bg-neutral-900/40 min-h-screen space-y-6">
        {backLink}
        <div className="max-w-xl mx-auto bg-white dark:bg-neutral-800 border border-red-200 dark:border-red-800/60 rounded-3xl p-8 sm:p-10 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-900/30 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7 text-red-600 dark:text-red-400" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-neutral-900 dark:text-white">
            {t("adminPaymentsDetailErrorTitle")}
          </h1>
          <p className="text-sm text-red-700 dark:text-red-300">
            {error || t("adminPaymentsDetailLoadError")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={fetchPayment}
              className="px-5 py-2.5 text-sm font-bold rounded-xl bg-primary-6000 hover:bg-primary-700 text-white transition-colors"
            >
              {t("adminPaymentsRetry")}
            </button>
            <Link
              href={"/admin/payments" as Route}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl border border-neutral-300 dark:border-neutral-600 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
            >
              {t("adminPaymentsDetailBack")}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isPending = payment.status === "PENDING";
  const booking = payment.booking;
  const payerAccount = booking?.user || null;
  const checkinGuest = booking?.guest || null;
  const room = booking?.room || null;
  const serviceOrder = payment.service_order;
  const bookingMeta = payment.booking_meta;
  const serviceOrderNotesMeta = payment.service_order_notes_meta;
  const isCarOrder = Boolean(serviceOrderNotesMeta?.is_car_rental);
  const nights = calculateNights(booking?.check_in_date, booking?.check_out_date);
  const primaryRef =
    payment.order_code || payment.transaction_ref || payment.id.slice(0, 8);
  const copyTargetRef = payment.transaction_ref || payment.id;
  const recordedAmountFormatted =
    payment.recorded_unit === "USD"
      ? `${formatUsd(payment.amount)} (USD)`
      : `${formatExactVnd(payment.amount)} (VND)`;
  const modalAmountLabel =
    currency === "USD"
      ? `${formatCurrencyPrice(payment.amount_vnd, "VND")} (${formatExactVnd(
          payment.amount_vnd
        )})`
      : formatExactVnd(payment.amount_vnd);

  const hasDebugJson = Boolean(bookingMeta || serviceOrderNotesMeta);
  const plainSpecialRequests =
    booking?.special_requests && !bookingMeta
      ? booking.special_requests
          .replace(/\[CANCEL_REASON:\s*[\s\S]*?\]/g, "")
          .trim()
      : "";
  const plainOrderNotes =
    serviceOrder?.notes && !serviceOrderNotesMeta
      ? serviceOrder.notes.trim()
      : "";
  const bookingHref = payment.booking_id
    ? (`/bookings/${payment.booking_id}` as Route)
    : null;

  const bookingTotalVnd = booking
    ? normalizeUnitPriceToVnd(booking.total_amount)
    : 0;
  const serviceOrderTotalVnd = serviceOrder
    ? isCarOrder
      ? normalizeUnitPriceToVnd(serviceOrder.total_amount)
      : Math.round(serviceOrder.total_amount)
    : 0;

  return (
    <div className="p-4 sm:p-6 md:p-8 pb-24 lg:pb-12 space-y-6 bg-neutral-50/50 dark:bg-neutral-900/40 min-h-screen">
      {/* Top Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {backLink}
        {bookingHref && (
          <Link
            href={bookingHref}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-primary-6000 hover:text-primary-700 dark:text-primary-400 transition-colors"
          >
            <span>{t("adminPaymentsDetailViewBooking")}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>

      {/* Inline Feedback Banner */}
      {banner && (
        <div
          role={banner.type === "error" ? "alert" : "status"}
          className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-sm font-medium ${
            banner.type === "success"
              ? "bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-800/60 dark:text-green-300"
              : "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-800/60 dark:text-red-300"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {banner.type === "success" ? (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 shrink-0" />
            )}
            <span>{banner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            aria-label={t("adminPaymentsDismiss")}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary Header Card */}
      <div className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <PaymentStatusBadge status={payment.status} size="md" />
              <PaymentCategoryBadge type={payment.type} size="md" />
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                {t("adminPaymentsDetailPageTitle")}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold font-mono text-neutral-900 dark:text-white break-all">
                  {primaryRef}
                </h1>
                {renderCopyButton(
                  "header-ref",
                  copyTargetRef,
                  t("adminPaymentsCopyReference")
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-500 dark:text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t("adminPaymentsDetailCreatedAt")}:{" "}
                  <strong className="text-neutral-700 dark:text-neutral-200 font-semibold">
                    {formatDateTime(payment.created_at, formattingLocale)}
                  </strong>
                </span>
              </span>
              {booking?.updated_at && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t("adminPaymentsDetailBookingUpdatedAt")}:{" "}
                    <strong className="text-neutral-700 dark:text-neutral-200 font-semibold">
                      {formatDateTime(booking.updated_at, formattingLocale)}
                    </strong>
                  </span>
                </span>
              )}
              {serviceOrder?.updated_at && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t("adminPaymentsDetailOrderUpdatedAt")}:{" "}
                    <strong className="text-neutral-700 dark:text-neutral-200 font-semibold">
                      {formatDateTime(serviceOrder.updated_at, formattingLocale)}
                    </strong>
                  </span>
                </span>
              )}
            </div>
          </div>

          <div className="md:text-right shrink-0 pt-4 md:pt-0 border-t md:border-t-0 border-neutral-100 dark:border-neutral-700 space-y-1.5">
            <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              {t("adminPaymentsDetailAmount")} ({currency})
            </p>
            <p className="text-3xl sm:text-4xl font-extrabold text-secondary-6000">
              {formatCurrencyPrice(payment.amount_vnd, "VND")}
            </p>
            {currency === "USD" && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800/50 text-xs font-bold">
                <span>{t("adminPaymentsDetailOriginalVnd")}:</span>
                <span className="font-mono">
                  {formatExactVnd(payment.amount_vnd)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Responsive Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left / Main Content Column */}
        <div className="lg:col-span-2 space-y-6 min-w-0">
          {/* Guest / Payer Information */}
          <section className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            <h2 className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-700 pb-3">
              <User className="w-5 h-5 text-primary-6000 shrink-0" />
              <span>{t("adminPaymentsDetailGuestSection")}</span>
            </h2>

            {payerAccount ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    {t("adminPaymentsDetailAccountInfo")}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">
                      {getUserRoleLabel(payerAccount.role)}
                    </span>
                    {typeof payerAccount.is_active === "boolean" && (
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          payerAccount.is_active
                            ? "bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-300"
                            : "bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300"
                        }`}
                      >
                        {payerAccount.is_active
                          ? t("adminPaymentsAccountActive")
                          : t("adminPaymentsAccountInactive")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailFullName")}
                    </p>
                    <p className="font-bold text-neutral-900 dark:text-white break-words">
                      {payerAccount.full_name}
                    </p>
                  </div>
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailEmail")}
                    </p>
                    <p className="font-medium text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 break-all">
                      <Mail className="w-4 h-4 text-neutral-400 shrink-0" />
                      <span>{payerAccount.email || "—"}</span>
                    </p>
                  </div>
                  {payerAccount.phone && (
                    <div className="space-y-1">
                      <p className="text-xs text-neutral-400">
                        {t("adminPaymentsDetailPhone")}
                      </p>
                      <p className="font-medium text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                        <Phone className="w-4 h-4 text-neutral-400 shrink-0" />
                        <span>{payerAccount.phone}</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1 text-sm">
                <p className="font-bold text-neutral-900 dark:text-white">
                  {payment.guest_name}
                </p>
                {payment.guest_email && (
                  <p className="text-neutral-500 break-all">
                    {payment.guest_email}
                  </p>
                )}
              </div>
            )}

            {checkinGuest && (
              <div className="pt-4 border-t border-neutral-100 dark:border-neutral-700 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  {t("adminPaymentsDetailCheckinGuestInfo")}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailFullName")}
                    </p>
                    <p className="font-bold text-neutral-900 dark:text-white break-words">
                      {checkinGuest.full_name}
                    </p>
                  </div>
                  {checkinGuest.email && (
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-neutral-400">
                        {t("adminPaymentsDetailEmail")}
                      </p>
                      <p className="font-medium text-neutral-800 dark:text-neutral-200 break-all">
                        {checkinGuest.email}
                      </p>
                    </div>
                  )}
                  {checkinGuest.phone && (
                    <div className="space-y-1">
                      <p className="text-xs text-neutral-400">
                        {t("adminPaymentsDetailPhone")}
                      </p>
                      <p className="font-medium text-neutral-800 dark:text-neutral-200">
                        {checkinGuest.phone}
                      </p>
                    </div>
                  )}
                  {checkinGuest.nationality && (
                    <div className="space-y-1">
                      <p className="text-xs text-neutral-400">
                        {t("bookingDetailNationality")}
                      </p>
                      <p className="font-medium text-neutral-800 dark:text-neutral-200">
                        {checkinGuest.nationality}
                      </p>
                    </div>
                  )}
                  {(checkinGuest.id_card_type || checkinGuest.id_card_number) && (
                    <div className="space-y-1">
                      <p className="text-xs text-neutral-400">
                        {t("adminPaymentsDetailIdDocument")}
                      </p>
                      <p className="font-mono font-medium text-neutral-800 dark:text-neutral-200">
                        {[checkinGuest.id_card_type, checkinGuest.id_card_number]
                          .filter(Boolean)
                          .join(" • ")}
                      </p>
                    </div>
                  )}
                  {checkinGuest.address && (
                    <div className="space-y-1 sm:col-span-2">
                      <p className="text-xs text-neutral-400">
                        {t("adminPaymentsDetailAddress")}
                      </p>
                      <p className="font-medium text-neutral-800 dark:text-neutral-200 flex items-start gap-1.5">
                        <MapPin className="w-4 h-4 text-neutral-400 shrink-0 mt-0.5" />
                        <span>{checkinGuest.address}</span>
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Transaction & Booking / Order Breakdown */}
          <section className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            <h2 className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-700 pb-3">
              {payment.type === "service" ? (
                <ShoppingBag className="w-5 h-5 text-primary-6000 shrink-0" />
              ) : (
                <BedDouble className="w-5 h-5 text-primary-6000 shrink-0" />
              )}
              <span>{t("adminPaymentsDetailBreakdownSection")}</span>
            </h2>

            {/* Full Untruncated Summary */}
            <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-200 dark:border-neutral-700 p-4 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                {t("adminPaymentsColumnDetails")}
              </p>
              <p className="text-sm font-semibold text-neutral-900 dark:text-white break-words">
                {payment.details}
              </p>
            </div>

            {/* Service Order Itemized Breakdown */}
            {payment.type === "service" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    {t("adminPaymentsDetailServiceOrderTitle")}
                  </p>
                  {serviceOrder && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                      {getOrderStatusLabel(serviceOrder.status)}
                    </span>
                  )}
                </div>

                {serviceOrder ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <span>{t("adminPaymentsDetailServiceOrderId")}:</span>
                        <span className="font-mono font-semibold text-neutral-800 dark:text-neutral-200 break-all">
                          {serviceOrder.id}
                        </span>
                        {renderCopyButton(
                          "service-order-id",
                          serviceOrder.id,
                          t("adminPaymentsCopyId")
                        )}
                      </span>
                      <span>
                        {formatDateTime(
                          serviceOrder.created_at,
                          formattingLocale
                        )}
                      </span>
                    </div>

                    {serviceOrder.items.length > 0 ? (
                      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-700 overflow-hidden">
                        {/* Desktop items table */}
                        <div className="hidden sm:block overflow-x-auto">
                          <table className="min-w-full divide-y divide-neutral-200 dark:divide-neutral-700 text-sm">
                            <thead className="bg-neutral-50 dark:bg-neutral-900/50 text-xs font-bold uppercase text-neutral-500 dark:text-neutral-400">
                              <tr>
                                <th className="px-4 py-3 text-left">
                                  {t("adminPaymentsDetailItemName")}
                                </th>
                                <th className="px-4 py-3 text-center">
                                  {t("adminPaymentsDetailItemQty")}
                                </th>
                                <th className="px-4 py-3 text-right">
                                  {t("adminPaymentsDetailItemUnitPrice")}
                                </th>
                                <th className="px-4 py-3 text-right">
                                  {t("adminPaymentsDetailItemSubtotal")}
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                              {serviceOrder.items.map((item) => {
                                const unitVnd = isCarOrder
                                  ? normalizeUnitPriceToVnd(item.unit_price)
                                  : Math.round(item.unit_price);
                                const subtotalVnd = isCarOrder
                                  ? normalizeUnitPriceToVnd(item.subtotal)
                                  : Math.round(item.subtotal);
                                return (
                                  <tr key={item.id}>
                                    <td className="px-4 py-3">
                                      <p className="font-semibold text-neutral-900 dark:text-white">
                                        {item.service?.name ||
                                          t("adminPaymentsDetailUnknownItem")}
                                      </p>
                                      {item.service?.category && (
                                        <p className="text-xs text-neutral-400">
                                          {getServiceCategoryLabel(
                                            item.service.category
                                          )}
                                        </p>
                                      )}
                                      {item.service?.description && (
                                        <p className="text-xs text-neutral-500 mt-0.5">
                                          {item.service.description}
                                        </p>
                                      )}
                                    </td>
                                    <td className="px-4 py-3 text-center font-semibold">
                                      x{item.quantity}
                                    </td>
                                    <td className="px-4 py-3 text-right whitespace-nowrap text-neutral-600 dark:text-neutral-300">
                                      {formatCurrencyPrice(unitVnd, "VND")}
                                    </td>
                                    <td className="px-4 py-3 text-right whitespace-nowrap font-bold text-neutral-900 dark:text-white">
                                      {formatCurrencyPrice(subtotalVnd, "VND")}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                            <tfoot className="bg-neutral-50 dark:bg-neutral-900/50 border-t border-neutral-200 dark:border-neutral-700">
                              <tr>
                                <td
                                  colSpan={3}
                                  className="px-4 py-3 text-right font-bold text-neutral-700 dark:text-neutral-200"
                                >
                                  {t("adminPaymentsDetailOrderTotal")}
                                </td>
                                <td className="px-4 py-3 text-right font-extrabold text-secondary-6000 whitespace-nowrap">
                                  <div>
                                    {formatCurrencyPrice(
                                      serviceOrderTotalVnd,
                                      "VND"
                                    )}
                                  </div>
                                  {currency === "USD" && (
                                    <div className="text-[11px] font-medium text-neutral-400">
                                      {formatExactVnd(serviceOrderTotalVnd)}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            </tfoot>
                          </table>
                        </div>

                        {/* Mobile items list */}
                        <div className="sm:hidden divide-y divide-neutral-200 dark:divide-neutral-700">
                          {serviceOrder.items.map((item) => {
                            const unitVnd = isCarOrder
                              ? normalizeUnitPriceToVnd(item.unit_price)
                              : Math.round(item.unit_price);
                            const subtotalVnd = isCarOrder
                              ? normalizeUnitPriceToVnd(item.subtotal)
                              : Math.round(item.subtotal);
                            return (
                              <div key={item.id} className="p-3.5 space-y-1">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-semibold text-sm text-neutral-900 dark:text-white">
                                      {item.service?.name ||
                                        t("adminPaymentsDetailUnknownItem")}
                                    </p>
                                    {item.service?.category && (
                                      <p className="text-xs text-neutral-400">
                                        {getServiceCategoryLabel(
                                          item.service.category
                                        )}
                                      </p>
                                    )}
                                  </div>
                                  <span className="font-bold text-sm text-neutral-900 dark:text-white shrink-0">
                                    {formatCurrencyPrice(subtotalVnd, "VND")}
                                  </span>
                                </div>
                                <p className="text-xs text-neutral-500">
                                  {item.quantity} ×{" "}
                                  {formatCurrencyPrice(unitVnd, "VND")}
                                </p>
                              </div>
                            );
                          })}
                          <div className="p-3.5 bg-neutral-50 dark:bg-neutral-900/50 flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-neutral-600 dark:text-neutral-300">
                              {t("adminPaymentsDetailOrderTotal")}
                            </span>
                            <div className="text-right">
                              <span className="text-sm font-extrabold text-secondary-6000">
                                {formatCurrencyPrice(
                                  serviceOrderTotalVnd,
                                  "VND"
                                )}
                              </span>
                              {currency === "USD" && (
                                <p className="text-[11px] text-neutral-400">
                                  {formatExactVnd(serviceOrderTotalVnd)}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-neutral-500 italic">
                        {t("adminPaymentsDetailNoOrderItems")}
                      </p>
                    )}

                    {plainOrderNotes && (
                      <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-700 p-3.5 text-sm space-y-1">
                        <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                          {t("adminPaymentsDetailNotes")}
                        </p>
                        <p className="text-neutral-700 dark:text-neutral-200 whitespace-pre-wrap break-words">
                          {plainOrderNotes}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-neutral-500 italic">
                    {t("adminPaymentsDetailServiceOrderMissing")}
                  </p>
                )}
              </div>
            )}

            {/* Booking & Room Details */}
            {booking && (
              <div
                className={`space-y-4 ${
                  payment.type === "service"
                    ? "pt-4 border-t border-neutral-100 dark:border-neutral-700"
                    : ""
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                    {payment.type === "service"
                      ? t("adminPaymentsDetailLinkedBookingTitle")
                      : t("adminPaymentsDetailRoomBookingTitle")}
                  </p>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-neutral-100 text-neutral-700 dark:bg-neutral-700 dark:text-neutral-200">
                    {getBookingStatusLabel(booking.status)}
                  </span>
                </div>

                {/* Experience / Car Metadata Summary if present */}
                {Boolean(bookingMeta?.isExperience || bookingMeta?.isCar) && (
                  <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/50 p-4 text-sm space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      {bookingMeta?.isExperience
                        ? t("adminPaymentsDetailExperienceBooking")
                        : t("adminPaymentsDetailCarBooking")}
                    </p>
                    {typeof bookingMeta?.title === "string" &&
                      bookingMeta.title && (
                        <p className="font-bold text-neutral-900 dark:text-white">
                          {bookingMeta.title}
                        </p>
                      )}
                    {typeof bookingMeta?.category === "string" &&
                      bookingMeta.category && (
                        <p className="text-xs text-neutral-600 dark:text-neutral-300">
                          {t("bookingDetailType")}: {bookingMeta.category}
                        </p>
                      )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="space-y-1">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailBookingCode")}
                    </p>
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono font-bold text-neutral-900 dark:text-white">
                        #{booking.id.split("-")[0].toUpperCase()}
                      </span>
                      {renderCopyButton(
                        "booking-id",
                        booking.id,
                        t("adminPaymentsCopyId")
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailRoom")}
                    </p>
                    <p className="font-bold text-neutral-900 dark:text-white">
                      {room
                        ? t("bookingsRoomNumber", { number: room.room_number })
                        : "—"}
                      {room?.room_type?.name ? ` (${room.room_type.name})` : ""}
                    </p>
                    {room && (
                      <p className="text-xs text-neutral-500">
                        {t("adminPaymentsDetailFloorBed", {
                          floor: room.floor,
                          bed: room.bed_type || "—",
                        })}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailCheckIn")}
                    </p>
                    <p className="font-semibold text-neutral-900 dark:text-white">
                      {formatDateOnly(booking.check_in_date, formattingLocale)}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailCheckOut")}
                    </p>
                    <p className="font-semibold text-neutral-900 dark:text-white">
                      {formatDateOnly(booking.check_out_date, formattingLocale)}
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailStayDuration")}
                    </p>
                    <p className="font-semibold text-neutral-900 dark:text-white flex items-center gap-3">
                      {nights !== null && (
                        <span>{t("bookingDetailNights", { count: nights })}</span>
                      )}
                      <span className="inline-flex items-center gap-1 text-neutral-600 dark:text-neutral-300">
                        <Users className="w-3.5 h-3.5" />
                        {t("bookingDetailGuests", {
                          count: booking.num_guests,
                        })}
                      </span>
                    </p>
                  </div>

                  <div className="space-y-1">
                    <p className="text-xs text-neutral-400">
                      {t("adminPaymentsDetailBookingTotal")}
                    </p>
                    <div>
                      <p className="font-bold text-neutral-900 dark:text-white">
                        {formatCurrencyPrice(bookingTotalVnd, "VND")}
                      </p>
                      {currency === "USD" && (
                        <p className="text-[11px] text-neutral-400">
                          {formatExactVnd(bookingTotalVnd)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {payment.cancel_reason && (
                  <div className="rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/50 p-3.5 text-sm space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
                      {t("bookingsCancellationReason")}
                    </p>
                    <p className="text-red-800 dark:text-red-200 break-words">
                      {payment.cancel_reason}
                    </p>
                  </div>
                )}

                {plainSpecialRequests && (
                  <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/40 border border-neutral-200 dark:border-neutral-700 p-3.5 text-sm space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                      {t("adminPaymentsDetailSpecialRequests")}
                    </p>
                    <p className="text-neutral-700 dark:text-neutral-200 whitespace-pre-wrap break-words">
                      {plainSpecialRequests}
                    </p>
                  </div>
                )}

                {booking.checkout_step && booking.checkout_step !== "NONE" && (
                  <div className="rounded-2xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 p-3.5 text-sm space-y-1">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                      {t("bookingDetailCheckoutRequestStatus")}
                    </p>
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      {booking.checkout_step === "REQUESTED"
                        ? t("bookingDetailWaitingReceptionist")
                        : booking.checkout_step === "INSPECTING"
                        ? t("bookingDetailInspectingRoom")
                        : booking.checkout_step === "INSPECTED"
                        ? t("bookingDetailInspectionComplete")
                        : booking.checkout_step}
                      {booking.checkout_requested_at
                        ? ` — ${formatDateTime(
                            booking.checkout_requested_at,
                            formattingLocale
                          )}`
                        : ""}
                    </p>
                    {booking.checkout_message && (
                      <p className="text-amber-800 dark:text-amber-200/90 text-xs">
                        {booking.checkout_message}
                      </p>
                    )}
                  </div>
                )}

                {bookingHref && (
                  <div className="pt-1">
                    <Link
                      href={bookingHref}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900/40 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs sm:text-sm font-semibold text-neutral-800 dark:text-neutral-200 transition-colors"
                    >
                      <FileText className="w-4 h-4 text-primary-6000" />
                      <span>{t("adminPaymentsDetailViewBooking")}</span>
                      <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
                    </Link>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* PayOS / VietQR Transfer Details */}
          <section className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            <h2 className="text-base sm:text-lg font-extrabold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-700 pb-3">
              <CreditCard className="w-5 h-5 text-primary-6000 shrink-0" />
              <span>{t("adminPaymentsDetailTransferSection")}</span>
            </h2>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="space-y-1">
                <dt className="text-xs text-neutral-400">
                  {t("adminPaymentsDetailMethod")}
                </dt>
                <dd className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-neutral-900 dark:text-white">
                    {getPaymentMethodLabel(payment.method)}
                  </span>
                  <span className="font-mono text-[11px] px-2 py-0.5 rounded-md bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-300">
                    {payment.method}
                  </span>
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs text-neutral-400">
                  {t("adminPaymentsDetailSource")}
                </dt>
                <dd className="font-semibold text-neutral-900 dark:text-white">
                  {getSourceLabel(payment.source_type)}
                </dd>
              </div>

              {payment.order_code && (
                <div className="space-y-1 min-w-0">
                  <dt className="text-xs text-neutral-400">
                    {t("adminPaymentsOrderCode")}
                  </dt>
                  <dd className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono font-bold text-neutral-900 dark:text-white break-all">
                      {payment.order_code}
                    </span>
                    {renderCopyButton(
                      "order-code",
                      payment.order_code,
                      t("adminPaymentsCopyReference")
                    )}
                  </dd>
                </div>
              )}

              <div className="space-y-1 min-w-0">
                <dt className="text-xs text-neutral-400">
                  {t("adminPaymentsDetailTransactionRef")}
                </dt>
                <dd className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono font-semibold text-neutral-900 dark:text-white break-all">
                    {payment.transaction_ref || "—"}
                  </span>
                  {payment.transaction_ref &&
                    renderCopyButton(
                      "tx-ref",
                      payment.transaction_ref,
                      t("adminPaymentsCopyReference")
                    )}
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs text-neutral-400">
                  {t("adminPaymentsDetailRecordedAmount")}
                </dt>
                <dd className="font-mono font-semibold text-neutral-900 dark:text-white">
                  {recordedAmountFormatted}
                </dd>
              </div>

              <div className="space-y-1">
                <dt className="text-xs text-neutral-400">
                  {t("adminPaymentsDetailOriginalVnd")}
                </dt>
                <dd className="font-mono font-extrabold text-secondary-6000">
                  {formatExactVnd(payment.amount_vnd)}
                </dd>
              </div>

              <div className="space-y-1 min-w-0">
                <dt className="text-xs text-neutral-400">
                  {t("adminPaymentsDetailPaymentId")}
                </dt>
                <dd className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-xs text-neutral-700 dark:text-neutral-300 break-all">
                    {payment.id}
                  </span>
                  {renderCopyButton(
                    "payment-id",
                    payment.id,
                    t("adminPaymentsCopyId")
                  )}
                </dd>
              </div>

              <div className="space-y-1 min-w-0">
                <dt className="text-xs text-neutral-400">
                  {t("adminPaymentsDetailBookingId")}
                </dt>
                <dd className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-xs text-neutral-700 dark:text-neutral-300 break-all">
                    {payment.booking_id}
                  </span>
                  {renderCopyButton(
                    "transfer-booking-id",
                    payment.booking_id,
                    t("adminPaymentsCopyId")
                  )}
                </dd>
              </div>
            </dl>

            {/* Collapsible JSON Metadata (only when real JSON metadata exists) */}
            {hasDebugJson && (
              <details className="group rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900/40 overflow-hidden">
                <summary className="cursor-pointer list-none px-4 py-3 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors">
                  <span>{t("adminPaymentsDetailRawMetadata")}</span>
                  <ChevronDown className="w-4 h-4 text-neutral-400 transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 pt-2 space-y-3 border-t border-neutral-200 dark:border-neutral-700">
                  {bookingMeta && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-neutral-500">
                        bookings.special_requests
                      </p>
                      <pre className="p-3 rounded-xl bg-neutral-900 text-neutral-100 text-xs overflow-x-auto">
                        <code>{JSON.stringify(bookingMeta, null, 2)}</code>
                      </pre>
                    </div>
                  )}
                  {serviceOrderNotesMeta && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-neutral-500">
                        service_orders.notes
                      </p>
                      <pre className="p-3 rounded-xl bg-neutral-900 text-neutral-100 text-xs overflow-x-auto">
                        <code>
                          {JSON.stringify(serviceOrderNotesMeta, null, 2)}
                        </code>
                      </pre>
                    </div>
                  )}
                </div>
              </details>
            )}
          </section>
        </div>

        {/* Sticky Side Summary & Admin Verification Actions Card */}
        <aside className="lg:col-span-1 lg:sticky lg:top-6 space-y-4">
          <div className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl p-5 sm:p-6 shadow-sm space-y-5">
            <h2 className="text-base font-extrabold text-neutral-900 dark:text-white flex items-center gap-2 border-b border-neutral-100 dark:border-neutral-700 pb-3">
              <ShieldCheck className="w-5 h-5 text-primary-6000 shrink-0" />
              <span>{t("adminPaymentsDetailActionsSection")}</span>
            </h2>

            <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-700 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-neutral-500 dark:text-neutral-400">
                  {t("adminPaymentsColumnStatus")}
                </span>
                <PaymentStatusBadge status={payment.status} />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-neutral-500 dark:text-neutral-400">
                  {t("adminPaymentsColumnType")}
                </span>
                <PaymentCategoryBadge type={payment.type} />
              </div>
              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700 space-y-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-neutral-500 dark:text-neutral-400">
                    {t("adminPaymentsDetailAmount")}
                  </span>
                  <span className="text-xl font-extrabold text-secondary-6000">
                    {formatCurrencyPrice(payment.amount_vnd, "VND")}
                  </span>
                </div>
                {currency === "USD" && (
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="text-neutral-500 dark:text-neutral-400">
                      {t("adminPaymentsDetailOriginalVnd")}
                    </span>
                    <span className="font-mono font-bold text-neutral-900 dark:text-white">
                      {formatExactVnd(payment.amount_vnd)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {isPending ? (
              <div className="space-y-3">
                <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                  {t("adminPaymentsDetailVerifyHint")}
                </p>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setModalError(null);
                    setPendingAction("approve");
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold rounded-xl bg-green-600 hover:bg-green-700 text-white shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{t("adminPaymentsApprove")}</span>
                </button>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setModalError(null);
                    setPendingAction("reject");
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold rounded-xl bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800/60 dark:hover:bg-red-900/40 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{t("adminPaymentsReject")}</span>
                </button>
              </div>
            ) : (
              <div
                className={`rounded-2xl border p-4 text-sm space-y-1 ${
                  payment.status === "COMPLETED"
                    ? "bg-green-50 border-green-200 text-green-800 dark:bg-green-900/20 dark:border-green-800/50 dark:text-green-300"
                    : "bg-red-50 border-red-200 text-red-800 dark:bg-red-900/20 dark:border-red-800/50 dark:text-red-300"
                }`}
              >
                <p className="font-bold flex items-center gap-2">
                  {payment.status === "COMPLETED" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{t("adminPaymentsProcessed")}</span>
                </p>
                <p className="text-xs opacity-90">
                  {payment.status === "COMPLETED"
                    ? t("adminPaymentsDetailAlreadyApproved")
                    : t("adminPaymentsDetailAlreadyRejected")}
                </p>
              </div>
            )}

            <div className="pt-3 border-t border-neutral-100 dark:border-neutral-700 space-y-2">
              {bookingHref && (
                <Link
                  href={bookingHref}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-700/60 transition-colors"
                >
                  <FileText className="w-4 h-4 text-primary-6000" />
                  <span>{t("adminPaymentsDetailViewBooking")}</span>
                </Link>
              )}
              <Link
                href={"/admin/payments" as Route}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700/60 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{t("adminPaymentsDetailBack")}</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Confirmation Modal */}
      <PaymentActionModal
        isOpen={Boolean(pendingAction)}
        action={pendingAction}
        guestName={payment.guest_name}
        amountLabel={modalAmountLabel}
        referenceLabel={payment.transaction_ref || payment.id}
        isService={payment.type === "service"}
        isSubmitting={isSubmitting}
        errorMessage={modalError}
        onClose={() => {
          setPendingAction(null);
          setModalError(null);
        }}
        onConfirm={handleConfirmAction}
      />
    </div>
  );
}
