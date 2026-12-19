export const ROOM_VAT_RATE = 0.02;
export const PAYOS_MIN_AMOUNT_VND = 2000;

export type IdCardType = "CCCD" | "PASSPORT" | "DRIVERS_LICENSE";
export type WalkInPaymentMode = "FULL" | "DEPOSIT" | "PAY_LATER";
export type CheckInPaymentMethod = "CASH" | "BANK_TRANSFER";

export type IdValidationError =
  | "REQUIRED"
  | "CCCD_INVALID"
  | "PASSPORT_INVALID"
  | "DRIVERS_LICENSE_INVALID";

/**
 * Returns today's date as YYYY-MM-DD in local time.
 */
export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDateString(value?: string | null): boolean {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return false;
  const date = new Date(`${value.trim()}T00:00:00Z`);
  return !Number.isNaN(date.getTime());
}

/**
 * Sanitizes ID document input according to the selected document type.
 * - CCCD: digits only (max 12)
 * - PASSPORT / DRIVERS_LICENSE: uppercase ASCII letters & digits (max 12 / 15)
 */
export function sanitizeIdDocumentInput(
  idCardType: string,
  rawValue: string
): string {
  const normalizedType = (idCardType || "CCCD").toUpperCase();
  if (normalizedType === "CCCD") {
    return rawValue.replace(/\D/g, "").slice(0, 12);
  }
  const maxLen = normalizedType === "PASSPORT" ? 12 : 15;
  return rawValue
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, maxLen);
}

/**
 * Validates an ID document number according to its document type.
 */
export function validateIdDocument(
  idCardType: string,
  rawValue?: string | null
): IdValidationError | null {
  const cleaned = sanitizeIdDocumentInput(idCardType, rawValue || "");
  if (!cleaned) return "REQUIRED";

  const normalizedType = (idCardType || "CCCD").toUpperCase();
  if (normalizedType === "CCCD") {
    return /^\d{12}$/.test(cleaned) ? null : "CCCD_INVALID";
  }
  if (normalizedType === "PASSPORT") {
    return /^[A-Z0-9]{6,12}$/.test(cleaned) ? null : "PASSPORT_INVALID";
  }
  if (normalizedType === "DRIVERS_LICENSE") {
    return /^[A-Z0-9]{8,15}$/.test(cleaned) ? null : "DRIVERS_LICENSE_INVALID";
  }
  return cleaned.length >= 6 ? null : "CCCD_INVALID";
}

export interface WalkInTotals {
  roomCharges: number;
  vatAmount: number;
  totalWithVat: number;
  suggestedDeposit: number;
  amountDueNow: number;
  remainingAtCheckout: number;
}

/**
 * Calculates room charge, 2% VAT, upfront payment, and remaining check-out balance
 * consistently with GET /api/checkin/[id]/checkout.
 */
export function calculateWalkInTotals(
  nights: number,
  basePriceVnd: number,
  paymentMode: WalkInPaymentMode,
  customDepositVnd?: number | null
): WalkInTotals {
  const safeNights = Math.max(1, Math.round(Number(nights) || 1));
  const safeBase = Math.max(0, Math.round(Number(basePriceVnd) || 0));
  const roomCharges = safeNights * safeBase;
  const vatAmount = Math.round(roomCharges * ROOM_VAT_RATE);
  const totalWithVat = roomCharges + vatAmount;
  const suggestedDeposit = Math.round(roomCharges * 0.1);

  let amountDueNow = 0;
  if (paymentMode === "FULL") {
    amountDueNow = totalWithVat;
  } else if (paymentMode === "DEPOSIT") {
    const rawDeposit =
      customDepositVnd !== undefined &&
      customDepositVnd !== null &&
      Number.isFinite(Number(customDepositVnd))
        ? Math.round(Number(customDepositVnd))
        : suggestedDeposit;
    amountDueNow = Math.max(0, Math.min(rawDeposit, totalWithVat));
  }

  return {
    roomCharges,
    vatAmount,
    totalWithVat,
    suggestedDeposit,
    amountDueNow,
    remainingAtCheckout: Math.max(0, totalWithVat - amountDueNow),
  };
}

export function sanitizePostgrestSearchTerm(value: string): string {
  return value.replace(/[%,()]/g, " ").trim();
}
