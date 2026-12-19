"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import {
  BedDouble,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Wrench,
  X,
} from "lucide-react";
import type { Route } from "@/routers/types";
import { useCurrency } from "@/hooks/useCurrency";
import { formatExactVnd } from "@/lib/admin-payments";
import {
  getShortBookingRef,
  isUuidString,
  parseTechnicalIssue,
  type ParsedTechnicalIssue,
} from "@/lib/technical-issue";

export interface TechnicalIssueCardProps {
  raw?: string | null;
  parsed?: ParsedTechnicalIssue;
  variant?: "full" | "compact";
  plainLabel?: string;
  showBedTypeBadge?: boolean;
  className?: string;
}

function getStatusBadgeClasses(status: string | null): string {
  switch (status) {
    case "APPROVED":
    case "APPROVED_CHARGE":
    case "RESOLVED":
    case "CLOSED":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-700/60";
    case "REJECTED":
    case "CANCELLED":
      return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700/60";
    case "PENDING":
    case "REPORTED":
    case "UNDER_REVIEW":
    case "CUSTOMER_NOTIFIED":
    case "ADDED_TO_INVOICE":
      return "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700/60";
    default:
      return "bg-neutral-100 text-neutral-700 border-neutral-200 dark:bg-neutral-700/60 dark:text-neutral-200 dark:border-neutral-600";
  }
}

