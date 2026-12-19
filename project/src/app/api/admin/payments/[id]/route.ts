import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";
import { normalizeAmountToVnd } from "@/lib/booking-meta";
import {
  extractBookingMeta,
  extractPayOSOrderCode,
  extractServiceOrderId,
  getPaymentRecordedUnit,
  getPaymentSourceType,
  isServicePaymentRef,
  isValidUuid,
  parseJsonObject,
  type PaymentDetail,
  type PaymentServiceOrderDetail,
} from "@/lib/admin-payments";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const paymentId = params.id?.trim();
    if (!paymentId || !isValidUuid(paymentId)) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const { data: payment, error: payError } = await supabaseServer
      .from("payments")
      .select(`
        id,
        booking_id,
        amount,
        method,
        status,
        transaction_ref,
        created_at,
        booking:bookings(
          id,
          user_id,
          room_id,
          guest_id,
          check_in_date,
          check_out_date,
          num_guests,
          status,
          total_amount,
          special_requests,
          created_at,
          updated_at,
          checkout_step,
          checkout_message,
          checkout_requested_at,
          user:users(id, full_name, email, phone, role, is_active),
          guest:guests(id, full_name, phone, email, nationality, id_card_type, id_card_number, address),
          room:rooms(
            id,
            room_number,
            floor,
            bed_type,
            status,
            room_type:room_types(id, name, base_price, max_occupancy)
          )
        )
      `)
      .eq("id", paymentId)
      .maybeSingle();

    if (payError) {
      if (payError.code === "22P02") {
        return NextResponse.json({ error: "Payment not found" }, { status: 404 });
      }
      console.error("GET admin payment detail error:", payError);
      throw payError;
    }

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const transactionRef = payment.transaction_ref || "";
    const isService = isServicePaymentRef(transactionRef);
    const serviceOrderId = isService ? extractServiceOrderId(transactionRef) : null;
    const booking = (payment.booking as any) || null;
    const roomName = booking?.room?.room_type?.name || "";
    const roomNum = booking?.room?.room_number || "";
    const guestName =
      booking?.guest?.full_name || booking?.user?.full_name || "Khách ẩn danh";
    const guestEmail = booking?.guest?.email || booking?.user?.email || "";

    let serviceOrder: PaymentServiceOrderDetail | null = null;
    let details = "";

    if (isService) {
      if (serviceOrderId && isValidUuid(serviceOrderId)) {
        const { data: orderData, error: orderError } = await supabaseServer
          .from("service_orders")
          .select(`
            id,
            booking_id,
            status,
            total_amount,
            notes,
            created_at,
            updated_at,
            items:service_order_items(
              id,
              order_id,
              service_id,
              quantity,
              unit_price,
              subtotal,
              service:services(id, name, description, category, price, image_url)
            )
          `)
          .eq("id", serviceOrderId)
          .maybeSingle();

        if (!orderError && orderData) {
          serviceOrder = {
            id: orderData.id,
            booking_id: orderData.booking_id,
            status: orderData.status,
            total_amount: Number(orderData.total_amount || 0),
            notes: orderData.notes || null,
            created_at: orderData.created_at,
            updated_at: orderData.updated_at,
            items: ((orderData.items as any[]) || []).map((item) => ({
              id: item.id,
              order_id: item.order_id,
              service_id: item.service_id,
              quantity: Number(item.quantity || 0),
              unit_price: Number(item.unit_price || 0),
              subtotal: Number(item.subtotal || 0),
              service: item.service
                ? {
                    id: item.service.id,
                    name: item.service.name,
                    description: item.service.description || null,
                    category: item.service.category,
                    price: Number(item.service.price || 0),
                    image_url: item.service.image_url || null,
                  }
                : null,
            })),
          };

          const itemsText = serviceOrder.items
            .map((item) => `${item.service?.name || "Service"} x${item.quantity}`)
            .join(", ");
          details = itemsText ? `Đồ ăn: ${itemsText}` : "Đơn gọi món ăn";
        } else {
          details = "Đơn gọi món ăn";
        }
      } else {
        details = "Đơn gọi món ăn";
      }
    } else {
      const checkIn = booking?.check_in_date || "";
      const checkOut = booking?.check_out_date || "";
      details = `Phòng ${roomNum} (${roomName}) [${checkIn} → ${checkOut}]`;
    }

    const { meta: bookingMeta, cancelReason } = extractBookingMeta(
      booking?.special_requests
    );
    const serviceOrderNotesMeta = parseJsonObject(serviceOrder?.notes);

    const numericAmount = Number(payment.amount || 0);
    const response: PaymentDetail = {
      id: payment.id,
      booking_id: payment.booking_id,
      amount: numericAmount,
      recorded_unit: getPaymentRecordedUnit(numericAmount, transactionRef),
      amount_vnd: normalizeAmountToVnd(numericAmount, transactionRef),
      method: payment.method,
      status: payment.status,
      transaction_ref: transactionRef,
      order_code: extractPayOSOrderCode(transactionRef),
      source_type: getPaymentSourceType(transactionRef),
      type: isService ? "service" : "room",
      created_at: payment.created_at,
      guest_name: guestName,
      guest_email: guestEmail,
      details,
      service_order_id: serviceOrderId,
      service_order: serviceOrder,
      booking,
      booking_meta: bookingMeta,
      cancel_reason: cancelReason,
      service_order_notes_meta: serviceOrderNotesMeta,
    };

    return NextResponse.json(response);
  } catch (error: any) {
    console.error("GET admin payment detail failure:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
