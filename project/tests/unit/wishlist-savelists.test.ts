import { describe, it, expect } from "vitest";
import enCommon from "@/locales/en/common.json";
import vnCommon from "@/locales/vn/common.json";
import {
  categorizeSavelistItems,
  getTabErrorState,
  mapCarDetailToCardData,
  mapExperienceDetailToCardData,
  mapStayDetailToCardData,
  synchronizeSavelistItems,
} from "@/lib/wishlist-savelists-mapper";
import {
  WishlistItemWithDetails,
  WishlistRecord,
} from "@/types/wishlist";

const PLACEHOLDER_IMG = "/placeholder-large.png";

describe("Wishlist Savelists Mapper & Sync Unit Tests", () => {
  describe("Detail to Card Mappers", () => {
    it("should map complete stay detail without inventing fake promos or review counts", () => {
      const stay = mapStayDetailToCardData(
        {
          id: "11111111-1111-4111-8111-111111111111",
          title: "Phòng Deluxe - Bell",
          location: "Hà Nội, Việt Nam",
          price_per_night: 250,
          image_url: "https://example.com/room.jpg",
          beds: 2,
          guests: 4,
          rating: 4.7,
          available_rooms: 3,
        },
        PLACEHOLDER_IMG,
        "Stay"
      );

      expect(stay.id).toBe("11111111-1111-4111-8111-111111111111");
      expect(stay.title).toBe("Phòng Deluxe - Bell");
      expect(stay.address).toBe("Hà Nội, Việt Nam");
      expect(stay.price).toBe("$250");
      expect(stay.bedrooms).toBe(2);
      expect(stay.maxGuests).toBe(4);
      expect(stay.reviewStart).toBe(4.7);
      expect(stay.reviewCount).toBe(0);
      expect(stay.availableRooms).toBe(3);
      expect(stay.saleOff).toBeNull();
      expect(stay.isAds).toBeNull();
      expect(stay.galleryImgs).toEqual(["https://example.com/room.jpg"]);
    });

    it("should fallback to placeholder image when stay or experience image_url is null or empty", () => {
      const stayWithNullImg = mapStayDetailToCardData(
        {
          id: "11111111-1111-4111-8111-111111111111",
          title: "Room Without Image",
          location: "Đà Nẵng",
          price_per_night: 100,
          image_url: null,
          beds: 1,
          guests: 2,
          rating: 4.5,
          available_rooms: 2,
        },
        PLACEHOLDER_IMG
      );

      expect(stayWithNullImg.featuredImage).toBe(PLACEHOLDER_IMG);
      expect(stayWithNullImg.galleryImgs).toEqual([PLACEHOLDER_IMG]);

      const expWithEmptyImg = mapExperienceDetailToCardData(
        {
          id: "22222222-2222-4222-8222-222222222222",
          title: "Cooking Class",
          location: "Hội An",
          price: 45,
          image_url: "   ",
          guests: 6,
          rating: 4.9,
          review_count: 18,
          city: "Hoi An",
        },
        PLACEHOLDER_IMG
      );

      expect(expWithEmptyImg.featuredImage).toBe(PLACEHOLDER_IMG);
      expect(expWithEmptyImg.galleryImgs).toEqual([PLACEHOLDER_IMG]);
      expect(expWithEmptyImg.reviewCount).toBe(18);
    });

    it("should map car detail preserving catalog values and fallback images", () => {
      const car = mapCarDetailToCardData(
        {
          id: "carsListing_0_",
          title: "Porsche 911 GT3",
          address: "100 Main Street, Tokyo",
          price: "$1.9",
          featuredImage: "",
          galleryImgs: [],
          seats: 2,
          gearshift: "Auto gearbox",
          reviewStart: 4,
          reviewCount: 30,
          href: "/listing-car-detail",
          saleOff: null,
          isAds: null,
          type: "Luxury",
          map: { lat: 35.6012, lng: 139.5753 },
        },
        PLACEHOLDER_IMG
      );

      expect(car.id).toBe("carsListing_0_");
      expect(car.title).toBe("Porsche 911 GT3");
      expect(car.featuredImage).toBe(PLACEHOLDER_IMG);
      expect(car.galleryImgs).toEqual([PLACEHOLDER_IMG]);
      expect(car.saleOff).toBeNull();
      expect(car.isAds).toBeNull();
      expect(car.type).toBe("Luxury");
    });
  });

  describe("categorizeSavelistItems & getTabErrorState", () => {
    it("should group items into stay, experience, and car tabs and handle empty list", () => {
      expect(categorizeSavelistItems([])).toEqual({
        stay: [],
        experience: [],
        car: [],
      });

      const items: WishlistItemWithDetails[] = [
        {
          id: "w-1",
          user_id: "u-1",
          item_type: "stay",
          item_id: "s-1",
          created_at: "2026-12-01T00:00:00Z",
          detailStatus: "not_found",
          details: null,
        },
        {
          id: "w-2",
          user_id: "u-1",
          item_type: "experience",
          item_id: "e-1",
          created_at: "2026-12-01T00:00:00Z",
          detailStatus: "error",
          details: null,
        },
        {
          id: "w-3",
          user_id: "u-1",
          item_type: "car",
          item_id: "carsListing_0_",
          created_at: "2026-12-01T00:00:00Z",
          detailStatus: "found",
          details: null,
        },
      ];

      const categorized = categorizeSavelistItems(items);
      expect(categorized.stay).toHaveLength(1);
      expect(categorized.experience).toHaveLength(1);
      expect(categorized.car).toHaveLength(1);

      expect(getTabErrorState(categorized.stay, false)).toEqual({
        hasError: false,
        allErrored: false,
      });
      expect(getTabErrorState(categorized.experience, false)).toEqual({
        hasError: true,
        allErrored: true,
      });
      expect(getTabErrorState([], true)).toEqual({
        hasError: true,
        allErrored: false,
      });
    });
  });

  describe("synchronizeSavelistItems", () => {
    const hydratedItems: WishlistItemWithDetails[] = [
      {
        id: "w-1",
        user_id: "u-1",
        item_type: "stay",
        item_id: "11111111-1111-4111-8111-111111111111",
        created_at: "2026-12-01T00:00:00Z",
        detailStatus: "found",
        details: null,
      },
      {
        id: "w-2",
        user_id: "u-1",
        item_type: "car",
        item_id: "carsListing_0_",
        created_at: "2026-12-01T00:00:00Z",
        detailStatus: "found",
        details: null,
      },
    ];

    it("should NOT wipe items when WishlistContext is still loading or not ready", () => {
      const result = synchronizeSavelistItems({
        hydratedItems,
        contextItems: [],
        contextReady: false,
        baselineContextIds: null,
      });

      expect(result).toHaveLength(2);
    });

    it("should remove an item immediately when it is removed from WishlistContext after sync", () => {
      const baseline = new Set(["w-1", "w-2"]);
      const updatedContext: WishlistRecord[] = [
        {
          id: "w-2",
          user_id: "u-1",
          item_type: "car",
          item_id: "carsListing_0_",
          created_at: "2026-12-01T00:00:00Z",
        },
      ];

      const result = synchronizeSavelistItems({
        hydratedItems,
        contextItems: updatedContext,
        contextReady: true,
        baselineContextIds: baseline,
      });

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe("w-2");
    });
  });

  describe("i18n EN/VN Wishlist Keys", () => {
    const requiredKeys = [
      "wishlistLoadError",
      "wishlistUnavailableItem",
      "wishlistActionError",
      "wishlistAddedSuccess",
      "wishlistRemovedSuccess",
      "wishlistRemoveError",
      "wishlistSaveAction",
      "wishlistRemoveAction",
      "savelistsTitle",
      "savelistsSubtitle",
      "savelistsTabStay",
      "savelistsTabExperience",
      "savelistsTabCar",
      "savelistsLoading",
      "savelistsErrorTitle",
      "savelistsErrorDesc",
      "savelistsDetailsPartialError",
      "savelistsRetry",
      "savelistsEmptyAllTitle",
      "savelistsEmptyAllDesc",
      "savelistsExploreStays",
      "savelistsExploreExperiences",
      "savelistsExploreCars",
      "savelistsEmptyStay",
      "savelistsEmptyExperience",
      "savelistsEmptyCar",
      "savelistsRemoveButton",
      "savelistsRemovingButton",
      "savelistsUnavailableItemTitle",
      "savelistsUnavailableItemDesc",
      "savelistsCategoryStay",
      "savelistsCategoryExperience",
    ] as const;

    it("should have matching non-empty EN and VN translations for all wishlist keys", () => {
      const enRecord = enCommon as unknown as Record<string, string>;
      const vnRecord = vnCommon as unknown as Record<string, string>;

      for (const key of requiredKeys) {
        expect(typeof enRecord[key]).toBe("string");
        expect(enRecord[key].trim().length).toBeGreaterThan(0);
        expect(typeof vnRecord[key]).toBe("string");
        expect(vnRecord[key].trim().length).toBeGreaterThan(0);
      }
    });
  });
});
