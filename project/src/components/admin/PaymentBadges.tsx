"use client";

import React from "react";
import { BedDouble, Check, Clock, ShoppingBag, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PaymentCategory } from "@/lib/admin-payments";
import type { PaymentStatus } from "@/types/hotel";

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  size?: "sm" | "md";
}

export function PaymentStatusBadge({
  status,
  size = "sm",
}: PaymentStatusBadgeProps) {
  const { t } = useTranslation();
  const sizeClasses =
    size === "md" ? "px-3 py-1.5 text-xs sm:text-sm" : "px-2.5 py-1 text-xs";
  const iconClasses = size === "md" ? "w-4 h-4 mr-1.5" : "w-3.5 h-3.5 mr-1";

  if (status === "COMPLETED") {
    return (
      <span
        className={`inline-flex items-center rounded-full font-bold bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 whitespace-nowrap ${sizeClasses}`}
      >
        <Check className={iconClasses} />
        {t("adminPaymentsStatusCompleted")}
      </span>
    );
  }

  if (status === "REFUNDED") {
    return (
      <span
        className={`inline-flex items-center rounded-full font-bold bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 whitespace-nowrap ${sizeClasses}`}
      >
        <X className={iconClasses} />
        {t("adminPaymentsStatusRejected")}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full font-bold bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300 whitespace-nowrap ${sizeClasses}`}
    >
      <Clock
        className={`${iconClasses} text-yellow-600 dark:text-yellow-400`}
      />
      {t("adminPaymentsStatusPending")}
    </span>
  );
}

interface PaymentCategoryBadgeProps {
  type: PaymentCategory;
  size?: "sm" | "md";
}

export function PaymentCategoryBadge({
  type,
  size = "sm",
}: PaymentCategoryBadgeProps) {
  const { t } = useTranslation();
  const sizeClasses =
    size === "md" ? "px-3 py-1.5 text-xs sm:text-sm" : "px-2.5 py-1 text-xs";
  const iconClasses = size === "md" ? "w-4 h-4" : "w-3.5 h-3.5";

  if (type === "service") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-lg font-semibold bg-blue-50 text-blue-700 dark:bg-blue-900/20 dark:text-blue-300 whitespace-nowrap ${sizeClasses}`}
      >
        <ShoppingBag className={iconClasses} />
        {t("adminPaymentsTypeService")}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg font-semibold bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300 whitespace-nowrap ${sizeClasses}`}
    >
      <BedDouble className={iconClasses} />
      {t("adminPaymentsTypeRoom")}
    </span>
  );
}
