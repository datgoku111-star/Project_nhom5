import { NextResponse } from "next/server";
import { updateOrderStatus } from "@/lib/db/services";
import { getCurrentUser } from "@/lib/auth-server";
import { supabaseServer } from "@/lib/supabase";
import {
  createNotification,
  NOTIFICATION_CONTENT,
  type NotificationType,
} from "@/lib/notifications";


export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "KITCHEN", "RECEPTIONIST", "CUSTOMER"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const body = await request.json();
    const { status, notes } = body;
    if (!status) {
      return NextResponse.json({ error: "Status is required" }, { status: 400 });
    }

    const notificationType = `ORDER_${status}` as NotificationType;
    const notificationContent = NOTIFICATION_CONTENT[notificationType];
    if (!notificationContent || !notificationType.startsWith("ORDER_")) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    const { data: existingOrder, error: orderError } = await supabaseServer
      .from("service_orders")
      .select("id, booking_id, status, booking:bookings(user_id)")
      .eq("id", params.id)
      .single();
    if (orderError || !existingOrder) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const bookingOwnerId = (existingOrder.booking as any)?.user_id;
    if (user.role === "CUSTOMER" && bookingOwnerId !== user.sub) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const order = await updateOrderStatus(params.id, status, notes);
    if (bookingOwnerId && existingOrder.status !== status) {
      await createNotification({
        userId: bookingOwnerId,
        ...notificationContent,
        link: `/bookings/${existingOrder.booking_id}`,
      });
    }
    return NextResponse.json(order);
  } catch (error) {
    console.error("PATCH order status error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
