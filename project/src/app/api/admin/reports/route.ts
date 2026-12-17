import { NextResponse } from "next/server";
import {
  getDashboardStats,
  getOccupancyData,
  getRevenueByPeriod,
  getTopServices,
} from "@/lib/db/reports";
import { getCurrentUser } from "@/lib/auth-server";
import {
  buildOccupancyTrend,
  buildRevenueTrend,
  resolveReportDateRange,
} from "@/lib/report-utils";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const url = new URL(request.url);
    const range = resolveReportDateRange(
      url.searchParams.get("startDate"),
      url.searchParams.get("endDate")
    );
    if (!range) {
      return NextResponse.json(
        { error: "startDate and endDate must be valid dates with startDate <= endDate" },
        { status: 400 }
      );
    }

    const [stats, payments, occupancyData, topServices] = await Promise.all([
      getDashboardStats(),
      getRevenueByPeriod(range.startDate, range.endDate),
      getOccupancyData(range.startDate, range.endDate),
      getTopServices(range.startDate, range.endDate),
    ]);

    const revenue = buildRevenueTrend(payments, range.startDate, range.endDate);
    const occupancy = buildOccupancyTrend(
      occupancyData.bookings,
      occupancyData.totalRooms,
      range.startDate,
      range.endDate
    );

    return NextResponse.json({
      stats,
      startDate: range.startDate,
      endDate: range.endDate,
      revenue_period: revenue.period,
      revenue_trend: revenue.data,
      occupancy_trend: occupancy,
      top_services: topServices,
    });
  } catch (error) {
    console.error("GET reports error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
