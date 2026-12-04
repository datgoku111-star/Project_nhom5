import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { getCurrentUser } from "@/lib/auth-server";
import {
  getNotificationsForUser,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications";
import * as listRoute from "@/app/api/notifications/route";
import * as readRoute from "@/app/api/notifications/[id]/read/route";
import * as readAllRoute from "@/app/api/notifications/read-all/route";

vi.mock("@/lib/auth-server", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/lib/notifications", () => ({
  getNotificationsForUser: vi.fn(),
  markNotificationRead: vi.fn(),
  markAllNotificationsRead: vi.fn(),
}));

const listSubject = listRoute as Record<string, any>;
const readSubject = readRoute as Record<string, any>;
const readAllSubject = readAllRoute as Record<string, any>;
const currentUser = vi.mocked(getCurrentUser);

describe("notifications API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("provides list, mark-one, and mark-all route modules", () => {
    const routeFiles = [
      join(process.cwd(), "src", "app", "api", "notifications", "route.ts"),
      join(
        process.cwd(),
        "src",
        "app",
        "api",
        "notifications",
        "[id]",
        "read",
        "route.ts"
      ),
      join(
        process.cwd(),
        "src",
        "app",
        "api",
        "notifications",
        "read-all",
        "route.ts"
      ),
    ];

    expect(routeFiles.map(existsSync)).toEqual([true, true, true]);
  });

  it("rejects unauthenticated list requests", async () => {
    expect(listSubject.GET).toBeTypeOf("function");
    currentUser.mockResolvedValue(null);

    const response = await listSubject.GET();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
  });

  it("returns the current user's newest notifications and unread count", async () => {
    expect(listSubject.GET).toBeTypeOf("function");
    currentUser.mockResolvedValue({ sub: "customer-1" } as any);
    vi.mocked(getNotificationsForUser).mockResolvedValue({
      notifications: [{ id: "notification-1" }] as any,
      unreadCount: 1,
    });

    const response = await listSubject.GET();

    expect(response.status).toBe(200);
    expect(getNotificationsForUser).toHaveBeenCalledWith("customer-1");
    expect(await response.json()).toEqual({
      notifications: [{ id: "notification-1" }],
      unreadCount: 1,
    });
  });

  it("returns not found when a notification is not owned by the current user", async () => {
    expect(readSubject.PATCH).toBeTypeOf("function");
    currentUser.mockResolvedValue({ sub: "customer-1" } as any);
    vi.mocked(markNotificationRead).mockResolvedValue(null);

    const response = await readSubject.PATCH(new Request("http://localhost"), {
      params: { id: "notification-2" },
    });

    expect(markNotificationRead).toHaveBeenCalledWith(
      "notification-2",
      "customer-1"
    );
    expect(response.status).toBe(404);
  });

  it("marks all unread notifications for the current user", async () => {
    expect(readAllSubject.PATCH).toBeTypeOf("function");
    currentUser.mockResolvedValue({ sub: "customer-1" } as any);
    vi.mocked(markAllNotificationsRead).mockResolvedValue(4);

    const response = await readAllSubject.PATCH();

    expect(markAllNotificationsRead).toHaveBeenCalledWith("customer-1");
    expect(await response.json()).toEqual({ success: true, updatedCount: 4 });
  });
});
