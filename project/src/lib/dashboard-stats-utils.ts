export const USD_TO_VND_RATE = 26320;

export interface DashboardUserRow {
  role?: string | null;
  created_at?: string | null;
  is_active?: boolean | null;
}

export interface DashboardBookingRow {
  id?: string | null;
  status?: string | null;
  total_amount?: number | string | null;
  created_at?: string | null;
  room?: {
    room_type?: {
      name?: string | null;
    } | null;
  } | null;
}

export interface DashboardPaymentRow {
  booking_id?: string | null;
  amount?: number | string | null;
  status?: string | null;
  method?: string | null;
  created_at?: string | null;
}

export interface DashboardFeedbackRow {
  id?: string;
  rating?: number | string | null;
  comment?: string | null;
  listing_title?: string | null;
  created_at?: string | null;
}

export interface DashboardRoomRow {
  status?: string | null;
}

export interface DashboardRoomTypeRow {
  name?: string | null;
}

export interface BuildDashboardInput {
  users: DashboardUserRow[];
  bookings: DashboardBookingRow[];
  payments: DashboardPaymentRow[];
  feedbacks: DashboardFeedbackRow[];
  rooms: DashboardRoomRow[];
  roomTypes: DashboardRoomTypeRow[];
  totalUsersCount?: number | null;
  activeBookingsCount?: number | null;
}

export function normalizePaymentAmountVnd(
  rawAmount: number | string | null | undefined
): number {
  const num = Number(rawAmount ?? 0);
  if (!Number.isFinite(num) || num <= 0) {
    return 0;
  }
  return num < 10000 ? Math.round(num * USD_TO_VND_RATE) : Math.round(num);
}

