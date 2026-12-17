import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { createNotification, NOTIFICATION_CONTENT } from "@/lib/notifications";
import { getCurrentUser } from "@/lib/auth-server";
import { getPayOSPaymentStatus } from "@/lib/payos";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { bookingId, serviceOrderId, orderCode } = await request.json();
    let paymentWasCompleted = false;

    if (!orderCode) {
      return NextResponse.json(
        { error: "Missing orderCode for payment verification" },
        { status: 400 }
      );
    }

    // Verify actual payment status directly with PayOS before marking COMPLETED
    const payOSStatus = await getPayOSPaymentStatus(orderCode);
    if (payOSStatus.status !== "PAID") {
      return NextResponse.json(
        { error: "Payment has not been completed on PayOS", status: payOSStatus.status },
        { status: 400 }
      );
    }

    if (bookingId) {
      const { data: payments } = await supabaseServer
        .from("payments")
        .select("id, booking_id, status")
        .eq("booking_id", bookingId)
        .or(`transaction_ref.eq.${orderCode},transaction_ref.like.${orderCode}\\_%`);

      if (payments && payments.length > 0) {
        for (const p of payments) {
          if (p.status !== "COMPLETED") {
            const { error: paymentError } = await supabaseServer
              .from("payments")
              .update({ status: "COMPLETED" })
              .eq("id", p.id);
            if (paymentError) throw paymentError;
            paymentWasCompleted = true;
          }
        }
      }

      let bookingUserId: string | null = null;

      // Award loyalty points if room booking and not yet confirmed/checked out
      if (!serviceOrderId) {
        const { data: currentBooking } = await supabaseServer
          .from("bookings")
          .select("user_id, status")
          .eq("id", bookingId)
          .single();

        bookingUserId = currentBooking?.user_id ?? null;

        if (
          currentBooking &&
          currentBooking.status !== "CONFIRMED" &&
          currentBooking.status !== "CHECKED_OUT" &&
          currentBooking.user_id
        ) {
          const pointsToEarn = Math.floor((payOSStatus.amountPaid || payOSStatus.amount || 0) / 100000);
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
      }

      if (paymentWasCompleted) {
        if (!bookingUserId) {
          const bookingResult = await supabaseServer
            .from("bookings")
            .select("user_id")
            .eq("id", bookingId)
            .single();
          bookingUserId = bookingResult?.data?.user_id ?? null;
        }

        if (bookingUserId) {
          await createNotification({
            userId: bookingUserId,
            ...NOTIFICATION_CONTENT.PAYMENT_COMPLETED,
            link: `/bookings/${bookingId}`,
          });
        }
      }
    }

    if (serviceOrderId) {
      await supabaseServer
        .from("service_orders")
        .update({ status: "IN_PROGRESS" })
        .eq("id", serviceOrderId);
    }

    return NextResponse.json({ success: true, verifiedStatus: payOSStatus.status });
  } catch (err: any) {
    console.error("Verify payment error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
