import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";
import {
  buildQrImageUrl,
  computeAmountInVnd,
  createPayOSPaymentLink,
  generateOrderCode,
  parseNumericAmount,
  sanitizePayOSDescription,
} from "@/lib/payos";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { bookingId, serviceOrderId, type, roomName, totalPrice } = body;

    if (!bookingId || !roomName || totalPrice === undefined || totalPrice === null) {
      return NextResponse.json(
        { error: "Missing bookingId, roomName, or totalPrice" },
        { status: 400 }
      );
    }

    const normalizedType = (type || "room").toLowerCase();
    const numericPrice = parseNumericAmount(totalPrice);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return NextResponse.json(
        { error: "Invalid totalPrice value" },
        { status: 400 }
      );
    }

    const amountInVnd = computeAmountInVnd(numericPrice, normalizedType);
    const orderCode = generateOrderCode();
    const description = sanitizePayOSDescription(String(roomName));

    const requestOrigin = new URL(request.url).origin;
    const domain = (process.env.FRONTEND_URL || requestOrigin).replace(/\/$/, "");

    const returnParams = new URLSearchParams({
      bookingId: String(bookingId),
      orderCode: String(orderCode),
      status: "success",
    });
    if (normalizedType === "service" && serviceOrderId) {
      returnParams.set("type", "service");
      returnParams.set("serviceOrderId", String(serviceOrderId));
    }

    const paymentLink = await createPayOSPaymentLink({
      orderCode,
      amount: amountInVnd,
      description,
      returnUrl: `${domain}/pay-done?${returnParams.toString()}`,
      cancelUrl: `${domain}/checkout?bookingId=${encodeURIComponent(String(bookingId))}&status=cancel`,
    });

    const transactionRef =
      normalizedType === "service" && serviceOrderId
        ? `${orderCode}_service_${serviceOrderId}`
        : normalizedType === "checkout"
        ? `${orderCode}_checkout`
        : orderCode.toString();

    const { error: paymentError } = await supabaseServer
      .from("payments")
      .insert({
        booking_id: bookingId,
        amount: numericPrice,
        method: "TRANSFER",
        status: "PENDING",
        transaction_ref: transactionRef,
      });

    if (paymentError) {
      console.error("Error creating pending payment in Supabase:", paymentError);
    }

    const qrImageUrl = buildQrImageUrl({
      bin: paymentLink.bin,
      accountNumber: paymentLink.accountNumber,
      accountName: paymentLink.accountName,
      amount: amountInVnd,
      description: paymentLink.description || description,
      qrCode: paymentLink.qrCode,
    });

    return NextResponse.json({
      orderCode,
      checkoutUrl: paymentLink.checkoutUrl,
      qrCode: paymentLink.qrCode,
      qrImageUrl,
      bin: paymentLink.bin,
      accountNumber: paymentLink.accountNumber,
      accountName: paymentLink.accountName,
      amount: amountInVnd,
      description: paymentLink.description || description,
    });
  } catch (error: any) {
    console.error("Create PayOS payment link failed:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create payment link" },
      { status: 500 }
    );
  }
}
