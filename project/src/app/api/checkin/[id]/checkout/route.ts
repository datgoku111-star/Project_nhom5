import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";
import {
  normalizeAmountToVnd,
  normalizeUnitPriceToVnd,
  parseBookingMeta,
} from "@/lib/booking-meta";
import { createNotification, NOTIFICATION_CONTENT } from "@/lib/notifications";
import { getPayOSPaymentStatus } from "@/lib/payos";
import { ROOM_VAT_RATE } from "@/lib/checkin-utils";

export async function POST(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const bookingId = params.id;
    const { payment_method, amount, transaction_ref, payos_order_code } =
      await request.json();

    const numericAmount = Math.round(Number(amount ?? 0));
    if (!payment_method || Number.isNaN(numericAmount)) {
      return NextResponse.json(
        { error: "Payment method and valid amount are required" },
        { status: 400 }
      );
    }

    // 1. Verify booking exists and is CHECKED_IN
    const { data: booking, error: bError } = await supabaseServer
      .from("bookings")
      .select("id, user_id, status, room_id, special_requests")
      .eq("id", bookingId)
      .single();

    if (bError || !booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    if (booking.status !== "CHECKED_IN") return NextResponse.json({ error: `Cannot checkout booking with status ${booking.status}` }, { status: 400 });

    const normalizedMethod = payment_method === "BANK_TRANSFER" ? "TRANSFER" : payment_method;
    let effectiveRef = transaction_ref || `TXN-COUNTER-${Date.now()}`;
    let paymentRecorded = false;
    let refundDue = 0;

    // 2. Handle payment settlement without creating duplicate PayOS rows
    if (numericAmount < 0) {
      refundDue = Math.abs(numericAmount);
    } else if (numericAmount > 0) {
      if (normalizedMethod === "TRANSFER" && payos_order_code) {
        const payOSStatus = await getPayOSPaymentStatus(payos_order_code);
        if (payOSStatus.status !== "PAID") {
          return NextResponse.json(
            {
              error: "Payment has not been completed on PayOS",
              status: payOSStatus.status,
            },
            { status: 400 }
          );
        }

        const orderCodeStr = String(payos_order_code).trim();
        const { data: existingPayment } = await supabaseServer
          .from("payments")
          .select("id, status, transaction_ref")
          .eq("booking_id", bookingId)
          .or(
            `transaction_ref.eq.${orderCodeStr},transaction_ref.like.${orderCodeStr}\\_%`
          )
          .maybeSingle();

        if (existingPayment) {
          effectiveRef = existingPayment.transaction_ref || `${orderCodeStr}_checkout`;
          if (existingPayment.status !== "COMPLETED") {
            const { error: updatePayErr } = await supabaseServer
              .from("payments")
              .update({ status: "COMPLETED" })
              .eq("id", existingPayment.id);
            if (updatePayErr) throw updatePayErr;
          }
          paymentRecorded = true;
        } else {
          effectiveRef = `${orderCodeStr}_checkout`;
          const { error: pError } = await supabaseServer.from("payments").insert({
            booking_id: bookingId,
            amount: numericAmount,
            method: normalizedMethod,
            status: "COMPLETED",
            transaction_ref: effectiveRef,
          });
          if (pError) throw pError;
          paymentRecorded = true;
        }
      } else {
        const { error: pError } = await supabaseServer.from("payments").insert({
          booking_id: bookingId,
          amount: numericAmount,
          method: normalizedMethod,
          status: "COMPLETED",
          transaction_ref: effectiveRef,
        });
        if (pError) throw pError;
        paymentRecorded = true;
      }
    }

    // 3. Update booking status (record refund summary when deposit exceeds invoice)
    const nowIso = new Date().toISOString();
    const bookingUpdate: Record<string, string> = {
      status: "CHECKED_OUT",
      updated_at: nowIso,
    };
    if (refundDue > 0) {
      bookingUpdate.checkout_message = `Refund due to guest: ${refundDue} VND`;
    }
    const { error: ubError } = await supabaseServer
      .from("bookings")
      .update(bookingUpdate)
      .eq("id", bookingId);
    if (ubError) throw ubError;

    // Update status of paid incidents to RESOLVED
    await supabaseServer
      .from("room_incidents")
      .update({
        status: "RESOLVED",
        resolved_at: nowIso,
        updated_at: nowIso,
      })
      .eq("booking_id", bookingId)
      .eq("is_chargeable", true)
      .not("status", "in", '("RESOLVED","CLOSED","CANCELLED")');

    // 4. Update room status to DIRTY
    let { error: urError } = await supabaseServer
      .from("rooms")
      .update({ status: "DIRTY", updated_at: nowIso, status_updated_at: nowIso })
      .eq("id", booking.room_id);
    if (urError && urError.message && urError.message.includes("status_updated_at")) {
      const fallback = await supabaseServer
        .from("rooms")
        .update({ status: "DIRTY", updated_at: nowIso })
        .eq("id", booking.room_id);
      urError = fallback.error;
    }
    if (urError) throw urError;

    // 5. Audit log
    await supabaseServer.from("audit_logs").insert({
      user_id: user.sub,
      action: "CHECK_OUT",
      entity_type: "BOOKING",
      entity_id: bookingId,
      details: {
        payment_method: normalizedMethod,
        amount: numericAmount,
        refund_due: refundDue,
        transaction_ref: effectiveRef,
        payos_order_code: payos_order_code || null,
      },
    });

    // Skip staff self-notification for walk-in bookings owned by the acting staff member
    const bookingMeta = parseBookingMeta(booking.special_requests).meta;
    const isStaffOwnedWalkIn =
      Boolean(bookingMeta?.isWalkIn) && booking.user_id === user.sub;
    if (paymentRecorded && booking.user_id && !isStaffOwnedWalkIn) {
      await createNotification({
        userId: booking.user_id,
        ...NOTIFICATION_CONTENT.PAYMENT_COMPLETED,
        link: `/bookings/${bookingId}`,
      });
    }

    return NextResponse.json({
      message: "Checkout successful",
      transaction_ref: effectiveRef,
      refund_due: refundDue,
    });
  } catch (error: any) {
    console.error("Checkout API error:", error);
    return NextResponse.json(
      { error: error?.message || "Internal server error" },
      { status: 500 }
    );
  }
}

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const bookingId = params.id;
    // 1. Kéo thông tin đặt phòng gốc
    const { data: booking, error: bookingError } = await supabaseServer
      .from("bookings")
      .select("*, room:rooms(*, room_type:room_types(*))")
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      return NextResponse.json({ error: "Không tìm thấy đơn đặt phòng" }, { status: 404 });
    }

    // 2. Fetch completed payments normalized to VND (consistent with /api/bookings/[id]/invoice)
    const { data: payments } = await supabaseServer
      .from("payments")
      .select("amount, transaction_ref")
      .eq("booking_id", bookingId)
      .eq("status", "COMPLETED");

    const depositPaid = payments
      ? payments.reduce(
          (sum, item) =>
            sum + normalizeAmountToVnd(item.amount, item.transaction_ref),
          0
        )
      : 0;

    // 3. Tự động kiểm tra các khoản phạt chưa thanh toán (chargeable và chưa RESOLVED/CLOSED/CANCELLED) của booking này
    const { data: incidents } = await supabaseServer
      .from("room_incidents")
      .select("*")
      .eq("booking_id", bookingId)
      .eq("is_chargeable", true)
      .not("status", "in", '("RESOLVED","CLOSED","CANCELLED")');

    const totalFineAmount = incidents
      ? incidents.reduce((sum, item) => sum + Number(item.approved_charge || item.estimated_charge || 0), 0)
      : 0;

    // 4. Only bill IN_PROGRESS / COMPLETED service orders (exclude unapproved PENDING & CANCELLED)
    let rawServiceOrders: any[] = [];
    try {
      const { data: sOrders } = await supabaseServer
        .from("service_orders")
        .select("*, items:service_order_items(*, service:services(*))")
        .eq("booking_id", bookingId)
        .in("status", ["IN_PROGRESS", "COMPLETED"]);
      if (sOrders) rawServiceOrders = sOrders;
    } catch (e) {
      console.warn("Could not fetch service orders for checkout calculation:", e);
    }

    const serviceOrders = rawServiceOrders.filter((order) => {
      try {
        if (order.notes && order.notes.trim().startsWith("{")) {
          const notesObj = JSON.parse(order.notes);
          if (notesObj.is_car_rental && order.status !== "COMPLETED") {
            return false;
          }
        }
      } catch {}
      return true;
    });

    const totalServiceAmount = serviceOrders.reduce((sum, order) => {
      const items = order.items || [];
      const itemsTotal = items.reduce(
        (acc: number, it: any) => acc + Number(it.subtotal || 0),
        0
      );
      let amount = itemsTotal > 0 ? itemsTotal : Number(order.total_amount || 0);
      try {
        if (order.notes && order.notes.trim().startsWith("{")) {
          const notesObj = JSON.parse(order.notes);
          if (notesObj.is_car_rental) {
            amount = normalizeUnitPriceToVnd(order.total_amount);
          }
        }
      } catch {}
      return sum + amount;
    }, 0);

    // 4.5 Experience bookings linked to this stay
    const { data: experiences } = await supabaseServer
      .from("experience_bookings")
      .select("id, experience_id, guests, total_price")
      .eq("booking_id", bookingId);

    const totalExperiences = (experiences || []).reduce(
      (sum, exp) => sum + normalizeUnitPriceToVnd(exp.total_price),
      0
    );

    // 5. Cộng dồn vào InvoiceData cuối cùng
    const calculateNights = (start: string, end: string) => {
      const diff = Math.ceil((new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60 * 24));
      return diff > 0 ? diff : 1;
    };

    const nights = calculateNights(booking.check_in_date, booking.check_out_date);
    const basePrice = normalizeUnitPriceToVnd(booking.room?.room_type?.base_price);
    const roomCharges = nights * basePrice;
    
    // Tổng số bill trước cọc
    const subtotal = roomCharges + totalServiceAmount + totalExperiences + totalFineAmount; 
    
    // 2% VAT rounded to integer VND to avoid sub-dong floating-point artifacts
    const vatRate = ROOM_VAT_RATE;
    const vatAmount = Math.round(subtotal * vatRate);

    // Balance due = subtotal + VAT - completed payments (integer VND)
    const grandTotal = Math.round(subtotal + vatAmount - depositPaid);
    const remainingRoomCharges = Math.max(0, roomCharges - depositPaid);


    return NextResponse.json({
      booking,
      room_charges: roomCharges,
      deposit_paid: depositPaid,
      remaining_room_charges: remainingRoomCharges,
      service_charges: totalServiceAmount,
      service_charges_detail: {
        orders: serviceOrders,
        total_service: totalServiceAmount,
      },
      experience_charges: {
        experiences: experiences || [],
        total_experiences: totalExperiences,
      },
      incident_charges: {
        incidents: incidents || [],
        total_fine: totalFineAmount
      },
      subtotal,
      vat_rate: vatRate,
      vat_amount: vatAmount,
      grand_total: grandTotal,
      balance_due: grandTotal
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
