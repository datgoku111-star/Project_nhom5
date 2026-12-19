import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";
import {
  buildQrImageUrl,
  computeAmountInVnd,
  createPayOSPaymentLink,
  generateOrderCode,
  getPayOSPaymentStatus,
  PAYOS_MIN_AMOUNT_VND,
  sanitizePayOSDescription,
} from "@/lib/payos";
import {
  normalizeUnitPriceToVnd,
  parseBookingMeta,
} from "@/lib/booking-meta";
import {
  calculateWalkInTotals,
  getTodayDateString,
  isValidDateString,
  sanitizeIdDocumentInput,
  validateIdDocument,
  type CheckInPaymentMethod,
  type WalkInPaymentMode,
} from "@/lib/checkin-utils";
import { calculateNights } from "@/lib/admin-payments";

export const dynamic = "force-dynamic";

interface WalkInGuestInput {
  full_name: string;
  id_card_number: string;
  id_card_type?: string;
  nationality?: string;
  address?: string;
  phone?: string;
  email?: string;
}

const ID_ERROR_MESSAGES: Record<string, string> = {
  REQUIRED: "ID document number is required.",
  CCCD_INVALID: "National ID (CCCD) must be exactly 12 digits.",
  PASSPORT_INVALID: "Passport number must be 6–12 letters or digits.",
  DRIVERS_LICENSE_INVALID:
    "Driver's license number must be 8–15 letters or digits.",
};

async function resolveWalkInOwnerUserId(
  guestEmail: string | null,
  staffUserId: string
): Promise<string> {
  if (guestEmail) {
    const { data: customer } = await supabaseServer
      .from("users")
      .select("id")
      .eq("email", guestEmail.toLowerCase())
      .eq("role", "CUSTOMER")
      .maybeSingle();
    if (customer?.id) return customer.id;
  }

  const { data: walkInSystemUser } = await supabaseServer
    .from("users")
    .select("id")
    .eq("email", "walkin@hotel.com")
    .maybeSingle();
  if (walkInSystemUser?.id) return walkInSystemUser.id;

  return staffUserId;
}

async function upsertGuest(
  guest: WalkInGuestInput,
  normalizedIdNumber: string,
  idCardType: string
): Promise<string> {
  const payload: Record<string, string | null> = {
    full_name: guest.full_name.trim(),
    id_card_type: idCardType,
    nationality: guest.nationality?.trim() || null,
    address: guest.address?.trim() || null,
    phone: guest.phone?.trim() || null,
    email: guest.email?.trim() || null,
  };

  const { data: existingGuest, error: findError } = await supabaseServer
    .from("guests")
    .select("id")
    .eq("id_card_number", normalizedIdNumber)
    .maybeSingle();
  if (findError) throw findError;

  if (existingGuest?.id) {
    const { error: updateError } = await supabaseServer
      .from("guests")
      .update(payload)
      .eq("id", existingGuest.id);
    if (updateError) throw updateError;
    return existingGuest.id;
  }

  const { data: newGuest, error: insertError } = await supabaseServer
    .from("guests")
    .insert({
      ...payload,
      id_card_number: normalizedIdNumber,
    })
    .select("id")
    .single();
  if (insertError) throw insertError;
  if (!newGuest?.id) throw new Error("Failed to insert new guest");
  return newGuest.id;
}

async function markRoomInUse(roomId: string, nowIso: string) {
  let { error: urError } = await supabaseServer
    .from("rooms")
    .update({ status: "IN_USE", updated_at: nowIso, status_updated_at: nowIso })
    .eq("id", roomId);

  if (urError && urError.message && urError.message.includes("status_updated_at")) {
    const fallback = await supabaseServer
      .from("rooms")
      .update({ status: "IN_USE", updated_at: nowIso })
      .eq("id", roomId);
    urError = fallback.error;
  }
  if (urError) throw urError;
}

