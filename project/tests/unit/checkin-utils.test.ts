import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  calculateWalkInTotals,
  getTodayDateString,
  isValidDateString,
  sanitizeIdDocumentInput,
  validateIdDocument,
} from "@/lib/checkin-utils";
import { POST as checkoutPOST } from "@/app/api/checkin/[id]/checkout/route";
import { POST as checkinPOST } from "@/app/api/checkin/route";
import { getCurrentUser } from "@/lib/auth-server";
import { getPayOSPaymentStatus } from "@/lib/payos";

vi.mock("@/lib/auth-server", () => ({
  getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/payos", async () => {
  const actual = await vi.importActual<typeof import("@/lib/payos")>("@/lib/payos");
  return {
    ...actual,
    getPayOSPaymentStatus: vi.fn(),
  };
});

const mockBookingSingle = vi.fn();
const mockPaymentMaybeSingle = vi.fn();
const mockPaymentInsert = vi.fn();
const mockPaymentUpdateEq = vi.fn();
const mockBookingUpdateEq = vi.fn();
const mockRoomsUpdateEq = vi.fn();
const mockIncidentsNot = vi.fn();
const mockAuditInsert = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: vi.fn((table: string) => {
      if (table === "bookings") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: mockBookingSingle,
            })),
          })),
          update: vi.fn(() => ({
            eq: mockBookingUpdateEq,
          })),
        };
      }
      if (table === "payments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              or: vi.fn(() => ({
                maybeSingle: mockPaymentMaybeSingle,
              })),
            })),
          })),
          insert: mockPaymentInsert,
          update: vi.fn(() => ({
            eq: mockPaymentUpdateEq,
          })),
        };
      }
      if (table === "rooms") {
        return {
          update: vi.fn(() => ({
            eq: mockRoomsUpdateEq,
          })),
        };
      }
      if (table === "room_incidents") {
        return {
          update: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(() => ({
                not: mockIncidentsNot,
              })),
            })),
          })),
        };
      }
      if (table === "audit_logs") {
        return {
          insert: mockAuditInsert,
        };
      }
      if (table === "notifications") {
        return {
          insert: vi.fn(() => ({
            select: vi.fn(() => ({
              single: vi.fn().mockResolvedValue({ data: { id: "n1" }, error: null }),
            })),
          })),
        };
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
      };
    }),
  },
}));

describe("checkin-utils", () => {
  it("validates ID documents differently per type", () => {
    expect(validateIdDocument("CCCD", "012345678901")).toBeNull();
    expect(validateIdDocument("CCCD", "0123456")).toBe("CCCD_INVALID");
    expect(validateIdDocument("PASSPORT", "B1234567")).toBeNull();
    expect(validateIdDocument("PASSPORT", "b12 34567")).toBeNull();
    expect(validateIdDocument("PASSPORT", "AB12")).toBe("PASSPORT_INVALID");
    expect(validateIdDocument("DRIVERS_LICENSE", "VN12345678")).toBeNull();
    expect(validateIdDocument("DRIVERS_LICENSE", "123")).toBe(
      "DRIVERS_LICENSE_INVALID"
    );
    expect(sanitizeIdDocumentInput("CCCD", "01a23-456789012345")).toBe(
      "012345678901"
    );
    expect(sanitizeIdDocumentInput("PASSPORT", "b12-34 567")).toBe("B1234567");
  });

  it("calculates walk-in totals including 2% VAT consistently", () => {
    const full = calculateWalkInTotals(2, 500000, "FULL");
    expect(full.roomCharges).toBe(1000000);
    expect(full.vatAmount).toBe(20000);
    expect(full.totalWithVat).toBe(1020000);
    expect(full.amountDueNow).toBe(1020000);
    expect(full.remainingAtCheckout).toBe(0);

    const deposit = calculateWalkInTotals(2, 500000, "DEPOSIT");
    expect(deposit.amountDueNow).toBe(100000);
    expect(deposit.remainingAtCheckout).toBe(920000);

    const customDeposit = calculateWalkInTotals(2, 500000, "DEPOSIT", 300000);
    expect(customDeposit.amountDueNow).toBe(300000);
    expect(customDeposit.remainingAtCheckout).toBe(720000);

    const payLater = calculateWalkInTotals(2, 500000, "PAY_LATER");
    expect(payLater.amountDueNow).toBe(0);
    expect(payLater.remainingAtCheckout).toBe(1020000);
  });

  it("handles date string helpers", () => {
    expect(getTodayDateString(new Date(2026, 11, 19))).toBe("2026-12-19");
    expect(isValidDateString("2026-12-19")).toBe(true);
    expect(isValidDateString("invalid")).toBe(false);
  });
});

