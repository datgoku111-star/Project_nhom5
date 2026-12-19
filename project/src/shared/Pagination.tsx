"use client";

import React, { FC } from "react";
import { useTranslation } from "react-i18next";
import twFocusClass from "@/utils/twFocusClass";
import Link from "next/link";
import { Route } from "@/routers/types";

export interface PaginationProps {
  className?: string;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  totalPages?: number;
  showArrows?: boolean;
}

const Pagination: FC<PaginationProps> = ({
  className = "",
  currentPage = 1,
  onPageChange,
  totalPages = 1,
  showArrows = true,
}) => {
  const { t } = useTranslation();

  if (totalPages <= 1 && !onPageChange) {
    return null;
  }

  const safeTotal = Math.max(1, totalPages);
  const safeCurrent = Math.min(Math.max(1, currentPage), safeTotal);

  const renderPageItem = (page: number) => {
    const isActive = page === safeCurrent;
    const baseClasses = `inline-flex w-11 h-11 items-center justify-center rounded-full transition-colors ${
      isActive
        ? "bg-primary-6000 text-white"
        : "bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-6000 dark:text-neutral-400 dark:bg-neutral-900 dark:hover:bg-neutral-800 dark:border-neutral-700"
    } ${twFocusClass()}`;

    if (onPageChange) {
      return (
        <button
          key={page}
          type="button"
          aria-current={isActive ? "page" : undefined}
          onClick={() => onPageChange(page)}
          className={baseClasses}
        >
          {page}
        </button>
      );
    }

    if (isActive) {
      return (
        <span key={page} aria-current="page" className={baseClasses}>
          {page}
        </span>
      );
    }

    return (
      <Link key={page} className={baseClasses} href={`?page=${page}` as Route}>
        {page}
      </Link>
    );
  };

  const arrowClasses = (disabled: boolean) =>
    `inline-flex w-11 h-11 items-center justify-center rounded-full border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-6000 dark:text-neutral-300 transition-colors ${
      disabled
        ? "opacity-40 cursor-not-allowed"
        : "hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
    } ${twFocusClass()}`;

  return (
    <nav
      aria-label="Pagination"
      className={`nc-Pagination inline-flex items-center space-x-1 text-base font-medium ${className}`}
    >
      {showArrows && onPageChange && safeTotal > 1 && (
        <button
          type="button"
          aria-label={t("listingPrev")}
          disabled={safeCurrent <= 1}
          onClick={() => {
            if (safeCurrent > 1) onPageChange(safeCurrent - 1);
          }}
          className={arrowClasses(safeCurrent <= 1)}
        >
          <i className="las la-angle-left text-lg" />
        </button>
      )}
      {Array.from({ length: safeTotal }, (_, index) => index + 1).map(renderPageItem)}
      {showArrows && onPageChange && safeTotal > 1 && (
        <button
          type="button"
          aria-label={t("listingNext")}
          disabled={safeCurrent >= safeTotal}
          onClick={() => {
            if (safeCurrent < safeTotal) onPageChange(safeCurrent + 1);
          }}
          className={arrowClasses(safeCurrent >= safeTotal)}
        >
          <i className="las la-angle-right text-lg" />
        </button>
      )}
    </nav>
  );
};

export default Pagination;
