"use client";

import React, { FC } from "react";
import Logo from "@/shared/Logo";
import MenuBar from "@/shared/MenuBar";
import LangDropdown from "./LangDropdown";
import CurrencyDropdown from "./CurrencyDropdown";
import NotifyDropdown from "./NotifyDropdown";
import AvatarDropdown from "./AvatarDropdown";
import DropdownTravelers from "./DropdownTravelers";
import HeroSearchForm2MobileFactory from "../(HeroSearchForm2Mobile)/HeroSearchForm2MobileFactory";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserCircleIcon } from "@heroicons/react/24/outline";
import TemplatesDropdown from "./TemplatesDropdown";
import { Route } from "@/routers/types";
import { useAuth } from "@/lib/auth-context";
import ButtonPrimary from "@/shared/ButtonPrimary";
import { useTranslation } from "react-i18next";

export interface MainNav2Props {
  className?: string;
}

const MainNav2: FC<MainNav2Props> = ({ className = "" }) => {
  const { user } = useAuth();
  const { t } = useTranslation();
  const pathname = usePathname();
  const isStaff = Boolean(user && user.role !== "CUSTOMER");
  const isLoginPage = pathname === "/login" || Boolean(pathname?.startsWith("/login/"));
  const hideMobileSearch = isStaff || isLoginPage;
  const hideCustomerDropdowns =
    user?.role === "ADMIN" ||
    user?.role === "KITCHEN" ||
    user?.role === "RECEPTIONIST";

  return (
    <div className={`MainNav2 relative z-10 ${className}`}>
      <div className="px-3 sm:px-4 h-16 sm:h-20 lg:container flex items-center justify-between gap-2">
        {hideMobileSearch && (
          <div className="flex md:hidden items-center shrink-0">
            <Logo className="w-20 self-center" />
          </div>
        )}

        <div className="hidden md:flex justify-start flex-1 space-x-3 sm:space-x-8 lg:space-x-10">
          <Logo className="w-24 self-center" />
          {!hideCustomerDropdowns && (
            <>
              <div className="hidden lg:block self-center h-10 border-l border-neutral-300 dark:border-neutral-500"></div>
              <div className="hidden lg:flex ">
                <DropdownTravelers />
              </div>
            </>
          )}
        </div>

        {!hideMobileSearch && (
          <div className="self-center lg:hidden flex-1 min-w-0 max-w-lg md:mx-auto md:px-3">
            <HeroSearchForm2MobileFactory />
          </div>
        )}

        <div className="flex md:hidden items-center gap-1 shrink-0 ml-auto text-neutral-700 dark:text-neutral-100">
          {user ? (
            <>
              <NotifyDropdown />
              <AvatarDropdown />
            </>
          ) : (
            !isLoginPage && (
              <Link
                href={"/login" as Route}
                aria-label={t("footerNavLogIn")}
                className="w-10 h-10 rounded-full flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
              >
                <UserCircleIcon className="w-7 h-7" />
              </Link>
            )
          )}
        </div>

        <div className="hidden md:flex flex-shrink-0 justify-end flex-1 lg:flex-none text-neutral-700 dark:text-neutral-100">
          <div className="hidden lg:flex space-x-1">
            {!hideCustomerDropdowns && <TemplatesDropdown />}
            <LangDropdown />
            <CurrencyDropdown />
            {user?.role === "RECEPTIONIST" ? (
              <Link
                href={"/dashboard/receptionist" as Route<string>}
                className="self-center px-4 py-2 bg-primary-6000 hover:bg-primary-700 text-white rounded-full inline-flex items-center text-sm font-semibold mr-2 shadow-sm transition-all"
              >
                🏢 {t("headerReceptionistPortal")}
              </Link>
            ) : user?.role === "ADMIN" ? (
              <Link
                href={"/admin/dashboard" as Route<string>}
                className="self-center px-4 py-2 bg-primary-6000 hover:bg-primary-700 text-white rounded-full inline-flex items-center text-sm font-semibold mr-2 shadow-sm transition-all"
              >
                ⚡ {t("headerAdminDashboard")}
              </Link>
            ) : user?.role === "HOUSEKEEPING" ? (
              <Link
                href={"/housekeeping" as Route<string>}
                className="self-center px-4 py-2 bg-primary-6000 hover:bg-primary-700 text-white rounded-full inline-flex items-center text-sm font-semibold mr-2 shadow-sm transition-all"
              >
                🧹 {t("headerHousekeepingGrid")}
              </Link>
            ) : user?.role === "KITCHEN" ? (
              <Link
                href={"/orders" as Route<string>}
                className="self-center px-4 py-2 bg-primary-6000 hover:bg-primary-700 text-white rounded-full inline-flex items-center text-sm font-semibold mr-2 shadow-sm transition-all"
              >
                🍳 {t("headerKitchenOrders")}
              </Link>
            ) : null}

            {user ? (
              <>
                <NotifyDropdown />
                <AvatarDropdown />
              </>
            ) : (
              <div className="flex items-center space-x-3">
                <Link
                  href="/login"
                  className="self-center text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:text-neutral-900 px-4 py-2"
                >
                  {t("signIn")}
                </Link>
                <ButtonPrimary href="/signup" className="self-center">
                  {t("signUp")}
                </ButtonPrimary>
              </div>
            )}
          </div>
          <div className="flex space-x-2 lg:hidden items-center">
            {user && <NotifyDropdown />}
            {user && <AvatarDropdown />}
            <MenuBar />
          </div>
        </div>
      </div>
    </div>
  );
};

export default MainNav2;
