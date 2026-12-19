"use client";

import React, { FormEvent, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import ButtonPrimary from "@/shared/ButtonPrimary";
import { useTranslation } from "react-i18next";
import { resolveAppLanguage, toFormattingLocale } from "@/lib/locale";
import { useCurrency } from "@/hooks/useCurrency";
import { createReportCsv } from "@/lib/report-csv";
import {
  PAYMENT_METHODS,
  type OccupancyPoint,
  type RevenuePoint,
  type TopService,
} from "@/lib/report-utils";
import type { DashboardStats } from "@/types/hotel";

type ReportResponse = {
  stats: DashboardStats;
  startDate: string;
  endDate: string;
  revenue_period: "day" | "month";
  revenue_trend: RevenuePoint[];
  occupancy_trend: OccupancyPoint[];
  top_services: TopService[];
};

function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function defaultRange() {
  const end = new Date();
  const start = new Date(end);
  start.setDate(start.getDate() - 29);
  return { startDate: localDateString(start), endDate: localDateString(end) };
}

const paymentColors: Record<(typeof PAYMENT_METHODS)[number], string> = {
  CASH: "#16a34a",
  CARD: "#2563eb",
  TRANSFER: "#9333ea",
  MOMO: "#db2777",
  VNPAY: "#ea580c",
};

export default function AdminReportsPage() {
  const { t, i18n } = useTranslation();
  const { formatPrice: formatCurrencyPrice } = useCurrency();
  const formattingLocale = toFormattingLocale(
    resolveAppLanguage(i18n.resolvedLanguage || i18n.language)
  );
  const currency = {
    format: (value: number) => formatCurrencyPrice(Number(value || 0), "VND"),
  };
  const [range, setRange] = useState(defaultRange);
  const [startDate, setStartDate] = useState(range.startDate);
  const [endDate, setEndDate] = useState(range.endDate);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setReport(null);

    fetch(
      `/api/admin/reports?startDate=${encodeURIComponent(range.startDate)}&endDate=${encodeURIComponent(range.endDate)}`,
      { signal: controller.signal }
    )
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || t("adminReportsLoadError"));
        setReport(data);
      })
      .catch((fetchError: unknown) => {
        if (fetchError instanceof Error && fetchError.name === "AbortError") return;
        setError(fetchError instanceof Error ? fetchError.message : t("adminReportsLoadError"));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [range, t]);

  const handleFilter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (startDate > endDate) {
      setError(t("adminReportsInvalidRange"));
      return;
    }
    setRange({ startDate, endDate });
  };

  const handleExport = () => {
    if (!report) return;
    const csv = createReportCsv({
      revenue: report.revenue_trend,
      occupancy: report.occupancy_trend,
      services: report.top_services,
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `bao-cao-${report.startDate}-${report.endDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const chartPanel =
    "bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 p-5 sm:p-8 rounded-2xl min-w-0";
  const axisColor = "currentColor";

  return (
    <div className="p-4 sm:p-8 space-y-8">
      <div className="flex flex-col gap-5 xl:flex-row xl:justify-between xl:items-center">
        <div>
          <h1 className="text-3xl font-bold">{t("adminReportsTitle")}</h1>
          <p className="text-neutral-500 mt-1">{t("adminReportsSubtitle")}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <form onSubmit={handleFilter} className="flex flex-wrap gap-3 items-end">
            <label className="text-sm text-neutral-600 dark:text-neutral-300">
              {t("adminReportsStartDate")}
              <input
                type="date"
                value={startDate}
                max={endDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="mt-1 block rounded-lg border-neutral-300 dark:border-neutral-700 dark:bg-neutral-800"
              />
            </label>
            <label className="text-sm text-neutral-600 dark:text-neutral-300">
              {t("adminReportsEndDate")}
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="mt-1 block rounded-lg border-neutral-300 dark:border-neutral-700 dark:bg-neutral-800"
              />
            </label>
            <ButtonPrimary type="submit" disabled={loading}>
              {t("adminReportsApply")}
            </ButtonPrimary>
          </form>
          <ButtonPrimary onClick={handleExport} disabled={!report || loading}>
            <Download className="w-5 h-5 mr-2" /> {t("adminReportsExport")}
          </ButtonPrimary>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <section className={chartPanel}>
        <h2 className="text-xl font-bold mb-6">{t("adminReportsMetrics")}</h2>
        {loading && !report ? (
          <p className="text-neutral-500">{t("adminReportsLoading")}</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6">
            <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
              <p className="text-sm text-neutral-500 mb-1">{t("adminReportsTotalRooms")}</p>
              <p className="text-2xl font-bold">{report?.stats.total_rooms ?? "—"}</p>
            </div>
            <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
              <p className="text-sm text-neutral-500 mb-1">{t("adminReportsOccupancyRate")}</p>
              <p className="text-2xl font-bold">{report?.stats.occupancy_rate ?? "—"}%</p>
            </div>
            <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
              <p className="text-sm text-neutral-500 mb-1">{t("adminReportsTodayRevenue")}</p>
              <p className="text-lg sm:text-2xl font-bold text-green-600">
                {report ? currency.format(report.stats.revenue_today) : "—"}
              </p>
            </div>
            <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
              <p className="text-sm text-neutral-500 mb-1">{t("adminReportsPendingOrders")}</p>
              <p className="text-2xl font-bold text-amber-600">{report?.stats.pending_orders ?? "—"}</p>
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 sm:gap-8">
        <section className={chartPanel}>
          <h2 className="text-xl font-bold mb-6">{t("adminReportsRevenueChart")}</h2>
          <div className="h-80">
            {loading && !report ? (
              <div className="h-full flex items-center justify-center text-neutral-500">
                {t("adminReportsLoading")}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={report?.revenue_trend || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-neutral-200 dark:stroke-neutral-700" />
                  <XAxis dataKey="date" tick={{ fill: axisColor }} minTickGap={24} />
                  <YAxis tick={{ fill: axisColor }} tickFormatter={(value: number) => value.toLocaleString(formattingLocale)} />
                  <Tooltip
                    content={({ active, payload, label }) =>
                      active && payload?.length ? (
                        <div className="rounded-lg border border-neutral-200 bg-white p-3 text-sm text-neutral-900 shadow-lg dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100">
                          <p className="font-semibold mb-1">{label}</p>
                          {payload.map((item) => (
                            <p key={String(item.name)} style={{ color: item.color }}>
                              {item.name}: {currency.format(Number(item.value) || 0)}
                            </p>
                          ))}
                        </div>
                      ) : null
                    }
                  />
                  <Legend />
                  {PAYMENT_METHODS.map((method) => (
                    <Area
                      key={method}
                      type="monotone"
                      dataKey={method}
                      name={method}
                      stackId="revenue"
                      stroke={paymentColors[method]}
                      fill={paymentColors[method]}
                      fillOpacity={0.45}
                    />
                  ))}
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className={chartPanel}>
          <h2 className="text-xl font-bold mb-6">{t("adminReportsOccupancyChart")}</h2>
          <div className="h-80">
            {loading && !report ? (
              <div className="h-full flex items-center justify-center text-neutral-500">
                {t("adminReportsLoading")}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={report?.occupancy_trend || []}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-neutral-200 dark:stroke-neutral-700" />
                  <XAxis dataKey="date" tick={{ fill: axisColor }} minTickGap={24} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fill: axisColor }} />
                  <Tooltip
                    content={({ active, payload, label }) =>
                      active && payload?.length ? (
                        <div className="rounded-lg border border-neutral-200 bg-white p-3 text-sm text-neutral-900 shadow-lg dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100">
                          <p className="font-semibold">{label}</p>
                          <p>{t("adminReportsOccupancyRate")}: {payload[0].value}%</p>
                          <p>{t("adminReportsOccupiedRooms")}: {payload[0].payload.occupied_rooms}</p>
                        </div>
                      ) : null
                    }
                  />
                  <Line
                    type="monotone"
                    dataKey="occupancy_rate"
                    name={t("adminReportsOccupancyRate")}
                    stroke="#0ea5e9"
                    strokeWidth={3}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      <section className={chartPanel}>
        <h2 className="text-xl font-bold mb-6">{t("adminReportsTopServices")}</h2>
        <div className="h-80">
          {loading && !report ? (
            <div className="h-full flex items-center justify-center text-neutral-500">
              {t("adminReportsLoading")}
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report?.top_services || []} margin={{ bottom: 36 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-neutral-200 dark:stroke-neutral-700" />
                <XAxis dataKey="name" tick={{ fill: axisColor }} angle={-25} textAnchor="end" interval={0} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor }} />
                <Tooltip
                  content={({ active, payload }) =>
                    active && payload?.length ? (
                      <div className="rounded-lg border border-neutral-200 bg-white p-3 text-sm text-neutral-900 shadow-lg dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100">
                        <p className="font-semibold">{payload[0].payload.name}</p>
                        <p>
                          {t("adminReportsBookings")}: {payload[0].value}
                        </p>
                      </div>
                    ) : null
                  }
                />
                <Bar dataKey="quantity" name={t("adminReportsBookings")} fill="#0ea5e9" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
    </div>
  );
}
