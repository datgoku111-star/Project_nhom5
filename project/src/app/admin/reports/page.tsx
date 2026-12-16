"use client";

import React, { useState, useEffect } from "react";
import { Download } from "lucide-react";
import ButtonPrimary from "@/shared/ButtonPrimary";
import { useTranslation } from "react-i18next";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

const RechartsResponsiveContainer = ResponsiveContainer as any;
const RechartsAreaChart = AreaChart as any;
const RechartsArea = Area as any;
const RechartsBarChart = BarChart as any;
const RechartsBar = Bar as any;
const RechartsCartesianGrid = CartesianGrid as any;
const RechartsXAxis = XAxis as any;
const RechartsYAxis = YAxis as any;
const RechartsTooltip = Tooltip as any;

export default function AdminReportsPage() {
  const { t } = useTranslation();
  const [stats, setStats] = useState<any>(null);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/admin/reports").then((res) => res.json()),
      fetch("/api/admin/dashboard-stats").then((res) => res.json()),
    ])
      .then(([reportsRes, dashRes]) => {
        setStats(reportsRes.stats || {});
        setDashboardData(dashRes || {});
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8">{t("adminReportsLoading")}</div>;

  const safeStats = stats || {
    total_rooms: 0,
    occupied_rooms: 0,
    available_rooms: 0,
    occupancy_rate: 0,
    revenue_today: 0,
    pending_orders: 0,
  };

  const monthlyRevenue = dashboardData?.monthlyRevenue || [];
  const roomBreakdown = [
    { name: "Đang sử dụng", count: safeStats.occupied_rooms || 0 },
    { name: "Còn trống", count: safeStats.available_rooms || 0 },
    {
      name: "Khác",
      count: Math.max(
        0,
        (safeStats.total_rooms || 0) -
          (safeStats.occupied_rooms || 0) -
          (safeStats.available_rooms || 0),
      ),
    },
  ];

  const handleExport = () => {
    const rows = [
      ["Chỉ số", "Giá trị"],
      ["Tổng số phòng", String(safeStats.total_rooms ?? 0)],
      ["Tỷ lệ lấp đầy (%)", String(safeStats.occupancy_rate ?? 0)],
      ["Doanh thu hôm nay (VND)", String(safeStats.revenue_today ?? 0)],
      ["Đơn chờ xử lý", String(safeStats.pending_orders ?? 0)],
      [],
      ["Tháng", "Doanh thu (VND)"],
      ...monthlyRevenue.map((item: any) => [item.month, String(item.revenue || 0)]),
    ];

    const csvContent =
      "\uFEFF" + rows.map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `admin-report-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-8 space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">{t("adminReportsTitle")}</h1>
          <p className="text-neutral-500 mt-1">{t("adminReportsSubtitle")}</p>
        </div>
        <ButtonPrimary onClick={handleExport}>
          <Download className="w-5 h-5 mr-2" /> {t("adminReportsExport")}
        </ButtonPrimary>
      </div>

      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 p-8 rounded-2xl">
        <h3 className="text-xl font-bold mb-6">{t("adminReportsMetrics")}</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
            <p className="text-sm text-neutral-500 mb-1">
              {t("adminReportsTotalRooms")}
            </p>
            <p className="text-2xl font-bold">{safeStats.total_rooms ?? 0}</p>
          </div>
          <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
            <p className="text-sm text-neutral-500 mb-1">
              {t("adminReportsOccupancyRate")}
            </p>
            <p className="text-2xl font-bold">{safeStats.occupancy_rate ?? 0}%</p>
          </div>
          <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
            <p className="text-sm text-neutral-500 mb-1">
              {t("adminReportsTodayRevenue")}
            </p>
            <p className="text-2xl font-bold text-green-600">
              {new Intl.NumberFormat("vi-VN", {
                style: "currency",
                currency: "VND",
              }).format(safeStats.revenue_today ?? 0)}
            </p>
          </div>
          <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
            <p className="text-sm text-neutral-500 mb-1">
              {t("adminReportsPendingOrders")}
            </p>
            <p className="text-2xl font-bold text-amber-600">
              {safeStats.pending_orders ?? 0}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 p-6 rounded-2xl">
          <h3 className="text-lg font-bold mb-4">{t("adminDashboardLifetimeValue")}</h3>
          <div className="h-72">
            <RechartsResponsiveContainer width="100%" height="100%">
              <RechartsAreaChart
                data={monthlyRevenue}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="reportRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <RechartsCartesianGrid strokeDasharray="3 3" vertical={false} />
                <RechartsXAxis dataKey="month" fontSize={12} />
                <RechartsYAxis fontSize={12} />
                <RechartsTooltip
                  formatter={(value: any) =>
                    `${Number(value).toLocaleString("vi-VN")} đ`
                  }
                />
                <RechartsArea
                  type="monotone"
                  dataKey="revenue"
                  name="Doanh thu"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#reportRevenue)"
                />
              </RechartsAreaChart>
            </RechartsResponsiveContainer>
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 p-6 rounded-2xl">
          <h3 className="text-lg font-bold mb-4">{t("adminReportsOccupancyRate")}</h3>
          <div className="h-72">
            <RechartsResponsiveContainer width="100%" height="100%">
              <RechartsBarChart
                data={roomBreakdown}
                margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
              >
                <RechartsCartesianGrid strokeDasharray="3 3" vertical={false} />
                <RechartsXAxis dataKey="name" fontSize={12} />
                <RechartsYAxis allowDecimals={false} fontSize={12} />
                <RechartsTooltip />
                <RechartsBar
                  dataKey="count"
                  name="Số phòng"
                  fill="#3B82F6"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={48}
                />
              </RechartsBarChart>
            </RechartsResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
