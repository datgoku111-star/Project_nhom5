"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  Home,
  Building2,
  Compass,
  Car,
  Heart,
  CalendarCheck,
  ShieldCheck,
  Globe,
  Coins,
  Moon,
  Sun,
  LogOut,
  LogIn,
} from "lucide-react";
import ButtonClose from "@/shared/ButtonClose";
import Logo from "@/shared/Logo";
import SwitchDarkMode2 from "@/shared/SwitchDarkMode2";
import { NavItemType } from "./NavigationItem";
import { useAuth } from "@/lib/auth-context";
import { useCurrency, CurrencyType } from "@/hooks/useCurrency";
import { useThemeMode } from "@/utils/useThemeMode";
import { Route } from "@/routers/types";

export interface NavMobileProps {
  data?: NavItemType[];
  onClickClose?: () => void;
}

interface DrawerNavLink {
  key: string;
  href: Route;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NavMobile: React.FC<NavMobileProps> = ({ onClickClose }) => {
  const { t, i18n } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { currency, setCurrency } = useCurrency();
  const { isDarkMode } = useThemeMode();

  const currentLanguage =
    (i18n.resolvedLanguage || i18n.language) === "en" ? "en" : "vn";
  const isAdmin = user?.role === "ADMIN";
  const canViewWishlist = !user || user.role === "CUSTOMER";

  const mainLinks = useMemo<DrawerNavLink[]>(() => {
    const links: DrawerNavLink[] = [
      {
        key: "home",
        href: "/" as Route,
        label: t("headerMenuHome"),
        icon: Home,
      },
      {
        key: "stays",
        href: "/listing-stay-map" as Route,
        label: t("savelistsTabStay", { defaultValue: "Stays" }),
        icon: Building2,
      },
      {
        key: "experiences",
        href: "/listing-experiences" as Route,
        label: t("savelistsTabExperience", { defaultValue: "Experiences" }),
        icon: Compass,
      },
      {
        key: "cars",
        href: "/listing-car" as Route,
        label: t("savelistsTabCar", { defaultValue: "Cars" }),
        icon: Car,
      },
    ];

    if (canViewWishlist) {
      links.push({
        key: "wishlist",
        href: "/account-savelists" as Route,
        label: t("accountMenuWishlist"),
        icon: Heart,
      });
    }

    if (user) {
      links.push({
        key: "bookings",
        href: "/bookings" as Route,
        label: t("accountMenuMyBookings"),
        icon: CalendarCheck,
      });
    }

    if (isAdmin) {
      links.push({
        key: "admin",
        href: "/admin/dashboard" as Route,
        label: t("headerMenuAdmin"),
        icon: ShieldCheck,
      });
    }

    return links;
  }, [t, user, isAdmin, canViewWishlist]);

  const isRouteActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || Boolean(pathname?.startsWith(`${href}/`));
  };

  const handleLanguageChange = (nextLang: "vn" | "en") => {
    if (currentLanguage === nextLang) return;
    i18n.changeLanguage(nextLang);
    router.refresh();
  };

  const handleCurrencyChange = (nextCurrency: CurrencyType) => {
    if (currency === nextCurrency) return;
    setCurrency(nextCurrency);
  };

  const handleLogout = async () => {
    onClickClose?.();
    await logout();
  };

  return (
    <div className="flex flex-col w-full h-[100dvh] bg-white dark:bg-neutral-900 text-neutral-900 dark:text-neutral-100 shadow-2xl border-l border-neutral-200 dark:border-neutral-800">
      {/* Drawer Header */}
      <div className="relative flex items-center justify-between px-5 py-4 border-b border-neutral-100 dark:border-neutral-800 shrink-0 bg-white dark:bg-neutral-900">
        <div onClick={onClickClose}>
          <Logo className="w-20" />
        </div>
        <ButtonClose
          onClick={onClickClose}
          className="w-9 h-9 bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700"
        />
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        {/* Primary Navigation Links */}
        <nav aria-label={t("navMobileNavigation", { defaultValue: "Navigation" })}>
          <ul className="space-y-1">
            {mainLinks.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);

              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    onClick={onClickClose}
                    className={`flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium transition-colors ${
                      active
                        ? "bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300 font-semibold"
                        : "text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                    }`}
                  >
                    <Icon
                      className={`w-5 h-5 shrink-0 ${
                        active
                          ? "text-primary-6000 dark:text-primary-400"
                          : "text-neutral-500 dark:text-neutral-400"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>

      {/* Bottom Utility & Auth Section */}
      <div className="shrink-0 border-t border-neutral-100 dark:border-neutral-800 px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3 bg-white dark:bg-neutral-900">
        {/* Language Switcher */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-neutral-700 dark:text-neutral-300 min-w-0">
            <Globe className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
            <span className="truncate">
              {t("navMobileLanguage", { defaultValue: "Language" })}
            </span>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 shrink-0">
            <button
              type="button"
              onClick={() => handleLanguageChange("vn")}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                currentLanguage === "vn"
                  ? "bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              {t("vietnamese")}
            </button>
            <button
              type="button"
              onClick={() => handleLanguageChange("en")}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                currentLanguage === "en"
                  ? "bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              {t("english")}
            </button>
          </div>
        </div>

        {/* Currency Switcher */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-neutral-700 dark:text-neutral-300 min-w-0">
            <Coins className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
            <span className="truncate">{t("currency")}</span>
          </div>
          <div className="inline-flex items-center p-0.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 shrink-0">
            <button
              type="button"
              onClick={() => handleCurrencyChange("VND")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                currency === "VND"
                  ? "bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              VND
            </button>
            <button
              type="button"
              onClick={() => handleCurrencyChange("USD")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                currency === "USD"
                  ? "bg-white dark:bg-neutral-700 text-neutral-900 dark:text-white shadow-sm"
                  : "text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
              }`}
            >
              USD
            </button>
          </div>
        </div>

        {/* Dark / Light Mode Toggle */}
        <div className="flex items-center justify-between gap-3 py-0.5">
          <div className="flex items-center gap-2.5 text-sm text-neutral-700 dark:text-neutral-300 min-w-0">
            {isDarkMode ? (
              <Moon className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
            ) : (
              <Sun className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
            )}
            <span className="truncate">{t("accountMenuDarkTheme")}</span>
          </div>
          <SwitchDarkMode2 />
        </div>

        {/* Primary Auth Action */}
        <div className="pt-2">
          {user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 text-sm font-semibold transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span>{t("accountMenuLogout")}</span>
            </button>
          ) : (
            <Link
              href={"/login" as Route}
              onClick={onClickClose}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-primary-6000 hover:bg-primary-700 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{t("footerNavLogIn")}</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};

export default NavMobile;
