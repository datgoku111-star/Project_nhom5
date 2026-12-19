import { describe, expect, it } from "vitest";
import {
  appendCancelReason,
  isCarBooking,
  isExperienceBooking,
  isExperienceOrCarBooking,
  normalizeAmountToVnd,
  normalizeUnitPriceToVnd,
  parseBookingMeta,
} from "@/lib/booking-meta";
import { USD_TO_VND_RATE } from "@/lib/listing-utils";

describe("booking-meta", () => {
  it("parses JSON metadata even with legacy trailing [CANCEL_REASON:] tag", () => {
    const raw =
      '{"isExperience":true,"title":"Food Tour","room_number":"102"}\n[CANCEL_REASON: Guest sick]';
    const parsed = parseBookingMeta(raw);
    expect(parsed.meta).toEqual({
      isExperience: true,
      title: "Food Tour",
      room_number: "102",
    });
    expect(parsed.cancelReason).toBe("Guest sick");
    expect(isExperienceBooking(raw)).toBe(true);
    expect(isExperienceOrCarBooking(raw)).toBe(true);
    expect(isCarBooking(raw)).toBe(false);
  });

  it("preserves valid JSON when appending a cancellation reason", () => {
    const original = JSON.stringify({
      isExperience: true,
      title: "City Tour",
      room_number: "205",
    });
    const updated = appendCancelReason(original, "Weather");
    const parsed = JSON.parse(updated);
    expect(parsed.isExperience).toBe(true);
    expect(parsed.cancel_reason).toBe("Weather");
    expect(parseBookingMeta(updated).cancelReason).toBe("Weather");
  });

  it("appends [CANCEL_REASON:] for plain-text special requests", () => {
    const updated = appendCancelReason("Late arrival", "Changed plan");
    expect(updated).toBe("Late arrival\n[CANCEL_REASON: Changed plan]");
    expect(parseBookingMeta(updated).cancelReason).toBe("Changed plan");
    expect(isExperienceOrCarBooking(updated)).toBe(false);
  });

  it("normalizes VND vs USD amounts consistently using 26320 and known refs", () => {
    expect(normalizeAmountToVnd(50, "PAYOS_123")).toBe(50 * USD_TO_VND_RATE);
    expect(normalizeAmountToVnd(5000, "TXN-ABC")).toBe(5000);
    expect(normalizeAmountToVnd(3500, "123_checkout")).toBe(3500);
    expect(normalizeAmountToVnd(2500, "123_service_abc")).toBe(2500);
    expect(normalizeAmountToVnd(2500, "SERVICE_CONFIRM_abc")).toBe(2500);
    expect(normalizeAmountToVnd(1500000, "PAYOS_999")).toBe(1500000);
    expect(normalizeUnitPriceToVnd(1.9)).toBe(Math.round(1.9 * USD_TO_VND_RATE));
    expect(normalizeUnitPriceToVnd(-100)).toBe(0);
    expect(normalizeUnitPriceToVnd(null)).toBe(0);
  });
});
