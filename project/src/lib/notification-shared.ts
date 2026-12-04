export type NotificationType =
  | "BOOKING_CONFIRMED"
  | "BOOKING_CANCELLED"
  | "PAYMENT_COMPLETED"
  | "CHECKOUT_REQUESTED"
  | "ORDER_PENDING"
  | "ORDER_IN_PROGRESS"
  | "ORDER_COMPLETED"
  | "ORDER_CANCELLED";

export interface NotificationRecord {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  link: string;
  is_read: boolean;
  created_at: string;
}

export const getSafeNotificationLink = (link: string): string => {
  if (
    typeof link !== "string" ||
    !link.startsWith("/") ||
    link.startsWith("//") ||
    link.includes("\\")
  ) {
    return "/bookings";
  }
  return link;
};

export const getNotificationReference = (link: string): string => {
  const safeLink = getSafeNotificationLink(link);
  const url = new URL(safeLink, "https://notification.local");
  const queryReference = url.searchParams.get("bookingId");
  if (queryReference) return queryReference;

  const segments = url.pathname.split("/").filter(Boolean);
  return segments[segments.length - 1] || "";
};
