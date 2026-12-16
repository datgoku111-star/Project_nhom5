import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  from: vi.fn(),
  bookingSingle: vi.fn(),
  paymentInsert: vi.fn(),
}));

vi.mock("@/lib/auth-server", () => ({
  getCurrentUser: mocks.getCurrentUser,
}));

vi.mock("@/lib/supabase", () => ({
  supabaseServer: { from: mocks.from },
}));

import { POST } from "@/app/api/payment/create-embedded-link/route";

describe("POST /api/payment/create-embedded-link", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PAYOS_CLIENT_ID = "client-id";
    process.env.PAYOS_API_KEY = "api-key";
    process.env.PAYOS_CHECKSUM_KEY = "checksum-key";
    process.env.FRONTEND_URL = "http://localhost:3000";

    const bookingBuilder = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: mocks.bookingSingle,
    };
    const paymentBuilder = { insert: mocks.paymentInsert };
    mocks.from.mockImplementation((table: string) =>
      table === "bookings" ? bookingBuilder : paymentBuilder
    );
    mocks.bookingSingle.mockResolvedValue({
      data: { id: "booking-1", status: "CHECKED_IN" },
      error: null,
    });
    mocks.paymentInsert.mockResolvedValue({ error: null });
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it("rejects users outside the front-desk roles", async () => {
    mocks.getCurrentUser.mockResolvedValue({ sub: "customer-1", role: "CUSTOMER" });

    const response = await POST(
      new Request("http://localhost:3000/api/payment/create-embedded-link", {
        method: "POST",
        body: JSON.stringify({
          bookingId: "booking-1",
          roomName: "Room 102",
          totalPrice: 48450,
          type: "checkout",
        }),
      })
    );

    expect(response.status).toBe(403);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("creates a VND PayOS link and records its pending order code", async () => {
    mocks.getCurrentUser.mockResolvedValue({ sub: "staff-1", role: "RECEPTIONIST" });
    const payOSFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          code: "00",
          desc: "success",
          data: {
            checkoutUrl: "https://pay.payos.vn/web/payment-link",
            qrCode: "vietqr-payload",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    vi.stubGlobal("fetch", payOSFetch);

    const response = await POST(
      new Request("http://localhost:3000/api/payment/create-embedded-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId: "booking-1",
          roomName: "Checkout Room 102",
          totalPrice: 48450,
          type: "checkout",
        }),
      })
    );

    expect(response.status).toBe(201);
    const [, payOSOptions] = payOSFetch.mock.calls[0];
    const payOSBody = JSON.parse(payOSOptions.body);
    expect(payOSBody.amount).toBe(48450);
    expect(payOSBody.signature).toMatch(/^[a-f0-9]{64}$/);

    const body = await response.json();
    expect(body).toMatchObject({
      amount: 48450,
      checkoutUrl: "https://pay.payos.vn/web/payment-link",
      qrCode: "vietqr-payload",
    });
    expect(mocks.paymentInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        booking_id: "booking-1",
        amount: 48450,
        method: "TRANSFER",
        status: "PENDING",
        transaction_ref: body.orderCode.toString(),
      })
    );
  });
});
