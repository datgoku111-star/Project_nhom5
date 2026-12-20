/**
 * chat-tools.ts — Server-only Gemini function declarations and tool executors.
 * Never import from client components.
 */

import { Type, type FunctionDeclaration } from "@google/genai";
import { supabaseServer } from "@/lib/supabase";
import { getAvailableRooms } from "@/lib/db/rooms";
import {
  normalizeAmountToVnd,
  normalizeUnitPriceToVnd,
  parseBookingMeta,
} from "@/lib/booking-meta";
import { EXCHANGE_RATE, type CurrencyType } from "@/lib/currency";
import type { JwtPayload } from "@/lib/auth";
import type { ChatAction, ChatLocale } from "@/lib/chat-types";
import carsListing from "@/data/jsons/__carsListing.json";

export interface ToolExecutionContext {
  user: JwtPayload | null;
  locale: ChatLocale;
  currency: CurrencyType;
  collectAction: (action: ChatAction) => void;
  onTriggerForm: () => void;
}

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Returns YYYY-MM-DD in Asia/Ho_Chi_Minh timezone. */
export function getVietnamTodayDateString(now = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now);
}

/** Returns readable current date/time string in Asia/Ho_Chi_Minh timezone. */
export function getVietnamNowLabel(now = new Date()): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function calculateNights(checkIn: string, checkOut: string): number {
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  const start = Date.UTC(y1, m1 - 1, d1);
  const end = Date.UTC(y2, m2 - 1, d2);
  return Math.round((end - start) / 86_400_000);
}

function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_ONLY_REGEX.test(dateStr)) return false;
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function formatMoneyForDisplay(
  amountVnd: number,
  currency: CurrencyType
): string {
  const safeVnd = Math.max(0, Math.round(amountVnd));
  if (currency === "USD") {
    const usd = safeVnd / EXCHANGE_RATE;
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(usd);
  }
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safeVnd);
}

function formatShortDateRange(checkIn: string, checkOut: string): string {
  const [, m1, d1] = checkIn.split("-");
  const [, m2, d2] = checkOut.split("-");
  return `${d1}/${m1} → ${d2}/${m2}`;
}

export const CHAT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "check_room_availability",
    description:
      "Check real-time room availability and nightly rates at Fis Hotel for a specific check-in/check-out date range and guest count. Always call this tool before stating whether rooms are available or quoting availability.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        checkIn: {
          type: Type.STRING,
          description: "Check-in date in YYYY-MM-DD format (Asia/Ho_Chi_Minh).",
        },
        checkOut: {
          type: Type.STRING,
          description: "Check-out date in YYYY-MM-DD format (must be after checkIn).",
        },
        guests: {
          type: Type.INTEGER,
          description: "Number of guests (defaults to 2 if unspecified).",
        },
        roomType: {
          type: Type.STRING,
          description:
            "Optional room category or name keyword (e.g., Standard, Deluxe, Suite, Family, Cedars, Bell).",
        },
        maxPriceVnd: {
          type: Type.NUMBER,
          description: "Optional maximum nightly price in VND.",
        },
      },
      required: ["checkIn", "checkOut"],
    },
  },
  {
    name: "get_my_bookings",
    description:
      "Retrieve the currently authenticated guest's own bookings and payment statuses. Never accepts userId or bookingId as proof of identity; authentication is enforced on the server.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: {
          type: Type.STRING,
          description:
            "Optional booking status filter: PENDING, CONFIRMED, CHECKED_IN, CHECKED_OUT, or CANCELLED.",
        },
      },
    },
  },
  {
    name: "get_site_info_and_policies",
    description:
      "Return verified Fis Hotel facts from the codebase and database: check-in/out times, Wi-Fi, amenities, cancellation policy, room catalog overview, experiences, car rentals, or services.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: {
          type: Type.STRING,
          description:
            "One of: all, policies, checkin_checkout, wifi, amenities, cancellation, rooms, experiences, cars, services.",
        },
      },
      required: ["topic"],
    },
  },
  {
    name: "get_booking_guide",
    description:
      "Return accurate step-by-step instructions matching the Fis Hotel website UI flow for booking rooms, experiences, car rentals, room services, or paying with PayOS VietQR.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        serviceType: {
          type: Type.STRING,
          description: "One of: room, experience, car, service, payment.",
        },
      },
      required: ["serviceType"],
    },
  },
  {
    name: "open_support_request",
    description:
      "Open the inline customer support contact form ONLY when the guest explicitly asks to speak with a human/staff member, manager, or hotline, or requests manual staff intervention (group quotes, custom discounts, complaints, or manual booking cancellation/modification).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        reason: {
          type: Type.STRING,
          description: "Short summary of why the guest wants human staff assistance.",
        },
      },
    },
  },
];

