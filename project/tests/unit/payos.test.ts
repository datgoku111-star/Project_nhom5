import { describe, it, expect } from "vitest";
import {
  buildQrImageUrl,
  computeAmountInVnd,
  createPaymentRequestSignature,
  createSignatureFromObj,
  generateOrderCode,
  parseNumericAmount,
  sanitizePayOSDescription,
  USD_TO_VND_RATE,
  PAYOS_MIN_AMOUNT_VND,
} from "@/lib/payos";

describe("PayOS helper unit tests", () => {
  it("parses numeric values and formatted currency strings safely", () => {
    expect(parseNumericAmount(19.5)).toBe(19.5);
    expect(parseNumericAmount("$19.50")).toBe(19.5);
    expect(parseNumericAmount("1,500,000")).toBe(1500000);
  });

  it("converts USD room/experience prices to VND correctly", () => {
    expect(computeAmountInVnd(10, "room")).toBe(10 * USD_TO_VND_RATE);
    expect(computeAmountInVnd(2, "experience")).toBe(2 * USD_TO_VND_RATE);
    expect(computeAmountInVnd("$10", undefined)).toBe(10 * USD_TO_VND_RATE);
  });

  it("does NOT multiply VND amounts for service or checkout types", () => {
    expect(computeAmountInVnd(150000, "service")).toBe(150000);
    expect(computeAmountInVnd(500000, "checkout")).toBe(500000);
  });

  it("enforces PayOS minimum VND amount and rejects non-positive amounts", () => {
    expect(computeAmountInVnd(0.01, "room")).toBe(PAYOS_MIN_AMOUNT_VND);
    expect(() => computeAmountInVnd(0, "room")).toThrow("Invalid payment amount");
    expect(() => computeAmountInVnd(-50, "checkout")).toThrow("Invalid payment amount");
    expect(() => computeAmountInVnd("abc", "room")).toThrow("Invalid payment amount");
  });

  it("sanitizes Vietnamese descriptions to ASCII and max 25 chars", () => {
    const desc = sanitizePayOSDescription("Phòng Đôi Cao Cấp - Tầng 3!");
    expect(desc).toBe("Pay Phong Doi Cao Cap Tan");
    expect(desc.length).toBeLessThanOrEqual(25);
    expect(sanitizePayOSDescription("")).toBe("Pay Hotel");
  });

  it("builds official VietQR image URL when bank bin and accountNumber exist", () => {
    const url = buildQrImageUrl({
      bin: "970422",
      accountNumber: "0123456789",
      accountName: "HOTEL DEMO",
      amount: 50000,
      description: "Pay Deluxe",
      qrCode: "000201010212...",
    });
    expect(url).toContain("https://img.vietqr.io/image/970422-0123456789-compact2.png");
    expect(url).toContain("amount=50000");
    expect(url).toContain("addInfo=Pay+Deluxe");
    expect(url).toContain("accountName=HOTEL+DEMO");
  });

  it("falls back to qrserver when bin/accountNumber are absent", () => {
    const url = buildQrImageUrl({
      amount: 50000,
      description: "Pay Deluxe",
      qrCode: "000201010212RAW",
    });
    expect(url).toBe(
      "https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=000201010212RAW"
    );
  });

  it("generates positive safe integer orderCodes", () => {
    const code = generateOrderCode();
    expect(Number.isSafeInteger(code)).toBe(true);
    expect(code).toBeGreaterThan(1000000000);
  });

  it("creates deterministic HMAC-SHA256 signatures matching PayOS spec", () => {
    const sig1 = createPaymentRequestSignature(
      {
        orderCode: 123456,
        amount: 50000,
        description: "Pay Room",
        cancelUrl: "http://localhost:3000/checkout",
        returnUrl: "http://localhost:3000/pay-done",
      },
      "test-checksum-key"
    );
    const sig2 = createSignatureFromObj(
      {
        returnUrl: "http://localhost:3000/pay-done",
        orderCode: 123456,
        description: "Pay Room",
        cancelUrl: "http://localhost:3000/checkout",
        amount: 50000,
      },
      "test-checksum-key"
    );
    expect(sig1).toBe(sig2);
    expect(sig1).toHaveLength(64);
  });
});
