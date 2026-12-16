import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-server";
import { supabaseServer } from "@/lib/supabase";

type PayOSCreateResponse = {
  code?: string;
  desc?: string;
  data?: {
    checkoutUrl?: string;
    qrCode?: string;
  };
};

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { bookingId, roomName, totalPrice, type } = await request.json();
    const amountInVnd = Math.round(Number(totalPrice));

    if (
      typeof bookingId !== "string" ||
      !bookingId ||
      typeof roomName !== "string" ||
      !roomName ||
      type !== "checkout" ||
      !Number.isFinite(amountInVnd) ||
      amountInVnd <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid checkout payment request" },
        { status: 400 }
      );
    }

    const { data: booking, error: bookingError } = await supabaseServer
      .from("bookings")
      .select("id, status")
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    if (booking.status !== "CHECKED_IN") {
      return NextResponse.json(
        { error: `Cannot create checkout payment for booking with status ${booking.status}` },
        { status: 409 }
      );
    }

    const clientId = process.env.PAYOS_CLIENT_ID;
    const apiKey = process.env.PAYOS_API_KEY;
    const checksumKey = process.env.PAYOS_CHECKSUM_KEY;
    if (!clientId || !apiKey || !checksumKey) {
      return NextResponse.json(
        { error: "PayOS credentials not configured" },
        { status: 500 }
      );
    }

    const orderCode = Date.now();
    const description = `PAY ${roomName}`
      .replace(/[^a-zA-Z0-9 ]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 9);
    const frontendUrl = (process.env.FRONTEND_URL || new URL(request.url).origin).replace(/\/$/, "");
    const returnUrl = `${frontendUrl}/checkin?bookingId=${encodeURIComponent(bookingId)}&mode=checkout&payment=success`;
    const cancelUrl = `${frontendUrl}/checkin?bookingId=${encodeURIComponent(bookingId)}&mode=checkout&payment=cancel`;
    const signatureData = [
      `amount=${amountInVnd}`,
      `cancelUrl=${cancelUrl}`,
      `description=${description}`,
      `orderCode=${orderCode}`,
      `returnUrl=${returnUrl}`,
    ].join("&");
    const signature = createHmac("sha256", checksumKey)
      .update(signatureData)
      .digest("hex");

    const payOSResponse = await fetch(
      "https://api-merchant.payos.vn/v2/payment-requests",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-client-id": clientId,
          "x-api-key": apiKey,
        },
        body: JSON.stringify({
          orderCode,
          amount: amountInVnd,
          description,
          cancelUrl,
          returnUrl,
          signature,
        }),
      }
    );
    const payOSData = (await payOSResponse.json()) as PayOSCreateResponse;

    if (!payOSResponse.ok || payOSData.code !== "00" || !payOSData.data) {
      return NextResponse.json(
        { error: payOSData.desc || "Failed to create PayOS payment link" },
        { status: 502 }
      );
    }

    const { error: paymentError } = await supabaseServer
      .from("payments")
      .insert({
        booking_id: bookingId,
        amount: amountInVnd,
        method: "TRANSFER",
        status: "PENDING",
        transaction_ref: orderCode.toString(),
      });

    if (paymentError) {
      console.error("Could not record pending checkout payment:", paymentError);
      return NextResponse.json(
        { error: "Could not record pending payment" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        orderCode,
        checkoutUrl: payOSData.data.checkoutUrl,
        qrCode: payOSData.data.qrCode,
        amount: amountInVnd,
        description,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Create checkout payment link error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
