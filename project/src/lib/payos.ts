import { createHmac } from "crypto";

export const PAYOS_BASE_URL = "https://api-merchant.payos.vn";
export const USD_TO_VND_RATE = 26320;
export const PAYOS_MIN_AMOUNT_VND = 2000;

export interface PayOSCheckoutRequest {
  orderCode: number;
  amount: number;
  description: string;
  cancelUrl: string;
  returnUrl: string;
}

export interface PayOSCheckoutResponseData {
  bin: string;
  accountNumber: string;
  accountName: string;
  amount: number;
  description: string;
  orderCode: number;
  currency: string;
  paymentLinkId: string;
  status: string;
  expiredAt?: number;
  checkoutUrl: string;
  qrCode: string;
}

export interface PayOSWebhookPayload {
  code: string;
  desc: string;
  success: boolean;
  data: {
    orderCode: number;
    amount: number;
    description: string;
    accountNumber: string;
    reference: string;
    transactionDateTime: string;
    currency: string;
    paymentLinkId: string;
    code: string;
    desc: string;
    [key: string]: unknown;
  };
  signature: string;
}

/**
 * Generates a unique numeric orderCode compatible with PayOS (safe positive integer).
 */
export function generateOrderCode(): number {
  const timePart = Date.now().toString().slice(-9);
  const randPart = Math.floor(10 + Math.random() * 90).toString();
  return Number(`${timePart}${randPart}`);
}

/**
 * Parses numeric price strings like "$19.50", "1,500,000", or numbers safely.
 */
export function parseNumericAmount(value: number | string): number {
  if (typeof value === "number") return value;
  const cleaned = String(value).replace(/[^0-9.-]/g, "");
  return Number(cleaned);
}

/**
 * Converts a total price into integer VND for PayOS.
 * - "service" and "checkout" types are already in VND.
 * - "room", "experience", "car" (default) are in USD and converted using USD_TO_VND_RATE.
 */
export function computeAmountInVnd(
  totalPrice: number | string,
  type?: string
): number {
  const numeric = parseNumericAmount(totalPrice);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new Error("Invalid payment amount");
  }

  const normalizedType = (type || "room").toLowerCase();
  const isAlreadyVnd =
    normalizedType === "service" || normalizedType === "checkout";

  const rawVnd = isAlreadyVnd
    ? Math.round(numeric)
    : Math.round(numeric * USD_TO_VND_RATE);

  return Math.max(PAYOS_MIN_AMOUNT_VND, rawVnd);
}

/**
 * Sanitizes a description for PayOS (ASCII alphanumeric + spaces, max 25 chars).
 */
export function sanitizePayOSDescription(raw: string): string {
  const ascii = (raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!ascii) return "Pay Hotel";
  return `Pay ${ascii}`.slice(0, 25).trim();
}

function sortObjByKey(obj: Record<string, unknown>): Record<string, unknown> {
  return Object.keys(obj)
    .sort()
    .reduce<Record<string, unknown>>((acc, key) => {
      acc[key] = obj[key];
      return acc;
    }, {});
}

function convertObjToQueryStr(obj: Record<string, unknown>): string {
  return Object.keys(obj)
    .filter((key) => obj[key] !== undefined)
    .map((key) => {
      let value: unknown = obj[key];
      if (value && Array.isArray(value)) {
        value = JSON.stringify(
          value.map((item) =>
            item && typeof item === "object"
              ? sortObjByKey(item as Record<string, unknown>)
              : item
          )
        );
      }
      if (
        value === null ||
        value === undefined ||
        value === "undefined" ||
        value === "null"
      ) {
        value = "";
      }
      return `${key}=${value}`;
    })
    .join("&");
}

export function createSignatureFromObj(
  data: Record<string, unknown>,
  checksumKey: string
): string {
  const sorted = sortObjByKey(data);
  const queryStr = convertObjToQueryStr(sorted);
  return createHmac("sha256", checksumKey).update(queryStr).digest("hex");
}

