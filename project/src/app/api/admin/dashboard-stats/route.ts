import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { buildDashboardAnalytics } from "@/lib/dashboard-stats-utils";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    let monthsWindow = 6;
    if (request.url) {
      const { searchParams } = new URL(request.url);
      const requested = Number(searchParams.get("months"));
      if (requested === 12) {
        monthsWindow = 12;
      }
    }

    const [
      usersCountRes,
      activeBookingsCountRes,
      usersRes,
      bookingsRes,
      paymentsRes,
      feedbacksRes,
      roomsRes,
      roomTypesRes,
    ] = await Promise.all([
      supabaseServer.from("users").select("*", { count: "exact", head: true }),
      supabaseServer
        .from("bookings")
        .select("*", { count: "exact", head: true })
        .in("status", ["CONFIRMED", "CHECKED_IN"]),
      supabaseServer.from("users").select("role, created_at, is_active"),
      supabaseServer.from("bookings").select(`
        id,
        status,
        total_amount,
        created_at,
        room:rooms (
          room_type:room_types (
            name
          )
        )
      `),
      supabaseServer
        .from("payments")
        .select("booking_id, amount, status, method, created_at"),
      supabaseServer
        .from("feedbacks")
        .select("id, rating, comment, listing_title, created_at")
        .order("created_at", { ascending: false }),
      supabaseServer.from("rooms").select("status"),
      supabaseServer.from("room_types").select("name"),
    ]);

    const payload = buildDashboardAnalytics(
      {
        users: (usersRes.data || []) as any[],
        bookings: (bookingsRes.data || []) as any[],
        payments: (paymentsRes.data || []) as any[],
        feedbacks: (feedbacksRes.data || []) as any[],
        rooms: (roomsRes.data || []) as any[],
        roomTypes: (roomTypesRes.data || []) as any[],
        totalUsersCount: usersCountRes.count,
        activeBookingsCount: activeBookingsCountRes.count,
      },
      monthsWindow
    );

    return NextResponse.json(payload);
  } catch (error) {
    console.error("Dashboard stats api error:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
