import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/admin/reports/route";
import {
  getDashboardStats,
  getOccupancyData,
  getRevenueByPeriod,
  getTopServices,
} from "@/lib/db/reports";
import { getCurrentUser } from "@/lib/auth-server";

vi.mock("@/lib/auth-server", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/db/reports", () => ({
  getDashboardStats: vi.fn(),
  getOccupancyData: vi.fn(),
  getRevenueByPeriod: vi.fn(),
  getTopServices: vi.fn(),
}));

describe("Admin reports API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDashboardStats).mockResolvedValue({
      total_rooms: 0,
      occupied_rooms: 0,
      available_rooms: 0,
      todays_arrivals: 0,
      todays_departures: 0,
      pending_orders: 0,
      revenue_today: 0,
      occupancy_rate: 0,
    });
    vi.mocked(getRevenueByPeriod).mockResolvedValue([]);
    vi.mocked(getOccupancyData).mockResolvedValue({ totalRooms: 0, bookings: [] });
    vi.mocked(getTopServices).mockResolvedValue([]);
  });

  it("returns 403 for users without an authorized role", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ role: "CUSTOMER" } as never);

    const response = await GET(new Request("http://localhost/api/admin/reports"));
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "Forbidden" });
  });

  it("returns the filtered report to reception staff", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ role: "RECEPTIONIST" } as never);
    const response = await GET(
      new Request("http://localhost/api/admin/reports?startDate=2026-03-01&endDate=2026-03-03")
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.startDate).toBe("2026-03-01");
    expect(body.endDate).toBe("2026-03-03");
    expect(body.occupancy_trend).toHaveLength(3);
    expect(getRevenueByPeriod).toHaveBeenCalledWith("2026-03-01", "2026-03-03");
    expect(getTopServices).toHaveBeenCalledWith("2026-03-01", "2026-03-03");
  });

  it("rejects malformed or reversed date ranges", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ role: "ADMIN" } as never);
    const response = await GET(
      new Request("http://localhost/api/admin/reports?startDate=2026-03-04&endDate=2026-03-03")
    );

    expect(response.status).toBe(400);
    expect(getRevenueByPeriod).not.toHaveBeenCalled();
  });
});
