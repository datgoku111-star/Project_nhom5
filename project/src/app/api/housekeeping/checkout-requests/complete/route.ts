import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";
import { stripEmptyParentheses } from "@/lib/technical-issue";

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "HOUSEKEEPING", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { bookingId, roomId, hasDamage, damageDescription, estimatedCharge } = await req.json();

    if (!bookingId) {
      return NextResponse.json({ error: "Missing bookingId" }, { status: 400 });
    }

    if (hasDamage) {
      // 1. Create room_incident using valid incident workflow status & fields
      const incidentCode = `INC-${Date.now().toString(36).toUpperCase()}`;
      const { error: incidentError } = await supabaseServer.from("room_incidents").insert({
        incident_code: incidentCode,
        room_id: roomId,
        booking_id: bookingId,
        reported_by_user_id: user.sub,
        incident_type: "DAMAGE",
        severity: "HIGH",
        description: stripEmptyParentheses(String(damageDescription || "")),
        status: "REPORTED",
        is_chargeable: true,
        estimated_charge: estimatedCharge || 0,
        assigned_to_user_id: user.sub,
      });
      
      if (incidentError) throw incidentError;
    }

    // 2. Update booking checkout_step
    const { error: updateError } = await supabaseServer
      .from("bookings")
      .update({
        checkout_step: "INSPECTED",
        checkout_message: "Room inspection has been completed successfully.",
      })
      .eq("id", bookingId);

    if (updateError) throw updateError;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("POST /api/housekeeping/checkout-requests/complete error:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
