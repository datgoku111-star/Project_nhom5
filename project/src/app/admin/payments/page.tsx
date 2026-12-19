"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronRight,
  Copy,
  Search,
  CreditCard,
  User,
  ShoppingBag,
  BedDouble,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  DEFAULT_LANGUAGE,
  isAppLanguage,
  toFormattingLocale,
} from "@/lib/locale";
import { useCurrency } from "@/hooks/useCurrency";
import { normalizeAmountToVnd } from "@/lib/booking-meta";
import type { Route } from "@/routers/types";
import {
  extractPayOSOrderCode,
  formatDateOnly,
  formatExactVnd,
  type PaymentAction,
  type PaymentItem,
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

export default function AdminPaymentsPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { currency, formatPrice: formatCurrencyPrice } = useCurrency();
  const language = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const formattingLocale = toFormattingLocale(language);

  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"ALL" | "ROOM" | "SERVICE">("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [banner, setBanner] = useState<FeedbackBanner | null>(null);

  const [pendingAction, setPendingAction] = useState<{
    item: PaymentItem;
    action: PaymentAction;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const fetchPayments = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/admin/payments", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(t("adminPaymentsLoadError"));
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setPayments(data);
      }
    } catch (err: any) {
      console.error("Failed to fetch payments:", err);
      setFetchError(err?.message || t("adminPaymentsLoadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    fetchPayments();
  }, [fetchPayments]);

  const handleCopyRef = async (
    event: React.MouseEvent,
    id: string,
    text: string
  ) => {
    event.stopPropagation();
    event.preventDefault();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch (err) {
      console.error("Failed to copy reference:", err);
      setBanner({
        type: "error",
        message: t("adminPaymentsCopyError"),
      });
    }
  };

  const openActionModal = (
    event: React.MouseEvent,
    item: PaymentItem,
    action: PaymentAction
  ) => {
    event.stopPropagation();
    setModalError(null);
    setPendingAction({ item, action });
  };

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const { item, action } = pendingAction;
    setIsSubmitting(true);
    setModalError(null);
    setBanner(null);

    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id, action }),
      });

      const result = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          result.error ||
            (action === "approve"
              ? t("adminPaymentsApproveError", { message: "" })
              : t("adminPaymentsRejectError", { message: "" }))
        );
      }

      setPendingAction(null);
      setBanner({
        type: "success",
        message:
          action === "approve"
            ? t("adminPaymentsApproveSuccess")
            : t("adminPaymentsRejectSuccess"),
      });
      await fetchPayments();
    } catch (err: any) {
      const message =
        action === "approve"
          ? t("adminPaymentsApproveError", { message: err.message })
          : t("adminPaymentsRejectError", { message: err.message });
      setModalError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRowClick = (id: string) => {
    const selection =
      typeof window !== "undefined" ? window.getSelection()?.toString() : "";
    if (selection && selection.trim().length > 0) return;
    router.push(`/admin/payments/${id}` as Route);
  };

  const filteredPayments = payments.filter((p) => {
    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !query ||
      p.guest_name.toLowerCase().includes(query) ||
      p.guest_email.toLowerCase().includes(query) ||
      p.transaction_ref.toLowerCase().includes(query) ||
      p.details.toLowerCase().includes(query) ||
      p.id.toLowerCase().includes(query);

    if (!matchesSearch) return false;
    if (activeTab === "ROOM" && p.type !== "room") return false;
    if (activeTab === "SERVICE" && p.type !== "service") return false;
    return true;
  });

  const modalAmountVnd = pendingAction
    ? normalizeAmountToVnd(
        pendingAction.item.amount,
        pendingAction.item.transaction_ref
      )
    : 0;
  const modalAmountLabel = pendingAction
    ? currency === "USD"
      ? `${formatCurrencyPrice(modalAmountVnd, "VND")} (${formatExactVnd(
          modalAmountVnd
        )})`
      : formatExactVnd(modalAmountVnd)
    : undefined;

  return (
    <div className="p-4 sm:p-6 md:p-8 pb-24 md:pb-10 space-y-5 sm:space-y-8 bg-neutral-50/50 dark:bg-neutral-900/40 min-h-screen">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white flex items-center gap-2.5">
          <CreditCard className="w-7 h-7 sm:w-8 sm:h-8 text-primary-6000 shrink-0" />
          <span>{t("adminPaymentsTitle")}</span>
        </h1>
        <p className="text-neutral-500 mt-1 text-xs sm:text-sm">
          {t("adminPaymentsSubtitle")}
        </p>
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

      {/* Control Bar (Search & Tabs) */}
      <div className="flex flex-col md:flex-row bg-white dark:bg-neutral-800 p-3 sm:p-4 rounded-2xl shadow-sm border border-neutral-200 dark:border-neutral-700 items-stretch md:items-center justify-between gap-3 sm:gap-4">
        {/* Tabs */}
        <div className="flex items-center gap-1 p-1 bg-neutral-100 dark:bg-neutral-900 rounded-xl overflow-x-auto w-full md:w-auto">
          <button
            type="button"
            onClick={() => setActiveTab("ALL")}
            className={`px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all whitespace-nowrap shrink-0 text-center ${
              activeTab === "ALL"
                ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm"
                : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            {t("adminPaymentsTabAll")}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("ROOM")}
            className={`px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
              activeTab === "ROOM"
                ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm"
                : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            <BedDouble className="w-3.5 h-3.5 shrink-0" />
            <span>{t("adminPaymentsTypeRoom")}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("SERVICE")}
            className={`px-2.5 sm:px-4 py-2 text-[11px] sm:text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
              activeTab === "SERVICE"
                ? "bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-sm"
                : "text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
            <span>{t("adminPaymentsTypeService")}</span>
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full md:max-w-md">
          <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-neutral-400">
            <Search className="w-4 h-4 sm:w-5 sm:h-5" />
          </span>
          <input
            type="text"
            placeholder={t("adminPaymentsSearchPlaceholderShort")}
            aria-label={t("adminPaymentsSearchPlaceholder")}
            className="block w-full pl-9 sm:pl-10 pr-4 py-2.5 text-sm rounded-xl border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900 focus:outline-none focus:ring-primary-500 focus:border-primary-500 text-neutral-900 dark:text-white"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Fetch Error */}
      {fetchError && (
        <div className="bg-white dark:bg-neutral-800 border border-red-200 dark:border-red-800/60 rounded-3xl p-8 text-center space-y-3 shadow-sm">
          <AlertCircle className="w-8 h-8 text-red-500 mx-auto" />
          <p className="text-sm font-semibold text-red-700 dark:text-red-300">
            {fetchError}
          </p>
          <button
            type="button"
            onClick={fetchPayments}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-primary-6000 hover:bg-primary-700 text-white transition-colors"
          >
            {t("adminPaymentsRetry")}
          </button>
        </div>
      )}

      {/* Desktop Transaction Table */}
      {!fetchError && (
        <div className="hidden md:block bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-neutral-200 dark:divide-neutral-700 text-left text-sm">
              <thead className="bg-neutral-50 dark:bg-neutral-900/50 text-neutral-500 dark:text-neutral-400 text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th scope="col" className="px-6 py-4">
                    {t("adminPaymentsColumnCustomer")}
                  </th>
                  <th scope="col" className="px-6 py-4">
                    {t("adminPaymentsColumnType")}
                  </th>
                  <th scope="col" className="px-6 py-4">
                    {t("adminPaymentsColumnReference")}
                  </th>
                  <th scope="col" className="px-6 py-4">
                    {t("adminPaymentsColumnAmountCurrency", { currency })}
                  </th>
                  <th scope="col" className="px-6 py-4">
                    {t("adminPaymentsColumnDetails")}
                  </th>
                  <th scope="col" className="px-6 py-4">
                    {t("adminPaymentsColumnStatus")}
                  </th>
                  <th scope="col" className="px-6 py-4 text-right">
                    {t("adminPaymentsColumnApproval")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="text-center py-12 text-neutral-500 dark:text-neutral-400 font-semibold"
                    >
                      {t("adminPaymentsLoading")}
                    </td>
                  </tr>
                ) : filteredPayments.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="text-center py-12 text-neutral-500 dark:text-neutral-400 font-medium"
                    >
                      {t("adminPaymentsEmpty")}
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((p) => {
                    const isPending = p.status === "PENDING";
                    const amountVnd = normalizeAmountToVnd(
                      p.amount,
                      p.transaction_ref
                    );
                    const detailHref = `/admin/payments/${p.id}` as Route;
                    const orderCode = extractPayOSOrderCode(p.transaction_ref);
                    const refToCopy = p.transaction_ref || p.id;
                    const isCopied = copiedId === p.id;

                    return (
                      <tr
                        key={p.id}
                        onClick={() => handleRowClick(p.id)}
                        className="cursor-pointer hover:bg-neutral-50 dark:hover:bg-neutral-900/30 transition-colors group"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Link
                            href={detailHref}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center space-x-2 focus:outline-none focus-visible:underline"
                          >
                            <User className="w-4 h-4 text-neutral-400 shrink-0" />
                            <div>
                              <div className="font-bold text-neutral-900 dark:text-white group-hover:text-primary-6000 transition-colors">
                                {p.guest_name}
                              </div>
                              <div className="text-xs text-neutral-400">
                                {p.guest_email}
                              </div>
                            </div>
                          </Link>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <PaymentCategoryBadge type={p.type} />
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap font-mono font-bold text-neutral-950 dark:text-neutral-100">
                          <div className="flex items-center gap-1.5">
                            <span>
                              Pay{" "}
                              {p.details.split(" ")[1]?.slice(0, 15) ||
                                p.roomName?.slice(0, 15) ||
                                "Service"}
                            </span>
                            <button
                              type="button"
                              onClick={(e) =>
                                handleCopyRef(e, p.id, refToCopy)
                              }
                              title={
                                isCopied
                                  ? t("adminPaymentsCopied")
                                  : t("adminPaymentsCopyReference")
                              }
                              aria-label={t("adminPaymentsCopyReference")}
                              className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/70 dark:hover:text-neutral-200 dark:hover:bg-neutral-700 transition-colors"
                            >
                              {isCopied ? (
                                <Check className="w-3.5 h-3.5 text-green-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                          <div className="text-xs text-neutral-400 font-normal font-sans">
                            {orderCode
                              ? `${t("adminPaymentsOrderCode")}: ${orderCode}`
                              : p.transaction_ref || "—"}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="font-extrabold text-secondary-6000 text-base">
                            {formatCurrencyPrice(Number(amountVnd || 0), "VND")}
                          </div>
                          {currency === "USD" && (
                            <div className="text-[11px] font-medium text-neutral-400">
                              {formatExactVnd(amountVnd)}
                            </div>
                          )}
                        </td>
                        <td className="px-6 py-4 max-w-xs truncate text-neutral-600 dark:text-neutral-300 font-medium">
                          {p.details}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <PaymentStatusBadge status={p.status} />
                        </td>
                        <td
                          className="px-6 py-4 whitespace-nowrap text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end space-x-2">
                            {isPending ? (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    openActionModal(e, p, "approve")
                                  }
                                  className="px-3 py-1.5 text-xs font-bold bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors shadow-sm"
                                  title={t("adminPaymentsApproveTitle")}
                                >
                                  {t("adminPaymentsApprove")}
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    openActionModal(e, p, "reject")
                                  }
                                  className="px-3 py-1.5 text-xs font-bold bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/20 dark:text-red-300 dark:hover:bg-red-900/40 rounded-lg transition-colors"
                                  title={t("adminPaymentsRejectTitle")}
                                >
                                  {t("adminPaymentsReject")}
                                </button>
                              </>
                            ) : (
                              <span className="text-xs text-neutral-400 font-semibold italic">
                                {t("adminPaymentsProcessed")}
                              </span>
                            )}
                            <Link
                              href={detailHref}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={t("adminPaymentsViewDetails")}
                              title={t("adminPaymentsViewDetails")}
                              className="p-1.5 rounded-lg text-neutral-400 hover:text-primary-6000 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
                            >
                              <ChevronRight className="w-4 h-4" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mobile Stacked Transaction Cards */}
      {!fetchError && (
        <div className="md:hidden space-y-3">
          {loading ? (
            <div className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-2xl p-8 text-center text-sm font-semibold text-neutral-500 dark:text-neutral-400 shadow-sm">
              {t("adminPaymentsLoading")}
            </div>
          ) : filteredPayments.length === 0 ? (
            <div className="bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-2xl p-8 text-center text-sm font-medium text-neutral-500 dark:text-neutral-400 shadow-sm">
              {t("adminPaymentsEmpty")}
            </div>
          ) : (
            filteredPayments.map((p) => {
              const amountVnd = normalizeAmountToVnd(
                p.amount,
                p.transaction_ref
              );
              const orderCode = extractPayOSOrderCode(p.transaction_ref);
              const detailHref = `/admin/payments/${p.id}` as Route;

              return (
                <Link
                  key={p.id}
                  href={detailHref}
                  className="block bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-2xl p-4 shadow-sm active:scale-[0.99] hover:border-primary-300 dark:hover:border-primary-700 transition-all space-y-3"
                >
                  {/* Top row: Guest + chevron */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-700/60 flex items-center justify-center shrink-0 mt-0.5">
                        <User className="w-4 h-4 text-neutral-500 dark:text-neutral-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-neutral-900 dark:text-white truncate">
                          {p.guest_name}
                        </div>
                        {p.guest_email && (
                          <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                            {p.guest_email}
                          </div>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-neutral-400 shrink-0 mt-1" />
                  </div>

                  {/* Badges row */}
                  <div className="flex flex-wrap items-center gap-2">
                    <PaymentCategoryBadge type={p.type} />
                    <PaymentStatusBadge status={p.status} />
                  </div>

                  {/* Amount & Date */}
                  <div className="flex items-baseline justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-700/70">
                    <div className="min-w-0">
                      <div className="font-extrabold text-secondary-6000 text-base">
                        {formatCurrencyPrice(Number(amountVnd || 0), "VND")}
                      </div>
                      {currency === "USD" && (
                        <div className="text-[11px] font-medium text-neutral-400">
                          {formatExactVnd(amountVnd)}
                        </div>
                      )}
                    </div>
                    <span className="text-xs text-neutral-400 shrink-0">
                      {formatDateOnly(p.created_at, formattingLocale)}
                    </span>
                  </div>

                  {/* Details & Reference */}
                  <div className="space-y-1 text-xs">
                    <p className="text-neutral-600 dark:text-neutral-300 font-medium line-clamp-2">
                      {p.details}
                    </p>
                    <p className="font-mono text-[11px] text-neutral-400 truncate">
                      {orderCode
                        ? `${t("adminPaymentsOrderCode")}: ${orderCode}`
                        : p.transaction_ref || p.id}
                    </p>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      )}

      {/* Confirmation Modal */}
      <PaymentActionModal
        isOpen={Boolean(pendingAction)}
        action={pendingAction?.action || null}
        guestName={pendingAction?.item.guest_name || ""}
        amountLabel={modalAmountLabel}
        referenceLabel={pendingAction?.item.transaction_ref || undefined}
        isService={pendingAction?.item.type === "service"}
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
