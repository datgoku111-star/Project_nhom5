import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { verifyPayOSWebhook, PayOSWebhookPayload } from "@/lib/payos";
import { sendEmail, buildExperienceEmailTemplate } from "@/lib/mail-sender";
import { sendReceptionistInvoiceEmail } from "@/lib/mail";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as PayOSWebhookPayload;
    const webhookData = verifyPayOSWebhook(body);
    const { orderCode, amount } = webhookData;

    const { data: payment } = await supabaseServer
      .from("payments")
      .select("*")
      .or(
        `transaction_ref.eq.${orderCode},transaction_ref.like.${orderCode}\\_%`
      )
      .maybeSingle();

    if (!payment) {
      return NextResponse.json({ success: true, message: "No matching payment found" });
    }

    const bookingId = payment.booking_id;
    const refStr = payment.transaction_ref || "";
    const isService = refStr.includes("_service_");
    const serviceOrderId = isService ? refStr.split("_service_")[1] : "";
    const wasAlreadyCompleted = payment.status === "COMPLETED";

    // 1. Mark payment COMPLETED
    await supabaseServer
      .from("payments")
      .update({ status: "COMPLETED" })
      .eq("id", payment.id);

    if (isService && serviceOrderId) {
      await supabaseServer
        .from("service_orders")
        .update({ status: "IN_PROGRESS" })
        .eq("id", serviceOrderId);
    } else if (!wasAlreadyCompleted && !refStr.includes("_checkout")) {
      const { data: currentBooking } = await supabaseServer
        .from("bookings")
        .select("*, room:rooms(*, room_type:room_types(*))")
        .eq("id", bookingId)
        .single();

      if (currentBooking) {
        // Award loyalty points: 100,000 VND = 1 point
        if (
          currentBooking.status !== "CONFIRMED" &&
          currentBooking.status !== "CHECKED_OUT" &&
          currentBooking.user_id
        ) {
          const pointsToEarn = Math.floor(Number(amount || 0) / 100000);
          if (pointsToEarn > 0) {
            const { data: userProfile } = await supabaseServer
              .from("users")
              .select("loyalty_points")
              .eq("id", currentBooking.user_id)
              .single();

            const newPoints = (userProfile?.loyalty_points || 0) + pointsToEarn;
            await supabaseServer
              .from("users")
              .update({ loyalty_points: newPoints })
              .eq("id", currentBooking.user_id);
          }
        }

        // Send experience confirmation email if applicable
        if (currentBooking.special_requests) {
          try {
            const meta = JSON.parse(currentBooking.special_requests);
            if (meta?.isExperience && currentBooking.user_id) {
              const { data: userData } = await supabaseServer
                .from("users")
                .select("email, full_name")
                .eq("id", currentBooking.user_id)
                .single();

              if (userData?.email) {
                const emailHtml = buildExperienceEmailTemplate({
                  customerName: userData.full_name || "Customer",
                  experienceTitle: meta.title || "Experience Tour",
                  checkInDate: currentBooking.check_in_date,
                  checkOutDate: currentBooking.check_out_date,
                });
                await sendEmail({
                  to: userData.email,
                  subject: `[HSRM Resort] Xác nhận đăng ký trải nghiệm: ${meta.title}`,
                  html: emailHtml,
                }).catch(console.error);
              }
            }
          } catch {
            // Non-JSON special_requests
          }
        }

        // Decrement hotel_rooms available_rooms count if matched
        const roomName = currentBooking.room?.room_type?.name;
        if (roomName) {
          const { data: hotelRoom } = await supabaseServer
            .from("hotel_rooms")
            .select("id, available_rooms")
            .eq("title", roomName)
            .maybeSingle();

          if (hotelRoom && hotelRoom.available_rooms > 0) {
            await supabaseServer
              .from("hotel_rooms")
              .update({ available_rooms: hotelRoom.available_rooms - 1 })
              .eq("id", hotelRoom.id);
          }
        }

        // Notify receptionist
        sendReceptionistInvoiceEmail(
          bookingId,
          roomName || "Unknown Room",
          Number(payment.amount || 0),
          Number(amount || 0)
        ).catch(console.error);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("PayOS webhook error:", error);
    return NextResponse.json(
      { error: error.message || "Invalid signature" },
      { status: 400 }
    );
  }
}
