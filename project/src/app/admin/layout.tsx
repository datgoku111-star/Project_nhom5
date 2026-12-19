"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import AdminProtectedRoute from "@/components/AdminProtectedRoute";
import LangDropdown from "@/app/(client-components)/(Header)/LangDropdown";
import CurrencyDropdown from "@/app/(client-components)/(Header)/CurrencyDropdown";
import { Route } from "@/routers/types";
import { 
  LayoutDashboard, 
  BedDouble, 
  CalendarCheck, 
  Users,
  LogOut, 
  Home,
  Compass,
  CreditCard,
  Menu,
  X
} from "lucide-react";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { logout } = useAuth();
  const { t } = useTranslation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const isCreateRoute = pathname?.startsWith("/admin/incidents/create") || pathname?.startsWith("/admin/lost-found/create");

  if (isCreateRoute) {
    return <div className="container py-8 sm:py-12 px-4 sm:px-6">{children}</div>;
  }

  const menuItems = [
    { name: t("adminNavDashboard"), href: "/admin/dashboard", icon: LayoutDashboard },
    { name: t("adminNavHotelsRooms"), href: "/admin/rooms", icon: BedDouble },
    { name: t("adminNavExperiences"), href: "/admin/experiences", icon: Compass },
    { name: t("adminNavBookings"), href: "/admin/bookings", icon: CalendarCheck },
    { name: t("adminNavPayments"), href: "/admin/payments", icon: CreditCard },
    { name: t("adminNavUserManagement"), href: "/admin/users", icon: Users },
  ];

  const activeItem = menuItems.find(
    (item) => pathname === item.href || (item.href !== "/admin" && pathname?.startsWith(item.href))
  );

  const renderSidebarContent = (onNavigate?: () => void) => (
    <>
      {/* Logo Brand */}
      <div className="p-6 border-b border-neutral-100 dark:border-neutral-700 flex items-start justify-between">
        <div>
          <h2 className="text-xl font-extrabold text-primary-6000 flex items-center space-x-2">
            <span className="bg-primary-6000 text-white p-1.5 rounded-lg text-sm">H</span>
            <span>{t("adminNavBrand")}</span>
          </h2>
          <p className="text-xs text-neutral-400 mt-1 font-semibold tracking-wider uppercase">
            {t("adminNavPortal")}
          </p>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close menu"
            className="lg:hidden p-2 -mr-2 -mt-1 rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.href as Route}
              onClick={onNavigate}
              className={`flex items-center px-4 py-3 text-sm font-semibold rounded-xl transition-all duration-200 ${
                isActive
                  ? "bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300 shadow-sm"
                  : "text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700/50"
              }`}
            >
              <Icon className={`w-5 h-5 mr-3 shrink-0 ${isActive ? "text-primary-6000" : "text-neutral-400"}`} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-4 border-t border-neutral-100 dark:border-neutral-700 space-y-1">
        <Link 
          href="/"
          onClick={onNavigate}
          className="flex items-center px-4 py-2.5 text-sm font-medium text-neutral-600 dark:text-neutral-300 rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-700/50 transition-colors"
        >
          <Home className="w-4 h-4 mr-3 shrink-0 text-neutral-400" />
          {t("adminNavHome")}
        </Link>
        <button 
          type="button"
          onClick={() => {
            onNavigate?.();
            logout();
          }}
          className="w-full flex items-center px-4 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 rounded-xl hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        >
          <LogOut className="w-4 h-4 mr-3 shrink-0 text-red-500" />
          {t("adminNavLogout")}
        </button>
      </div>
    </>
  );

  return (
    <AdminProtectedRoute>
      <div className="flex flex-col lg:flex-row min-h-screen bg-neutral-50 dark:bg-neutral-900">
        {/* Mobile Top Bar */}
        <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex items-center gap-1.5 h-9 px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-xs sm:text-sm font-semibold shrink-0"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
              <span>{t("footerNavMenu")}</span>
            </button>
            <LangDropdown
              className="flex"
              compact
              panelClassName="top-full left-0 w-40 mt-2"
            />
            <CurrencyDropdown
              className="flex"
              compact
              panelClassName="top-full left-0 w-32 mt-2"
            />
          </div>
          <div className="min-w-0 text-right">
            <div className="text-xs sm:text-sm font-extrabold text-primary-6000 truncate">
              {activeItem?.name || t("adminNavBrand")}
            </div>
            <div className="text-[10px] sm:text-[11px] text-neutral-500 truncate">
              {t("adminNavPortal")}
            </div>
          </div>
        </div>

        {/* Mobile Slide-Over Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/50 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-neutral-800 border-r border-neutral-200 dark:border-neutral-700 flex flex-col h-full shadow-2xl z-10">
              {renderSidebarContent(() => setMobileMenuOpen(false))}
            </aside>
          </div>
        )}

        {/* Fixed Desktop Left Sidebar */}
        <aside className="hidden lg:flex w-64 bg-white dark:bg-neutral-800 border-r border-neutral-200 dark:border-neutral-700 flex-col fixed h-screen z-20">
          {renderSidebarContent()}
        </aside>

        {/* Content Area offset by Sidebar width on desktop */}
        <div className="flex-1 min-w-0 lg:pl-64 flex flex-col min-h-screen">
          <main className="flex-grow min-w-0 overflow-x-hidden">
            {children}
          </main>
        </div>
      </div>
    </AdminProtectedRoute>
  );
}
