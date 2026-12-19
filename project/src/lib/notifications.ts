import { supabaseServer } from "@/lib/supabase";
import {
  getSafeNotificationLink,
  type NotificationRecord,
  type NotificationType,
} from "@/lib/notification-shared";

export {
  getNotificationReference,
  getSafeNotificationLink,
} from "@/lib/notification-shared";
export type {
  NotificationRecord,
  NotificationType,
} from "@/lib/notification-shared";

export interface NotificationContent {
  title: string;
  message: string;
  type: NotificationType;
  link: string;
}

export interface CreateNotificationInput extends NotificationContent {
  userId: string;
}

export const NOTIFICATION_CONTENT: Record<
  NotificationType,
  Pick<NotificationContent, "title" | "message" | "type">
> = {
  BOOKING_CONFIRMED: {
    title: "notificationBookingConfirmedTitle",
    message: "notificationBookingConfirmedMessage",
    type: "BOOKING_CONFIRMED",
  },
  BOOKING_CANCELLED: {
    title: "notificationBookingCancelledTitle",
    message: "notificationBookingCancelledMessage",
    type: "BOOKING_CANCELLED",
  },
  PAYMENT_COMPLETED: {
    title: "notificationPaymentCompletedTitle",
    message: "notificationPaymentCompletedMessage",
    type: "PAYMENT_COMPLETED",
  },
  CHECKOUT_REQUESTED: {
    title: "notificationCheckoutRequestedTitle",
    message: "notificationCheckoutRequestedMessage",
    type: "CHECKOUT_REQUESTED",
  },
  ORDER_PENDING: {
    title: "notificationOrderPendingTitle",
    message: "notificationOrderPendingMessage",
    type: "ORDER_PENDING",
  },
  ORDER_IN_PROGRESS: {
    title: "notificationOrderInProgressTitle",
    message: "notificationOrderInProgressMessage",
    type: "ORDER_IN_PROGRESS",
  },
  ORDER_COMPLETED: {
    title: "notificationOrderCompletedTitle",
    message: "notificationOrderCompletedMessage",
    type: "ORDER_COMPLETED",
  },
  ORDER_CANCELLED: {
    title: "notificationOrderCancelledTitle",
    message: "notificationOrderCancelledMessage",
    type: "ORDER_CANCELLED",
  },
};

type NotificationDbClient = typeof supabaseServer;

let hasLoggedMissingNotificationsTable = false;

export function isMissingNotificationsTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const candidate = error as { code?: unknown; message?: unknown };
  if (candidate.code === "PGRST205") return true;
  if (
    typeof candidate.message === "string" &&
    candidate.message.includes("public.notifications") &&
    candidate.message.includes("schema cache")
  ) {
    return true;
  }
  return false;
}

function warnMissingNotificationsTableOnce(): void {
  if (hasLoggedMissingNotificationsTable) return;
  hasLoggedMissingNotificationsTable = true;
  console.warn(
    "[notifications] Table public.notifications is missing (PGRST205). Returning empty results until supabase/migrations/011_notifications.sql is applied."
  );
}

export async function createNotification(
  input: CreateNotificationInput,
  client: NotificationDbClient = supabaseServer
): Promise<NotificationRecord | null> {
  const { data, error } = await client
    .from("notifications")
    .insert({
      user_id: input.userId,
      title: input.title,
      message: input.message,
      type: input.type,
      link: getSafeNotificationLink(input.link),
    })
    .select("*")
    .single();

  if (error) {
    if (isMissingNotificationsTableError(error)) {
      warnMissingNotificationsTableOnce();
      return null;
    }
    console.error("Failed to create notification:", error.message);
    return null;
  }
  return data as NotificationRecord;
}

export async function createNotificationsForRoles(
  roles: string[],
  content: NotificationContent,
  client: NotificationDbClient = supabaseServer
): Promise<Array<NotificationRecord | null>> {
  const { data: recipients, error } = await client
    .from("users")
    .select("id")
    .in("role", roles)
    .eq("is_active", true);

  if (error) {
    console.error("Failed to resolve notification recipients:", error.message);
    return [];
  }

  return Promise.all(
    (recipients || []).map((recipient) =>
      createNotification(
        {
          userId: recipient.id,
          ...content,
        },
        client
      )
    )
  );
}

export async function getNotificationsForUser(
  userId: string,
  limit = 20,
  client: NotificationDbClient = supabaseServer
): Promise<{ notifications: NotificationRecord[]; unreadCount: number }> {
  const [listResult, countResult] = await Promise.all([
    client
      .from("notifications")
      .select("id, user_id, title, message, type, link, is_read, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
    client
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("is_read", false),
  ]);

  if (
    isMissingNotificationsTableError(listResult.error) ||
    isMissingNotificationsTableError(countResult.error)
  ) {
    warnMissingNotificationsTableOnce();
    return { notifications: [], unreadCount: 0 };
  }

  if (listResult.error) throw listResult.error;
  if (countResult.error) throw countResult.error;

  return {
    notifications: (listResult.data || []) as NotificationRecord[],
    unreadCount: countResult.count || 0,
  };
}

export async function markNotificationRead(
  notificationId: string,
  userId: string,
  client: NotificationDbClient = supabaseServer
): Promise<Pick<NotificationRecord, "id" | "is_read"> | null> {
  const { data, error } = await client
    .from("notifications")
    .update({ is_read: true })
    .eq("id", notificationId)
    .eq("user_id", userId)
    .select("id, is_read")
    .maybeSingle();

  if (error) {
    if (isMissingNotificationsTableError(error)) {
      warnMissingNotificationsTableOnce();
      return null;
    }
    throw error;
  }
  return data as Pick<NotificationRecord, "id" | "is_read"> | null;
}

export async function markAllNotificationsRead(
  userId: string,
  client: NotificationDbClient = supabaseServer
): Promise<number> {
  const { data, error } = await client
    .from("notifications")
    .update({ is_read: true })
    .eq("user_id", userId)
    .eq("is_read", false)
    .select("id");

  if (error) {
    if (isMissingNotificationsTableError(error)) {
      warnMissingNotificationsTableOnce();
      return 0;
    }
    throw error;
  }
  return data?.length || 0;
}
