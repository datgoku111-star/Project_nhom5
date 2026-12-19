"use client";

import {
  Bars3Icon,
  HeartIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import React, { useEffect, useMemo, useRef } from "react";
import { PathName } from "@/routers/types";
import MenuBar from "@/shared/MenuBar";
import isInViewport from "@/utils/isInViewport";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import { useAnyOverlayOpen } from "@/lib/ui-overlay";

let WIN_PREV_POSITION = 0;
if (typeof window !== "undefined") {
  WIN_PREV_POSITION = window.pageYOffset;
}

interface NavItem {
  id: string;
  label: string;
  link?: PathName;
  isActive: boolean;
  renderIcon: (isActive: boolean) => React.ReactNode;
}

const FooterNav = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();
  const { user } = useAuth();
  const pathname = usePathname();
  const isOverlayOpen = useAnyOverlayOpen();

  const isStaff = Boolean(user && user.role !== "CUSTOMER");
  const isLoginPage =
    pathname === "/login" || Boolean(pathname?.startsWith("/login/"));

  // Keep exactly three evenly spaced mobile bottom navigation tabs:
  // Explore, Wishlist, and Menu. Account access lives in the top mobile header.
  const visibleNav = useMemo<NavItem[]>(() => {
    return [
      {
        id: "explore",
        label: t("footerNavExplore"),
        link: "/",
        isActive: pathname === "/",
        renderIcon: (active) => (
          <MagnifyingGlassIcon
            className={`w-6 h-6 ${active ? "text-red-600" : ""}`}
          />
        ),
      },
      {
        id: "wishlist",
        label: t("footerNavWishlistsShort", { defaultValue: "Wishlist" }),
        link: "/account-savelists",
        isActive:
          pathname === "/account-savelists" ||
          Boolean(pathname?.startsWith("/account-savelists/")),
        renderIcon: (active) => (
          <HeartIcon className={`w-6 h-6 ${active ? "text-red-600" : ""}`} />
        ),
      },
      {
        id: "menu",
        label: t("footerNavMenu"),
        isActive: false,
        renderIcon: () => null,
      },
    ];
  }, [t, pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const showHideHeaderMenu = () => {
      const currentScrollPos = window.pageYOffset;
      if (!containerRef.current) return;

      if (currentScrollPos > WIN_PREV_POSITION) {
        if (
          isInViewport(containerRef.current) &&
          currentScrollPos - WIN_PREV_POSITION < 80
        ) {
          return;
        }
        containerRef.current.classList.add("FooterNav--hide");
      } else {
        if (
          !isInViewport(containerRef.current) &&
          WIN_PREV_POSITION - currentScrollPos < 80
        ) {
          return;
        }
        containerRef.current.classList.remove("FooterNav--hide");
      }

      WIN_PREV_POSITION = currentScrollPos;
    };

    const handleEvent = () => {
      window.requestAnimationFrame(showHideHeaderMenu);
    };

    window.addEventListener("scroll", handleEvent);
    return () => window.removeEventListener("scroll", handleEvent);
  }, []);

  const renderItem = (item: NavItem) => {
    const baseClasses = `w-full min-w-0 flex flex-col items-center justify-center min-h-[48px] px-1 py-1 rounded-xl transition-colors ${
      item.isActive
        ? "text-red-600 dark:text-red-500 font-medium"
        : "text-neutral-500 dark:text-neutral-300/90"
    }`;

    if (item.link) {
      return (
        <Link key={item.id} href={item.link} className={baseClasses}>
          <span className="flex items-center justify-center w-6 h-6">
            {item.renderIcon(item.isActive)}
          </span>
          <span className="text-[11px] leading-tight mt-1 whitespace-nowrap truncate max-w-full">
            {item.label}
          </span>
        </Link>
      );
    }

    return (
      <MenuBar
        key={item.id}
        className={baseClasses}
        iconClassName="w-6 h-6"
      >
        <span className="flex items-center justify-center w-6 h-6">
          <Bars3Icon className="w-6 h-6" />
        </span>
        <span className="text-[11px] leading-tight mt-1 whitespace-nowrap truncate max-w-full">
          {item.label}
        </span>
      </MenuBar>
    );
  };

  if (isStaff || isLoginPage) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden={isOverlayOpen || undefined}
      className={`FooterNav block md:!hidden px-2 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] bg-white dark:bg-neutral-800 fixed top-auto bottom-0 inset-x-0 z-30 border-t border-neutral-200 dark:border-neutral-700 transition-all duration-300 ease-in-out ${
        isOverlayOpen ? "translate-y-full opacity-0 pointer-events-none" : ""
      }`}
    >
      <div className="w-full max-w-lg grid grid-cols-3 items-center gap-1 mx-auto text-sm text-center">
        {visibleNav.map(renderItem)}
      </div>
    </div>
  );
};

export default FooterNav;
