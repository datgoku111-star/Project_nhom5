"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  Users,
  CreditCard,
  BedDouble,
  Star,
  Calendar,
  RefreshCw,
  ArrowUpRight,
  Wallet,
  Banknote,
  CheckCircle2,
  Clock,
  RotateCcw,
  DoorOpen,
  Sparkles,
  Wrench,
  Activity,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { useTranslation } from "react-i18next";
import { DEFAULT_LANGUAGE, isAppLanguage, toFormattingLocale } from "@/lib/locale";

const RechartsResponsiveContainer = ResponsiveContainer as any;
const RechartsPieChart = PieChart as any;
const RechartsPie = Pie as any;
const RechartsCell = Cell as any;
const RechartsComposedChart = ComposedChart as any;
const RechartsArea = Area as any;
const RechartsLine = Line as any;
const RechartsCartesianGrid = CartesianGrid as any;
const RechartsXAxis = XAxis as any;
const RechartsYAxis = YAxis as any;
const RechartsTooltip = Tooltip as any;
const RechartsBarChart = BarChart as any;
const RechartsBar = Bar as any;

const ROLE_COLORS = [
  "#6366F1", // Indigo
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#EC4899", // Pink
  "#06B6D4", // Cyan
];

const ROOM_COLORS = [
  "#3B82F6", // Blue
  "#8B5CF6", // Violet
  "#10B981", // Emerald
  "#F59E0B", // Amber
  "#EC4899", // Pink
];

const BOOKING_STATUS_COLORS: Record<string, string> = {
  CHECKED_OUT: "#10B981",
  CONFIRMED: "#3B82F6",
  CHECKED_IN: "#06B6D4",
  PENDING: "#F59E0B",
  CANCELLED: "#F43F5E",
};

const ROOM_STATUS_COLORS: Record<string, string> = {
  AVAILABLE: "#10B981",
  OCCUPIED: "#3B82F6",
  DIRTY: "#F59E0B",
  MAINTENANCE: "#F43F5E",
};

const PAYMENT_METHOD_COLORS: Record<string, string> = {
  TRANSFER: "#6366F1",
  CASH: "#10B981",
  CARD: "#F59E0B",
};

