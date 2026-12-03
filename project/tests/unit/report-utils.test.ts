import { describe, expect, it } from "vitest";
import {
  aggregateTopServices,
  buildOccupancyTrend,
  buildRevenueTrend,
  resolveReportDateRange,
} from "@/lib/report-utils";
import { createReportCsv } from "@/lib/report-csv";

describe("report utilities", () => {
  it("uses a 30-day default range and rejects invalid dates", () => {
    expect(
      resolveReportDateRange(null, null, new Date("2026-03-31T12:00:00.000Z"))
    ).toEqual({ startDate: "2026-03-02", endDate: "2026-03-31" });
    expect(resolveReportDateRange("2026-02-31", "2026-03-31")).toBeNull();
    expect(resolveReportDateRange("2026-04-01", "2026-03-31")).toBeNull();
  });

  it("groups payments by day and by month for longer date ranges", () => {
    const daily = buildRevenueTrend(
      [
        { created_at: "2026-03-01T10:00:00.000Z", amount: "1200", method: "CASH" },
        { created_at: "2026-03-01T11:00:00.000Z", amount: 800, method: "CARD" },
      ],
      "2026-03-01",
      "2026-03-02"
    );
    expect(daily.period).toBe("day");
    expect(daily.data).toEqual([
      { date: "2026-03-01", total: 2000, CASH: 1200, CARD: 800, TRANSFER: 0, MOMO: 0, VNPAY: 0 },
      { date: "2026-03-02", total: 0, CASH: 0, CARD: 0, TRANSFER: 0, MOMO: 0, VNPAY: 0 },
    ]);

    const monthly = buildRevenueTrend(
      [{ created_at: "2026-04-20T10:00:00.000Z", amount: 500, method: "TRANSFER" }],
      "2026-01-15",
      "2026-04-20"
    );
    expect(monthly.period).toBe("month");
    expect(monthly.data.map((point) => point.date)).toEqual([
      "2026-01",
      "2026-02",
      "2026-03",
      "2026-04",
    ]);
    expect(monthly.data[3].TRANSFER).toBe(500);
  });

  it("calculates room occupancy by stay night without double counting rooms", () => {
    const trend = buildOccupancyTrend(
      [
        { room_id: "room-1", check_in_date: "2026-03-01", check_out_date: "2026-03-03" },
        { room_id: "room-1", check_in_date: "2026-03-02", check_out_date: "2026-03-04" },
        { room_id: "room-2", check_in_date: "2026-03-02", check_out_date: "2026-03-03" },
      ],
      4,
      "2026-03-01",
      "2026-03-03"
    );
    expect(trend).toEqual([
      { date: "2026-03-01", occupied_rooms: 1, occupancy_rate: 25 },
      { date: "2026-03-02", occupied_rooms: 2, occupancy_rate: 50 },
      { date: "2026-03-03", occupied_rooms: 1, occupancy_rate: 25 },
    ]);
    expect(buildOccupancyTrend([], 0, "2026-03-01", "2026-03-01")[0].occupancy_rate).toBe(0);
  });

  it("aggregates service item quantities and exports UTF-8 CSV safely", () => {
    const services = aggregateTopServices([
      { service_id: "food", quantity: 2, service: { name: "Phở", category: "FOOD" } },
      { service_id: "food", quantity: "3", service: { name: "Phở", category: "FOOD" } },
      { service_id: "tea", quantity: 1, service: [{ name: "Trà, nóng", category: "BEVERAGE" }] },
    ]);
    expect(services[0].quantity).toBe(5);

    const csv = createReportCsv({
      revenue: [],
      occupancy: [],
      services: [{ service_id: "formula", name: '=2+2,"test"', category: "OTHER", quantity: 1 }],
    });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain(`"'=2+2,""test"""`);
    expect(csv).toContain("\r\n");
  });
});
