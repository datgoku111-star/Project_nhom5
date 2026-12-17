import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";

import type { InvoiceData } from "@/types/hotel";

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const bookingId = params.id;

    // 1. Fetch Booking + Room + User + Guest
    const { data: booking, error: bError } = await supabaseServer
      .from("bookings")
      .select("*, room:rooms(*, room_type:room_types(*)), user:users(id, email, full_name, phone), guest:guests(*)")
      .eq("id", bookingId)
      .single();

    if (bError || !booking) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

    // Authorization
    if (!["ADMIN", "RECEPTIONIST"].includes(user.role) && booking.user_id !== user.sub) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    // 2. Fetch completed or in-progress (paid) service orders
    const { data: orders, error: oError } = await supabaseServer
      .from("service_orders")
      .select("id, status, items:service_order_items(*, service:services(*))")
      .eq("booking_id", bookingId)
      .in("status", ["IN_PROGRESS", "COMPLETED"]);

    // 2.5 Fetch experience bookings
    const { data: experiences, error: eError } = await supabaseServer
      .from("experience_bookings")
      .select("id, experience_id, guests, total_price")
      .eq("booking_id", bookingId);

    // 2.6 Fetch car bookings
    const { data: cars, error: cError } = await supabaseServer
      .from("car_bookings")
      .select("id, car_type, total_price")
      .eq("booking_id", bookingId);

    // 3. Fetch payments
    const { data: payments, error: pError } = await supabaseServer
      .from("payments")
      .select("*")
      .eq("booking_id", bookingId)
      .eq("status", "COMPLETED");

    // 4. Fetch room incidents that are chargeable and not resolved/closed/cancelled
    const { data: incidents } = await supabaseServer
      .from("room_incidents")
      .select("*")
      .eq("booking_id", bookingId)
      .eq("is_chargeable", true)
      .not("status", "in", '("RESOLVED","CLOSED","CANCELLED")');

    const totalFineAmount = incidents
      ? incidents.reduce((sum, item) => sum + Number(item.approved_charge || item.estimated_charge || 0), 0)
      : 0;

    // Convert base_price of room type from USD to VND only if stored in USD (< 10000)
    if (booking.room?.room_type) {
      const rawBasePrice = Number(booking.room.room_type.base_price || 0);
      booking.room.room_type.base_price =
        rawBasePrice > 0 && rawBasePrice < 10000
          ? Math.round(rawBasePrice * 26320)
          : rawBasePrice;
    }

    // Calculations
    const ciDate = new Date(booking.check_in_date);
    const coDate = new Date(booking.check_out_date);
    const days = Math.max(1, Math.ceil((coDate.getTime() - ciDate.getTime()) / (1000 * 60 * 60 * 24)));
    const roomCharges = days * (booking.room?.room_type?.base_price || 0);

    const serviceCharges = (orders || []).map(order => {
      const items = order.items || [];
      const total = items.reduce((sum, item) => sum + item.subtotal, 0);
      return { order_id: order.id, items, total };
    });

    const totalServices = serviceCharges.reduce((sum, sc) => sum + sc.total, 0);
    
    const experienceCharges = (experiences || []).map(exp => ({
      id: exp.id,
      experience_id: exp.experience_id,
      guests: exp.guests,
      total: Number(exp.total_price)
    }));
    const totalExperiences = experienceCharges.reduce((sum, exp) => sum + exp.total, 0);

    const carCharges = (cars || []).map(car => ({
      id: car.id,
      car_type: car.car_type,
      total: Number(car.total_price)
    }));
    const totalCars = carCharges.reduce((sum, car) => sum + car.total, 0);

    const subtotal = roomCharges + totalServices + totalExperiences + totalCars + totalFineAmount;
    
    // Configurable VAT, usually 2%
    const vatRate = 0.02;
    const vatAmount = subtotal * vatRate;
    const grandTotal = subtotal + vatAmount;

    // Convert USD deposit payments to VND, leaving service orders and VND checkout payments untouched
    const convertedPayments = (payments || []).map(p => {
      const ref = p.transaction_ref || "";
      const rawAmount = Number(p.amount || 0);
      const isAlreadyVnd =
        ref.includes("_service_") ||
        ref.includes("SERVICE_CONFIRM_") ||
        ref.includes("_checkout") ||
        ref.startsWith("TXN-") ||
        rawAmount >= 10000;
      return {
        ...p,
        amount: isAlreadyVnd ? rawAmount : Math.round(rawAmount * 26320)
      };
    });

    const totalPaid = convertedPayments.reduce((sum, p) => sum + p.amount, 0);
    const balanceDue = grandTotal - totalPaid;

    const invoiceData: InvoiceData = {
      booking,
      room_charges: roomCharges,
      service_charges: serviceCharges,
      incident_charges: {
        incidents: incidents || [],
        total_fine: totalFineAmount
      },
      experience_charges: experienceCharges,
      car_charges: carCharges,
      subtotal,
      vat_rate: vatRate,
      vat_amount: vatAmount,
      grand_total: grandTotal,
      payments: convertedPayments,
      balance_due: balanceDue,
    };

    return NextResponse.json(invoiceData);

  } catch (error) {
    console.error("GET invoice error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
