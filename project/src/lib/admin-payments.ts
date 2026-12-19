import { parseBookingMeta } from "@/lib/booking-meta";
import type {
  BookingStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ServiceCategory,
  UserRole,
} from "@/types/hotel";

export type PaymentCategory = "room" | "service";
export type PaymentAction = "approve" | "reject";
export type PaymentSourceType =
  | "payos_vietqr"
  | "checkout"
  | "experience_deposit"
  | "manual_confirmation"
  | "other";

export interface PaymentItem {
  id: string;
  booking_id: string;
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  transaction_ref: string;
  created_at: string;
  guest_name: string;
  guest_email: string;
  type: PaymentCategory;
  details: string;
  serviceOrderId?: string;
  serviceItemsText?: string;
  roomName?: string;
}

export interface PaymentUserSummary {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  is_active: boolean | null;
}

export interface PaymentGuestSummary {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  nationality: string | null;
  id_card_type: string | null;
  id_card_number: string | null;
  address: string | null;
}

export interface PaymentRoomSummary {
  id: string;
  room_number: string;
  floor: number;
  bed_type: string | null;
  status: string;
  room_type: {
    id: string;
    name: string;
    base_price: number;
    max_occupancy: number;
  } | null;
}

export interface PaymentBookingSummary {
  id: string;
  user_id: string;
  room_id: string;
  guest_id: string | null;
  check_in_date: string;
  check_out_date: string;
  num_guests: number;
  status: BookingStatus;
  total_amount: number;
  special_requests: string | null;
  created_at: string;
  updated_at: string;
  checkout_step?: string | null;
  checkout_message?: string | null;
  checkout_requested_at?: string | null;
  user: PaymentUserSummary | null;
  guest: PaymentGuestSummary | null;
  room: PaymentRoomSummary | null;
}

export interface PaymentServiceOrderItemDetail {
  id: string;
  order_id: string;
  service_id: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  service: {
    id: string;
    name: string;
    description: string | null;
    category: ServiceCategory;
    price: number;
    image_url: string | null;
  } | null;
}

export interface PaymentServiceOrderDetail {
  id: string;
  booking_id: string;
  status: OrderStatus;
  total_amount: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  items: PaymentServiceOrderItemDetail[];
}

export interface PaymentDetail {
  id: string;
  booking_id: string;
  amount: number;
  recorded_unit: "USD" | "VND";
  amount_vnd: number;
  method: PaymentMethod;
  status: PaymentStatus;
  transaction_ref: string;
  order_code: string | null;
  source_type: PaymentSourceType;
  type: PaymentCategory;
  created_at: string;
  guest_name: string;
  guest_email: string;
  details: string;
  service_order_id: string | null;
  service_order: PaymentServiceOrderDetail | null;
  booking: PaymentBookingSummary | null;
  booking_meta: Record<string, unknown> | null;
  cancel_reason: string | null;
  service_order_notes_meta: Record<string, unknown> | null;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isServicePaymentRef(transactionRef?: string | null): boolean {
  const ref = transactionRef || "";
  return ref.includes("_service_") || ref.includes("SERVICE_CONFIRM_");
}

export function extractServiceOrderId(
  transactionRef?: string | null
): string | null {
  const ref = transactionRef || "";
  if (ref.includes("_service_")) {
    const id = ref.split("_service_")[1]?.trim();
    return id || null;
  }
  if (ref.includes("SERVICE_CONFIRM_")) {
    const id = ref.split("SERVICE_CONFIRM_")[1]?.trim();
    return id || null;
  }
  return null;
}

/**
 * Extract the leading numeric PayOS order code when present.
 * Returns null for non-PayOS refs such as CONFIRM_FALLBACK_123456 or TXN-ABC.
 */
export function extractPayOSOrderCode(
  transactionRef?: string | null
): string | null {
  const ref = (transactionRef || "").trim();
  const match = ref.match(/^(\d+)(?:_|$)/);
  return match ? match[1] : null;
}

export function getPaymentSourceType(
  transactionRef?: string | null
): PaymentSourceType {
  const ref = (transactionRef || "").trim();
  if (!ref) return "other";
  if (/^\d+(?:_|$)/.test(ref)) {
    return ref.includes("_checkout") ? "checkout" : "payos_vietqr";
  }
  if (ref.includes("_checkout") || ref.startsWith("TXN-")) {
    return "checkout";
  }
  if (ref.startsWith("EXP_DEP_") || ref.startsWith("EXP_OWN_DEP_")) {
    return "experience_deposit";
  }
  if (
    ref.startsWith("CONFIRM_FALLBACK_") ||
    ref.startsWith("SERVICE_CONFIRM_")
  ) {
    return "manual_confirmation";
  }
  return "other";
}

export function getPaymentRecordedUnit(
  rawAmount?: number | string | null,
  transactionRef?: string | null
): "USD" | "VND" {
  const num = Number(rawAmount ?? 0);
  const ref = transactionRef || "";
  const isKnownVndRef =
    ref.includes("_service_") ||
    ref.includes("SERVICE_CONFIRM_") ||
    ref.includes("_checkout") ||
    ref.startsWith("TXN-");

  if (isKnownVndRef || num >= 10000) {
    return "VND";
  }
  return "USD";
}

export function formatExactVnd(amountVnd: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(Number(amountVnd) || 0));
}

export function formatUsd(amountUsd: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amountUsd) || 0);
}

export function calculateNights(
  checkIn?: string | null,
  checkOut?: string | null
): number | null {
  if (!checkIn || !checkOut) return null;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const diffDays = Math.ceil(
    (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)
  );
  return diffDays > 0 ? diffDays : 1;
}

export function parseJsonObject(
  value?: string | null
): Record<string, unknown> | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }
  return null;
}

export function extractBookingMeta(specialRequests?: string | null) {
  return parseBookingMeta(specialRequests);
}

export function formatDateTime(
  value: string | null | undefined,
  formattingLocale: string
): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(formattingLocale, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDateOnly(
  value: string | null | undefined,
  formattingLocale: string
): string {
  if (!value) return "—";
  const isDateOnlyString = /^\d{4}-\d{2}-\d{2}$/.test(value.trim());
  const date = new Date(isDateOnlyString ? `${value.trim()}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(formattingLocale, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    ...(isDateOnlyString ? { timeZone: "UTC" } : {}),
  }).format(date);
}
