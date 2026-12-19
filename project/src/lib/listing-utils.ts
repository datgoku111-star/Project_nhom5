export const USD_TO_VND_RATE = 26320;

/**
 * Convert a room_types.base_price (stored in VND when >= 10000, otherwise USD)
 * or fallback hotel_rooms.price_per_night (USD) into a canonical USD value
 * matching useCurrency().
 */
export function resolveCanonicalRoomPriceUsd(
  linkedRoomBasePrice?: number | string | null,
  fallbackPricePerNight?: number | string | null
): number {
  const basePrice = Number(linkedRoomBasePrice);
  if (Number.isFinite(basePrice) && basePrice > 0) {
    if (basePrice >= 10000) {
      return Number((basePrice / USD_TO_VND_RATE).toFixed(6));
    }
    return basePrice;
  }
  const fallback = Number(fallbackPricePerNight);
  return Number.isFinite(fallback) && fallback > 0 ? fallback : 0;
}

export interface SaleCandidate {
  saleOff?: string | null;
  sale_off?: string | null;
  isOnSale?: boolean | null;
  is_on_sale?: boolean | null;
  discount?: number | string | null;
  discount_percent?: number | string | null;
  discountPercent?: number | string | null;
  price?: number | string | null;
  original_price?: number | string | null;
  originalPrice?: number | string | null;
}

/**
 * Derive a displayable sale badge string from real listing fields (Supabase or mock data).
 * Returns null when the record has no discount/sale metadata so non-discounted rows
 * are never falsely marked as on sale.
 */
export function resolveListingSaleOff(
  record: SaleCandidate | null | undefined
): string | null {
  if (!record) return null;

  const textBadge =
    typeof record.saleOff === "string" && record.saleOff.trim()
      ? record.saleOff.trim()
      : typeof record.sale_off === "string" && record.sale_off.trim()
        ? record.sale_off.trim()
        : null;
  if (textBadge) return textBadge;

  const rawDiscount =
    record.discount_percent ?? record.discountPercent ?? record.discount;
  if (rawDiscount !== null && rawDiscount !== undefined && rawDiscount !== "") {
    if (typeof rawDiscount === "number" && Number.isFinite(rawDiscount) && rawDiscount > 0) {
      return `-${rawDiscount}%`;
    }
    if (typeof rawDiscount === "string") {
      const trimmed = rawDiscount.trim();
      const parsed = Number(trimmed.replace(/[^0-9.]/g, ""));
      if (Number.isFinite(parsed) && parsed > 0) {
        return trimmed.includes("%") ? trimmed : `-${parsed}%`;
      }
    }
  }

  const originalPrice = Number(
    String(record.original_price ?? record.originalPrice ?? "").replace(/[^0-9.-]/g, "")
  );
  const currentPrice = Number(
    String(record.price ?? "").replace(/[^0-9.-]/g, "")
  );
  if (
    Number.isFinite(originalPrice) &&
    Number.isFinite(currentPrice) &&
    originalPrice > 0 &&
    currentPrice >= 0 &&
    originalPrice > currentPrice
  ) {
    const pct = Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
    if (pct > 0) return `-${pct}%`;
  }

  if (record.isOnSale === true || record.is_on_sale === true) {
    return "On sale";
  }

  return null;
}

export function isListingOnSale(
  record: SaleCandidate | null | undefined
): boolean {
  return resolveListingSaleOff(record) !== null;
}

export function parseOnSaleQueryParam(
  searchParams: { get: (key: string) => string | null } | null | undefined
): boolean {
  if (!searchParams) return false;
  const raw = searchParams.get("onSale") ?? searchParams.get("on-sale");
  if (!raw) return false;
  const normalized = raw.trim().toLowerCase();
  return normalized === "true" || normalized === "1";
}

/**
 * Safely normalize an image URL coming from URL query parameters or Supabase records.
 * Avoids throwing on malformed percent-encoding and rejects non-http(s)/non-relative URLs.
 */
