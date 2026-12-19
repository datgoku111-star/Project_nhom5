import { USD_TO_VND_RATE } from "@/lib/listing-utils";

export interface ParsedBookingMeta {
  meta: Record<string, any> | null;
  cancelReason: string | null;
}

const CANCEL_REASON_REGEX = /\[CANCEL_REASON:\s*([\s\S]*?)\]/;

/**
 * Safely parse bookings.special_requests even if a legacy cancel reason tag
 * (`\n[CANCEL_REASON: ...]`) was appended after the JSON object.
 */
export function parseBookingMeta(
  specialRequests?: string | null
): ParsedBookingMeta {
  if (!specialRequests || typeof specialRequests !== "string") {
    return { meta: null, cancelReason: null };
  }

  const trimmed = specialRequests.trim();
  const reasonMatch = trimmed.match(CANCEL_REASON_REGEX);
  const tagReason = reasonMatch ? reasonMatch[1].trim() : null;

  let jsonCandidate = trimmed;
  if (reasonMatch && trimmed.startsWith("{")) {
    jsonCandidate = trimmed.replace(CANCEL_REASON_REGEX, "").trim();
  }

  try {
    const parsed = JSON.parse(jsonCandidate);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const jsonReason =
        typeof parsed.cancel_reason === "string" && parsed.cancel_reason.trim()
          ? parsed.cancel_reason.trim()
          : null;
      return {
        meta: parsed as Record<string, any>,
        cancelReason: jsonReason || tagReason,
      };
    }
  } catch {
    // Plain-text special_requests (non-JSON)
  }

  return { meta: null, cancelReason: tagReason };
}

export function isExperienceBooking(specialRequests?: string | null): boolean {
  return Boolean(parseBookingMeta(specialRequests).meta?.isExperience);
}

export function isCarBooking(specialRequests?: string | null): boolean {
  return Boolean(parseBookingMeta(specialRequests).meta?.isCar);
}

export function isExperienceOrCarBooking(
  specialRequests?: string | null
): boolean {
  const meta = parseBookingMeta(specialRequests).meta;
  return Boolean(meta?.isExperience || meta?.isCar);
}

/**
 * Persist a cancellation reason without corrupting JSON metadata.
 */
export function appendCancelReason(
  specialRequests?: string | null,
  reason?: string
): string {
  const cleanReason = (reason || "").trim();
  if (!cleanReason) return specialRequests || "";

  const { meta } = parseBookingMeta(specialRequests);
  if (meta) {
    return JSON.stringify({
      ...meta,
      cancel_reason: cleanReason,
    });
  }

  const existing = (specialRequests || "").trim();
  return existing
    ? `${existing}\n[CANCEL_REASON: ${cleanReason}]`
    : `[CANCEL_REASON: ${cleanReason}]`;
}

/**
 * Convert a monetary amount to integer VND using the repo's unified convention:
 * amounts tagged as VND transaction refs or >= 10,000 stay VND; smaller positive
 * amounts are treated as USD and converted at USD_TO_VND_RATE (26,320).
 */
export function normalizeAmountToVnd(
  rawAmount?: number | string | null,
  transactionRef?: string | null
): number {
  const num = Number(rawAmount ?? 0);
  if (!Number.isFinite(num) || num <= 0) {
    return 0;
  }

  const ref = transactionRef || "";
  const isKnownVndRef =
    ref.includes("_service_") ||
    ref.includes("SERVICE_CONFIRM_") ||
    ref.includes("_checkout") ||
    ref.startsWith("TXN-");

  if (isKnownVndRef || num >= 10000) {
    return Math.round(num);
  }
  return Math.round(num * USD_TO_VND_RATE);
}

/**
 * Normalize a room_type.base_price or booking/service total to VND using `< 10000`
 * as the USD heuristic.
 */
export function normalizeUnitPriceToVnd(
  rawAmount?: number | string | null
): number {
  return normalizeAmountToVnd(rawAmount, null);
}