describe("checkin and checkout API improvements", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPaymentInsert.mockResolvedValue({ error: null });
    mockPaymentUpdateEq.mockResolvedValue({ error: null });
    mockBookingUpdateEq.mockResolvedValue({ error: null });
    mockRoomsUpdateEq.mockResolvedValue({ error: null });
    mockIncidentsNot.mockResolvedValue({ error: null });
    mockAuditInsert.mockResolvedValue({ error: null });
  });

  it("rejects invalid passport format on POST /api/checkin", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: "staff-1",
      role: "RECEPTIONIST",
    } as any);

    const req = new Request("http://localhost/api/checkin", {
      method: "POST",
      body: JSON.stringify({
        booking_id: "b1",
        guest: {
          full_name: "John Doe",
          id_card_type: "PASSPORT",
          id_card_number: "A1",
        },
      }),
    });
    const res = await checkinPOST(req);
    expect(res.status).toBe(400);
  });

  it("updates existing PENDING PayOS payment row instead of inserting a duplicate on checkout", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: "staff-1",
      role: "RECEPTIONIST",
    } as any);
    vi.mocked(getPayOSPaymentStatus).mockResolvedValue({
      status: "PAID",
      amountPaid: 510000,
      amount: 510000,
      orderCode: 123456789,
    });
    mockBookingSingle.mockResolvedValue({
      data: {
        id: "b1",
        user_id: "cust-1",
        status: "CHECKED_IN",
        room_id: "r1",
        special_requests: null,
      },
      error: null,
    });
    mockPaymentMaybeSingle.mockResolvedValue({
      data: {
        id: "pay-pending-1",
        status: "PENDING",
        transaction_ref: "123456789_checkout",
      },
      error: null,
    });

    const req = new Request("http://localhost/api/checkin/b1/checkout", {
      method: "POST",
      body: JSON.stringify({
        payment_method: "TRANSFER",
        amount: 510000,
        payos_order_code: 123456789,
      }),
    });
    const res = await checkoutPOST(req, { params: { id: "b1" } });
    expect(res.status).toBe(200);
    expect(mockPaymentInsert).not.toHaveBeenCalled();
    expect(mockPaymentUpdateEq).toHaveBeenCalledWith("id", "pay-pending-1");
    const body = await res.json();
    expect(body.transaction_ref).toBe("123456789_checkout");
  });

  it("records refund_due in audit log without inserting negative payment row", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: "staff-1",
      role: "RECEPTIONIST",
    } as any);
    mockBookingSingle.mockResolvedValue({
      data: {
        id: "b2",
        user_id: "cust-1",
        status: "CHECKED_IN",
        room_id: "r2",
        special_requests: null,
      },
      error: null,
    });

    const req = new Request("http://localhost/api/checkin/b2/checkout", {
      method: "POST",
      body: JSON.stringify({
        payment_method: "CASH",
        amount: -100000,
      }),
    });
    const res = await checkoutPOST(req, { params: { id: "b2" } });
    expect(res.status).toBe(200);
    expect(mockPaymentInsert).not.toHaveBeenCalled();
    expect(mockAuditInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        details: expect.objectContaining({
          refund_due: 100000,
        }),
      })
    );
    const body = await res.json();
    expect(body.refund_due).toBe(100000);
  });
});
