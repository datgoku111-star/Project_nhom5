import { describe, expect, it } from "vitest";
import { matchesSearchQuery, normalizeSearchText } from "@/lib/search-utils";

describe("search-utils", () => {
  it("normalizes Vietnamese accents and case", () => {
    expect(normalizeSearchText("Đà Nẵng - Phòng Đôi")).toBe("da nang - phong doi");
    expect(normalizeSearchText("  Hà Nội  ")).toBe("ha noi");
  });

  it("matches all tokens regardless of accents or order", () => {
    expect(
      matchesSearchQuery("phong ha noi", ["Phòng Deluxe - Holiday Inn", "Hà Nội"])
    ).toBe(true);
    expect(matchesSearchQuery("da nang", ["Phòng Deluxe", "Hà Nội"])).toBe(false);
  });

  it("returns true for empty or whitespace queries", () => {
    expect(matchesSearchQuery("", ["Anything"])).toBe(true);
    expect(matchesSearchQuery("   ", [])).toBe(true);
  });
});