export function normalizeImageUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== "string") return null;
  let value = raw.trim();
  if (!value) return null;

  // Handle double-encoded URLs without corrupting already-decoded signed/public URLs
  for (let i = 0; i < 2; i += 1) {
    if (/%(25|3A|2F|3F|3D|26)/i.test(value)) {
      try {
        const decoded = decodeURIComponent(value);
        if (decoded === value) break;
        value = decoded.trim();
      } catch {
        break;
      }
    } else {
      break;
    }
  }

  if (
    value.startsWith("https://") ||
    value.startsWith("http://") ||
    value.startsWith("/")
  ) {
    return value;
  }

  return null;
}

export function buildUniqueImageUrls(
  primary: string | null | undefined,
  extras: Array<string | null | undefined> = []
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const candidate of [primary, ...extras]) {
    const normalized = normalizeImageUrl(candidate);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }

  return result;
}

/**
 * Parse a `gallery` query parameter that may be either a JSON array or a
 * comma-separated list of URLs (optionally URI-encoded).
 */
export function parseGalleryParam(raw: string | null | undefined): string[] {
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return buildUniqueImageUrls(null, parsed);
      }
    } catch {
      // Fall through to comma splitting
    }
  }

  const parts = trimmed.split(",").map((part) => part.trim());
  return buildUniqueImageUrls(null, parts);
}

/**
 * Format a Date as YYYY-MM-DD using local calendar fields so UTC offsets
 * (e.g. UTC+7 in Vietnam) never shift the chosen day backward.
 */
