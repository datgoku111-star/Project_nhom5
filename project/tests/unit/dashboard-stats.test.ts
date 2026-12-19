import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  buildDashboardAnalytics,
  normalizePaymentAmountVnd,
  USD_TO_VND_RATE,
} from "@/lib/dashboard-stats-utils";

describe("dashboard-stats-utils", () => {
  it("normalizes USD amounts to VND and excludes negative or zero adjustments", () => {
    expect(normalizePaymentAmountVnd(10)).toBe(10 * USD_TO_VND_RATE);
    expect(normalizePaymentAmountVnd(448708.06)).toBe(448708);
    expect(normalizePaymentAmountVnd(-4999.06)).toBe(0);
    expect(normalizePaymentAmountVnd(0)).toBe(0);
    expect(normalizePaymentAmountVnd(null)).toBe(0);
  });

  it("aggregates real users, bookings, payments, rooms, and feedbacks accurately", () => {
    const fixedNow = new Date("2026-12-18T12:00:00.000Z");

    const result = buildDashboardAnalytics(
      {
        users: [
          { role: "CUSTOMER", created_at: "2026-07-10T00:00:00Z" },
          { role: "CUSTOMER", created_at: "2026-12-05T00:00:00Z" },
          { role: "ADMIN", created_at: "2026-12-10T00:00:00Z" },
        ],
        bookings: [
          {
            id: "bk-1",
            status: "CHECKED_OUT",
            total_amount: 100,
            created_at: "2026-07-15T00:00:00Z",
            room: { room_type: { name: "Standard" } },
          },
          {
            id: "bk-2",
            status: "CONFIRMED",
            total_amount: 200,
            created_at: "2026-12-12T00:00:00Z",
            room: { room_type: { name: "Suite" } },
          },
          {
            id: "bk-3",
            status: "CANCELLED",
            total_amount: 150,
            created_at: "2026-12-14T00:00:00Z",
            room: { room_type: { name: "Standard" } },
          },
        ],
        payments: [
          {
            booking_id: "bk-1",
            amount: 100,
            status: "COMPLETED",
            method: "TRANSFER",
            created_at: "2026-07-15T00:00:00Z",
          },
          {
            booking_id: "bk-2",
            amount: -4999.06,
            status: "COMPLETED",
            method: "CASH",
            created_at: "2026-12-16T00:00:00Z",
          },
          {
            amount: 500000,
            status: "COMPLETED",
            method: "CASH",
            created_at: "2026-12-16T01:00:00Z",
          },
          {
            booking_id: "bk-2",
            amount: 50,
            status: "PENDING",
            method: "CARD",
            created_at: "2026-12-17T00:00:00Z",
          },
        ],
        feedbacks: [
          {
            id: "fb-1",
            rating: 5,
            comment: "Tuyệt vời",
            listing_title: "Phòng Presidential Suite - Unicorn (Fis Hotel)",
            created_at: "2026-12-17T10:00:00Z",
          },
          {
            id: "fb-2",
            rating: 4,
            comment: "Rất tốt",
            listing_title: "Phòng Standard - Cedars (Fis Hotel)",
            created_at: "2026-12-16T10:00:00Z",
          },
        ],
        rooms: [
          { status: "AVAILABLE" },
          { status: "AVAILABLE" },
          { status: "DIRTY" },
          { status: "MAINTENANCE" },
        ],
        roomTypes: [{ name: "Standard" }, { name: "Suite" }, { name: "Deluxe" }],
      },
      6,
      fixedNow
    );

    expect(result.stats.totalUsers).toBe(3);
    expect(result.stats.newUsersThisMonth).toBe(2);
    expect(result.stats.activeBookings).toBe(1);
    expect(result.stats.totalBookings).toBe(3);
    expect(result.stats.totalRevenue).toBe(100 * USD_TO_VND_RATE + 500000);
    expect(result.stats.revenueThisMonth).toBe(500000);
    expect(result.stats.averageRating).toBe(4.5);
    expect(result.stats.totalReviews).toBe(2);
    expect(result.stats.totalRooms).toBe(4);
    expect(result.stats.availableRooms).toBe(2);
    expect(result.stats.occupancyRate).toBe(50);

    expect(result.monthlyTimeline).toHaveLength(6);
    expect(result.monthlyTimeline[0].yearMonth).toBe("2026-07");
    expect(result.monthlyTimeline[0].revenue).toBe(100 * USD_TO_VND_RATE);
    expect(result.monthlyTimeline[5].yearMonth).toBe("2026-12");
    expect(result.monthlyTimeline[5].revenue).toBe(500000);
    expect(result.monthlyTimeline[5].bookings).toBe(2);
    expect(result.monthlyTimeline[5].signups).toBe(2);

    expect(result.preferredRooms.map((r) => r.name)).toEqual(["Standard", "Suite", "Deluxe"]);
    expect(result.preferredRooms[0].count).toBe(2);
    expect(result.preferredRooms[0].revenue).toBe(100 * USD_TO_VND_RATE);
    expect(result.preferredRooms[1].revenue).toBe(0);
    expect(result.preferredRooms[2].revenue).toBe(0);
    const totalRoomRevenue = result.preferredRooms.reduce((sum, r) => sum + r.revenue, 0);
    expect(totalRoomRevenue).toBeLessThanOrEqual(result.stats.totalRevenue);
    expect(result.paymentStatusSummary).toEqual({
      completed: 3,
      pending: 1,
      refunded: 0,
    });
    expect(result.satisfaction.ratingBreakdown[0]).toEqual({
      stars: 5,
      count: 1,
      percentage: 50,
    });
    expect(result.satisfaction.recentFeedbacks[0].id).toBe("fb-1");
  });

  it("supports 12-month window with year-suffixed labels", () => {
    const fixedNow = new Date("2026-12-18T12:00:00.000Z");
    const result = buildDashboardAnalytics(
      {
        users: [],
        bookings: [],
        payments: [],
        feedbacks: [],
        rooms: [],
        roomTypes: [],
      },
      12,
      fixedNow
    );

    expect(result.monthlyTimeline).toHaveLength(12);
    expect(result.monthlyTimeline[0].month).toBe("T01/26");
    expect(result.monthlyTimeline[11].month).toBe("T12/26");
  });

  it("removes Facebook and Twitter login options from login and signup pages", () => {
    const loginSource = readFileSync(
      join(process.cwd(), "src/app/login/page.tsx"),
      "utf8"
    );
    const signupSource = readFileSync(
      join(process.cwd(), "src/app/signup/page.tsx"),
      "utf8"
    );

    expect(loginSource).not.toMatch(/Facebook|Twitter|loginSocialFacebook|loginSocialTwitter/);
    expect(loginSource).toContain("loginSocialGoogle");

    expect(signupSource).not.toMatch(/Facebook|Twitter|signupSocialFacebook|signupSocialTwitter/);
    expect(signupSource).toContain("signupSocialGoogle");
  });
});
