import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  calculateNights,
  extractPayOSOrderCode,
  extractServiceOrderId,
  formatDateOnly,
  getPaymentRecordedUnit,
  getPaymentSourceType,
  isServicePaymentRef,
  isValidUuid,
} from "@/lib/admin-payments";
import { GET as getAdminPaymentDetail } from "@/app/api/admin/payments/[id]/route";
import { POST as postAdminPaymentAction } from "@/app/api/admin/payments/route";
import { getCurrentUser } from "@/lib/auth-server";

vi.mock("@/lib/auth-server", () => ({
  getCurrentUser: vi.fn(),
}));

const mockPaymentMaybeSingle = vi.fn();
const mockPaymentSingle = vi.fn();
const mockOrderMaybeSingle = vi.fn();
const mockUpdateEq = vi.fn();

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: vi.fn((table: string) => {
      if (table === "payments") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: mockPaymentMaybeSingle,
              single: mockPaymentSingle,
            })),
          })),
          update: vi.fn(() => ({
            eq: mockUpdateEq,
          })),
        };
      }
      if (table === "service_orders") {
        return {
          select: vi.fn(() => ({
            eq: vi.fn(() => ({
              maybeSingle: mockOrderMaybeSingle,
            })),
          })),
        };
      }
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn().mockResolvedValue({ data: null, error: null }),
          })),
        })),
        update: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue({ error: null }),
        })),
      };
    }),
  },
}));

describe("admin-payments helpers", () => {
  it("validates UUID strings strictly", () => {
    expect(isValidUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isValidUuid("not-a-uuid")).toBe(false);
    expect(isValidUuid("")).toBe(false);
  });

  it("classifies service refs and extracts service order IDs", () => {
    expect(
      isServicePaymentRef("12345678901_service_550e8400-e29b-41d4-a716-446655440000")
    ).toBe(true);
    expect(
      extractServiceOrderId("12345678901_service_550e8400-e29b-41d4-a716-446655440000")
    ).toBe("550e8400-e29b-41d4-a716-446655440000");
    expect(extractServiceOrderId("SERVICE_CONFIRM_abc-123")).toBe("abc-123");
    expect(isServicePaymentRef("12345678901")).toBe(false);
    expect(extractServiceOrderId("12345678901")).toBeNull();
  });

  it("extracts PayOS numeric order codes without mislabeling fallback refs", () => {
    expect(extractPayOSOrderCode("12345678901")).toBe("12345678901");
    expect(extractPayOSOrderCode("12345678901_service_abc")).toBe("12345678901");
    expect(extractPayOSOrderCode("CONFIRM_FALLBACK_999999")).toBeNull();
    expect(extractPayOSOrderCode("TXN-ABC12")).toBeNull();
  });

  it("identifies payment source channels and recorded amount units", () => {
    expect(getPaymentSourceType("12345678901")).toBe("payos_vietqr");
    expect(getPaymentSourceType("12345678901_checkout")).toBe("checkout");
    expect(getPaymentSourceType("TXN-ABC")).toBe("checkout");
    expect(getPaymentSourceType("EXP_DEP_1234")).toBe("experience_deposit");
    expect(getPaymentSourceType("CONFIRM_FALLBACK_123456")).toBe("manual_confirmation");
    expect(getPaymentRecordedUnit(19.5, "12345678901")).toBe("USD");
    expect(getPaymentRecordedUnit(150000, "12345678901")).toBe("VND");
    expect(getPaymentRecordedUnit(5000, "12345678901_service_abc")).toBe("VND");
  });

  it("calculates nights safely and formats YYYY-MM-DD in UTC", () => {
    expect(calculateNights("2026-12-20", "2026-12-23")).toBe(3);
    expect(calculateNights("2026-12-20", "2026-12-20")).toBe(1);
    expect(calculateNights(null, "2026-12-20")).toBeNull();
    expect(formatDateOnly("2026-12-20", "en-US")).toContain("20");
    expect(formatDateOnly("2026-12-20", "en-US")).toContain("Dec");
  });
});

