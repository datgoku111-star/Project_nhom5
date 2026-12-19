import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase";
import { getCurrentUser } from "@/lib/auth-server";
import { sanitizePostgrestSearchTerm } from "@/lib/checkin-utils";
import { isValidUuid } from "@/lib/admin-payments";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const rawQuery = (searchParams.get("query") || searchParams.get("q") || "").trim();
    const safeQuery = sanitizePostgrestSearchTerm(rawQuery);
    const statusParam = (searchParams.get("status") || "").trim();
    const statuses = statusParam
      ? statusParam
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      : [];

    let dbQuery = supabaseServer
      .from("bookings")
      .select(
        "*, room:rooms(*, room_type:room_types(*)), user:users(id, email, full_name, phone, role), guest:guests(*)"
      )
      .order("created_at", { ascending: false })
      .limit(200);

    if (user.role === "CUSTOMER") {
      dbQuery = dbQuery.eq("user_id", user.sub);
    } else if (!["ADMIN", "RECEPTIONIST"].includes(user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    if (statuses.length === 1) {
      dbQuery = dbQuery.eq("status", statuses[0]);
    } else if (statuses.length > 1) {
      dbQuery = dbQuery.in("status", statuses);
    }

    // Perform database-side lookup across related tables when searching so older bookings are not missed
    if (safeQuery) {
      const pattern = `%${safeQuery}%`;
      const [usersRes, guestsRes, roomsRes] = await Promise.all([
        supabaseServer
          .from("users")
          .select("id")
          .or(
            `full_name.ilike.${pattern},email.ilike.${pattern},phone.ilike.${pattern}`
          )
          .limit(50),
        supabaseServer
          .from("guests")
          .select("id")
          .or(
            `full_name.ilike.${pattern},id_card_number.ilike.${pattern},phone.ilike.${pattern}`
          )
          .limit(50),
        supabaseServer
          .from("rooms")
          .select("id")
          .ilike("room_number", pattern)
          .limit(50),
      ]);

      const orFilters: string[] = [`special_requests.ilike.${pattern}`];
      if (isValidUuid(rawQuery)) {
        orFilters.push(`id.eq.${rawQuery}`);
      }
      const userIds = (usersRes.data || []).map((u) => u.id).filter(Boolean);
      const guestIds = (guestsRes.data || []).map((g) => g.id).filter(Boolean);
      const roomIds = (roomsRes.data || []).map((r) => r.id).filter(Boolean);

      if (userIds.length > 0) {
        orFilters.push(`user_id.in.(${userIds.join(",")})`);
      }
      if (guestIds.length > 0) {
        orFilters.push(`guest_id.in.(${guestIds.join(",")})`);
      }
      if (roomIds.length > 0) {
        orFilters.push(`room_id.in.(${roomIds.join(",")})`);
      }

      dbQuery = dbQuery.or(orFilters.join(","));
    }

    const { data: bookings, error } = await dbQuery;
    if (error) {
      console.error("Database error in booking search:", error);
      throw error;
    }

    return NextResponse.json(bookings || []);
  } catch (error) {
    console.error("GET /api/bookings/search error:", error);
    return NextResponse.json(
      { error: "Failed to search bookings" },
      { status: 500 }
    );
  }
}
