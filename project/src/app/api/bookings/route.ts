import { NextResponse } from "next/server";
import { createBooking, getAllBookings, getBookingsByUser } from "@/lib/db/bookings";
import { getCurrentUser } from "@/lib/auth-server";
import { supabaseServer } from "@/lib/supabase";
import {
  normalizeAmountToVnd,
  normalizeUnitPriceToVnd,
  parseBookingMeta,
} from "@/lib/booking-meta";
import { ROOM_VAT_RATE } from "@/lib/checkin-utils";

async function hasUnpaidBalance(booking: {
  id: string;
  check_in_date?: string;
  check_out_date?: string;
  special_requests?: string | null;
  room?: { room_type?: { base_price?: number } | null } | null;
}): Promise<boolean> {
  const meta = parseBookingMeta(booking.special_requests).meta;
  const [paymentsRes, servicesRes, expRes, incidentsRes] = await Promise.all([
    supabaseServer
      .from("payments")
      .select("amount, transaction_ref")
      .eq("booking_id", booking.id)
      .eq("status", "COMPLETED"),
    supabaseServer
      .from("service_orders")
      .select("total_amount, status, notes")
      .eq("booking_id", booking.id)
      .in("status", ["IN_PROGRESS", "COMPLETED"]),
    supabaseServer
      .from("experience_bookings")
      .select("total_price")
      .eq("booking_id", booking.id),
    supabaseServer
      .from("room_incidents")
      .select("approved_charge, estimated_charge")
      .eq("booking_id", booking.id)
      .eq("is_chargeable", true)
      .not("status", "in", '("RESOLVED","CLOSED","CANCELLED")'),
  ]);

  const paidVnd = (paymentsRes.data || []).reduce(
    (sum, p) => sum + normalizeAmountToVnd(p.amount, p.transaction_ref),
    0
  );

  // Never auto-checkout pay-later walk-ins that have not completed payment yet
  if (meta?.isWalkIn && meta?.paymentMode === "PAY_LATER" && paidVnd <= 0) {
    return true;
  }

  const start = booking.check_in_date ? new Date(booking.check_in_date) : null;
  const end = booking.check_out_date ? new Date(booking.check_out_date) : null;
  const nights =
    start && end && !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime())
      ? Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)))
      : 1;
  const basePrice = normalizeUnitPriceToVnd(booking.room?.room_type?.base_price);
  const roomCharges = nights * basePrice;
  const serviceCharges = (servicesRes.data || []).reduce((sum, ord) => {
    const notesMeta = parseBookingMeta(ord.notes).meta;
    if (notesMeta?.is_car_rental && ord.status !== "COMPLETED") return sum;
    return sum + normalizeUnitPriceToVnd(ord.total_amount);
  }, 0);
  const expCharges = (expRes.data || []).reduce(
    (sum, exp) => sum + normalizeUnitPriceToVnd(exp.total_price),
    0
  );
  const incidentCharges = (incidentsRes.data || []).reduce(
    (sum, inc) => sum + Number(inc.approved_charge || inc.estimated_charge || 0),
    0
  );

  const subtotal = roomCharges + serviceCharges + expCharges + incidentCharges;
  const totalDue = Math.round(subtotal + Math.round(subtotal * ROOM_VAT_RATE));
  return totalDue - paidVnd > 0;
}

async function autoCheckoutOverdue() {
  try {
    const { data: overdueBookings, error: fetchErr } = await supabaseServer
      .from("bookings")
      .select("id, room_id, check_in_date, check_out_date, status, special_requests, room:rooms(room_type:room_types(base_price))")
      .eq("status", "CHECKED_IN");

    if (fetchErr || !overdueBookings) return;

    const now = Date.now();
    for (const b of overdueBookings) {
      if (!b.check_out_date) continue;
      // Checkout limit is 12h after 12:00 PM of check_out_date -> midnight of next day
      const limitDate = new Date(b.check_out_date + "T12:00:00Z").getTime() + 12 * 60 * 60 * 1000;
      if (now <= limitDate) continue;

      // Do not auto-close overdue stays that still have an unpaid balance
      const unpaid = await hasUnpaidBalance(b as any);
      if (unpaid) {
        console.log(`[Auto-Checkout] Skipped booking ${b.id} due to unpaid balance`);
        continue;
      }

      console.log(`[Auto-Checkout] Triggered for booking ${b.id}`);

      await supabaseServer
        .from("bookings")
        .update({
          status: "CHECKED_OUT",
          checkout_message: "Auto-checked out due to overdue",
          updated_at: new Date().toISOString(),
        })
        .eq("id", b.id);

      const nowIso = new Date().toISOString();
      const urError = await supabaseServer
        .from("rooms")
        .update({ status: "DIRTY", updated_at: nowIso, status_updated_at: nowIso })
        .eq("id", b.room_id);
      if (urError.error && urError.error.message.includes("status_updated_at")) {
        await supabaseServer
          .from("rooms")
          .update({ status: "DIRTY", updated_at: nowIso })
          .eq("id", b.room_id);
      }
    }
  } catch (e) {
    console.error("Auto checkout error:", e);
  }
}



export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role === "CUSTOMER") {
      autoCheckoutOverdue().catch(console.error);
      const bookings = await getBookingsByUser(user.sub);
      return NextResponse.json(bookings);
    }

    if (!["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    autoCheckoutOverdue().catch(console.error);
    const bookings = await getAllBookings();
    return NextResponse.json(bookings);
  } catch (error) {
    console.error("GET bookings error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

import { sendReceptionistInvoiceEmail } from "@/lib/mail";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const data = await request.json();

    // Basic validation
    if (!data.room_id || !data.check_in_date || !data.check_out_date) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    // Ensure user exists in public.users to prevent foreign key violations (e.g. after database reseeding)
    const { data: dbUser, error: dbUserErr } = await supabaseServer
      .from("users")
      .select("id")
      .eq("id", user.sub)
      .maybeSingle();

    if (!dbUser) {
      console.log(`User ${user.sub} not found in public.users, dynamically inserting...`);
      const { error: insertErr } = await supabaseServer
        .from("users")
        .insert({
          id: user.sub,
          email: user.email.toLowerCase(),
          full_name: user.name || user.email.split("@")[0],
          phone: "",
          role: user.role || "CUSTOMER",
          is_active: true,
          password_hash: "SUPABASE_AUTH",
        });
      if (insertErr) {
        console.error("Failed to dynamically insert user on booking:", insertErr);
      }
    }

    const booking = await createBooking({
      user_id: user.sub,
      room_id: data.room_id,
      check_in_date: data.check_in_date,
      check_out_date: data.check_out_date,
      num_guests: data.num_guests || 1,
      total_amount: data.total_amount || 0,
      special_requests: data.special_requests,
    });

    // Notify receptionist asynchronously
    sendReceptionistInvoiceEmail(
      booking.id, 
      `Room ID: ${booking.room_id}`, 
      booking.total_amount, 
      booking.total_amount
    ).catch(console.error);

    return NextResponse.json(booking, { status: 201 });
  } catch (error: any) {
    console.error("POST booking error:", error);
    // Handle race condition specific error from db function
    if (error.message && error.message.includes("no longer available")) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    return NextResponse.json({ error: error.message || "Internal server error" }, { status: 500 });
  }
}
