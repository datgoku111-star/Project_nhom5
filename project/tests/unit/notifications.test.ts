import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { supabaseServer } from "@/lib/supabase";
import * as notificationModule from "@/lib/notifications";

vi.mock("@/lib/supabase", () => ({
  supabaseServer: { from: vi.fn() },
}));

const subject = notificationModule as Record<string, any>;
const from = vi.mocked(supabaseServer.from);

describe("notifications data module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exists as the notification center boundary", () => {
    expect(existsSync(join(process.cwd(), "src", "lib", "notifications.ts"))).toBe(
      true
    );
  });

  it("creates a notification with the requested owner and event copy", async () => {
    expect(subject.createNotification).toBeTypeOf("function");
    const created = {
      id: "notification-1",
      user_id: "customer-1",
      title: "notificationBookingConfirmedTitle",
      message: "notificationBookingConfirmedMessage",
      type: "BOOKING_CONFIRMED",
      link: "/bookings/booking-1",
      is_read: false,
      created_at: "2026-12-04T09:00:00.000Z",
    };
    const builder = {
      insert: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: created, error: null }),
    };
    from.mockReturnValue(builder as any);

    const result = await subject.createNotification({
      userId: "customer-1",
      title: "notificationBookingConfirmedTitle",
      message: "notificationBookingConfirmedMessage",
      type: "BOOKING_CONFIRMED",
      link: "/bookings/booking-1",
    });

    expect(from).toHaveBeenCalledWith("notifications");
    expect(builder.insert).toHaveBeenCalledWith({
      user_id: "customer-1",
      title: "notificationBookingConfirmedTitle",
      message: "notificationBookingConfirmedMessage",
      type: "BOOKING_CONFIRMED",
      link: "/bookings/booking-1",
    });
    expect(result).toEqual(created);
  });

  it("lists newest notifications and counts unread rows for only one user", async () => {
    expect(subject.getNotificationsForUser).toBeTypeOf("function");
    const rows = [{ id: "notification-1", is_read: false }];
    const listBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: rows, error: null }),
    };
    const countBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn(),
    };
    countBuilder.eq
      .mockReturnValueOnce(countBuilder)
      .mockResolvedValueOnce({ count: 3, error: null });
    from
      .mockReturnValueOnce(listBuilder as any)
      .mockReturnValueOnce(countBuilder as any);

    const result = await subject.getNotificationsForUser("customer-1");

    expect(result).toEqual({ notifications: rows, unreadCount: 3 });
    expect(listBuilder.eq).toHaveBeenCalledWith("user_id", "customer-1");
    expect(listBuilder.order).toHaveBeenCalledWith("created_at", {
      ascending: false,
    });
    expect(listBuilder.limit).toHaveBeenCalledWith(20);
    expect(countBuilder.eq).toHaveBeenNthCalledWith(1, "user_id", "customer-1");
    expect(countBuilder.eq).toHaveBeenNthCalledWith(2, "is_read", false);
  });

  it("marks one notification read with an ownership filter", async () => {
    expect(subject.markNotificationRead).toBeTypeOf("function");
    const builder = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { id: "notification-1", is_read: true },
        error: null,
      }),
    };
    from.mockReturnValue(builder as any);

    const result = await subject.markNotificationRead(
      "notification-1",
      "customer-1"
    );

    expect(builder.update).toHaveBeenCalledWith({ is_read: true });
    expect(builder.eq).toHaveBeenNthCalledWith(1, "id", "notification-1");
    expect(builder.eq).toHaveBeenNthCalledWith(2, "user_id", "customer-1");
    expect(result).toEqual({ id: "notification-1", is_read: true });
  });

  it("marks all unread notifications for only the current user", async () => {
    expect(subject.markAllNotificationsRead).toBeTypeOf("function");
    const builder = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({
        data: [{ id: "notification-1" }, { id: "notification-2" }],
        error: null,
      }),
    };
    from.mockReturnValue(builder as any);

    const result = await subject.markAllNotificationsRead("customer-1");

    expect(builder.eq).toHaveBeenNthCalledWith(1, "user_id", "customer-1");
    expect(builder.eq).toHaveBeenNthCalledWith(2, "is_read", false);
    expect(result).toBe(2);
  });

  it("creates one checkout notification for each active staff recipient", async () => {
    expect(subject.createNotificationsForRoles).toBeTypeOf("function");
    const usersBuilder = {
      select: vi.fn().mockReturnThis(),
      in: vi.fn().mockReturnThis(),
      eq: vi.fn().mockResolvedValue({
        data: [{ id: "staff-1" }, { id: "staff-2" }],
        error: null,
      }),
    };
    const inserts: any[] = [];
    from.mockImplementation(((table: string) => {
      if (table === "users") return usersBuilder as any;
      return {
        insert: vi.fn((payload) => {
          inserts.push(payload);
          return {
            select: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { id: `notification-${inserts.length}`, ...payload },
                error: null,
              }),
            }),
          };
        }),
      } as any;
    }) as any);

    const result = await subject.createNotificationsForRoles(
      ["ADMIN", "RECEPTIONIST"],
      {
        title: "notificationCheckoutRequestedTitle",
        message: "notificationCheckoutRequestedMessage",
        type: "CHECKOUT_REQUESTED",
        link: "/dashboard/receptionist?bookingId=booking-1",
      }
    );

    expect(usersBuilder.in).toHaveBeenCalledWith("role", ["ADMIN", "RECEPTIONIST"]);
    expect(usersBuilder.eq).toHaveBeenCalledWith("is_active", true);
    expect(inserts.map((row) => row.user_id)).toEqual(["staff-1", "staff-2"]);
    expect(result).toHaveLength(2);
  });

  it("keeps notification navigation internal and extracts its reference", () => {
    expect(subject.getSafeNotificationLink).toBeTypeOf("function");
    expect(subject.getNotificationReference).toBeTypeOf("function");

    expect(subject.getSafeNotificationLink("/bookings/booking-1")).toBe(
      "/bookings/booking-1"
    );
    expect(subject.getSafeNotificationLink("//evil.example/path")).toBe("/bookings");
    expect(subject.getSafeNotificationLink("https://evil.example/path")).toBe(
      "/bookings"
    );
    expect(subject.getNotificationReference("/bookings/booking-1")).toBe(
      "booking-1"
    );
    expect(
      subject.getNotificationReference(
        "/dashboard/receptionist?bookingId=booking-2"
      )
    ).toBe("booking-2");
  });

  it("returns empty results gracefully on PGRST205 missing table errors", async () => {
    const missingTableError = {
      code: "PGRST205",
      details: null,
      hint: null,
      message:
        "Could not find the table 'public.notifications' in the schema cache",
    };
    const listBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: null, error: missingTableError }),
    };
    const countBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn(),
    };
    countBuilder.eq
      .mockReturnValueOnce(countBuilder)
      .mockResolvedValueOnce({ count: null, error: missingTableError });
    from
      .mockReturnValueOnce(listBuilder as any)
      .mockReturnValueOnce(countBuilder as any);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const result = await subject.getNotificationsForUser("customer-1");
    expect(result).toEqual({ notifications: [], unreadCount: 0 });
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });
});