interface GroupedRoomOption {
  key: string;
  listingId: string | null;
  roomName: string;
  roomTypeName: string;
  address: string;
  imageUrl: string;
  beds: number;
  maxGuests: number;
  availableCount: number;
  nightlyVnd: number;
  nightlyUsd: number;
  amenities: string[];
  bookingUrl: string;
}

function buildStayDetailHref(params: {
  listingId: string | null;
  title: string;
  nightlyUsd: number;
  category: string;
  address: string;
  imageUrl: string;
  beds: number;
  checkIn: string;
  checkOut: string;
  guests: number;
}): string {
  const qs = new URLSearchParams();
  if (params.listingId) qs.set("id", params.listingId);
  qs.set("title", params.title);
  qs.set("price", String(Number(params.nightlyUsd.toFixed(2))));
  qs.set("category", params.category);
  qs.set("address", params.address);
  if (params.imageUrl) qs.set("img", params.imageUrl);
  qs.set("beds", String(Math.max(1, params.beds)));
  qs.set("checkIn", params.checkIn);
  qs.set("checkOut", params.checkOut);
  qs.set("adults", String(Math.max(1, params.guests)));
  qs.set("children", "0");
  qs.set("infants", "0");
  return `/listing-stay-detail?${qs.toString()}`;
}

async function queryGroupedAvailableRooms(args: {
  checkIn: string;
  checkOut: string;
  guests: number;
  roomType?: string;
  maxPriceVnd?: number;
  currentUserId?: string;
}): Promise<GroupedRoomOption[]> {
  const [availableRooms, hotelRoomsRes] = await Promise.all([
    getAvailableRooms(args.checkIn, args.checkOut, undefined, args.currentUserId),
    supabaseServer
      .from("hotel_rooms")
      .select("id, title, location, price_per_night, image_url, beds, guests"),
  ]);

  const hotelRoomMap = new Map<string, any>();
  for (const hr of hotelRoomsRes.data || []) {
    if (hr?.id) hotelRoomMap.set(hr.id, hr);
  }

  const keyword = (args.roomType || "").trim().toLowerCase();
  const grouped = new Map<string, GroupedRoomOption>();

  for (const room of availableRooms || []) {
    const rt = room.room_type as any;
    const hr = room.hotel_room_id ? hotelRoomMap.get(room.hotel_room_id) : null;
    const roomTypeName = String(rt?.name || "Standard");
    const roomName = String(hr?.title || roomTypeName);
    const maxGuests = Number(hr?.guests || rt?.max_occupancy || 2);
    const beds = Number(hr?.beds || 1);
    const address = String(hr?.location || "Khách sạn Fis Hotel, Hà Nội, Việt Nam");
    const imageUrl = String(hr?.image_url || "");
    const rawPrice =
      rt?.base_price !== undefined && rt?.base_price !== null
        ? rt.base_price
        : hr?.price_per_night;
    const nightlyVnd = normalizeUnitPriceToVnd(rawPrice);
    const nightlyUsd = nightlyVnd > 0 ? Number((nightlyVnd / EXCHANGE_RATE).toFixed(2)) : 0;
    const amenities = Array.isArray(rt?.amenities) ? rt.amenities.slice(0, 6) : [];

    if (maxGuests < args.guests) continue;
    if (
      keyword &&
      !roomName.toLowerCase().includes(keyword) &&
      !roomTypeName.toLowerCase().includes(keyword)
    ) {
      continue;
    }
    if (
      typeof args.maxPriceVnd === "number" &&
      Number.isFinite(args.maxPriceVnd) &&
      args.maxPriceVnd > 0 &&
      nightlyVnd > args.maxPriceVnd
    ) {
      continue;
    }

    const key = hr?.id || rt?.id || roomName;
    const existing = grouped.get(key);
    if (existing) {
      existing.availableCount += 1;
      continue;
    }

    grouped.set(key, {
      key,
      listingId: hr?.id || null,
      roomName,
      roomTypeName,
      address,
      imageUrl,
      beds,
      maxGuests,
      availableCount: 1,
      nightlyVnd,
      nightlyUsd,
      amenities,
      bookingUrl: buildStayDetailHref({
        listingId: hr?.id || null,
        title: roomName,
        nightlyUsd,
        category: roomTypeName,
        address,
        imageUrl,
        beds,
        checkIn: args.checkIn,
        checkOut: args.checkOut,
        guests: args.guests,
      }),
    });
  }

  return Array.from(grouped.values()).sort((a, b) => a.nightlyVnd - b.nightlyVnd);
}