export function formatDateParam(date: Date | null | undefined): string {
  if (!date || Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDateParam(raw: string | null | undefined): Date | null {
  if (!raw || typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoDateMatch) {
    const year = Number(isoDateMatch[1]);
    const month = Number(isoDateMatch[2]);
    const day = Number(isoDateMatch[3]);
    const localDate = new Date(year, month - 1, day);
    if (
      localDate.getFullYear() === year &&
      localDate.getMonth() === month - 1 &&
      localDate.getDate() === day
    ) {
      return localDate;
    }
    return null;
  }

  const fallback = new Date(trimmed);
  if (Number.isNaN(fallback.getTime())) return null;
  return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
}

export function getStartOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * Pricing assumptions for experiences when Supabase does not define a separate child price.
 * Update EXPERIENCE_CHILD_PRICE_RATIO here to adjust child pricing globally.
 */
export const EXPERIENCE_CHILD_PRICE_RATIO = 0.7;
export const EXPERIENCE_INFANT_PRICE_RATIO = 0;
export const EXPERIENCE_SERVICE_FEE = 0;
export const EXPERIENCE_DEPOSIT_RATIO = 0.1;

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface ExperiencePricingInput {
  adultPrice: number;
  childPrice?: number | null;
  adults: number;
  children: number;
  infants: number;
  serviceFee?: number;
}

export interface ExperiencePricingBreakdown {
  adultPrice: number;
  childPrice: number;
  adults: number;
  children: number;
  infants: number;
  adultSubtotal: number;
  childSubtotal: number;
  subtotal: number;
  serviceFee: number;
  total: number;
  depositAmount: number;
}

export function calculateExperiencePricing({
  adultPrice,
  childPrice,
  adults,
  children,
  infants,
  serviceFee = EXPERIENCE_SERVICE_FEE,
}: ExperiencePricingInput): ExperiencePricingBreakdown {
  const safeAdultPrice =
    Number.isFinite(adultPrice) && adultPrice > 0 ? roundCurrency(adultPrice) : 0;
  const safeChildPrice =
    typeof childPrice === "number" && Number.isFinite(childPrice) && childPrice >= 0
      ? roundCurrency(childPrice)
      : roundCurrency(safeAdultPrice * EXPERIENCE_CHILD_PRICE_RATIO);

  const safeAdults = Math.max(1, Math.floor(Number.isFinite(adults) ? adults : 1));
  const safeChildren = Math.max(0, Math.floor(Number.isFinite(children) ? children : 0));
  const safeInfants = Math.max(0, Math.floor(Number.isFinite(infants) ? infants : 0));
  const safeServiceFee =
    Number.isFinite(serviceFee) && serviceFee >= 0 ? roundCurrency(serviceFee) : 0;

  const adultSubtotal = roundCurrency(safeAdults * safeAdultPrice);
  const childSubtotal = roundCurrency(safeChildren * safeChildPrice);
  const subtotal = roundCurrency(adultSubtotal + childSubtotal);
  const total = roundCurrency(subtotal + safeServiceFee);
  const depositAmount = roundCurrency(total * EXPERIENCE_DEPOSIT_RATIO);

  return {
    adultPrice: safeAdultPrice,
    childPrice: safeChildPrice,
    adults: safeAdults,
    children: safeChildren,
    infants: safeInfants,
    adultSubtotal,
    childSubtotal,
    subtotal,
    serviceFee: safeServiceFee,
    total,
    depositAmount,
  };
}

const STAY_CATEGORY_PLACEHOLDER_PATTERN =
  /\b(entire\s+(cabin|home|house|place|apartment|villa|condo|cottage|chalet)|cabin|hotel\s+room|specific\s+tour)\b/i;

export function isInvalidExperienceCategory(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== "string") return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return STAY_CATEGORY_PLACEHOLDER_PATTERN.test(trimmed);
}

/**
 * Infer a sensible canonical English experience category when Supabase lacks a `category` column.
 */
export function inferExperienceCategory(
  title: string | null | undefined,
  rawCategory?: string | null | undefined
): string {
  if (rawCategory && !isInvalidExperienceCategory(rawCategory)) {
    return rawCategory.trim();
  }

  const lower = (title || "").toLowerCase();
  if (
    lower.includes("thuyền") ||
    lower.includes("boat") ||
    lower.includes("surf") ||
    lower.includes("swim") ||
    lower.includes("row") ||
    lower.includes("hồ tây") ||
    lower.includes("water")
  ) {
    return "Water Activity";
  }
  if (
    lower.includes("ẩm thực") ||
    lower.includes("phở") ||
    lower.includes("bún chả") ||
    lower.includes("cà phê") ||
    lower.includes("food") ||
    lower.includes("cook") ||
    lower.includes("coffee") ||
    lower.includes("trà chiều")
  ) {
    return "Food & Drink";
  }
  if (lower.includes("spa") || lower.includes("massage") || lower.includes("xông hơi")) {
    return "Wellness & Spa";
  }
  if (
    lower.includes("văn miếu") ||
    lower.includes("hoàng thành") ||
    lower.includes("múa rối") ||
    lower.includes("xích lô") ||
    lower.includes("làng gốm") ||
    lower.includes("áo dài") ||
    lower.includes("nhạc sống") ||
    lower.includes("jazz") ||
    lower.includes("culture")
  ) {
    return "Culture & Heritage";
  }
  if (
    lower.includes("climb") ||
    lower.includes("hike") ||
    lower.includes("camp") ||
    lower.includes("ski") ||
    lower.includes("đạp xe") ||
    lower.includes("cherry blossom")
  ) {
    return "Nature & Outdoors";
  }

  return "Experience";
}

/**
 * Return a safe display label for an experience category badge, replacing leftover
 * template stay labels (such as "Entire cabin") with the localized fallback.
 */
export function resolveExperienceCategory(
  rawCategory: string | null | undefined,
  defaultLabel: string
): string {
  if (isInvalidExperienceCategory(rawCategory)) {
    return defaultLabel;
  }
  const trimmed = rawCategory!.trim();
  if (trimmed.toLowerCase() === "experience") {
    return defaultLabel;
  }
  return trimmed;
}

export function isExperienceType(
  typeParam: string | null | undefined,
  categoryParam: string | null | undefined
): boolean {
  if (typeParam === "experience") return true;
  const catLower = (categoryParam || "").toLowerCase();
  return (
    catLower.includes("tour") ||
    catLower.includes("experience") ||
    catLower.includes("trải nghiệm") ||
    catLower.includes("climbing") ||
    catLower.includes("hiking") ||
    catLower.includes("water activity") ||
    catLower.includes("culture & heritage") ||
    catLower.includes("food & drink") ||
    catLower.includes("wellness & spa") ||
    catLower.includes("nature & outdoors")
  );
}

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

const EXPERIENCE_CATEGORY_KEYS: Record<string, string> = {
  experience: "listingDetailExpDefaultCategory",
  "trải nghiệm": "listingDetailExpDefaultCategory",
  tour: "listingExpCatTour",
  tours: "listingExpCatTour",
  "water activity": "listingExpCatWaterActivity",
  "food & drink": "listingExpCatFoodDrink",
  "food and drink": "listingExpCatFoodDrink",
  "wellness & spa": "listingExpCatWellnessSpa",
  "culture & heritage": "listingExpCatCultureHeritage",
  "art and culture": "listingExpCatArtCulture",
  "nature & outdoors": "listingExpCatNatureOutdoors",
  "nature and outdoors": "listingExpCatNatureOutdoors",
  sports: "listingExpCatSports",
  climbing: "listingExpCatClimbing",
  hiking: "listingExpCatHiking",
};

const STAY_CATEGORY_KEYS: Record<string, string> = {
  "entire cabin": "listingStayCatEntireCabin",
  "entire home": "listingStayCatEntireHome",
  "entire place": "listingStayCatEntirePlace",
  "wooden house": "homeCategoryWoodenHouse",
  "nature house": "homeCategoryNatureHouse",
  houseboat: "homeCategoryHouseboat",
  "farm house": "homeCategoryFarmHouse",
  "dome house": "homeCategoryDomeHouse",
  "wooden dome": "homeCategoryWoodenDome",
  "hotel room": "listingStayCatHotelRoom",
  "hotel stay": "listingStayCatHotelRoom",
  standard: "adminDashboardRoomStandard",
  "standard room": "adminDashboardRoomStandard",
  deluxe: "adminDashboardRoomDeluxe",
  "deluxe room": "adminDashboardRoomDeluxe",
  suite: "adminDashboardRoomSuite",
  "suite room": "adminDashboardRoomSuite",
  family: "adminDashboardRoomFamily",
  "family room": "adminDashboardRoomFamily",
  "single room": "listingRoomTypeSingle",
  "double room": "listingRoomTypeDouble",
  "twin room": "listingRoomTypeTwin",
  "triple room": "listingRoomTypeTriple",
  "president suite": "adminDashboardRoomPresident",
  "presidential suite": "adminDashboardRoomPresident",
  "executive suite": "listingStayCatExecutiveSuite",
  cabin: "listingStayCatCabin",
  villa: "listingStayCatVilla",
  cottage: "listingStayCatCottage",
  apartment: "listingStayCatApartment",
  hotel: "listingStayCatHotel",
  bungalow: "listingStayCatBungalow",
  chalet: "listingStayCatChalet",
  stay: "savelistsCategoryStay",
};

/**
 * Localize a canonical experience category label for display without altering
 * the underlying query-parameter or database identifier.
 */
export function localizeExperienceCategory(
  rawCategory: string | null | undefined,
  t: TranslateFn
): string {
  const defaultLabel = t("listingDetailExpDefaultCategory");
  const safe = resolveExperienceCategory(rawCategory, defaultLabel);
  const key = EXPERIENCE_CATEGORY_KEYS[safe.trim().toLowerCase()];
  return key ? t(key) : safe;
}

/**
 * Localize a stay or room category label for display while leaving unknown
 * custom labels intact.
 */
export function localizeStayCategory(
  rawCategory: string | null | undefined,
  t: TranslateFn
): string {
  if (!rawCategory || !rawCategory.trim()) {
    return t("listingStayCatHotelRoom");
  }
  const trimmed = rawCategory.trim();
  const key = STAY_CATEGORY_KEYS[trimmed.toLowerCase()];
  return key ? t(key) : trimmed;
}

/**
 * Localize sale badges derived from listing metadata (e.g. "On sale" or "-10% today").
 */
export function localizeSaleBadge(
  badge: string | null | undefined,
  t: TranslateFn
): string {
  if (!badge || !badge.trim()) {
    return t("listingSaleToday");
  }
  const trimmed = badge.trim();
  if (trimmed.toLowerCase() === "on sale") {
    return t("listingOnSale");
  }
  const percentTodayMatch = /^(-\d+(?:\.\d+)?%)\s+today$/i.exec(trimmed);
  if (percentTodayMatch) {
    return t("listingPercentToday", { percent: percentTodayMatch[1] });
  }
  return trimmed;
}
