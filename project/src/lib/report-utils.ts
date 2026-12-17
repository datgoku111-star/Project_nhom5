export const PAYMENT_METHODS = ["CASH", "CARD", "TRANSFER", "MOMO", "VNPAY"] as const;

export type RevenuePayment = {
  amount: number | string;
  method: string;
  created_at: string;
};

export type RevenuePoint = {
  date: string;
  total: number;
} & Record<(typeof PAYMENT_METHODS)[number], number>;

export type OccupancyBooking = {
  room_id: string;
  check_in_date: string;
  check_out_date: string;
};

export type OccupancyPoint = {
  date: string;
  occupied_rooms: number;
  occupancy_rate: number;
};

export type ServiceOrderItem = {
  service_id: string;
  quantity: number | string;
  service:
    | { name: string; category: string }
    | Array<{ name: string; category: string }>
    | null;
};

export type TopService = {
  service_id: string;
  name: string;
  category: string;
  quantity: number;
};

function parseDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10) === value ? date : null;
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolveReportDateRange(
  requestedStart: string | null,
  requestedEnd: string | null,
  now = new Date()
): { startDate: string; endDate: string } | null {
  const today = formatDate(now);
  const endDate = requestedEnd || today;
  const end = parseDate(endDate);
  if (!end) return null;

  const defaultStart = new Date(end);
  defaultStart.setUTCDate(defaultStart.getUTCDate() - 29);
  const startDate = requestedStart || formatDate(defaultStart);
  const start = parseDate(startDate);
  if (!start || start > end) return null;

  return { startDate, endDate };
}

export function buildRevenueTrend(
  payments: RevenuePayment[],
  startDate: string,
  endDate: string
): { period: "day" | "month"; data: RevenuePoint[] } {
  const start = parseDate(startDate)!;
  const end = parseDate(endDate)!;
  const days = Math.floor((end.getTime() - start.getTime()) / 86400000) + 1;
  const period = days > 90 ? "month" : "day";
  const points = new Map<string, RevenuePoint>();

  const cursor = new Date(start);
  if (period === "day") {
    while (cursor <= end) {
      const date = formatDate(cursor);
      points.set(date, { date, total: 0, CASH: 0, CARD: 0, TRANSFER: 0, MOMO: 0, VNPAY: 0 });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  } else {
    cursor.setUTCDate(1);
    while (cursor <= end) {
      const date = formatDate(cursor).slice(0, 7);
      points.set(date, { date, total: 0, CASH: 0, CARD: 0, TRANSFER: 0, MOMO: 0, VNPAY: 0 });
      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
  }

  for (const payment of payments) {
    const date = payment.created_at.slice(0, period === "day" ? 10 : 7);
    const point = points.get(date);
    if (!point) continue;

    const amount = Number(payment.amount) || 0;
    point.total += amount;
    if (PAYMENT_METHODS.includes(payment.method as (typeof PAYMENT_METHODS)[number])) {
      point[payment.method as (typeof PAYMENT_METHODS)[number]] += amount;
    }
  }

  return { period, data: Array.from(points.values()) };
}

export function buildOccupancyTrend(
  bookings: OccupancyBooking[],
  totalRooms: number,
  startDate: string,
  endDate: string
): OccupancyPoint[] {
  const start = parseDate(startDate)!;
  const end = parseDate(endDate)!;
  const points: OccupancyPoint[] = [];

  for (const date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
    const day = formatDate(date);
    const occupiedRooms = new Set(
      bookings
        .filter((booking) => booking.check_in_date <= day && booking.check_out_date > day)
        .map((booking) => booking.room_id)
    ).size;

    points.push({
      date: day,
      occupied_rooms: occupiedRooms,
      occupancy_rate: totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0,
    });
  }

  return points;
}

export function aggregateTopServices(items: ServiceOrderItem[], limit = 10): TopService[] {
  const services = new Map<string, TopService>();

  for (const item of items) {
    const service = Array.isArray(item.service) ? item.service[0] : item.service;
    if (!service) continue;

    const existing = services.get(item.service_id);
    if (existing) {
      existing.quantity += Number(item.quantity) || 0;
    } else {
      services.set(item.service_id, {
        service_id: item.service_id,
        name: service.name,
        category: service.category,
        quantity: Number(item.quantity) || 0,
      });
    }
  }

  return Array.from(services.values())
    .sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name))
    .slice(0, limit);
}
