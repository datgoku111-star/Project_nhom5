import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";

import type { InvoiceData } from "@/types/hotel";
import { normalizeAmountToVnd, normalizeUnitPriceToVnd } from "@/lib/booking-meta";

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

    // 2. Fetch completed or in-progress (paid) service orders (including car rental metadata in notes)
    const { data: orders, error: oError } = await supabaseServer
      .from("service_orders")
      .select("id, status, total_amount, notes, items:service_order_items(*, service:services(*))")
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
      booking.room.room_type.base_price = normalizeUnitPriceToVnd(
        booking.room.room_type.base_price
      );
    }

    // Calculations
    const ciDate = new Date(booking.check_in_date);
    const coDate = new Date(booking.check_out_date);
    const days = Math.max(1, Math.ceil((coDate.getTime() - ciDate.getTime()) / (1000 * 60 * 60 * 24)));
    const roomCharges = days * (booking.room?.room_type?.base_price || 0);

    const carChargesFromOrders: { id: string; car_type: string; total: number }[] = [];
    const serviceCharges = (orders || [])
      .filter((order: any) => {
        try {
          if (order.notes && order.notes.trim().startsWith("{")) {
            const notesObj = JSON.parse(order.notes);
            if (notesObj.is_car_rental) {
              if (order.status === "COMPLETED") {
                carChargesFromOrders.push({
                  id: order.id,
                  car_type: notesObj.car_type || "Car rental",
                  total: normalizeUnitPriceToVnd(order.total_amount),
                });
              }
              return false;
            }
          }
        } catch {}
        return true;
      })
      .map((order: any) => {
        const items = order.items || [];
        const itemsTotal = items.reduce(
          (sum: number, item: any) => sum + Number(item.subtotal || 0),
          0
        );
        return {
          order_id: order.id,
          items,
          total: itemsTotal > 0 ? itemsTotal : Number(order.total_amount || 0),
        };
      });

    const totalServices = serviceCharges.reduce((sum, sc) => sum + sc.total, 0);
    
    const experienceCharges = (experiences || []).map(exp => ({
      id: exp.id,
      experience_id: exp.experience_id,
      guests: exp.guests,
      total: normalizeUnitPriceToVnd(exp.total_price),
    }));
    const totalExperiences = experienceCharges.reduce((sum, exp) => sum + exp.total, 0);

    const carChargesFromTable = (cars || []).map(car => ({
      id: car.id,
      car_type: car.car_type,
      total: normalizeUnitPriceToVnd(car.total_price),
    }));
    const carCharges = [...carChargesFromTable, ...carChargesFromOrders];
    const totalCars = carCharges.reduce((sum, car) => sum + car.total, 0);

    const subtotal = roomCharges + totalServices + totalExperiences + totalCars + totalFineAmount;
    
    // Configurable VAT, usually 2%
    const vatRate = 0.02;
    const vatAmount = subtotal * vatRate;
    const grandTotal = subtotal + vatAmount;

    // Convert USD deposit payments to VND, leaving service orders and VND checkout payments untouched
    const convertedPayments = (payments || []).map(p => ({
      ...p,
      amount: normalizeAmountToVnd(p.amount, p.transaction_ref),
    }));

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