export default function TechnicalIssueCard({
  raw,
  parsed: parsedProp,
  variant = "full",
  plainLabel,
  showBedTypeBadge = true,
  className = "",
}: TechnicalIssueCardProps) {
  const { t } = useTranslation();
  const { currency, formatPrice } = useCurrency();
  const [copied, setCopied] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const issue = parsedProp ?? parseTechnicalIssue(raw);

  if (issue.kind === "empty") return null;

  const getScopeLabel = (scope: string | null): string => {
    switch (scope) {
      case "SINGLE":
        return t("techIssueScopeSingle");
      case "DOUBLE":
        return t("techIssueScopeDouble");
      case "TWIN":
        return t("techIssueScopeTwin");
      case "KING":
        return t("techIssueScopeKing");
      case "QUEEN":
        return t("techIssueScopeQueen");
      default:
        return scope || "";
    }
  };

  const getIssueTypeLabel = (type: string | null): string => {
    switch (type) {
      case "DAMAGE":
        return t("techIssueTypeDamage");
      case "MAINTENANCE":
        return t("techIssueTypeMaintenance");
      case "LOST_ITEM":
        return t("techIssueTypeLostItem");
      case "MISSING_HOTEL_ITEM":
        return t("techIssueTypeMissingItem");
      default:
        return type ? type.replace(/_/g, " ") : t("techIssueTypeOther");
    }
  };

  const getStatusLabel = (status: string | null): string => {
    switch (status) {
      case "APPROVED":
      case "APPROVED_CHARGE":
        return t("techIssueStatusApproved");
      case "PENDING":
      case "UNDER_REVIEW":
      case "CUSTOMER_NOTIFIED":
        return t("techIssueStatusPending");
      case "REJECTED":
      case "CANCELLED":
        return t("techIssueStatusRejected");
      case "REPORTED":
        return t("techIssueStatusReported");
      case "RESOLVED":
        return t("techIssueStatusResolved");
      case "CLOSED":
        return t("techIssueStatusClosed");
      default:
        return status || "";
    }
  };

  // Pure bed-type notes ("SINGLE", "DOUBLE", etc.) render neutrally with no warning icon.
  if (issue.kind === "bed_type") {
    if (!showBedTypeBadge) return null;
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200 dark:bg-neutral-800 dark:text-neutral-200 dark:border-neutral-700 w-fit ${className}`}
      >
        <BedDouble className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400 shrink-0" />
        <span>{getScopeLabel(issue.scope)}</span>
      </div>
    );
  }

  // Plain-text fallback (legacy notes or malformed JSON rendered safely without crashing).
  if (issue.kind === "plain_text") {
    const text = issue.description || t("techIssueFallbackDescription");
    return (
      <div
        className={`bg-white dark:bg-neutral-800 p-3 rounded-2xl text-xs text-neutral-700 dark:text-neutral-200 border border-neutral-200/80 dark:border-neutral-700 flex items-start gap-2 ${className}`}
      >
        <Wrench className="w-3.5 h-3.5 text-neutral-400 shrink-0 mt-0.5" />
        <div className="min-w-0 break-words">
          {plainLabel ? (
            <strong className="font-semibold text-neutral-900 dark:text-white mr-1">
              {plainLabel}:
            </strong>
          ) : null}
          <span>{text}</span>
        </div>
      </div>
    );
  }

  const descriptionText = issue.description || t("techIssueFallbackDescription");
  const estimatedAmount = issue.estimatedCharge ?? 0;
  const approvedAmount = issue.approvedCharge ?? 0;
  const primaryCharge =
    approvedAmount > 0 ? approvedAmount : estimatedAmount > 0 ? estimatedAmount : 0;
  const showFinancials =
    issue.isChargeable || estimatedAmount > 0 || approvedAmount > 0;
  const shortRef = getShortBookingRef(issue.bookingId);
  const canLinkBooking = isUuidString(issue.bookingId);
  const hasExtraDetails = Boolean(issue.detailedNote || issue.image);

  const handleCopyBookingRef = async (event: React.MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
    if (!issue.bookingId) return;
    try {
      await navigator.clipboard.writeText(issue.bookingId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be blocked in insecure contexts
    }
  };

  const renderMoney = (vndValue: number, valueClassName = "") => (
    <span className={`inline-flex flex-wrap items-baseline gap-1.5 ${valueClassName}`}>
      <span className="tabular-nums">{formatPrice(vndValue, "VND")}</span>
      {currency === "USD" && (
        <span className="text-[11px] font-mono font-normal text-neutral-500 dark:text-neutral-400 tabular-nums">
          ({formatExactVnd(vndValue)})
        </span>
      )}
    </span>
  );

  const renderLightbox = () =>
    lightboxOpen && issue.image ? (
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
        onClick={() => setLightboxOpen(false)}
      >
        <div
          className="relative max-w-3xl w-full bg-white dark:bg-neutral-900 rounded-2xl p-2 shadow-2xl border border-neutral-200 dark:border-neutral-700"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label={t("techIssueClosePreview")}
            className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
          <img
            src={issue.image}
            alt={t("techIssueEvidenceAlt")}
            className="w-full max-h-[80vh] object-contain rounded-xl bg-neutral-100 dark:bg-neutral-950"
          />
        </div>
      </div>
    ) : null;

  if (variant === "compact") {
    return (
      <>
        <div
          className={`bg-white/95 dark:bg-neutral-900/90 border border-rose-200/80 dark:border-rose-800/60 rounded-2xl p-3 space-y-2 text-xs ${className}`}
        >
          {/* Top badge row */}
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700/60 text-[11px]">
              <Wrench className="w-3 h-3 shrink-0" />
              <span>{getIssueTypeLabel(issue.issueType)}</span>
            </span>
            {issue.status && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full font-bold border text-[11px] ${getStatusBadgeClasses(
                  issue.status
                )}`}
              >
                {getStatusLabel(issue.status)}
              </span>
            )}
          </div>

          {/* Primary description */}
          <p
            title={descriptionText}
            className="font-semibold text-neutral-900 dark:text-white line-clamp-2 leading-snug"
          >
            {descriptionText}
          </p>

          {/* Bottom meta row */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 pt-1 border-t border-neutral-100 dark:border-neutral-800">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {showFinancials && (
                <span className="font-extrabold text-rose-600 dark:text-rose-400">
                  {renderMoney(primaryCharge)}
                </span>
              )}
              {shortRef && (
                <button
                  type="button"
                  onClick={handleCopyBookingRef}
                  title={t("techIssueCopyBookingRef")}
                  aria-label={t("techIssueCopyBookingRef")}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-mono text-[11px] font-semibold bg-neutral-100 hover:bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:text-neutral-300 transition-colors"
                >
                  <span>#{shortRef}</span>
                  {copied ? (
                    <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3 text-neutral-400" />
                  )}
                </button>
              )}
            </div>

            {(hasExtraDetails || canLinkBooking) && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-primary-6000 hover:text-primary-700 dark:text-primary-400 shrink-0"
              >
                <span>
                  {expanded
                    ? t("techIssueHideDetails")
                    : t("techIssueDetailsToggle")}
                </span>
                {expanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            )}
          </div>

          {/* Expandable details popover section */}
          {expanded && (
            <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2 text-[11px]">
              {issue.detailedNote && (
                <p className="text-neutral-600 dark:text-neutral-300 break-words">
                  <strong className="font-semibold text-neutral-800 dark:text-neutral-200 mr-1">
                    {t("techIssueNoteLabel")}:
                  </strong>
                  {issue.detailedNote}
                </p>
              )}
              {issue.image && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="inline-flex items-center gap-1.5 text-primary-6000 hover:underline font-semibold"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{t("techIssuePreviewEvidence")}</span>
                </button>
              )}
              {canLinkBooking && issue.bookingId && (
                <Link
                  href={`/bookings/${issue.bookingId}` as Route}
                  className="inline-flex items-center gap-1 text-primary-6000 hover:underline font-semibold"
                >
                  <span>{t("techIssueViewBooking")}</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              )}
            </div>
          )}
        </div>
        {renderLightbox()}
      </>
    );
  }

  // variant === "full"
  return (
    <>
      <div
        className={`bg-white dark:bg-neutral-800 rounded-2xl border border-rose-200/75 dark:border-rose-800/60 p-4 space-y-3.5 ${className}`}
      >
        {/* Header row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-neutral-100 dark:border-neutral-700/80">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300">
            <span className="w-7 h-7 rounded-xl bg-rose-50 dark:bg-rose-900/40 flex items-center justify-center shrink-0">
              <Wrench className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            </span>
            <span>{t("techIssueTitle")}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-900/30 dark:text-rose-300 dark:border-rose-700/60">
              {getIssueTypeLabel(issue.issueType)}
            </span>
            {issue.scope && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-200 dark:bg-neutral-700/60 dark:text-neutral-200 dark:border-neutral-600">
                <BedDouble className="w-3 h-3 shrink-0" />
                <span>{getScopeLabel(issue.scope)}</span>
              </span>
            )}
            {issue.status && (
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadgeClasses(
                  issue.status
                )}`}
              >
                {getStatusLabel(issue.status)}
              </span>
            )}
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                issue.isChargeable
                  ? "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-900/30 dark:text-orange-300 dark:border-orange-700/60"
                  : "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-700/50 dark:text-neutral-300 dark:border-neutral-600"
              }`}
            >
              {issue.isChargeable
                ? t("techIssueChargeable")
                : t("techIssueNonChargeable")}
            </span>
          </div>
        </div>

        {/* Description & secondary note */}
        <div className="space-y-1">
          <p className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white break-words leading-snug">
            {descriptionText}
          </p>
          {issue.detailedNote && (
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 break-words">
              {issue.detailedNote}
            </p>
          )}
        </div>

        {/* Financial row (only when chargeable or charges exist) */}
        {showFinancials && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200/70 dark:border-neutral-700/80 text-xs">
            <div className="space-y-0.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                {t("techIssueEstimatedCharge")}
              </p>
              <div className="text-sm font-bold text-neutral-800 dark:text-neutral-100">
                {renderMoney(estimatedAmount)}
              </div>
            </div>
            <div className="space-y-0.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                {t("techIssueApprovedCharge")}
              </p>
              <div className="text-sm font-extrabold text-rose-600 dark:text-rose-400">
                {renderMoney(approvedAmount > 0 ? approvedAmount : estimatedAmount)}
              </div>
            </div>
          </div>
        )}

        {/* Evidence photo thumbnail (hidden when null) */}
        {issue.image && (
          <div>
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="group relative inline-flex items-center gap-3 p-1.5 pr-3 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-900/60 hover:border-primary-400 transition-colors"
            >
              <img
                src={issue.image}
                alt={t("techIssueEvidenceAlt")}
                className="w-16 h-16 rounded-lg object-cover bg-neutral-200 dark:bg-neutral-800"
              />
              <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-200 group-hover:text-primary-6000 inline-flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4" />
                <span>{t("techIssuePreviewEvidence")}</span>
              </span>
            </button>
          </div>
        )}

        {/* Booking reference */}
        {shortRef && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-700/80 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold text-neutral-700 dark:text-neutral-200 bg-neutral-100 dark:bg-neutral-900 px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700">
                {t("techIssueBookingRef", { ref: shortRef })}
              </span>
              <button
                type="button"
                onClick={handleCopyBookingRef}
                aria-label={t("techIssueCopyBookingRef")}
                title={t("techIssueCopyBookingRef")}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {t("techIssueCopied")}
                    </span>
                  </>
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {canLinkBooking && issue.bookingId && (
              <Link
                href={`/bookings/${issue.bookingId}` as Route}
                className="inline-flex items-center gap-1 font-semibold text-primary-6000 hover:text-primary-700 dark:text-primary-400"
              >
                <span>{t("techIssueViewBooking")}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>
        )}
      </div>
      {renderLightbox()}
    </>
  );
}
