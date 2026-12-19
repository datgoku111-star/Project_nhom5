import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";
import {
  getTodayDateString,
  sanitizeIdDocumentInput,
  validateIdDocument,
} from "@/lib/checkin-utils";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { booking_id, guest } = await request.json();

    if (!booking_id || !guest || !guest.full_name?.trim() || !guest.id_card_number) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const idCardType = String(guest.id_card_type || "CCCD").toUpperCase();
    const idError = validateIdDocument(idCardType, guest.id_card_number);
    if (idError) {
      const messages: Record<string, string> = {
        REQUIRED: "ID document number is required.",
        CCCD_INVALID: "National ID (CCCD) must be exactly 12 digits.",
        PASSPORT_INVALID: "Passport number must be 6–12 letters or digits.",
        DRIVERS_LICENSE_INVALID: "Driver's license number must be 8–15 letters or digits.",
      };
      return NextResponse.json(
        { error: messages[idError] || "Invalid ID document number." },
        { status: 400 }
      );
    }

    const normalizedIdNumber = sanitizeIdDocumentInput(idCardType, guest.id_card_number);

    // 1. Verify booking exists and validation check
    const { data: booking, error: bError } = await supabaseServer
      .from("bookings")
      .select("id, status, room_id, check_in_date")
      .eq("id", booking_id)
      .single();

    if (bError || !booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    if (["CANCELLED", "CHECKED_OUT"].includes(booking.status)) {
      return NextResponse.json({ error: `Cannot check in. Booking is already ${booking.status}` }, { status: 400 });
    }

    if (booking.status !== "CONFIRMED" && booking.status !== "PENDING") {
      return NextResponse.json({ error: `Cannot check in booking with status ${booking.status}` }, { status: 400 });
    }

    // Block early check-in using YYYY-MM-DD comparison to avoid timezone drift
    const todayStr = getTodayDateString();
    const checkInStr = String(booking.check_in_date || "").slice(0, 10);
    if (checkInStr && todayStr < checkInStr) {
      return NextResponse.json(
        { error: `Không thể Check-in sớm. Đơn đặt phòng này bắt đầu từ ngày ${checkInStr}.` },
        { status: 400 }
      );
    }

    // Upsert guest by normalized id_card_number
    const guestPayload: Record<string, string | null> = {
      full_name: String(guest.full_name).trim(),
      id_card_type: idCardType,
      nationality: guest.nationality ? String(guest.nationality).trim() : null,
      address: guest.address ? String(guest.address).trim() : null,
    };
    if (guest.phone !== undefined) {
      guestPayload.phone = String(guest.phone || "").trim() || null;
    }
    if (guest.email !== undefined) {
      guestPayload.email = String(guest.email || "").trim() || null;
    }

    const { data: existingGuest, error: findError } = await supabaseServer
      .from("guests")
      .select("id")
      .eq("id_card_number", normalizedIdNumber)
      .maybeSingle();

    if (findError) throw findError;

    let guestId: string;

    if (existingGuest) {
      guestId = existingGuest.id;
      const { error: updateError } = await supabaseServer
        .from("guests")
        .update(guestPayload)
        .eq("id", guestId);
      if (updateError) throw updateError;
    } else {
      const { data: newGuest, error: insertError } = await supabaseServer
        .from("guests")
        .insert({
          ...guestPayload,
          id_card_number: normalizedIdNumber,
        })
        .select("id")
        .single();
      if (insertError) throw insertError;
      if (!newGuest) throw new Error("Failed to insert new guest");
      guestId = newGuest.id;
    }

    // Update booking status
    const nowIso = new Date().toISOString();
    const { error: ubError } = await supabaseServer
      .from("bookings")
      .update({
        status: "CHECKED_IN",
        guest_id: guestId,
        updated_at: nowIso,
      })
      .eq("id", booking_id);

    if (ubError) throw ubError;

    // Update room status with status_updated_at fallback
    let { error: urError } = await supabaseServer
      .from("rooms")
      .update({
        status: "IN_USE",
        updated_at: nowIso,
        status_updated_at: nowIso,
      })
      .eq("id", booking.room_id);

    if (urError && urError.message && urError.message.includes("status_updated_at")) {
      const fallback = await supabaseServer
        .from("rooms")
        .update({
          status: "IN_USE",
          updated_at: nowIso,
        })
        .eq("id", booking.room_id);
      urError = fallback.error;
    }

    if (urError) throw urError;

    // Create audit log
    await supabaseServer.from("audit_logs").insert({
      user_id: user.sub,
      action: "CHECK_IN",
      entity_type: "BOOKING",
      entity_id: booking_id,
      details: { guest_id: guestId, room_id: booking.room_id },
    });

    return NextResponse.json({ message: "Check-in completed successfully" });
  } catch (error) {
    console.error("Checkin API error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
