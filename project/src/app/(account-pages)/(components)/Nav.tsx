"use client";

import { Route } from "@/routers/types";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";

export const Nav = () => {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user } = useAuth();
  const isCustomer = user?.role === "CUSTOMER";

  // Wishlist is a standalone destination in the mobile bottom bar, so omit the Account tabs bar.
  if (
    pathname === "/account-savelists" ||
    pathname?.startsWith("/account-savelists/")
  ) {
    return null;
  }

  const listNav: { href: Route; label: string }[] = [
    { href: "/account", label: t("accountNavProfile") },
    { href: "/account-password", label: t("accountNavPassword") },
    ...(isCustomer
      ? [{ href: "/account-billing" as Route, label: t("accountNavBilling") }]
      : []),
  ];

  return (
    <div className="border-b border-neutral-200 dark:border-neutral-700 pt-4 sm:pt-10 bg-white dark:bg-neutral-800">
      <div className="container">
        <nav
          aria-label={t("accountNavProfile")}
          className="flex items-center gap-6 sm:gap-10 md:gap-12 overflow-x-auto hiddenScrollbar"
        >
          {listNav.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`block py-3.5 sm:py-5 md:py-6 border-b-2 flex-shrink-0 whitespace-nowrap text-sm sm:text-base capitalize transition-colors ${
                  isActive
                    ? "border-primary-500 font-semibold text-neutral-900 dark:text-white"
                    : "border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
