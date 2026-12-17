import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  createWishlistSchema,
  isValidUuid,
  wishlistIdSchema,
  wishlistItemIdSchema,
  wishlistItemTypeSchema,
  WishlistRecord,
} from "@/types/wishlist";
import {
  getCarCatalogDetail,
  hydrateWishlistDetails,
} from "@/lib/wishlist-details";

const mockIn = vi.fn();
const mockSelect = vi.fn(() => ({ in: mockIn }));
const mockFrom = vi.fn((_table: string) => ({ select: mockSelect }));

vi.mock("@/lib/supabase", () => ({
  supabaseServer: {
    from: (table: string) => mockFrom(table),
  },
}));

describe("Wishlist Types, Validation & Details Helper Unit Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Zod Schemas", () => {
    it("should accept valid item_type values", () => {
      expect(wishlistItemTypeSchema.parse("stay")).toBe("stay");
      expect(wishlistItemTypeSchema.parse("experience")).toBe("experience");
      expect(wishlistItemTypeSchema.parse("car")).toBe("car");
    });

    it("should reject unsupported item_type values", () => {
      const result = wishlistItemTypeSchema.safeParse("flight");
      expect(result.success).toBe(false);
    });

    it("should trim and validate item_id", () => {
      expect(wishlistItemIdSchema.parse("  room-123  ")).toBe("room-123");
      expect(wishlistItemIdSchema.safeParse("").success).toBe(false);
      expect(wishlistItemIdSchema.safeParse("   ").success).toBe(false);
      expect(wishlistItemIdSchema.safeParse("a".repeat(256)).success).toBe(
        false
      );
    });

    it("should validate UUID wishlist IDs", () => {
      const validUuid = "11111111-2222-4333-8444-555555555555";
      expect(wishlistIdSchema.safeParse(validUuid).success).toBe(true);
      expect(isValidUuid(validUuid)).toBe(true);

      expect(wishlistIdSchema.safeParse("not-a-uuid").success).toBe(false);
      expect(isValidUuid("not-a-uuid")).toBe(false);
    });

    it("should strip unknown fields such as user_id from createWishlistSchema", () => {
      const parsed = createWishlistSchema.parse({
        item_type: "stay",
        item_id: "11111111-2222-4333-8444-555555555555",
        user_id: "spoofed-user-id",
      });

      expect(parsed).toEqual({
        item_type: "stay",
        item_id: "11111111-2222-4333-8444-555555555555",
      });
      expect((parsed as Record<string, unknown>).user_id).toBeUndefined();
    });
  });

  describe("hydrateWishlistDetails", () => {
    it("should return empty result when input is empty", async () => {
      const result = await hydrateWishlistDetails([]);
      expect(result).toEqual({ items: [], detailsError: false });
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it("should preserve catalog saleOff/isAds without inventing synthetic promo fields on first car", () => {
      const firstCar = getCarCatalogDetail("carsListing_0_");
      expect(firstCar).not.toBeNull();
      expect(firstCar?.saleOff).toBeNull();
      expect(firstCar?.isAds).toBeNull();
    });

    it("should hydrate stay, experience, and car details while marking missing items as not_found", async () => {
      const stayUuid = "11111111-1111-4111-8111-111111111111";
      const missingStayUuid = "22222222-2222-4222-8222-222222222222";
      const expUuid = "33333333-3333-4333-8333-333333333333";

      mockIn
        .mockResolvedValueOnce({
          data: [
            {
              id: stayUuid,
              title: "Phòng Standard - Cedars",
              location: "Hà Nội",
              price_per_night: 26,
              image_url: "https://example.com/room.jpg",
              beds: 2,
              guests: 4,
              rating: 4.8,
              available_rooms: 5,
            },
          ],
          error: null,
        })
        .mockResolvedValueOnce({
          data: [
            {
              id: expUuid,
              title: "Generate Interactive Markets",
              location: "2 Warner Alley",
              price: 200,
              image_url: "https://example.com/exp.jpg",
              guests: 10,
              rating: 4.4,
              review_count: 478,
              city: "New York",
            },
          ],
          error: null,
        });

      const records: WishlistRecord[] = [
        {
          id: "w-1",
          user_id: "u-1",
          item_type: "stay",
          item_id: stayUuid,
          created_at: "2026-12-01T00:00:00Z",
        },
        {
          id: "w-2",
          user_id: "u-1",
          item_type: "stay",
          item_id: missingStayUuid,
          created_at: "2026-12-01T00:00:00Z",
        },
        {
          id: "w-3",
          user_id: "u-1",
          item_type: "stay",
          item_id: "non-uuid-stay",
          created_at: "2026-12-01T00:00:00Z",
        },
        {
          id: "w-4",
          user_id: "u-1",
          item_type: "experience",
          item_id: expUuid,
          created_at: "2026-12-01T00:00:00Z",
        },
        {
          id: "w-5",
          user_id: "u-1",
          item_type: "car",
          item_id: "carsListing_0_",
          created_at: "2026-12-01T00:00:00Z",
        },
        {
          id: "w-6",
          user_id: "u-1",
          item_type: "car",
          item_id: "carsListing_9999_",
          created_at: "2026-12-01T00:00:00Z",
        },
      ];

      const hydrated = await hydrateWishlistDetails(records);

      expect(mockFrom).toHaveBeenCalledWith("hotel_rooms");
      expect(mockFrom).toHaveBeenCalledWith("experiences");
      // Non-UUID stay ID should not be sent to Postgres .in('id', ...)
      expect(mockIn).toHaveBeenNthCalledWith(1, "id", [
        stayUuid,
        missingStayUuid,
      ]);

      expect(hydrated.detailsError).toBe(false);
      expect(hydrated.items[0].details).toMatchObject({
        id: stayUuid,
        title: "Phòng Standard - Cedars",
      });
      expect(hydrated.items[0].detailStatus).toBe("found");
      expect(hydrated.items[1].details).toBeNull();
      expect(hydrated.items[1].detailStatus).toBe("not_found");
      expect(hydrated.items[2].details).toBeNull();
      expect(hydrated.items[2].detailStatus).toBe("not_found");
      expect(hydrated.items[3].details).toMatchObject({
        id: expUuid,
        title: "Generate Interactive Markets",
      });
      expect(hydrated.items[3].detailStatus).toBe("found");
      expect(hydrated.items[4].details).toMatchObject({
        id: "carsListing_0_",
        title: getCarCatalogDetail("carsListing_0_")?.title,
      });
      expect(hydrated.items[4].detailStatus).toBe("found");
      expect(hydrated.items[5].details).toBeNull();
      expect(hydrated.items[5].detailStatus).toBe("not_found");
    });

    it("should distinguish DB hydration failure (detailStatus: error, detailsError: true) from missing item", async () => {
      const stayUuid = "11111111-1111-4111-8111-111111111111";
      mockIn.mockResolvedValueOnce({
        data: null,
        error: { message: "Connection timeout" },
      });

      const hydrated = await hydrateWishlistDetails([
        {
          id: "w-1",
          user_id: "u-1",
          item_type: "stay",
          item_id: stayUuid,
          created_at: "2026-12-01T00:00:00Z",
        },
      ]);

      expect(hydrated.detailsError).toBe(true);
      expect(hydrated.items).toHaveLength(1);
      expect(hydrated.items[0].details).toBeNull();
      expect(hydrated.items[0].detailStatus).toBe("error");
    });
  });
});