function toYearMonthKey(dateInput?: string | null): string | null {
  if (!dateInput) return null;
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

export function buildDashboardAnalytics(
  input: BuildDashboardInput,
  monthsWindow: number = 6,
  now: Date = new Date()
) {
  const safeWindow = monthsWindow === 12 ? 12 : 6;
  const users = input.users || [];
  const bookings = input.bookings || [];
  const payments = input.payments || [];
  const feedbacks = input.feedbacks || [];
  const rooms = input.rooms || [];
  const roomTypes = input.roomTypes || [];

  const currentYearMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  // Build ordered month buckets ending at `now`
  const monthBuckets: { yearMonth: string; label: string }[] = [];
  for (let i = safeWindow - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yearMonth = `${yyyy}-${mm}`;
    const label = safeWindow === 12 ? `T${mm}/${String(yyyy).slice(-2)}` : `T${mm}`;
    monthBuckets.push({ yearMonth, label });
  }

  // Monthly signups
  const signupsByMonth: Record<string, number> = {};
  const roleCounts: Record<string, number> = {};
  let newUsersThisMonth = 0;

  users.forEach((u) => {
    const roleName = u.role || "CUSTOMER";
    roleCounts[roleName] = (roleCounts[roleName] || 0) + 1;

    const ym = toYearMonthKey(u.created_at);
    if (ym) {
      signupsByMonth[ym] = (signupsByMonth[ym] || 0) + 1;
      if (ym === currentYearMonth) {
        newUsersThisMonth++;
      }
    }
  });

  const totalUsers =
    typeof input.totalUsersCount === "number" ? input.totalUsersCount : users.length;

  const totalRoleUsers = Object.values(roleCounts).reduce((sum, v) => sum + v, 0);
  const roleDistribution = Object.entries(roleCounts)
    .map(([name, value]) => ({
      name,
      value,
      percentage: totalRoleUsers > 0 ? Math.round((value / totalRoleUsers) * 100) : 0,
    }))
    .sort((a, b) => b.value - a.value);

  // Bookings by month, status, and room type
  const bookingsByMonth: Record<string, number> = {};
  const bookingStatusCounts: Record<string, number> = {};
  const roomTypeCounts: Record<string, number> = {};
  const roomTypeRevenue: Record<string, number> = {};

  roomTypes.forEach((rt) => {
    if (rt.name) {
      roomTypeCounts[rt.name] = 0;
      roomTypeRevenue[rt.name] = 0;
    }
  });

  const bookingRoomTypeById = new Map<string, string>();
  let bookingsThisMonth = 0;
  let computedActiveBookings = 0;
  let categorizedBookings = 0;

  bookings.forEach((b) => {
    const status = (b.status || "PENDING").toUpperCase();
    bookingStatusCounts[status] = (bookingStatusCounts[status] || 0) + 1;
    if (status === "CONFIRMED" || status === "CHECKED_IN") {
      computedActiveBookings++;
    }

    const ym = toYearMonthKey(b.created_at);
    if (ym) {
      bookingsByMonth[ym] = (bookingsByMonth[ym] || 0) + 1;
      if (ym === currentYearMonth) {
        bookingsThisMonth++;
      }
    }

    const typeName = b.room?.room_type?.name;
    if (typeName) {
      roomTypeCounts[typeName] = (roomTypeCounts[typeName] || 0) + 1;
      if (b.id) {
        bookingRoomTypeById.set(b.id, typeName);
      }
      categorizedBookings++;
    }
  });

  const activeBookings =
    typeof input.activeBookingsCount === "number"
      ? input.activeBookingsCount
      : computedActiveBookings;

  const totalBookings = bookings.length;
  const bookingStatusOrder = ["CHECKED_OUT", "CONFIRMED", "CHECKED_IN", "PENDING", "CANCELLED"];
  const bookingStatusDistribution = Object.entries(bookingStatusCounts)
    .map(([status, count]) => ({
      status,
      count,
      percentage: totalBookings > 0 ? Math.round((count / totalBookings) * 100) : 0,
    }))
    .sort((a, b) => {
      const idxA = bookingStatusOrder.indexOf(a.status);
      const idxB = bookingStatusOrder.indexOf(b.status);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return b.count - a.count;
    });

  // Payments by month, method, and status
  const revenueByMonth: Record<string, number> = {};
  const completedPaymentsByMonth: Record<string, number> = {};
  const paymentMethodMap: Record<string, { count: number; completedCount: number; amount: number }> =
    {};
  const paymentStatusSummary = { completed: 0, pending: 0, refunded: 0 };

  let totalRevenue = 0;
  let revenueThisMonth = 0;

  payments.forEach((p) => {
    const status = (p.status || "PENDING").toUpperCase();
    const method = (p.method || "TRANSFER").toUpperCase();
    const amountVnd = normalizePaymentAmountVnd(p.amount);

    if (!paymentMethodMap[method]) {
      paymentMethodMap[method] = { count: 0, completedCount: 0, amount: 0 };
    }
    paymentMethodMap[method].count += 1;

    if (status === "COMPLETED") {
      paymentStatusSummary.completed += 1;
      paymentMethodMap[method].completedCount += 1;
      paymentMethodMap[method].amount += amountVnd;
      totalRevenue += amountVnd;

      if (p.booking_id) {
        const typeName = bookingRoomTypeById.get(p.booking_id);
        if (typeName) {
          roomTypeRevenue[typeName] =
            (roomTypeRevenue[typeName] || 0) + amountVnd;
        }
      }

      const ym = toYearMonthKey(p.created_at);
      if (ym) {
        revenueByMonth[ym] = (revenueByMonth[ym] || 0) + amountVnd;
        completedPaymentsByMonth[ym] = (completedPaymentsByMonth[ym] || 0) + 1;
        if (ym === currentYearMonth) {
          revenueThisMonth += amountVnd;
        }
      }
    } else if (status === "REFUNDED") {
      paymentStatusSummary.refunded += 1;
    } else {
      paymentStatusSummary.pending += 1;
    }
  });

  const totalPaymentsCount = payments.length;
  const preferredRooms = Object.entries(roomTypeCounts)
    .map(([name, count]) => {
      const percentage =
        categorizedBookings > 0 ? Math.round((count / categorizedBookings) * 100) : 0;
      return {
        name,
        count,
        percentage,
        value: `${percentage}%`,
        revenue: roomTypeRevenue[name] || 0,
      };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const paymentMethodDistribution = Object.entries(paymentMethodMap)
    .map(([method, info]) => ({
      method,
      count: info.count,
      completedCount: info.completedCount,
      amount: info.amount,
      percentage: totalPaymentsCount > 0 ? Math.round((info.count / totalPaymentsCount) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Room operational statuses
  const roomStatusCounts: Record<string, number> = {};
  rooms.forEach((r) => {
    const st = (r.status || "AVAILABLE").toUpperCase();
    roomStatusCounts[st] = (roomStatusCounts[st] || 0) + 1;
  });
  const totalRooms = rooms.length;
  const availableRooms = roomStatusCounts["AVAILABLE"] || 0;
  const occupancyRate =
    totalRooms > 0 ? Math.round(((totalRooms - availableRooms) / totalRooms) * 100) : 0;

  const roomStatusDistribution = Object.entries(roomStatusCounts)
    .map(([status, count]) => ({
      status,
      count,
      percentage: totalRooms > 0 ? Math.round((count / totalRooms) * 100) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Real satisfaction analytics from feedbacks
  const ratingCounts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let ratingSum = 0;
  let validRatings = 0;

  feedbacks.forEach((f) => {
    const r = Math.round(Number(f.rating ?? 0));
    if (r >= 1 && r <= 5) {
      ratingCounts[r] = (ratingCounts[r] || 0) + 1;
      ratingSum += r;
      validRatings += 1;
    }
  });

  const averageRating =
    validRatings > 0 ? Number((ratingSum / validRatings).toFixed(1)) : 0;

  const ratingBreakdown = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: ratingCounts[stars] || 0,
    percentage: validRatings > 0 ? Math.round(((ratingCounts[stars] || 0) / validRatings) * 100) : 0,
  }));

  const recentFeedbacks = [...feedbacks]
    .sort((a, b) => {
      const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
      const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 4)
    .map((f) => ({
      id: f.id || `${f.listing_title}-${f.created_at}`,
      rating: Number(f.rating ?? 0),
      comment: f.comment || "",
      listing_title: f.listing_title || "Fis Hotel",
      created_at: f.created_at || "",
    }));

  // Timeline arrays
  const monthlyTimeline = monthBuckets.map(({ yearMonth, label }) => {
    const revenue = revenueByMonth[yearMonth] || 0;
    const completedPayments = completedPaymentsByMonth[yearMonth] || 0;
    const monthBookings = bookingsByMonth[yearMonth] || 0;
    const signups = signupsByMonth[yearMonth] || 0;
    return {
      month: label,
      yearMonth,
      revenue,
      bookings: monthBookings,
      signups,
      completedPayments,
      avgOrderValue: completedPayments > 0 ? Math.round(revenue / completedPayments) : 0,
    };
  });

  const monthlySignups = monthlyTimeline.map((item) => ({
    month: item.month,
    yearMonth: item.yearMonth,
    count: item.signups,
    bookings: item.bookings,
  }));

  const monthlyRevenue = monthlyTimeline.map((item) => ({
    month: item.month,
    yearMonth: item.yearMonth,
    revenue: item.revenue,
    bookings: item.bookings,
  }));

  return {
    stats: {
      totalUsers,
      totalRevenue,
      activeBookings,
      totalBookings,
      completedPaymentsCount: paymentStatusSummary.completed,
      newUsersThisMonth,
      bookingsThisMonth,
      revenueThisMonth,
      averageRating,
      totalReviews: validRatings,
      totalRooms,
      availableRooms,
      occupancyRate,
    },
    monthlyTimeline,
    monthlySignups,
    monthlyRevenue,
    roleDistribution,
    preferredRooms,
    bookingStatusDistribution,
    paymentMethodDistribution,
    paymentStatusSummary,
    roomStatusDistribution,
    satisfaction: {
      averageRating,
      totalReviews: validRatings,
      ratingBreakdown,
      recentFeedbacks,
    },
  };
}
