import { supabaseServer } from "@/lib/supabase";
import { normalizeAmountToVnd } from "@/lib/booking-meta";
import type { DashboardStats } from "@/types/hotel";
import { aggregateTopServices } from "@/lib/report-utils";

export async function getRevenueByPeriod(startDate: string, endDate: string) {
  const { data, error } = await supabaseServer
    .from("payments")
    .select("amount, method, created_at")
    .eq("status", "COMPLETED")
    .gte("created_at", `${startDate}T00:00:00.000Z`)
    .lte("created_at", `${endDate}T23:59:59.999Z`)
    .order("created_at");
  if (error) throw error;
  return data || [];
}

export async function getOccupancyData(startDate: string, endDate: string) {
  const [roomsResult, bookingsResult] = await Promise.all([
    supabaseServer.from("rooms").select("id"),
    supabaseServer
      .from("bookings")
      .select("room_id, check_in_date, check_out_date")
      .in("status", ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"])
      .lte("check_in_date", endDate)
      .gt("check_out_date", startDate),
  ]);

  if (roomsResult.error) throw roomsResult.error;
  if (bookingsResult.error) throw bookingsResult.error;
  return {
    totalRooms: roomsResult.data?.length || 0,
    bookings: bookingsResult.data || [],
  };
}

export async function getOccupancyRate() {
  const { data: rooms } = await supabaseServer
    .from("rooms")
    .select("status");

  if (!rooms || rooms.length === 0) return 0;
  const occupied = rooms.filter((r) => r.status === "IN_USE").length;
  return Math.round((occupied / rooms.length) * 100);
}

export async function getTopServices(startDate?: string, endDate?: string, limit = 10) {
  let query = supabaseServer
    .from("service_order_items")
    .select("service_id, quantity, service:services(name, category), service_order:service_orders!inner(created_at)");
  if (startDate && endDate) {
    query = query
      .gte("service_order.created_at", `${startDate}T00:00:00.000Z`)
      .lte("service_order.created_at", `${endDate}T23:59:59.999Z`);
  }
  const { data, error } = await query;
  if (error) throw error;
  return aggregateTopServices(data || [], limit);
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const today = new Date().toISOString().split("T")[0];

  const [roomsRes, arrivalsRes, departuresRes, ordersRes, paymentsRes] =
    await Promise.all([
      supabaseServer.from("rooms").select("status"),
      supabaseServer
        .from("bookings")
        .select("id")
        .eq("check_in_date", today)
        .in("status", ["CONFIRMED"]),
      supabaseServer
        .from("bookings")
        .select("id")
        .eq("check_out_date", today)
        .in("status", ["CHECKED_IN"]),
      supabaseServer
        .from("service_orders")
        .select("id")
        .eq("status", "PENDING"),
      supabaseServer
        .from("payments")
        .select("amount, transaction_ref")
        .eq("status", "COMPLETED")
        .gte("created_at", `${today}T00:00:00.000Z`)
        .lte("created_at", `${today}T23:59:59.999Z`),
    ]);

  const rooms = roomsRes.data || [];
  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.status === "IN_USE").length;
  const availableRooms = rooms.filter((r) => r.status === "AVAILABLE").length;
  const revenueToday = (paymentsRes.data || []).reduce(
    (sum, p) => sum + normalizeAmountToVnd(p.amount, p.transaction_ref),
    0
  );

  return {
    total_rooms: totalRooms,
    occupied_rooms: occupiedRooms,
    available_rooms: availableRooms,
    todays_arrivals: (arrivalsRes.data || []).length,
    todays_departures: (departuresRes.data || []).length,
    pending_orders: (ordersRes.data || []).length,
    revenue_today: revenueToday,
    occupancy_rate:
      totalRooms > 0
        ? Math.round(((totalRooms - availableRooms) / totalRooms) * 100)
        : 0,
  };
}