describe("admin payment API routes", () => {
  const validPaymentId = "550e8400-e29b-41d4-a716-446655440000";
  const validOrderId = "660e8400-e29b-41d4-a716-446655440001";

  beforeEach(() => {
    vi.clearAllMocks();
    mockUpdateEq.mockResolvedValue({ error: null });
  });

  it("rejects unauthorized access to payment detail API", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: "u1",
      role: "CUSTOMER",
    } as any);

    const res = await getAdminPaymentDetail(new Request("http://localhost"), {
      params: { id: validPaymentId },
    });
    expect(res.status).toBe(403);
  });

  it("returns 404 for invalid UUID payment IDs without querying error", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: "a1",
      role: "ADMIN",
    } as any);

    const res = await getAdminPaymentDetail(new Request("http://localhost"), {
      params: { id: "invalid-id" },
    });
    expect(res.status).toBe(404);
  });

  it("returns full service payment detail payload", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: "a1",
      role: "ADMIN",
    } as any);

    mockPaymentMaybeSingle.mockResolvedValue({
      data: {
        id: validPaymentId,
        booking_id: "770e8400-e29b-41d4-a716-446655440002",
        amount: 150000,
        method: "TRANSFER",
        status: "PENDING",
        transaction_ref: `12345678901_service_${validOrderId}`,
        created_at: "2026-12-19T10:00:00.000Z",
        booking: {
          id: "770e8400-e29b-41d4-a716-446655440002",
          user_id: "u1",
          room_id: "r1",
          guest_id: null,
          check_in_date: "2026-12-20",
          check_out_date: "2026-12-22",
          num_guests: 2,
          status: "CONFIRMED",
          total_amount: 1000000,
          special_requests: null,
          created_at: "2026-12-18T10:00:00.000Z",
          updated_at: "2026-12-19T10:00:00.000Z",
          user: {
            id: "u1",
            full_name: "Nguyen Van A",
            email: "a@hotel.com",
            phone: "0901234567",
            role: "CUSTOMER",
            is_active: true,
          },
          guest: null,
          room: {
            id: "r1",
            room_number: "101",
            floor: 1,
            bed_type: "SINGLE",
            status: "AVAILABLE",
            room_type: {
              id: "rt1",
              name: "Standard",
              base_price: 500000,
              max_occupancy: 2,
            },
          },
        },
      },
      error: null,
    });

    mockOrderMaybeSingle.mockResolvedValue({
      data: {
        id: validOrderId,
        booking_id: "770e8400-e29b-41d4-a716-446655440002",
        status: "PENDING",
        total_amount: 150000,
        notes: "No onions",
        created_at: "2026-12-19T09:55:00.000Z",
        updated_at: "2026-12-19T09:55:00.000Z",
        items: [
          {
            id: "item-1",
            order_id: validOrderId,
            service_id: "svc-1",
            quantity: 2,
            unit_price: 75000,
            subtotal: 150000,
            service: {
              id: "svc-1",
              name: "Pho Bo",
              description: "Traditional beef noodle soup",
              category: "FOOD",
              price: 75000,
              image_url: null,
            },
          },
        ],
      },
      error: null,
    });

    const res = await getAdminPaymentDetail(new Request("http://localhost"), {
      params: { id: validPaymentId },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.type).toBe("service");
    expect(body.order_code).toBe("12345678901");
    expect(body.recorded_unit).toBe("VND");
    expect(body.amount_vnd).toBe(150000);
    expect(body.service_order.items).toHaveLength(1);
    expect(body.details).toContain("Pho Bo x2");
  });

  it("returns 409 when trying to process an already completed payment", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({
      sub: "a1",
      role: "ADMIN",
    } as any);
    mockPaymentSingle.mockResolvedValue({
      data: {
        id: validPaymentId,
        booking_id: "b1",
        status: "COMPLETED",
        transaction_ref: "12345678901",
      },
      error: null,
    });

    const req = new Request("http://localhost/api/admin/payments", {
      method: "POST",
      body: JSON.stringify({ id: validPaymentId, action: "approve" }),
    });
    const res = await postAdminPaymentAction(req);
    expect(res.status).toBe(409);
    expect(mockUpdateEq).not.toHaveBeenCalled();
  });
});
