import { describe, expect, it } from "vitest";
import {
  buildUniqueImageUrls,
  calculateExperiencePricing,
  EXPERIENCE_CHILD_PRICE_RATIO,
  formatDateParam,
  inferExperienceCategory,
  isExperienceType,
  isListingOnSale,
  normalizeImageUrl,
  parseDateParam,
  parseGalleryParam,
  parseOnSaleQueryParam,
  resolveExperienceCategory,
  resolveListingSaleOff,
} from "@/lib/listing-utils";

describe("listing-utils", () => {
  describe("sale / onSale helpers", () => {
    it("detects explicit saleOff, discount, original_price, and boolean flags", () => {
      expect(resolveListingSaleOff({ saleOff: "-10% today" })).toBe("-10% today");
      expect(resolveListingSaleOff({ sale_off: "-15%" })).toBe("-15%");
      expect(resolveListingSaleOff({ discount_percent: 20 })).toBe("-20%");
      expect(resolveListingSaleOff({ discount: "25%" })).toBe("25%");
      expect(
        resolveListingSaleOff({ original_price: 100, price: 75 })
      ).toBe("-25%");
      expect(resolveListingSaleOff({ isOnSale: true })).toBe("On sale");
      expect(isListingOnSale({ is_on_sale: true })).toBe(true);
    });

    it("returns null / false when no discount metadata exists", () => {
      expect(resolveListingSaleOff({ price: 1.9 })).toBeNull();
      expect(resolveListingSaleOff({ saleOff: null, discount: 0 })).toBeNull();
      expect(
        resolveListingSaleOff({ original_price: 50, price: 60 })
      ).toBeNull();
      expect(isListingOnSale({ saleOff: "" })).toBe(false);
    });

    it("parses onSale and on-sale URL query params", () => {
      expect(parseOnSaleQueryParam(new URLSearchParams("onSale=true"))).toBe(true);
      expect(parseOnSaleQueryParam(new URLSearchParams("on-sale=1"))).toBe(true);
      expect(parseOnSaleQueryParam(new URLSearchParams("onSale=false"))).toBe(false);
      expect(parseOnSaleQueryParam(new URLSearchParams(""))).toBe(false);
    });
  });

  describe("image URL and gallery helpers", () => {
    const supabaseUrl =
      "https://rufagrsdrbnjjomhfzei.supabase.co/storage/v1/object/public/experience-images/experiences/m589zok0o2-1781735219940.jpg";

    it("safely decodes single and double encoded Supabase URLs", () => {
      expect(normalizeImageUrl(supabaseUrl)).toBe(supabaseUrl);
      expect(normalizeImageUrl(encodeURIComponent(supabaseUrl))).toBe(supabaseUrl);
      expect(
        normalizeImageUrl(encodeURIComponent(encodeURIComponent(supabaseUrl)))
      ).toBe(supabaseUrl);
      expect(normalizeImageUrl("javascript:alert(1)")).toBeNull();
      expect(normalizeImageUrl("")).toBeNull();
    });

    it("deduplicates single and multi-image galleries", () => {
      const secondUrl = "https://images.pexels.com/photos/123/photo.jpeg";
      expect(buildUniqueImageUrls(supabaseUrl, [supabaseUrl])).toEqual([
        supabaseUrl,
      ]);
      expect(
        buildUniqueImageUrls(supabaseUrl, [secondUrl, supabaseUrl])
      ).toEqual([supabaseUrl, secondUrl]);
      expect(
        parseGalleryParam(JSON.stringify([supabaseUrl, secondUrl]))
      ).toEqual([supabaseUrl, secondUrl]);
    });
  });

  describe("local date param helpers", () => {
    it("round-trips YYYY-MM-DD in local time without UTC shift", () => {
      const date = new Date(2026, 11, 19); // Dec 19, 2026 local
      const serialized = formatDateParam(date);
      expect(serialized).toBe("2026-12-19");

      const parsed = parseDateParam(serialized);
      expect(parsed?.getFullYear()).toBe(2026);
      expect(parsed?.getMonth()).toBe(11);
      expect(parsed?.getDate()).toBe(19);
    });
  });

  describe("experience category helpers", () => {
    it("replaces leftover Entire cabin and stay labels with fallback", () => {
      expect(resolveExperienceCategory("Entire cabin", "Trải nghiệm")).toBe(
        "Trải nghiệm"
      );
      expect(resolveExperienceCategory("Specific Tour", "Experience")).toBe(
        "Experience"
      );
      expect(resolveExperienceCategory("", "Trải nghiệm")).toBe("Trải nghiệm");
      expect(resolveExperienceCategory("Experience", "Trải nghiệm")).toBe(
        "Trải nghiệm"
      );
      expect(resolveExperienceCategory("Food & Drink", "Trải nghiệm")).toBe(
        "Food & Drink"
      );
    });

    it("infers sensible categories from experience titles when DB lacks category", () => {
      expect(
        inferExperienceCategory("Ngắm hoàng hôn Hồ Tây bằng thuyền", "Entire cabin")
      ).toBe("Water Activity");
      expect(
        inferExperienceCategory("Ẩm thực Phố Cổ Hà Nội về đêm")
      ).toBe("Food & Drink");
      expect(
        inferExperienceCategory("Thư giãn Spa & xông hơi thảo dược")
      ).toBe("Wellness & Spa");
      expect(
        inferExperienceCategory("Khám phá Văn Miếu & Hoàng Thành Thăng Long")
      ).toBe("Culture & Heritage");
    });

    it("recognizes experience checkout types cleanly", () => {
      expect(isExperienceType("experience", "Entire cabin")).toBe(true);
      expect(isExperienceType(null, "Water Activity")).toBe(true);
      expect(isExperienceType(null, "Trải nghiệm")).toBe(true);
      expect(isExperienceType(null, "Hotel room")).toBe(false);
      expect(isExperienceType("service", "Food")).toBe(false);
    });
  });

  describe("experience pricing calculation", () => {
    it("charges by adults and children using EXPERIENCE_CHILD_PRICE_RATIO and keeps infants free", () => {
      expect(EXPERIENCE_CHILD_PRICE_RATIO).toBe(0.7);
      const breakdown = calculateExperiencePricing({
        adultPrice: 1.6,
        adults: 2,
        children: 1,
        infants: 1,
      });

      expect(breakdown.adultPrice).toBe(1.6);
      expect(breakdown.childPrice).toBe(1.12);
      expect(breakdown.adultSubtotal).toBe(3.2);
      expect(breakdown.childSubtotal).toBe(1.12);
      expect(breakdown.subtotal).toBe(4.32);
      expect(breakdown.serviceFee).toBe(0);
      expect(breakdown.total).toBe(4.32);
      expect(breakdown.depositAmount).toBe(0.43);
    });

    it("enforces at least 1 adult and hides child subtotal when children is 0", () => {
      const breakdown = calculateExperiencePricing({
        adultPrice: 1.6,
        adults: 0,
        children: 0,
        infants: 2,
      });

      expect(breakdown.adults).toBe(1);
      expect(breakdown.adultSubtotal).toBe(1.6);
      expect(breakdown.childSubtotal).toBe(0);
      expect(breakdown.total).toBe(1.6);
    });
  });
});
