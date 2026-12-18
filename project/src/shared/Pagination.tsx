"use client";

import { CustomLink } from "@/data/types";
import React, { FC } from "react";
import twFocusClass from "@/utils/twFocusClass";
import Link from "next/link";
import { Route } from "@/routers/types";

const DEMO_PAGINATION: CustomLink[] = [
  {
    label: "1",
    href: "#",
  },
  {
    label: "2",
    href: "#",
  },
  {
    label: "3",
    href: "#",
  },
  {
    label: "4",
    href: "#",
  },
];

export interface PaginationProps {
  className?: string;
  currentPage?: number;
  onPageChange?: (page: number) => void;
  totalPages?: number;
}

const Pagination: FC<PaginationProps> = ({
  className = "",
  currentPage = 1,
  onPageChange,
  totalPages = DEMO_PAGINATION.length,
}) => {
  const renderItem = (pag: CustomLink, index: number) => {
    const page = index + 1;
    const isActive = page === currentPage;

    if (onPageChange) {
      return (
        <button
          key={page}
          type="button"
          aria-current={isActive ? "page" : undefined}
          onClick={() => onPageChange(page)}
          className={`inline-flex w-11 h-11 items-center justify-center rounded-full ${
            isActive
              ? "bg-primary-6000 text-white"
              : "bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-6000 dark:text-neutral-400 dark:bg-neutral-900 dark:hover:bg-neutral-800 dark:border-neutral-700"
          } ${twFocusClass()}`}
        >
          {pag.label}
        </button>
      );
    }

    if (isActive) {
      // RETURN ACTIVE PAGINATION
      return (
        <span
          key={index}
          className={`inline-flex w-11 h-11 items-center justify-center rounded-full bg-primary-6000 text-white ${twFocusClass()}`}
        >
          {pag.label}
        </span>
      );
    }
    // RETURN UNACTIVE PAGINATION
    return (
      <Link
        key={index}
        className={`inline-flex w-11 h-11 items-center justify-center rounded-full bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-6000 dark:text-neutral-400 dark:bg-neutral-900 dark:hover:bg-neutral-800 dark:border-neutral-700 ${twFocusClass()}`}
        href={pag.href as Route}
      >
        {pag.label}
      </Link>
    );
  };

  return (
    <nav
      className={`nc-Pagination inline-flex space-x-1 text-base font-medium ${className}`}
    >
      {Array.from({ length: totalPages }, (_, index) => ({
        label: `${index + 1}`,
        href: "#",
      })).map(renderItem)}
    </nav>
  );
};

export default Pagination;