async function runCheckRoomAvailability(
  rawArgs: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<Record<string, unknown>> {
  const checkIn = typeof rawArgs.checkIn === "string" ? rawArgs.checkIn.trim() : "";
  const checkOut = typeof rawArgs.checkOut === "string" ? rawArgs.checkOut.trim() : "";
  const guestsRaw = Number(rawArgs.guests);
  const guests =
    Number.isFinite(guestsRaw) && guestsRaw >= 1
      ? Math.min(20, Math.floor(guestsRaw))
      : 2;
  const roomType =
    typeof rawArgs.roomType === "string" ? rawArgs.roomType.trim() : undefined;
  const maxPriceRaw = Number(rawArgs.maxPriceVnd);
  const maxPriceVnd =
    Number.isFinite(maxPriceRaw) && maxPriceRaw > 0 ? maxPriceRaw : undefined;

  const todayVn = getVietnamTodayDateString();

  if (!isValidCalendarDate(checkIn) || !isValidCalendarDate(checkOut)) {
    return {
      error: "INVALID_DATES",
      message:
        ctx.locale === "en"
          ? "Please provide valid check-in and check-out dates in YYYY-MM-DD format."
          : "Vui lòng cung cấp ngày nhận phòng và trả phòng hợp lệ (YYYY-MM-DD).",
      today: todayVn,
    };
  }

  if (checkIn < todayVn) {
    return {
      error: "PAST_DATE",
      message:
        ctx.locale === "en"
          ? `Check-in date cannot be in the past. Today in Vietnam is ${todayVn}.`
          : `Ngày nhận phòng không thể là ngày trong quá khứ. Hôm nay là ${todayVn}.`,
      today: todayVn,
    };
  }

  const nights = calculateNights(checkIn, checkOut);
  if (nights <= 0) {
    return {
      error: "INVALID_RANGE",
      message:
        ctx.locale === "en"
          ? "Check-out date must be at least 1 day after check-in date."
          : "Ngày trả phòng phải sau ngày nhận phòng ít nhất 1 ngày.",
    };
  }

  const options = await queryGroupedAvailableRooms({
    checkIn,
    checkOut,
    guests,
    roomType,
    maxPriceVnd,
    currentUserId: ctx.user?.sub,
  });

  if (options.length > 0) {
    const topOptions = options.slice(0, 4);
    const dateRange = formatShortDateRange(checkIn, checkOut);

    for (const option of topOptions) {
      const priceText = `${formatMoneyForDisplay(
        option.nightlyVnd,
        ctx.currency
      )}/${ctx.locale === "en" ? "night" : "đêm"}`;
      ctx.collectAction({
        label:
          ctx.locale === "en"
            ? `Book ${option.roomTypeName}`
            : `Đặt ${option.roomTypeName}`,
        href: option.bookingUrl,
        variant: "primary",
        meta: {
          roomName: option.roomName,
          priceText,
          dateRange,
          badge:
            ctx.locale === "en"
              ? `${option.availableCount} left`
              : `Còn ${option.availableCount} phòng`,
        },
      });
    }

    return {
      available: true,
      checkIn,
      checkOut,
      nights,
      guests,
      activeCurrency: ctx.currency,
      totalMatchingCategories: options.length,
      rooms: topOptions.map((opt) => ({
        roomName: opt.roomName,
        roomType: opt.roomTypeName,
        maxGuests: opt.maxGuests,
        availableCount: opt.availableCount,
        nightlyPriceVnd: opt.nightlyVnd,
        nightlyPriceFormatted: formatMoneyForDisplay(opt.nightlyVnd, ctx.currency),
        estimatedTotalFormatted: formatMoneyForDisplay(
          opt.nightlyVnd * nights,
          ctx.currency
        ),
        amenities: opt.amenities,
      })),
    };
  }

  // No matching rooms — probe nearest alternative start dates within the next 14 days
  const alternatives: Array<{ checkIn: string; checkOut: string; matchingTypes: number }> = [];
  for (let offset = 1; offset <= 14 && alternatives.length < 2; offset++) {
    const altIn = addDays(checkIn, offset);
    const altOut = addDays(altIn, nights);
    const altOptions = await queryGroupedAvailableRooms({
      checkIn: altIn,
      checkOut: altOut,
      guests,
      roomType,
      maxPriceVnd,
      currentUserId: ctx.user?.sub,
    });
    if (altOptions.length > 0) {
      alternatives.push({
        checkIn: altIn,
        checkOut: altOut,
        matchingTypes: altOptions.length,
      });
    }
  }

  ctx.collectAction({
    label: ctx.locale === "en" ? "Browse all rooms" : "Xem tất cả phòng",
    href: "/listing-stay-map",
    variant: "secondary",
  });

  return {
    available: false,
    checkIn,
    checkOut,
    nights,
    guests,
    filters: { roomType: roomType || null, maxPriceVnd: maxPriceVnd || null },
    closestAlternatives: alternatives,
    note:
      ctx.locale === "en"
        ? "No available rooms matched those exact dates/filters. Suggest closest alternatives or relaxing filters."
        : "Không có phòng trống phù hợp với ngày/bộ lọc vừa chọn. Hãy gợi ý ngày gần nhất hoặc nới lỏng bộ lọc.",
  };
}

const VALID_BOOKING_STATUSES = new Set([
  "PENDING",
  "CONFIRMED",
  "CHECKED_IN",
  "CHECKED_OUT",
  "CANCELLED",
]);

async function runGetMyBookings(
  rawArgs: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<Record<string, unknown>> {
  // Strict server-side authentication gate — never accept client/LLM userId
  if (!ctx.user?.sub) {
    ctx.collectAction({
      label:
        ctx.locale === "en" ? "Sign in to view bookings" : "Đăng nhập để xem đơn đặt",
      href: "/login?callbackUrl=%2Fbookings",
      variant: "primary",
    });
    return {
      requiresAuth: true,
      message:
        ctx.locale === "en"
          ? "Guest must sign in before viewing personal bookings."
          : "Khách cần đăng nhập để xem lịch sử đặt phòng cá nhân.",
    };
  }

  const rawStatus =
    typeof rawArgs.status === "string" ? rawArgs.status.trim().toUpperCase() : "";
  const statusFilter = VALID_BOOKING_STATUSES.has(rawStatus) ? rawStatus : null;

  let query = supabaseServer
    .from("bookings")
    .select(
      "id, check_in_date, check_out_date, num_guests, status, total_amount, special_requests, created_at, room:rooms(room_number, room_type:room_types(name))"
    )
    .eq("user_id", ctx.user.sub)
    .order("created_at", { ascending: false })
    .limit(10);

  if (statusFilter) {
    query = query.eq("status", statusFilter);
  }

  const { data: bookings, error } = await query;
  if (error) {
    console.error("[chat] get_my_bookings failed:", error.message);
    return {
      error: "QUERY_FAILED",
      message:
        ctx.locale === "en"
          ? "Unable to retrieve bookings right now."
          : "Hiện chưa thể tải danh sách đơn đặt của anh/chị.",
    };
  }

  const bookingIds = (bookings || []).map((b: any) => b.id).filter(Boolean);
  const paymentStatusMap = new Map<string, string>();
  if (bookingIds.length > 0) {
    const { data: payments } = await supabaseServer
      .from("payments")
      .select("booking_id, status, created_at")
      .in("booking_id", bookingIds)
      .order("created_at", { ascending: false });

    for (const p of payments || []) {
      if (p?.booking_id && !paymentStatusMap.has(p.booking_id)) {
        paymentStatusMap.set(p.booking_id, String(p.status));
      }
    }
  }

  ctx.collectAction({
    label: ctx.locale === "en" ? "View my bookings" : "Xem đơn đặt của tôi",
    href: "/bookings",
    variant: "primary",
  });

  const safeBookings = (bookings || []).map((b: any) => {
    const meta = parseBookingMeta(b.special_requests).meta;
    const isExp = Boolean(meta?.isExperience);
    const isCar = Boolean(meta?.isCar);
    const itemName = isExp
      ? String(meta?.title || "Experience")
      : isCar
      ? String(meta?.title || "Car Rental")
      : `${b.room?.room_type?.name || "Room"}${
          b.room?.room_number ? ` (#${b.room.room_number})` : ""
        }`;
    const totalVnd = normalizeAmountToVnd(b.total_amount, null);

    return {
      bookingCode: `#${String(b.id || "").slice(0, 8).toUpperCase()}`,
      type: isExp ? "experience" : isCar ? "car" : "room",
      itemName,
      checkIn: b.check_in_date,
      checkOut: b.check_out_date,
      guests: b.num_guests,
      bookingStatus: b.status,
      paymentStatus: paymentStatusMap.get(b.id) || "UNPAID",
      totalFormatted: formatMoneyForDisplay(totalVnd, ctx.currency),
    };
  });

  return {
    requiresAuth: false,
    count: safeBookings.length,
    bookings: safeBookings,
  };
}

const VERIFIED_HOTEL_POLICIES = {
  checkInTime: "14:00 (2:00 PM)",
  checkOutTime: "12:00 (12:00 PM)",
  breakfast: "Complimentary breakfast buffet from 06:30 to 09:30.",
  pool: "Rooftop infinity pool open daily until 22:00.",
  parking: "Free car parking available on site.",
  wifi: {
    network: "Grand_Ocean_Guest",
    password: "welcome2026",
  },
  cancellationPolicy:
    "100% refund if cancelled at least 48 hours before check-in.",
  paymentMethod:
    "Online bank transfer via PayOS VietQR (instant payment verification).",
  servicesAvailable:
    "Hotel room bookings, in-room food & beverage service, laundry service, local experiences, and car/motorbike rentals.",
};

async function runGetSiteInfoAndPolicies(
  rawArgs: Record<string, unknown>,
  ctx: ToolExecutionContext
): Promise<Record<string, unknown>> {
  const topic =
    typeof rawArgs.topic === "string" ? rawArgs.topic.trim().toLowerCase() : "all";

  const payload: Record<string, unknown> = {
    policies: VERIFIED_HOTEL_POLICIES,
  };

  if (topic === "rooms" || topic === "all") {
    const { data: roomTypes } = await supabaseServer
      .from("room_types")
      .select("name, base_price, max_occupancy, description")
      .order("base_price", { ascending: true })
      .limit(10);

    if (roomTypes && roomTypes.length > 0) {
      payload.roomCatalog = roomTypes.map((rt: any) => {
        const vnd = normalizeUnitPriceToVnd(rt.base_price);
        return {
          name: rt.name,
          maxOccupancy: rt.max_occupancy || 2,
          priceFormatted: `${formatMoneyForDisplay(vnd, ctx.currency)}/${
            ctx.locale === "en" ? "night" : "đêm"
          }`,
          description: rt.description || null,
        };
      });
    }

    ctx.collectAction({
      label: ctx.locale === "en" ? "Browse rooms" : "Xem danh sách phòng",
      href: "/listing-stay-map",
      variant: "secondary",
    });
  }

  if (topic === "experiences" || topic === "all") {
    const { data: experiences } = await supabaseServer
      .from("experiences")
      .select("title, location, city, price, guests, rating")
      .order("rating", { ascending: false })
      .limit(5);

    payload.experiences = (experiences || []).map((exp: any) => {
      const vnd = normalizeUnitPriceToVnd(exp.price);
      return {
        title: exp.title,
        location: exp.location,
        city: exp.city,
        maxGuests: exp.guests,
        rating: exp.rating,
        priceFormatted: formatMoneyForDisplay(vnd, ctx.currency),
      };
    });

    ctx.collectAction({
      label: ctx.locale === "en" ? "Explore experiences" : "Xem tour trải nghiệm",
      href: "/listing-experiences",
      variant: "secondary",
    });
  }

  if (topic === "cars" || topic === "all") {
    const sampleCars = (Array.isArray(carsListing) ? carsListing : []).slice(0, 5);
    payload.cars = sampleCars.map((car: any) => {
      const numericUsd = Number(String(car.price || "0").replace(/[^0-9.]/g, ""));
      const vnd = Math.round(numericUsd * EXCHANGE_RATE);
      return {
        title: car.title,
        type: car.type,
        seats: car.seats,
        gearshift: car.gearshift,
        pricePerDayFormatted: formatMoneyForDisplay(vnd, ctx.currency),
      };
    });

    ctx.collectAction({
      label: ctx.locale === "en" ? "Browse car rentals" : "Xem dịch vụ thuê xe",
      href: "/listing-car",
      variant: "secondary",
    });
  }

  if (topic === "services") {
    const { data: services } = await supabaseServer
      .from("services")
      .select("name, category, price")
      .eq("is_available", true)
      .order("category")
      .limit(12);

    payload.inRoomServices = (services || []).map((svc: any) => ({
      name: svc.name,
      category: svc.category,
      priceFormatted: formatMoneyForDisplay(Number(svc.price || 0), ctx.currency),
    }));

    ctx.collectAction({
      label: ctx.locale === "en" ? "Order room services" : "Đặt dịch vụ phòng",
      href: "/services",
      variant: "secondary",
    });
  }

  return payload;
}

function runGetBookingGuide(
  rawArgs: Record<string, unknown>,
  ctx: ToolExecutionContext
): Record<string, unknown> {
  const serviceType =
    typeof rawArgs.serviceType === "string"
      ? rawArgs.serviceType.trim().toLowerCase()
      : "room";

  if (serviceType === "experience") {
    ctx.collectAction({
      label: ctx.locale === "en" ? "Explore experiences" : "Chọn trải nghiệm",
      href: "/listing-experiences",
      variant: "primary",
    });
    return {
      serviceType: "experience",
      steps:
        ctx.locale === "en"
          ? [
              "Open the Experiences page and select a tour or activity.",
              "Pick a single experience date and choose the number of Adults / Children / Infants.",
              "Continue to Checkout to review pricing and confirm details.",
              "Sign in if prompted, then complete payment via PayOS VietQR.",
            ]
          : [
              "Vào mục Trải nghiệm và chọn tour hoặc hoạt động phù hợp.",
              "Chọn một ngày tham gia và số lượng Người lớn / Trẻ em / Em bé.",
              "Chuyển sang trang Thanh toán (Checkout) để kiểm tra tổng chi phí.",
              "Đăng nhập nếu được yêu cầu, sau đó thanh toán qua mã PayOS VietQR.",
            ],
    };
  }

  if (serviceType === "car") {
    ctx.collectAction({
      label: ctx.locale === "en" ? "Browse car rentals" : "Chọn xe thuê",
      href: "/listing-car",
      variant: "primary",
    });
    return {
      serviceType: "car",
      steps:
        ctx.locale === "en"
          ? [
              "Open the Car Rentals page and choose a car or motorbike.",
              "Select pickup and drop-off rental dates and check vehicle details (seats, gearbox).",
              "Proceed to Checkout to submit driver license/ID info and confirm the rental.",
              "Track your rental status under Car Bookings.",
            ]
          : [
              "Vào mục Thuê xe để chọn ô tô hoặc xe máy phù hợp.",
              "Chọn ngày nhận/trả xe và kiểm tra thông tin xe (số chỗ, hộp số).",
              "Chuyển sang trang đặt xe để điền thông tin giấy phép lái xe/CCCD và xác nhận.",
              "Theo dõi trạng thái đơn thuê tại mục Đặt xe của bạn.",
            ],
    };
  }

  if (serviceType === "service") {
    ctx.collectAction({
      label: ctx.locale === "en" ? "Order food & services" : "Đặt món & dịch vụ",
      href: "/services",
      variant: "primary",
    });
    return {
      serviceType: "service",
      steps:
        ctx.locale === "en"
          ? [
              "Sign in with your active checked-in stay booking.",
              "Open Services (/services), browse food/beverages/amenities, and add items to your cart.",
              "Submit your order and confirm payment or room charge.",
              "Track updates in your bookings and notification bell.",
            ]
          : [
              "Đăng nhập bằng tài khoản đang có đặt phòng CHECKED_IN.",
              "Vào trang Dịch vụ (/services), chọn đồ ăn/thức uống/tiện ích và thêm vào giỏ.",
              "Gửi đơn và hoàn tất xác nhận thanh toán.",
              "Theo dõi trạng thái giao hàng qua mục Đơn đặt và chuông thông báo.",
            ],
    };
  }

  if (serviceType === "payment") {
    ctx.collectAction({
      label: ctx.locale === "en" ? "View my bookings" : "Xem đơn đặt của tôi",
      href: "/bookings",
      variant: "secondary",
    });
    return {
      serviceType: "payment",
      steps:
        ctx.locale === "en"
          ? [
              "At Checkout, click reserve/confirm to generate your PayOS VietQR payment link.",
              "Scan the VietQR code using any Vietnamese banking app matching the exact VND amount and memo.",
              "Wait a few seconds for automatic verification, then you will be redirected to the confirmation page.",
              "Review your booking and payment status anytime on /bookings.",
            ]
          : [
              "Tại bước Thanh toán, bấm xác nhận để tạo mã thanh toán PayOS VietQR.",
              "Quét mã QR bằng ứng dụng ngân hàng với đúng số tiền VND và nội dung chuyển khoản.",
              "Hệ thống tự động kiểm tra giao dịch sau vài giây và chuyển tới trang xác nhận.",
              "Kiểm tra lại trạng thái đơn đặt và thanh toán bất cứ lúc nào tại /bookings.",
            ],
    };
  }

  // Default: room booking guide
  ctx.collectAction({
    label: ctx.locale === "en" ? "Browse rooms" : "Xem danh sách phòng",
    href: "/listing-stay-map",
    variant: "primary",
  });
  ctx.collectAction({
    label: ctx.locale === "en" ? "My bookings" : "Đơn đặt của tôi",
    href: "/bookings",
    variant: "secondary",
  });

  return {
    serviceType: "room",
    steps:
      ctx.locale === "en"
        ? [
            "Open Rooms (/listing-stay-map) or tap a room suggestion card from this chat.",
            "Choose your check-in & check-out dates, guest count, and select an available physical room.",
            "Click Reserve to proceed to Checkout (/checkout) with your pre-filled stay details.",
            "Sign in if needed and pay via PayOS VietQR; your booking status updates automatically.",
          ]
        : [
            "Vào mục Phòng (/listing-stay-map) hoặc bấm trực tiếp thẻ gợi ý phòng ngay trong khung chat.",
            "Chọn ngày nhận/trả phòng, số khách và chọn một phòng trống cụ thể.",
            "Nhấn Đặt phòng để chuyển sang trang Thanh toán (/checkout) đã điền sẵn thông tin.",
            "Đăng nhập (nếu chưa) và thanh toán qua PayOS VietQR; đơn sẽ tự động xác nhận.",
          ],
  };
}

export async function executeChatTool(
  name: string,
  args: Record<string, unknown> | undefined,
  ctx: ToolExecutionContext
): Promise<Record<string, unknown>> {
  const safeArgs = args && typeof args === "object" ? args : {};
  switch (name) {
    case "check_room_availability":
      return runCheckRoomAvailability(safeArgs, ctx);
    case "get_my_bookings":
      return runGetMyBookings(safeArgs, ctx);
    case "get_site_info_and_policies":
      return runGetSiteInfoAndPolicies(safeArgs, ctx);
    case "get_booking_guide":
      return runGetBookingGuide(safeArgs, ctx);
    case "open_support_request":
      ctx.onTriggerForm();
      return {
        supportFormOpened: true,
        message:
          ctx.locale === "en"
            ? "The inline customer support form has been displayed. Invite the guest to share their name, phone number, and request."
            : "Biểu mẫu liên hệ CSKH đã được mở ngay trong khung chat. Hãy mời khách để lại họ tên, số điện thoại và nội dung cần hỗ trợ.",
      };
    default:
      return { error: "UNKNOWN_TOOL", message: "Requested tool is not allowed." };
  }
}