function formatCompactVnd(value: number): string {
  if (!value) return "0";
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}K`;
  return String(Math.round(value));
}

export default function AdminDashboardPage() {
  const { t, i18n } = useTranslation();
  const language = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const formattingLocale = toFormattingLocale(language);

  const [monthsWindow, setMonthsWindow] = useState<6 | 12>(6);
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const formatVnd = useCallback(
    (amount: number) =>
      new Intl.NumberFormat(formattingLocale, {
        style: "currency",
        currency: "VND",
        maximumFractionDigits: 0,
      }).format(Number(amount || 0)),
    [formattingLocale]
  );

  const fetchDashboardStats = useCallback(
    async (months: 6 | 12, isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      try {
        const res = await fetch(`/api/admin/dashboard-stats?months=${months}`, {
          cache: "no-store",
        });
        const json = await res.json();
        setData(json);
      } catch (err) {
        console.error("Failed to load dashboard statistics:", err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchDashboardStats(monthsWindow);
  }, [monthsWindow, fetchDashboardStats]);

  const getRoleLabel = (role: string) =>
    t(`userManagementRole${role.charAt(0)}${role.slice(1).toLowerCase()}`, {
      defaultValue: role,
    });

  const getBookingStatusLabel = (status: string) => {
    switch (status) {
      case "CHECKED_OUT":
        return t("adminDashboardStatusCheckedOut");
      case "CONFIRMED":
        return t("adminDashboardStatusConfirmed");
      case "CHECKED_IN":
        return t("adminDashboardStatusCheckedIn");
      case "PENDING":
        return t("adminDashboardStatusPending");
      case "CANCELLED":
        return t("adminDashboardStatusCancelled");
      default:
        return status;
    }
  };

  const getPaymentMethodLabel = (method: string) => {
    switch (method) {
      case "TRANSFER":
        return t("adminDashboardMethodTransfer");
      case "CASH":
        return t("adminDashboardMethodCash");
      case "CARD":
        return t("adminDashboardMethodCard");
      default:
        return method;
    }
  };

  const getRoomStatusLabel = (status: string) => {
    switch (status) {
      case "AVAILABLE":
        return t("adminDashboardRoomAvailable");
      case "OCCUPIED":
        return t("adminDashboardRoomOccupied");
      case "DIRTY":
        return t("adminDashboardRoomDirty");
      case "MAINTENANCE":
        return t("adminDashboardRoomMaintenance");
      default:
        return status;
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-neutral-50 dark:bg-neutral-900">
        <div className="flex flex-col items-center space-y-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-500 border-t-transparent"></div>
          <p className="text-sm font-medium text-neutral-500 animate-pulse">
            {t("adminDashboardLoading")}
          </p>
        </div>
      </div>
    );
  }

  const stats = data?.stats || {
    totalUsers: 0,
    totalRevenue: 0,
    activeBookings: 0,
    totalBookings: 0,
    completedPaymentsCount: 0,
    newUsersThisMonth: 0,
    bookingsThisMonth: 0,
    revenueThisMonth: 0,
    averageRating: 0,
    totalReviews: 0,
    totalRooms: 0,
    availableRooms: 0,
    occupancyRate: 0,
  };

  const monthlyRevenue = data?.monthlyRevenue || [];
  const monthlySignups = data?.monthlySignups || [];
  const monthlyTimeline =
    data?.monthlyTimeline && data.monthlyTimeline.length > 0
      ? data.monthlyTimeline
      : monthlyRevenue.map((rev: any, idx: number) => ({
          month: rev.month,
          revenue: rev.revenue || 0,
          bookings: rev.bookings || monthlySignups[idx]?.bookings || 0,
          signups: monthlySignups[idx]?.count || 0,
        }));

  const roleDistribution = data?.roleDistribution || [];
  const preferredRooms = data?.preferredRooms || [];
  const bookingStatusDistribution = data?.bookingStatusDistribution || [];
  const paymentMethodDistribution = data?.paymentMethodDistribution || [];
  const paymentStatusSummary = data?.paymentStatusSummary || {
    completed: 0,
    pending: 0,
    refunded: 0,
  };
  const roomStatusDistribution = data?.roomStatusDistribution || [];
  const satisfaction = data?.satisfaction || {
    averageRating: stats.averageRating || 0,
    totalReviews: stats.totalReviews || 0,
    ratingBreakdown: [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: 0,
      percentage: 0,
    })),
    recentFeedbacks: [],
  };

  const totalRoleUsers = roleDistribution.reduce(
    (sum: number, item: any) => sum + Number(item.value || 0),
    0
  );
  const totalStatusBookings = bookingStatusDistribution.reduce(
    (sum: number, item: any) => sum + Number(item.count || 0),
    0
  );
  const totalRoomCount = roomStatusDistribution.reduce(
    (sum: number, item: any) => sum + Number(item.count || 0),
    0
  );

  return (
    <div className="p-6 lg:p-8 space-y-7 bg-neutral-50/60 dark:bg-neutral-900/50 min-h-screen">
      {/* Header Bar */}
      <div className="border-b border-neutral-200 dark:border-neutral-800 pb-6 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight text-neutral-900 dark:text-white">
              {t("adminDashboardTitle")}
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Live DB
            </span>
          </div>
          <p className="text-xs font-semibold text-neutral-500 tracking-widest uppercase mt-1.5">
            {t("adminDashboardSubtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Time Window Switcher */}
          <div className="inline-flex rounded-xl bg-white dark:bg-neutral-800 p-1 border border-neutral-200 dark:border-neutral-700 shadow-sm">
            <button
              type="button"
              onClick={() => setMonthsWindow(6)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                monthsWindow === 6
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              {t("adminDashboardLast6Months")}
            </button>
            <button
              type="button"
              onClick={() => setMonthsWindow(12)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                monthsWindow === 12
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white"
              }`}
            >
              {t("adminDashboardLast12Months")}
            </button>
          </div>

          {/* Current Month Badge */}
          <div className="flex items-center space-x-2 bg-white dark:bg-neutral-800 px-3.5 py-2 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-600 dark:text-neutral-300">
            <Calendar className="w-4 h-4 text-indigo-500" />
            <span>
              {t("adminDashboardMonth")}:{" "}
              {new Date().toLocaleDateString(formattingLocale, {
                month: "long",
                year: "numeric",
              })}
            </span>
          </div>

          {/* Manual Refresh */}
          <button
            type="button"
            onClick={() => fetchDashboardStats(monthsWindow, true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 bg-white dark:bg-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-700 px-3.5 py-2 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-200 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            <span>{t("adminDashboardRefresh")}</span>
          </button>

          {/* Quick Link to Live Service Orders */}
          <a
            href="/orders"
            className="inline-flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors"
          >
            <span>{t("adminDashboardServiceOrders")}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* KPI Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {/* Total Users */}
        <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:border-indigo-500/40 hover:shadow-md transition-all">
          <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-indigo-500/10 blur-2xl group-hover:bg-indigo-500/20 transition-all" />
          <div className="flex justify-between items-start relative">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                {t("adminDashboardTotalUsers")}
              </span>
              <h3 className="text-3xl font-extrabold text-neutral-900 dark:text-white">
                {stats.totalUsers}
              </h3>
              <div className="inline-flex items-center text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-full">
                +{stats.newUsersThisMonth || 0} {t("adminDashboardNewUsersThisMonth")}
              </div>
            </div>
            <div className="bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 p-3.5 rounded-2xl">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Total Revenue */}
        <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:border-emerald-500/40 hover:shadow-md transition-all">
          <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-emerald-500/10 blur-2xl group-hover:bg-emerald-500/20 transition-all" />
          <div className="flex justify-between items-start relative">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                {t("adminDashboardTotalRevenue")}
              </span>
              <h3 className="text-2xl lg:text-3xl font-extrabold text-neutral-900 dark:text-white">
                {formatVnd(stats.totalRevenue)}
              </h3>
              <div className="inline-flex items-center text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full">
                {stats.completedPaymentsCount || 0} {t("adminDashboardCompletedPayments")}
              </div>
            </div>
            <div className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 p-3.5 rounded-2xl">
              <CreditCard className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Active Bookings */}
        <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:border-sky-500/40 hover:shadow-md transition-all">
          <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-sky-500/10 blur-2xl group-hover:bg-sky-500/20 transition-all" />
          <div className="flex justify-between items-start relative">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                {t("adminDashboardActiveBookings")}
              </span>
              <h3 className="text-3xl font-extrabold text-neutral-900 dark:text-white">
                {stats.activeBookings}
              </h3>
              <div className="inline-flex items-center text-xs font-semibold text-sky-600 dark:text-sky-400 bg-sky-500/10 px-2.5 py-0.5 rounded-full">
                {stats.totalBookings || 0} {t("adminDashboardTotalBookingsLabel")}
              </div>
            </div>
            <div className="bg-sky-500/15 text-sky-600 dark:text-sky-400 p-3.5 rounded-2xl">
              <BedDouble className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Average Customer Rating */}
        <div className="bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-5 rounded-3xl shadow-sm relative overflow-hidden group hover:border-amber-500/40 hover:shadow-md transition-all">
          <div className="absolute -right-6 -top-6 w-24 h-24 rounded-full bg-amber-500/10 blur-2xl group-hover:bg-amber-500/20 transition-all" />
          <div className="flex justify-between items-start relative">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-neutral-400">
                {t("adminDashboardAverageRating")}
              </span>
              <div className="flex items-baseline gap-1.5">
                <h3 className="text-3xl font-extrabold text-neutral-900 dark:text-white">
                  {satisfaction.averageRating ? satisfaction.averageRating.toFixed(1) : "0.0"}
                </h3>
                <span className="text-sm font-bold text-neutral-400">/ 5.0</span>
              </div>
              <div className="inline-flex items-center text-xs font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full">
                {satisfaction.totalReviews || 0} {t("adminDashboardReviewsCount")}
              </div>
            </div>
            <div className="bg-amber-500/15 text-amber-500 p-3.5 rounded-2xl">
              <Star className="w-6 h-6 fill-amber-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Row 1: Hero Revenue + Bookings Composed Chart (8 cols) & Booking Status Donut (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Hero Composed Chart */}
        <div className="xl:col-span-8 bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-6 rounded-3xl shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 dark:border-neutral-700/80 pb-4 mb-5">
            <div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-indigo-500" />
                {t("adminDashboardRevenueAndBookings")}
              </h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                {t("adminDashboardRevenueAndBookingsDesc")}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300">
                <span className="w-3 h-3 rounded-full bg-indigo-500" />
                {t("adminDashboardRevenueSeries")}
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300">
                <span className="w-3 h-3 rounded-full bg-emerald-400" />
                {t("adminDashboardBookingsSeries")}
              </span>
            </div>
          </div>

          <div className="h-72">
            <RechartsResponsiveContainer width="100%" height="100%">
              <RechartsComposedChart
                data={monthlyTimeline}
                margin={{ top: 12, right: 12, left: 6, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="revenueAreaGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366F1" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#6366F1" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="bookingsBarGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34D399" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#10B981" stopOpacity={0.55} />
                  </linearGradient>
                </defs>
                <RechartsCartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#374151"
                  strokeOpacity={0.25}
                />
                <RechartsXAxis
                  dataKey="month"
                  stroke="#9CA3AF"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <RechartsYAxis
                  yAxisId="left"
                  width={56}
                  stroke="#9CA3AF"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => formatCompactVnd(v)}
                />
                <RechartsYAxis
                  yAxisId="right"
                  orientation="right"
                  width={36}
                  stroke="#9CA3AF"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <RechartsTooltip
                  content={({ active, payload, label }: any) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload || {};
                    return (
                      <div className="bg-neutral-900/95 text-white border border-neutral-700/80 rounded-2xl p-3.5 shadow-2xl text-xs space-y-1.5 backdrop-blur-md">
                        <div className="font-bold text-neutral-200 border-b border-neutral-700 pb-1">
                          {label} {row.yearMonth ? `(${row.yearMonth})` : ""}
                        </div>
                        <div className="flex items-center justify-between gap-5">
                          <span className="text-indigo-300">{t("adminDashboardRevenueSeries")}:</span>
                          <span className="font-extrabold text-white">{formatVnd(row.revenue || 0)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-5">
                          <span className="text-emerald-300">{t("adminDashboardBookingsSeries")}:</span>
                          <span className="font-extrabold text-white">
                            {row.bookings || 0} {t("adminDashboardBookingsUnit")}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-5">
                          <span className="text-amber-300">{t("adminDashboardNewSignups")}:</span>
                          <span className="font-extrabold text-white">
                            {row.signups || 0} {t("adminDashboardMembersUnit")}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <RechartsBar
                  yAxisId="right"
                  dataKey="bookings"
                  name={t("adminDashboardBookingsSeries")}
                  fill="url(#bookingsBarGradient)"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={26}
                />
                <RechartsArea
                  yAxisId="left"
                  type="monotone"
                  dataKey="revenue"
                  name={t("adminDashboardRevenueSeries")}
                  stroke="#6366F1"
                  strokeWidth={3}
                  fill="url(#revenueAreaGradient)"
                  dot={{ r: 4, fill: "#6366F1", stroke: "#EEF2FF", strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: "#818CF8", stroke: "#FFFFFF", strokeWidth: 2 }}
                />
              </RechartsComposedChart>
            </RechartsResponsiveContainer>
          </div>
        </div>

        {/* Booking Status Donut Card */}
        <div className="xl:col-span-4 bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div className="border-b border-neutral-100 dark:border-neutral-700/80 pb-4 mb-4">
            <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
              {t("adminDashboardBookingStatus")}
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              {t("adminDashboardBookingStatusDesc")}
            </p>
          </div>

          <div className="relative h-48 flex items-center justify-center">
            {bookingStatusDistribution.length > 0 ? (
              <>
                <RechartsResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <RechartsPie
                      data={bookingStatusDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={80}
                      paddingAngle={4}
                      dataKey="count"
                      nameKey="status"
                      stroke="none"
                    >
                      {bookingStatusDistribution.map((entry: any, idx: number) => (
                        <RechartsCell
                          key={`status-${idx}`}
                          fill={
                            BOOKING_STATUS_COLORS[entry.status] ||
                            ROLE_COLORS[idx % ROLE_COLORS.length]
                          }
                        />
                      ))}
                    </RechartsPie>
                    <RechartsTooltip
                      content={({ active, payload }: any) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload;
                        return (
                          <div className="bg-neutral-900/95 text-white border border-neutral-700 rounded-xl px-3 py-2 text-xs shadow-xl">
                            <span className="font-bold">
                              {getBookingStatusLabel(item.status)}
                            </span>
                            : {item.count} ({item.percentage}%)
                          </div>
                        );
                      }}
                    />
                  </RechartsPieChart>
                </RechartsResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-extrabold text-neutral-900 dark:text-white">
                    {totalStatusBookings}
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    {t("adminDashboardTotalLabel")}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-sm text-neutral-400">{t("adminDashboardNoData")}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4">
            {bookingStatusDistribution.map((entry: any, idx: number) => {
              const color =
                BOOKING_STATUS_COLORS[entry.status] ||
                ROLE_COLORS[idx % ROLE_COLORS.length];
              return (
                <div
                  key={entry.status}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-100 dark:border-neutral-700/60 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: color }}
                    />
                    <span className="font-semibold text-neutral-600 dark:text-neutral-300 truncate">
                      {getBookingStatusLabel(entry.status)}
                    </span>
                  </div>
                  <span className="font-extrabold text-neutral-900 dark:text-white ml-2">
                    {entry.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Row 2: Demographics Donut (4 cols), Preferred Room Categories Bar Chart (4 cols), Payment Methods & Room Status (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Role Demographics Donut */}
        <div className="lg:col-span-4 bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div className="border-b border-neutral-100 dark:border-neutral-700/80 pb-3.5 mb-4">
            <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
              {t("adminDashboardDemographics")}
            </h3>
          </div>

          <div className="relative h-48 flex items-center justify-center">
            {roleDistribution.length > 0 ? (
              <>
                <RechartsResponsiveContainer width="100%" height="100%">
                  <RechartsPieChart>
                    <RechartsPie
                      data={roleDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={76}
                      paddingAngle={4}
                      dataKey="value"
                      stroke="none"
                    >
                      {roleDistribution.map((entry: any, index: number) => (
                        <RechartsCell
                          key={`role-cell-${index}`}
                          fill={ROLE_COLORS[index % ROLE_COLORS.length]}
                        />
                      ))}
                    </RechartsPie>
                    <RechartsTooltip
                      content={({ active, payload }: any) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload;
                        const pct =
                          totalRoleUsers > 0
                            ? Math.round((item.value / totalRoleUsers) * 100)
                            : 0;
                        return (
                          <div className="bg-neutral-900/95 text-white border border-neutral-700 rounded-xl px-3 py-2 text-xs shadow-xl">
                            <span className="font-bold">{getRoleLabel(item.name)}</span>:{" "}
                            {item.value} {t("adminDashboardMembersUnit")} ({pct}%)
                          </div>
                        );
                      }}
                    />
                  </RechartsPieChart>
                </RechartsResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-extrabold text-neutral-900 dark:text-white">
                    {totalRoleUsers}
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                    {t("adminDashboardMembersUnit")}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-sm text-neutral-400">{t("adminDashboardNoData")}</p>
            )}
          </div>

          <div className="space-y-2.5 mt-4">
            {roleDistribution.map((entry: any, index: number) => {
              const pct =
                totalRoleUsers > 0
                  ? Math.round((entry.value / totalRoleUsers) * 100)
                  : 0;
              return (
                <div
                  key={entry.name}
                  className="flex items-center justify-between text-xs border-b border-neutral-100 dark:border-neutral-700/50 pb-2 last:border-0 last:pb-0"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: ROLE_COLORS[index % ROLE_COLORS.length] }}
                    />
                    <span className="font-semibold text-neutral-600 dark:text-neutral-300">
                      {getRoleLabel(entry.name)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-400 font-medium">{entry.value}</span>
                    <span className="font-extrabold text-neutral-900 dark:text-white w-9 text-right">
                      {pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Preferred Room Categories Horizontal Recharts BarChart */}
        <div className="lg:col-span-4 bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div className="border-b border-neutral-100 dark:border-neutral-700/80 pb-3.5 mb-4">
            <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
              {t("adminDashboardPreferredProducts")}
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              {t("adminDashboardPreferredProductsDesc")}
            </p>
          </div>

          <div className="h-52">
            {preferredRooms.length > 0 ? (
              <RechartsResponsiveContainer width="100%" height="100%">
                <RechartsBarChart
                  data={preferredRooms}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
                >
                  <RechartsCartesianGrid
                    strokeDasharray="3 3"
                    horizontal={false}
                    stroke="#374151"
                    strokeOpacity={0.2}
                  />
                  <RechartsXAxis
                    type="number"
                    stroke="#9CA3AF"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    domain={[0, 100]}
                    tickFormatter={(v: number) => `${v}%`}
                  />
                  <RechartsYAxis
                    type="category"
                    dataKey="name"
                    width={72}
                    stroke="#9CA3AF"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <RechartsTooltip
                    content={({ active, payload }: any) => {
                      if (!active || !payload?.length) return null;
                      const r = payload[0].payload;
                      return (
                        <div className="bg-neutral-900/95 text-white border border-neutral-700 rounded-xl p-3 text-xs shadow-xl space-y-1">
                          <div className="font-bold text-white">{r.name}</div>
                          <div>
                            {t("adminDashboardBookingsSeries")}:{" "}
                            <span className="font-bold text-sky-300">
                              {r.count ?? 0} ({r.percentage}%)
                            </span>
                          </div>
                          {typeof r.revenue === "number" && r.revenue > 0 && (
                            <div>
                              {t("adminDashboardRevenueSeries")}:{" "}
                              <span className="font-bold text-emerald-300">
                                {formatVnd(r.revenue)}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    }}
                  />
                  <RechartsBar
                    dataKey="percentage"
                    radius={[0, 10, 10, 0]}
                    barSize={22}
                  >
                    {preferredRooms.map((entry: any, idx: number) => (
                      <RechartsCell
                        key={`room-${idx}`}
                        fill={ROOM_COLORS[idx % ROOM_COLORS.length]}
                      />
                    ))}
                  </RechartsBar>
                </RechartsBarChart>
              </RechartsResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-sm text-neutral-400">
                {t("adminDashboardNoData")}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 mt-4">
            {preferredRooms.map((room: any, idx: number) => (
              <div
                key={room.name}
                className="flex items-center justify-between px-3 py-2 rounded-xl bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-100 dark:border-neutral-700/60 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: ROOM_COLORS[idx % ROOM_COLORS.length] }}
                  />
                  <span className="font-semibold text-neutral-600 dark:text-neutral-300 truncate">
                    {room.name}
                  </span>
                </div>
                <span className="font-extrabold text-neutral-900 dark:text-white ml-2">
                  {room.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Methods & Live Room Operational Status */}
        <div className="lg:col-span-4 bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-6 rounded-3xl shadow-sm flex flex-col justify-between space-y-5">
          <div>
            <div className="border-b border-neutral-100 dark:border-neutral-700/80 pb-3.5 mb-4">
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
                {t("adminDashboardPaymentMethods")}
              </h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                {t("adminDashboardPaymentMethodsDesc")}
              </p>
            </div>

            {/* Payment Method Bars */}
            <div className="space-y-3">
              {paymentMethodDistribution.map((pm: any) => {
                const color = PAYMENT_METHOD_COLORS[pm.method] || "#6366F1";
                const Icon =
                  pm.method === "CASH"
                    ? Banknote
                    : pm.method === "CARD"
                    ? CreditCard
                    : Wallet;
                return (
                  <div key={pm.method} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 font-semibold text-neutral-700 dark:text-neutral-200">
                        <Icon className="w-3.5 h-3.5" style={{ color }} />
                        <span>{getPaymentMethodLabel(pm.method)}</span>
                        <span className="text-neutral-400 font-normal">
                          ({pm.count})
                        </span>
                      </div>
                      <span className="font-extrabold text-neutral-900 dark:text-white">
                        {formatVnd(pm.amount || 0)}
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-neutral-100 dark:bg-neutral-700/70 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.max(pm.percentage || 0, 4)}%`,
                          backgroundColor: color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Payment Status Pills */}
            <div className="grid grid-cols-3 gap-2 mt-4">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-center">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 mx-auto mb-1" />
                <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                  {paymentStatusSummary.completed}
                </div>
                <div className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
                  {t("adminDashboardPaymentCompleted")}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-center">
                <Clock className="w-3.5 h-3.5 text-amber-500 mx-auto mb-1" />
                <div className="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                  {paymentStatusSummary.pending}
                </div>
                <div className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
                  {t("adminDashboardPaymentPending")}
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-center">
                <RotateCcw className="w-3.5 h-3.5 text-rose-500 mx-auto mb-1" />
                <div className="text-sm font-extrabold text-rose-600 dark:text-rose-400">
                  {paymentStatusSummary.refunded}
                </div>
                <div className="text-[10px] font-semibold text-neutral-500 dark:text-neutral-400">
                  {t("adminDashboardPaymentRefunded")}
                </div>
              </div>
            </div>
          </div>

          {/* Live Room Status Bar */}
          <div className="pt-4 border-t border-neutral-100 dark:border-neutral-700/80 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-neutral-700 dark:text-neutral-200">
                {t("adminDashboardRoomStatusTitle")}
              </span>
              <span className="text-neutral-400 font-semibold">
                {totalRoomCount} {t("adminDashboardRoomsUnit")}
              </span>
            </div>

            {totalRoomCount > 0 && (
              <div className="w-full h-3 rounded-full overflow-hidden flex bg-neutral-100 dark:bg-neutral-700">
                {roomStatusDistribution.map((rs: any) => (
                  <div
                    key={rs.status}
                    style={{
                      width: `${rs.percentage}%`,
                      backgroundColor: ROOM_STATUS_COLORS[rs.status] || "#6366F1",
                    }}
                    title={`${getRoomStatusLabel(rs.status)}: ${rs.count}`}
                  />
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {roomStatusDistribution.map((rs: any) => {
                const color = ROOM_STATUS_COLORS[rs.status] || "#6366F1";
                const StatusIcon =
                  rs.status === "AVAILABLE"
                    ? DoorOpen
                    : rs.status === "DIRTY"
                    ? Sparkles
                    : Wrench;
                return (
                  <span
                    key={rs.status}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-neutral-100 dark:bg-neutral-900/60 text-neutral-700 dark:text-neutral-300"
                  >
                    <StatusIcon className="w-3 h-3" style={{ color }} />
                    {getRoomStatusLabel(rs.status)}: <strong>{rs.count}</strong>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Bookings vs Signups Grouped BarChart (7 cols) & Real Customer Satisfaction (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Grouped Bar Chart: Monthly Bookings vs New Signups */}
        <div className="xl:col-span-7 bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-6 rounded-3xl shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-100 dark:border-neutral-700/80 pb-4 mb-5">
            <div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
                {t("adminDashboardActivityComparison")}
              </h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                {t("adminDashboardActivityComparisonDesc")}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300">
                <span className="w-3 h-3 rounded-sm bg-sky-500" />
                {t("adminDashboardBookingsSeries")}
              </span>
              <span className="inline-flex items-center gap-1.5 text-neutral-600 dark:text-neutral-300">
                <span className="w-3 h-3 rounded-sm bg-pink-400" />
                {t("adminDashboardNewSignups")}
              </span>
            </div>
          </div>

          <div className="h-72">
            <RechartsResponsiveContainer width="100%" height="100%">
              <RechartsBarChart
                data={monthlyTimeline}
                margin={{ top: 10, right: 10, left: 0, bottom: 4 }}
                barGap={6}
              >
                <defs>
                  <linearGradient id="skyBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity={1} />
                    <stop offset="100%" stopColor="#0284C7" stopOpacity={0.75} />
                  </linearGradient>
                  <linearGradient id="pinkBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F472B6" stopOpacity={1} />
                    <stop offset="100%" stopColor="#DB2777" stopOpacity={0.75} />
                  </linearGradient>
                </defs>
                <RechartsCartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#374151"
                  strokeOpacity={0.25}
                />
                <RechartsXAxis
                  dataKey="month"
                  stroke="#9CA3AF"
                  fontSize={12}
                  tickLine={false}
                  axisLine={false}
                />
                <RechartsYAxis
                  width={36}
                  stroke="#9CA3AF"
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <RechartsTooltip
                  cursor={{ fill: "rgba(99, 102, 241, 0.08)" }}
                  content={({ active, payload, label }: any) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload || {};
                    return (
                      <div className="bg-neutral-900/95 text-white border border-neutral-700 rounded-2xl p-3 text-xs shadow-2xl space-y-1">
                        <div className="font-bold text-neutral-200 border-b border-neutral-700 pb-1">
                          {label}
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-sky-300">{t("adminDashboardBookingsSeries")}:</span>
                          <span className="font-extrabold">{row.bookings || 0}</span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-pink-300">{t("adminDashboardNewSignups")}:</span>
                          <span className="font-extrabold">{row.signups || 0}</span>
                        </div>
                      </div>
                    );
                  }}
                />
                <RechartsBar
                  dataKey="bookings"
                  name={t("adminDashboardBookingsSeries")}
                  fill="url(#skyBarGrad)"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={24}
                />
                <RechartsBar
                  dataKey="signups"
                  name={t("adminDashboardNewSignups")}
                  fill="url(#pinkBarGrad)"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={24}
                />
              </RechartsBarChart>
            </RechartsResponsiveContainer>
          </div>
        </div>

        {/* Real Customer Satisfaction from Feedbacks Table */}
        <div className="xl:col-span-5 bg-white dark:bg-neutral-800/90 border border-neutral-200 dark:border-neutral-700/80 p-6 rounded-3xl shadow-sm flex flex-col justify-between">
          <div className="border-b border-neutral-100 dark:border-neutral-700/80 pb-4 mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-neutral-900 dark:text-white">
                {t("adminDashboardCustomerSatisfaction")}
              </h3>
              <p className="text-xs text-neutral-400 mt-0.5">
                {t("adminDashboardCustomerSatisfactionDesc")}
              </p>
            </div>
            <div className="flex items-center gap-1.5 bg-amber-500/15 border border-amber-500/25 px-3 py-1.5 rounded-2xl">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span className="text-base font-extrabold text-amber-600 dark:text-amber-400">
                {satisfaction.averageRating ? satisfaction.averageRating.toFixed(1) : "0.0"}
              </span>
            </div>
          </div>

          {/* 5★ -> 1★ Distribution Bars */}
          <div className="space-y-2 mb-5">
            {(satisfaction.ratingBreakdown || []).map((row: any) => (
              <div key={row.stars} className="flex items-center gap-3 text-xs">
                <div className="flex items-center gap-1 w-10 font-bold text-neutral-600 dark:text-neutral-300">
                  <span>{row.stars}</span>
                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                </div>
                <div className="flex-1 h-2.5 bg-neutral-100 dark:bg-neutral-700/70 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 transition-all duration-500"
                    style={{ width: `${row.percentage}%` }}
                  />
                </div>
                <span className="w-12 text-right font-semibold text-neutral-500 dark:text-neutral-400">
                  {row.count} ({row.percentage}%)
                </span>
              </div>
            ))}
          </div>

          {/* Recent Live Reviews */}
          <div className="pt-3 border-t border-neutral-100 dark:border-neutral-700/80 space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-400">
              {t("adminDashboardRecentReviews")}
            </h4>
            {satisfaction.recentFeedbacks && satisfaction.recentFeedbacks.length > 0 ? (
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {satisfaction.recentFeedbacks.slice(0, 3).map((fb: any) => (
                  <div
                    key={fb.id}
                    className="p-2.5 rounded-2xl bg-neutral-50 dark:bg-neutral-900/50 border border-neutral-100 dark:border-neutral-700/60 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-neutral-800 dark:text-neutral-100 truncate">
                        {fb.listing_title}
                      </div>
                      {fb.comment && (
                        <p className="text-[11px] text-neutral-500 dark:text-neutral-400 line-clamp-1 mt-0.5">
                          “{fb.comment}”
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-0.5 flex-shrink-0 pt-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3 h-3 ${
                            star <= Math.round(fb.rating)
                              ? "text-amber-400 fill-amber-400"
                              : "text-neutral-300 dark:text-neutral-600"
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-400 italic">
                {t("adminDashboardNoReviewsYet")}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