async function cleanupDraftBooking(bookingId: string) {
  try {
    await supabaseServer
      .from("payments")
      .delete()
      .eq("booking_id", bookingId)
      .eq("status", "PENDING");
    await supabaseServer
      .from("bookings")
      .delete()
      .eq("id", bookingId)
      .eq("status", "PENDING");
  } catch (cleanupErr) {
    console.error("Failed to rollback walk-in draft booking:", cleanupErr);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await request.json();
    const phase = String(body.phase || "instant");

    // ------------------------------------------------------------------
    // Phase: complete_qr — verify PayOS PAID, update existing PENDING row, check in
    // ------------------------------------------------------------------
    if (phase === "complete_qr") {
      const bookingId = String(body.booking_id || "").trim();
      const orderCode = body.order_code;
      const guest = body.guest as WalkInGuestInput | undefined;

      if (!bookingId || !orderCode || !guest?.full_name?.trim() || !guest?.id_card_number) {
        return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
      }

      const idCardType = String(guest.id_card_type || "CCCD").toUpperCase();
      const idErr = validateIdDocument(idCardType, guest.id_card_number);
      if (idErr) {
        return NextResponse.json(
          { error: ID_ERROR_MESSAGES[idErr] || "Invalid ID document." },
          { status: 400 }
        );
      }

      const { data: booking, error: bErr } = await supabaseServer
        .from("bookings")
        .select("id, room_id, status, special_requests")
        .eq("id", bookingId)
        .single();
      if (bErr || !booking) {
        return NextResponse.json({ error: "Walk-in booking not found" }, { status: 404 });
      }
      if (booking.status === "CHECKED_IN") {
        return NextResponse.json({
          message: "Walk-in check-in already completed",
          booking_id: booking.id,
        });
      }
      if (booking.status !== "PENDING") {
        return NextResponse.json(
          { error: `Cannot complete walk-in with status ${booking.status}` },
          { status: 400 }
        );
      }

      const payOSStatus = await getPayOSPaymentStatus(orderCode);
      if (payOSStatus.status !== "PAID") {
        return NextResponse.json(
          { error: "Payment has not been completed on PayOS", status: payOSStatus.status },
          { status: 400 }
        );
      }

      const orderCodeStr = String(orderCode).trim();
      const { data: existingPayment } = await supabaseServer
        .from("payments")
        .select("id, status, transaction_ref")
        .eq("booking_id", bookingId)
        .or(`transaction_ref.eq.${orderCodeStr},transaction_ref.like.${orderCodeStr}\\_%`)
        .maybeSingle();

      if (existingPayment && existingPayment.status !== "COMPLETED") {
        const { error: payUpdErr } = await supabaseServer
          .from("payments")
          .update({ status: "COMPLETED" })
          .eq("id", existingPayment.id);
        if (payUpdErr) throw payUpdErr;
      } else if (!existingPayment) {
        const { error: payInsErr } = await supabaseServer
          .from("payments")
          .insert({
            booking_id: bookingId,
            amount: Math.round(payOSStatus.amountPaid || payOSStatus.amount || 0),
            method: "TRANSFER",
            status: "COMPLETED",
            transaction_ref: `${orderCodeStr}_checkout`,
          });
        if (payInsErr) throw payInsErr;
      }

      const normalizedId = sanitizeIdDocumentInput(idCardType, guest.id_card_number);
      const guestId = await upsertGuest(guest, normalizedId, idCardType);
      const nowIso = new Date().toISOString();

      const existingMeta = parseBookingMeta(booking.special_requests).meta || {};
      const { error: ubErr } = await supabaseServer
        .from("bookings")
        .update({
          status: "CHECKED_IN",
          guest_id: guestId,
          updated_at: nowIso,
          special_requests: JSON.stringify({
            ...existingMeta,
            isWalkIn: true,
            paymentPendingQr: false,
          }),
        })
        .eq("id", bookingId);
      if (ubErr) throw ubErr;

      await markRoomInUse(booking.room_id, nowIso);

      await supabaseServer.from("audit_logs").insert({
        user_id: user.sub,
        action: "CHECK_IN",
        entity_type: "BOOKING",
        entity_id: bookingId,
        details: {
          walk_in: true,
          guest_id: guestId,
          room_id: booking.room_id,
          payos_order_code: orderCodeStr,
        },
      });

      return NextResponse.json({
        message: "Walk-in check-in completed successfully",
        booking_id: bookingId,
        transaction_ref: existingPayment?.transaction_ref || `${orderCodeStr}_checkout`,
      });
    }

    // ------------------------------------------------------------------
    // Phases: "instant" (CASH / PAY_LATER) and "create_qr" (BANK_TRANSFER)
    // ------------------------------------------------------------------
    const roomId = String(body.room_id || "").trim();
    const checkInDate = String(body.check_in_date || "").trim();
    const checkOutDate = String(body.check_out_date || "").trim();
    const numGuests = Math.max(1, Number(body.num_guests || 1));
    const paymentMode = String(body.payment_mode || "FULL").toUpperCase() as WalkInPaymentMode;
    const paymentMethod = String(body.payment_method || "CASH").toUpperCase() as CheckInPaymentMethod;
    const customDepositAmount =
      body.deposit_amount !== undefined && body.deposit_amount !== null && body.deposit_amount !== ""
        ? Number(body.deposit_amount)
        : null;
    const transactionRefInput = String(body.transaction_ref || "").trim();
    const guest = body.guest as WalkInGuestInput | undefined;

    if (!roomId || !isValidDateString(checkInDate) || !isValidDateString(checkOutDate)) {
      return NextResponse.json(
        { error: "Valid room and check-in/check-out dates are required." },
        { status: 400 }
      );
    }

    if (checkOutDate <= checkInDate) {
      return NextResponse.json(
        { error: "Check-out date must be after check-in date." },
        { status: 400 }
      );
    }

    const todayStr = getTodayDateString();
    if (checkInDate > todayStr) {
      return NextResponse.json(
        { error: `Walk-in instant check-in cannot start on a future date (${checkInDate}).` },
        { status: 400 }
      );
    }

    if (!["FULL", "DEPOSIT", "PAY_LATER"].includes(paymentMode)) {
      return NextResponse.json({ error: "Invalid payment mode." }, { status: 400 });
    }

    if (!guest?.full_name?.trim() || !guest?.id_card_number) {
      return NextResponse.json({ error: "Guest name and ID document are required." }, { status: 400 });
    }

    const idCardType = String(guest.id_card_type || "CCCD").toUpperCase();
    const idErr = validateIdDocument(idCardType, guest.id_card_number);
    if (idErr) {
      return NextResponse.json(
        { error: ID_ERROR_MESSAGES[idErr] || "Invalid ID document." },
        { status: 400 }
      );
    }

    // Verify room is currently AVAILABLE and has no overlapping bookings
    const { data: room, error: roomErr } = await supabaseServer
      .from("rooms")
      .select("id, room_number, status, room_type:room_types(name, base_price)")
      .eq("id", roomId)
      .single();

    if (roomErr || !room) {
      return NextResponse.json({ error: "Room not found." }, { status: 404 });
    }
    if (room.status !== "AVAILABLE") {
      return NextResponse.json(
        { error: `Room ${room.room_number} is currently ${room.status} and not available for walk-in.` },
        { status: 409 }
      );
    }

    const { data: overlaps, error: overlapErr } = await supabaseServer
      .from("bookings")
      .select("id")
      .eq("room_id", roomId)
      .in("status", ["PENDING", "CONFIRMED", "CHECKED_IN"])
      .lt("check_in_date", checkOutDate)
      .gt("check_out_date", checkInDate);
    if (overlapErr) throw overlapErr;
    if (overlaps && overlaps.length > 0) {
      return NextResponse.json(
        { error: "Room is no longer available for the selected dates." },
        { status: 409 }
      );
    }

    const basePriceVnd = normalizeUnitPriceToVnd((room.room_type as any)?.base_price);
    const nights = calculateNights(checkInDate, checkOutDate) || 1;
    const totals = calculateWalkInTotals(
      nights,
      basePriceVnd,
      paymentMode,
      customDepositAmount
    );

    if (paymentMode === "DEPOSIT" && totals.amountDueNow <= 0) {
      return NextResponse.json(
        { error: "Deposit amount must be greater than 0 VND." },
        { status: 400 }
      );
    }

    if (
      phase === "create_qr" &&
      (paymentMode === "PAY_LATER" || totals.amountDueNow < PAYOS_MIN_AMOUNT_VND)
    ) {
      return NextResponse.json(
        { error: `PayOS VietQR requires at least ${PAYOS_MIN_AMOUNT_VND} VND.` },
        { status: 400 }
      );
    }

    const ownerUserId = await resolveWalkInOwnerUserId(
      guest.email?.trim() || null,
      user.sub
    );
    const normalizedId = sanitizeIdDocumentInput(idCardType, guest.id_card_number);

    const specialRequestsJson = JSON.stringify({
      isWalkIn: true,
      paymentMode,
      paymentMethod: paymentMode === "PAY_LATER" ? null : paymentMethod,
      paymentPendingQr: phase === "create_qr",
      createdByStaffId: user.sub,
      createdByStaffName: user.name || user.email,
    });

    // Insert booking
    const { data: createdBooking, error: createBookingErr } = await supabaseServer
      .from("bookings")
      .insert({
        user_id: ownerUserId,
        room_id: roomId,
        check_in_date: checkInDate,
        check_out_date: checkOutDate,
        num_guests: numGuests,
        total_amount: totals.roomCharges,
        special_requests: specialRequestsJson,
        status: "PENDING",
      })
      .select("id")
      .single();

    if (createBookingErr || !createdBooking?.id) {
      throw createBookingErr || new Error("Failed to create walk-in booking.");
    }

    const bookingId = createdBooking.id;

    try {
      if (phase === "create_qr") {
        const amountInVnd = computeAmountInVnd(totals.amountDueNow, "checkout");
        const orderCode = generateOrderCode();
        const description = sanitizePayOSDescription(`WalkIn ${room.room_number}`);
        const requestOrigin = new URL(request.url).origin;
        const domain = (process.env.FRONTEND_URL || requestOrigin).replace(/\/$/, "");

        const paymentLink = await createPayOSPaymentLink({
          orderCode,
          amount: amountInVnd,
          description,
          returnUrl: `${domain}/checkin?mode=walkin&bookingId=${encodeURIComponent(bookingId)}`,
          cancelUrl: `${domain}/checkin?mode=walkin`,
        });

        const transactionRef = `${orderCode}_checkout`;
        const { error: payErr } = await supabaseServer.from("payments").insert({
          booking_id: bookingId,
          amount: amountInVnd,
          method: "TRANSFER",
          status: "PENDING",
          transaction_ref: transactionRef,
        });
        if (payErr) throw payErr;

        const qrImageUrl = buildQrImageUrl({
          bin: paymentLink.bin,
          accountNumber: paymentLink.accountNumber,
          accountName: paymentLink.accountName,
          amount: amountInVnd,
          description: paymentLink.description || description,
          qrCode: paymentLink.qrCode,
        });

        return NextResponse.json({
          booking_id: bookingId,
          orderCode,
          qrCode: paymentLink.qrCode,
          qrImageUrl,
          amount: amountInVnd,
          description: paymentLink.description || description,
          transaction_ref: transactionRef,
        });
      }

      // Instant walk-in completion (CASH upfront or PAY_LATER)
      const guestId = await upsertGuest(guest, normalizedId, idCardType);
      const nowIso = new Date().toISOString();
      let recordedRef: string | null = null;

      if (paymentMode !== "PAY_LATER" && totals.amountDueNow > 0) {
        recordedRef =
          transactionRefInput || `TXN-WALKIN-${Date.now()}`;
        const { error: payErr } = await supabaseServer.from("payments").insert({
          booking_id: bookingId,
          amount: totals.amountDueNow,
          method: paymentMethod === "BANK_TRANSFER" ? "TRANSFER" : "CASH",
          status: "COMPLETED",
          transaction_ref: recordedRef,
        });
        if (payErr) throw payErr;
      }

      const { error: updBookErr } = await supabaseServer
        .from("bookings")
        .update({
          status: "CHECKED_IN",
          guest_id: guestId,
          updated_at: nowIso,
        })
        .eq("id", bookingId);
      if (updBookErr) throw updBookErr;

      await markRoomInUse(roomId, nowIso);

      await supabaseServer.from("audit_logs").insert({
        user_id: user.sub,
        action: "CHECK_IN",
        entity_type: "BOOKING",
        entity_id: bookingId,
        details: {
          walk_in: true,
          guest_id: guestId,
          room_id: roomId,
          payment_mode: paymentMode,
          payment_method: paymentMode === "PAY_LATER" ? null : paymentMethod,
          amount_collected: paymentMode === "PAY_LATER" ? 0 : totals.amountDueNow,
          transaction_ref: recordedRef,
        },
      });

      return NextResponse.json(
        {
          message: "Walk-in check-in completed successfully",
          booking_id: bookingId,
          amount_collected: paymentMode === "PAY_LATER" ? 0 : totals.amountDueNow,
          transaction_ref: recordedRef,
        },
        { status: 201 }
      );
    } catch (innerError) {
      await cleanupDraftBooking(bookingId);
      throw innerError;
    }
  } catch (error: any) {
    console.error("POST /api/checkin/walkin error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const bookingId = String(searchParams.get("bookingId") || "").trim();
    if (!bookingId) {
      return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
    }

    const { data: booking } = await supabaseServer
      .from("bookings")
      .select("id, status, special_requests")
      .eq("id", bookingId)
      .maybeSingle();

    if (!booking) {
      return NextResponse.json({ message: "Draft already removed" });
    }

    const meta = parseBookingMeta(booking.special_requests).meta;
    if (booking.status !== "PENDING" || !meta?.isWalkIn) {
      return NextResponse.json(
        { error: "Only unpaid pending walk-in drafts can be cancelled here." },
        { status: 400 }
      );
    }

    const { data: completedPayments } = await supabaseServer
      .from("payments")
      .select("id")
      .eq("booking_id", bookingId)
      .eq("status", "COMPLETED")
      .limit(1);

    if (completedPayments && completedPayments.length > 0) {
      return NextResponse.json(
        { error: "Cannot delete a walk-in booking that already has a completed payment." },
        { status: 409 }
      );
    }

    await cleanupDraftBooking(bookingId);
    return NextResponse.json({ message: "Walk-in draft cancelled" });
  } catch (error: any) {
    console.error("DELETE /api/checkin/walkin error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}
