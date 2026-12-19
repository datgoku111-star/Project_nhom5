import { NextResponse } from "next/server";
import { getDashboardStats } from "@/lib/db/reports";
import { getTodaysArrivals, getTodaysDepartures } from "@/lib/db/bookings";
import { getAllRooms } from "@/lib/db/rooms";
import { getCurrentUser } from "@/lib/auth-server";
import { supabaseServer } from "@/lib/supabase";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const [stats, arrivals, departures, allRooms] = await Promise.all([
      getDashboardStats(),
      getTodaysArrivals(),
      getTodaysDepartures(),
      getAllRooms(),
    ]);

    const { data: checkoutRequests } = await supabaseServer
      .from("bookings")
      .select("*, room:rooms(*, room_type:room_types(*)), guest:guests(*), user:users(id, email, full_name, phone, role)")
      .eq("status", "CHECKED_IN")
      .not("checkout_step", "in", '("NONE")')
      .order("checkout_requested_at", { ascending: false });

    const { count: openIncidentsCount } = await supabaseServer
      .from("room_incidents")
      .select("id", { count: "exact", head: true })
      .in("status", [
        "REPORTED",
        "UNDER_REVIEW",
        "CUSTOMER_NOTIFIED",
        "APPROVED_CHARGE",
        "ADDED_TO_INVOICE",
      ]);

    const roomsSummary = {
      AVAILABLE: allRooms.filter((r) => r.status === "AVAILABLE").length,
      IN_USE: allRooms.filter((r) => r.status === "IN_USE").length,
      DIRTY: allRooms.filter((r) => r.status === "DIRTY").length,
      CLEANING: allRooms.filter((r) => r.status === "CLEANING").length,
      MAINTENANCE: allRooms.filter((r) => r.status === "MAINTENANCE").length,
      total: allRooms.length,
    };

    return NextResponse.json({
      stats,
      arrivals,
      departures,
      roomsSummary,
      checkoutRequests: checkoutRequests || [],
      openIncidentsCount: openIncidentsCount || 0,
    });
  } catch (error) {
    console.error("GET /api/receptionist/dashboard error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
