"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useTranslation } from "react-i18next";
import LangDropdown from "@/app/(client-components)/(Header)/LangDropdown";
import CurrencyDropdown from "@/app/(client-components)/(Header)/CurrencyDropdown";
import { Route } from "@/routers/types";
import { 
  Compass, LayoutDashboard, 
  BedDouble, 
  Users, 
  UtensilsCrossed, 
  SprayCan, 
  ClipboardList, 
  CreditCard,
  LogOut,
  CalendarCheck,
  CalendarDays,
  Car,
  Shirt,
  AlertTriangle,
  Menu,
  X
} from "lucide-react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const { t } = useTranslation();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-neutral-50 dark:bg-neutral-900">
        <div className="w-9 h-9 border-4 border-primary-6000 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return null; // Middleware handles redirect

  const navItems = [
    { key: "roleNavDashboard", href: `/dashboard/${user.role.toLowerCase()}`, icon: LayoutDashboard, roles: ["ADMIN", "RECEPTIONIST", "KITCHEN"] },
    
    // Admin only
    { key: "roleNavAdminDashboard", href: "/admin/dashboard", icon: LayoutDashboard, roles: ["ADMIN"] },
    { key: "roleNavHotelManagement", href: "/admin/hotels", icon: BedDouble, roles: ["ADMIN"] },
    { key: "roleNavRoomsTypes", href: "/admin/rooms", icon: BedDouble, roles: ["ADMIN"] },
    { key: "roleNavUserManagement", href: "/admin/users", icon: Users, roles: ["ADMIN"] },
    { key: "roleNavServiceCatalog", href: "/admin/services", icon: UtensilsCrossed, roles: ["ADMIN"] },
    { key: "roleNavReports", href: "/admin/reports", icon: ClipboardList, roles: ["ADMIN"] },
    
    // Staff cross-functional
    { key: "roleNavCheckInOut", href: "/checkin", icon: CalendarCheck, roles: ["ADMIN", "RECEPTIONIST"] },
    { key: "roleNavRoomIncidents", href: "/dashboard/receptionist/incidents", icon: AlertTriangle, roles: ["ADMIN", "RECEPTIONIST"] },
    { key: "roleNavAllBookings", href: "/bookings", icon: ClipboardList, roles: ["ADMIN", "RECEPTIONIST"] },
    { key: "roleNavServiceOrders", href: "/orders", icon: UtensilsCrossed, roles: ["ADMIN", "KITCHEN", "RECEPTIONIST"] },
    { key: "roleNavCarOrders", href: "/car-orders", icon: Car, roles: ["ADMIN", "RECEPTIONIST"] },
    { key: "roleNavExperienceOrders", href: "/experience-orders", icon: Compass, roles: ["ADMIN", "RECEPTIONIST"] },
    { key: "roleNavLaundryServices", href: "/laundry-orders", icon: Shirt, roles: ["ADMIN", "RECEPTIONIST", "HOUSEKEEPING"] },
    { key: "roleNavHousekeeping", href: "/housekeeping", icon: SprayCan, roles: ["ADMIN", "HOUSEKEEPING", "RECEPTIONIST"] },
    
    // Customer
    { key: "roleNavMyBookings", href: "/bookings", icon: CalendarCheck, roles: ["CUSTOMER"] },
    { key: "roleNavBookedExperiences", href: "/booked-experiences", icon: Compass, roles: ["CUSTOMER"] },
    { key: "roleNavExperienceSchedule", href: "/experience-schedule", icon: CalendarDays, roles: ["CUSTOMER"] },
    { key: "roleNavOrderFoods", href: "/services", icon: UtensilsCrossed, roles: ["CUSTOMER"] },
    { key: "roleNavCarBookings", href: "/car-bookings", icon: Car, roles: ["CUSTOMER"] },
    { key: "roleNavLaundryServices", href: "/laundry-bookings", icon: Shirt, roles: ["CUSTOMER"] },
  ];

  const allowedNav = navItems.filter(item => item.roles.includes(user.role));
  const roleLabel = t("rolePortalLabel", { role: t(`userManagementRole${user.role.charAt(0)}${user.role.slice(1).toLowerCase()}`) });
  const activeNav = allowedNav.find(
    (item) =>
      pathname === item.href ||
      (item.href !== "/dashboard" && pathname.startsWith(item.href)) ||
      (item.href === "/laundry-bookings" && pathname.startsWith("/laundry-services"))
  );
  // Hide the redundant mobile workspace bar for customers on /bookings (they use FooterNav + NavMobile).
  const hideMobileWorkspaceBar =
    user.role === "CUSTOMER" &&
    (pathname === "/bookings" || Boolean(pathname?.startsWith("/bookings/")));

  const renderSidebarContent = (onNavigate?: () => void) => (
    <>
      <div className="p-6 flex items-start justify-between border-b md:border-b-0 border-neutral-100 dark:border-neutral-700">
        <div>
          <h2 className="text-xl font-bold text-primary-6000">{t("roleWorkspaceTitle")}</h2>
          <p className="text-sm text-neutral-500 mt-1">{roleLabel}</p>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close menu"
            className="md:hidden p-2 -mr-2 -mt-1 rounded-xl text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-700"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>
      
      <nav className="flex-1 px-4 py-3 md:py-0 space-y-1 overflow-y-auto custom-scrollbar">
        {allowedNav.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href)) ||
            (item.href === "/laundry-bookings" && pathname.startsWith("/laundry-services"));
          const Icon = item.icon;
          
          return (
            <Link
              key={item.key}
              href={item.href as Route}
              onClick={onNavigate}
              className={`flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-colors ${
                isActive 
                  ? "bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300" 
                  : "text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-700"
              }`}
            >
              <Icon className={`w-5 h-5 mr-3 shrink-0 ${isActive ? "text-primary-6000" : "text-neutral-400"}`} />
              <span>{t(item.key)}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-neutral-200 dark:border-neutral-700 space-y-1">
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            logout();
          }}
          className="w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20"
        >
          <LogOut className="w-5 h-5 mr-3 shrink-0 text-red-500" />
          {t("roleNavLogout")}
        </button>
      </div>
    </>
  );

  return (
    <div className="flex flex-col md:flex-row min-h-screen bg-neutral-50 dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-700">
      {/* Mobile Workspace Bar */}
      {!hideMobileWorkspaceBar && (
        <div className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-white dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700">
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
            <div className="text-xs sm:text-sm font-bold text-primary-6000 truncate">
              {activeNav ? t(activeNav.key) : t("roleWorkspaceTitle")}
            </div>
            <div className="text-[10px] sm:text-[11px] text-neutral-500 truncate">{roleLabel}</div>
          </div>
        </div>
      )}

      {/* Mobile Slide-Over Drawer */}
      {!hideMobileWorkspaceBar && mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-neutral-800 border-r border-neutral-200 dark:border-neutral-700 flex flex-col h-full shadow-2xl z-10">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="w-64 bg-white dark:bg-neutral-800 border-r border-neutral-200 dark:border-neutral-700 hidden md:flex flex-col shrink-0">
        {renderSidebarContent()}
      </aside>

      {/* Main Content */}
      <main className={`flex-1 min-w-0 overflow-x-hidden ${user.role === "CUSTOMER" ? "pb-20 md:pb-0" : ""}`}>
        {children}
      </main>
    </div>
  );
}