export function createPaymentRequestSignature(
  data: PayOSCheckoutRequest,
  checksumKey: string
): string {
  const dataStr = `amount=${data.amount}&cancelUrl=${data.cancelUrl}&description=${data.description}&orderCode=${data.orderCode}&returnUrl=${data.returnUrl}`;
  return createHmac("sha256", checksumKey).update(dataStr).digest("hex");
}

/**
 * Builds an official VietQR image URL when bank info is available from PayOS,
 * falling back to qrserver.com using the EMVCo QR string.
 */
export function buildQrImageUrl(params: {
  bin?: string;
  accountNumber?: string;
  accountName?: string;
  amount: number;
  description: string;
  qrCode?: string;
}): string {
  if (params.bin && params.accountNumber) {
    const query = new URLSearchParams({
      amount: String(params.amount),
      addInfo: params.description,
    });
    if (params.accountName) {
      query.set("accountName", params.accountName);
    }
    return `https://img.vietqr.io/image/${params.bin}-${params.accountNumber}-compact2.png?${query.toString()}`;
  }

  if (params.qrCode) {
    if (params.qrCode.startsWith("http")) {
      return params.qrCode;
    }
    return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(params.qrCode)}`;
  }

  return "";
}

function getPayOSCredentials() {
  const clientId = process.env.PAYOS_CLIENT_ID;
  const apiKey = process.env.PAYOS_API_KEY;
  const checksumKey = process.env.PAYOS_CHECKSUM_KEY;

  if (!clientId || !apiKey || !checksumKey) {
    throw new Error(
      "PayOS credentials (PAYOS_CLIENT_ID, PAYOS_API_KEY, PAYOS_CHECKSUM_KEY) are not configured"
    );
  }

  return { clientId, apiKey, checksumKey };
}

export async function createPayOSPaymentLink(
  paymentData: PayOSCheckoutRequest
): Promise<PayOSCheckoutResponseData> {
  const { clientId, apiKey, checksumKey } = getPayOSCredentials();
  const signature = createPaymentRequestSignature(paymentData, checksumKey);

  const response = await fetch(`${PAYOS_BASE_URL}/v2/payment-requests`, {
    method: "POST",
    headers: {
      "x-client-id": clientId,
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ...paymentData, signature }),
  });

  const payload = await response.json();

  if (payload.code !== "00" || !payload.data) {
    throw new Error(
      payload.desc || `PayOS error (code: ${payload.code || response.status})`
    );
  }

  if (payload.signature) {
    const expectedSig = createSignatureFromObj(payload.data, checksumKey);
    if (expectedSig !== payload.signature) {
      throw new Error("PayOS response signature verification failed");
    }
  }

  return payload.data as PayOSCheckoutResponseData;
}

export async function getPayOSPaymentStatus(orderCode: string | number) {
  const { clientId, apiKey } = getPayOSCredentials();

  const response = await fetch(
    `${PAYOS_BASE_URL}/v2/payment-requests/${orderCode}`,
    {
      method: "GET",
      headers: {
        "x-client-id": clientId,
        "x-api-key": apiKey,
      },
    }
  );

  const payload = await response.json();
  if (payload.code !== "00" || !payload.data) {
    throw new Error(payload.desc || "Failed to check payment status");
  }

  return {
    status: payload.data.status as string,
    amountPaid: Number(payload.data.amountPaid || 0),
    amount: Number(payload.data.amount || 0),
    orderCode: Number(payload.data.orderCode || orderCode),
  };
}

export function verifyPayOSWebhook(
  body: PayOSWebhookPayload
): PayOSWebhookPayload["data"] {
  const { checksumKey } = getPayOSCredentials();
  if (!body || !body.data || !body.signature) {
    throw new Error("Invalid webhook payload");
  }

  const expectedSignature = createSignatureFromObj(
    body.data as Record<string, unknown>,
    checksumKey
  );
  if (expectedSignature !== body.signature) {
    throw new Error("Invalid webhook signature");
  }

  return body.data;
}
