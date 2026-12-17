import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as createPaymentLinkPOST } from "@/app/api/payment/create-embedded-link/route";
import { POST as verifyPaymentPOST } from "@/app/api/mock-payos-webhook/route";
import { getCurrentUser } from "@/lib/auth-server";
import { createPayOSPaymentLink, getPayOSPaymentStatus } from "@/lib/payos";
import { supabaseServer } from "@/lib/supabase";

vi.mock("@/lib/auth-server", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/payos", async () => {
  const actual = await vi.importActual<typeof import("@/lib/payos")>("@/lib/payos");
  return {
    ...actual,
    createPayOSPaymentLink: vi.fn(),
    getPayOSPaymentStatus: vi.fn(),
  };
});

const mockInsert = vi.fn();
const mockUpdateEq = vi.fn();
const mockUpdate = vi.fn(() => ({ eq: mockUpdateEq }));
const mockSelectOr = vi.fn();
const mockSelectSingle = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: vi.fn((table: string) => {
      if (table === "payments") {
        return {
          insert: mockInsert,
          update: mockUpdate,
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              or: mockSelectOr,
            })),
          })),
        };
      }
      if (table === "notifications") {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({ data: { id: "notif-1" }, error: null }),
            })),
          })),
        };
      }
      return {
        update: mockUpdate,
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: mockSelectSingle,
          })),
        })),
      };
    }),
  },
}));

describe("Payment API Route Integration Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockInsert.mockResolvedValue({ error: null });
    mockUpdateEq.mockResolvedValue({ error: null });
  });

  describe("POST /api/payment/create-embedded-link", () => {
    it("returns 401 when user is not authenticated", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue(null);

      const req = new Request("http://localhost:3000/api/payment/create-embedded-link", {
        method: "POST",
        body: JSON.stringify({ bookingId: "b1", roomName: "Deluxe", totalPrice: 10 }),
      });

      const res = await createPaymentLinkPOST(req);
      expect(res.status).toBe(401);
    });

    it("returns 400 when required fields are missing", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({ sub: "u1", role: "CUSTOMER" } as any);

      const req = new Request("http://localhost:3000/api/payment/create-embedded-link", {
        method: "POST",
        body: JSON.stringify({ bookingId: "b1" }),
      });

      const res = await createPaymentLinkPOST(req);
      expect(res.status).toBe(400);
    });

    it("creates a PayOS link and returns qrImageUrl for room booking (USD -> VND)", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({ sub: "u1", role: "CUSTOMER" } as any);
      vi.mocked(createPayOSPaymentLink).mockResolvedValue({
        bin: "970422",
        accountNumber: "123456789",
        accountName: "HOTEL HSRM",
        amount: 263200,
        description: "Pay Deluxe Room",
        orderCode: 12345678901,
        currency: "VND",
        paymentLinkId: "plink-1",
        status: "PENDING",
        checkoutUrl: "https://pay.payos.vn/web/plink-1",
        qrCode: "000201010212RAWQR",
      });

      const req = new Request("http://localhost:3000/api/payment/create-embedded-link", {
        method: "POST",
        body: JSON.stringify({
          bookingId: "booking-123",
          type: "room",
          roomName: "Deluxe Room",
          totalPrice: 10,
        }),
      });

      const res = await createPaymentLinkPOST(req);
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.amount).toBe(263200);
      expect(body.qrCode).toBe("000201010212RAWQR");
      expect(body.qrImageUrl).toContain("https://img.vietqr.io/image/970422-123456789-compact2.png");
      expect(body.checkoutUrl).toBe("https://pay.payos.vn/web/plink-1");
      expect(mockInsert).toHaveBeenCalledTimes(1);
    });

    it("keeps VND amount unchanged for receptionist checkout type (no double multiply)", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({ sub: "r1", role: "RECEPTIONIST" } as any);
      vi.mocked(createPayOSPaymentLink).mockResolvedValue({
        bin: "970422",
        accountNumber: "123456789",
        accountName: "HOTEL HSRM",
        amount: 500000,
        description: "Pay Checkout Room 101",
        orderCode: 98765432101,
        currency: "VND",
        paymentLinkId: "plink-2",
        status: "PENDING",
        checkoutUrl: "https://pay.payos.vn/web/plink-2",
        qrCode: "000201010212CHECKOUTQR",
      });

      const req = new Request("http://localhost:3000/api/payment/create-embedded-link", {
        method: "POST",
        body: JSON.stringify({
          bookingId: "booking-456",
          type: "checkout",
          roomName: "Checkout Room 101",
          totalPrice: 500000,
        }),
      });

      const res = await createPaymentLinkPOST(req);
      expect(res.status).toBe(200);

      const callArg = vi.mocked(createPayOSPaymentLink).mock.calls[0][0];
      expect(callArg.amount).toBe(500000);
    });

    it("does not insert a pending payment when PayOS rejects link creation", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({ sub: "u1", role: "CUSTOMER" } as any);
      vi.mocked(createPayOSPaymentLink).mockRejectedValue(new Error("PayOS channel error"));

      const req = new Request("http://localhost:3000/api/payment/create-embedded-link", {
        method: "POST",
        body: JSON.stringify({
          bookingId: "booking-err",
          type: "room",
          roomName: "Suite",
          totalPrice: 20,
        }),
      });

      const res = await createPaymentLinkPOST(req);
      expect(res.status).toBe(500);
      expect(mockInsert).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/mock-payos-webhook (verified confirmation)", () => {
    it("rejects confirmation if PayOS status is not PAID", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({ sub: "u1", role: "CUSTOMER" } as any);
      vi.mocked(getPayOSPaymentStatus).mockResolvedValue({
        status: "PENDING",
        amountPaid: 0,
        amount: 50000,
        orderCode: 12345,
      });

      const req = new Request("http://localhost:3000/api/mock-payos-webhook", {
        method: "POST",
        body: JSON.stringify({ bookingId: "b1", orderCode: 12345 }),
      });

      const res = await verifyPaymentPOST(req);
      expect(res.status).toBe(400);
      expect(supabaseServer.from).not.toHaveBeenCalled();
    });

    it("marks payment COMPLETED when PayOS confirms PAID", async () => {
      vi.mocked(getCurrentUser).mockResolvedValue({ sub: "u1", role: "CUSTOMER" } as any);
      vi.mocked(getPayOSPaymentStatus).mockResolvedValue({
        status: "PAID",
        amountPaid: 200000,
        amount: 200000,
        orderCode: 12345,
      });
      mockSelectOr.mockResolvedValue({
        data: [{ id: "pay-1", booking_id: "b1", status: "PENDING" }],
      });
      mockSelectSingle
        .mockResolvedValueOnce({ data: { user_id: "u1", status: "PENDING" } })
        .mockResolvedValueOnce({ data: { loyalty_points: 5 } });

      const req = new Request("http://localhost:3000/api/mock-payos-webhook", {
        method: "POST",
        body: JSON.stringify({ bookingId: "b1", orderCode: 12345 }),
      });

      const res = await verifyPaymentPOST(req);
      expect(res.status).toBe(200);
      expect(mockUpdate).toHaveBeenCalledWith({ status: "COMPLETED" });
    });
  });
});
