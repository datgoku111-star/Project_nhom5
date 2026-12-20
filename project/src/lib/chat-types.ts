import type { CurrencyType } from "@/lib/currency";

export type ChatLocale = "vn" | "en";

export type ChatAction = {
  label: string;
  href: string;
  variant?: "primary" | "secondary";
  meta?: {
    roomName?: string;
    priceText?: string;
    dateRange?: string;
    badge?: string;
  };
};

export interface ChatMessagePayload {
  role: "user" | "assistant";
  text: string;
}

export interface ChatApiRequest {
  messages: ChatMessagePayload[];
  locale?: ChatLocale;
  currency?: CurrencyType;
}

export interface ChatApiResponse {
  reply: string;
  actions: ChatAction[];
  triggerForm: boolean;
}

export const MAX_CHAT_HISTORY = 10;
export const MAX_CHAT_MESSAGE_LENGTH = 600;
export const MAX_CHAT_ACTIONS = 6;

const BLOCKED_INTERNAL_PREFIXES = [
  "/admin",
  "/housekeeping",
  "/checkin",
  "/orders",
  "/car-orders",
  "/experience-orders",
  "/laundry-orders",
  "/dashboard/admin",
  "/dashboard/receptionist",
  "/dashboard/reception",
  "/dashboard/housekeeping",
  "/dashboard/kitchen",
  "/api",
];

/**
 * Validates that a redirect action href is strictly a safe, guest-facing
 * internal relative path (starts with a single "/", never "//", no scheme,
 * no backslashes, and never an internal staff/admin/API route).
 */
export function sanitizeInternalHref(rawHref: unknown): string | null {
  if (typeof rawHref !== "string") return null;
  const trimmed = rawHref.trim();
  if (!trimmed) return null;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return null;
  if (trimmed.includes("\\") || /[\u0000-\u001f\u007f]/.test(trimmed)) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed, "https://internal.local");
  } catch {
    return null;
  }

  if (parsed.origin !== "https://internal.local") return null;
  if (!parsed.pathname.startsWith("/") || parsed.pathname.startsWith("//")) {
    return null;
  }

  const lowerPath = parsed.pathname.toLowerCase();
  if (
    BLOCKED_INTERNAL_PREFIXES.some(
      (prefix) => lowerPath === prefix || lowerPath.startsWith(`${prefix}/`)
    )
  ) {
    return null;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}`;
}

export function sanitizeChatActions(actions: ChatAction[]): ChatAction[] {
  const seen = new Set<string>();
  const result: ChatAction[] = [];

  for (const action of actions) {
    const safeHref = sanitizeInternalHref(action?.href);
    if (!safeHref || seen.has(safeHref)) continue;
    const label = typeof action?.label === "string" ? action.label.trim() : "";
    if (!label) continue;

    seen.add(safeHref);
    result.push({
      label: label.slice(0, 80),
      href: safeHref,
      variant: action.variant === "secondary" ? "secondary" : "primary",
      meta: action.meta
        ? {
            ...(action.meta.roomName
              ? { roomName: action.meta.roomName.slice(0, 80) }
              : {}),
            ...(action.meta.priceText
              ? { priceText: action.meta.priceText.slice(0, 60) }
              : {}),
            ...(action.meta.dateRange
              ? { dateRange: action.meta.dateRange.slice(0, 50) }
              : {}),
            ...(action.meta.badge
              ? { badge: action.meta.badge.slice(0, 40) }
              : {}),
          }
        : undefined,
    });

    if (result.length >= MAX_CHAT_ACTIONS) break;
  }

  return result;
}
