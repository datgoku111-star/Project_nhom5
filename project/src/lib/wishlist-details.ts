import __carsListing from "@/data/jsons/__carsListing.json";
import { supabaseServer } from "@/lib/supabase";
import {
  isValidUuid,
  WishlistCarDetail,
  WishlistDetailStatus,
  WishlistExperienceDetail,
  WishlistItemDetail,
  WishlistItemWithDetails,
  WishlistRecord,
  WishlistStayDetail,
} from "@/types/wishlist";

const carCatalogMap = new Map<string, WishlistCarDetail>();

__carsListing.forEach((post, index) => {
  const generatedId = `carsListing_${index}_`;
  const carDetail: WishlistCarDetail = {
    id: generatedId,
    title: post.title,
    address: post.address,
    price: post.price,
    featuredImage: post.featuredImage,
    galleryImgs: post.galleryImgs || [],
    seats: post.seats,
    gearshift: post.gearshift,
    reviewStart: post.reviewStart,
    reviewCount: post.reviewCount,
    href: post.href,
    saleOff: post.saleOff ?? null,
    isAds: post.isAds ?? null,
    type: post.type,
    description: post.description,
    map: post.map,
  };
  carCatalogMap.set(generatedId, carDetail);
  if (post.id) {
    carCatalogMap.set(post.id, { ...carDetail, id: post.id });
  }
});

export interface HydrateWishlistResult {
  items: WishlistItemWithDetails[];
  detailsError: boolean;
}

/**
 * Resolve item details for a list of wishlist records without relying on
 * browser-side Supabase queries. Distinguishes DB hydration errors from
 * missing/deleted items via `detailStatus` and `detailsError`.
 */
export async function hydrateWishlistDetails(
  records: WishlistRecord[]
): Promise<HydrateWishlistResult> {
  if (records.length === 0) {
    return { items: [], detailsError: false };
  }

  const stayIds = Array.from(
    new Set(
      records
        .filter((r) => r.item_type === "stay" && isValidUuid(r.item_id))
        .map((r) => r.item_id)
    )
  );

  const experienceIds = Array.from(
    new Set(
      records
        .filter((r) => r.item_type === "experience" && isValidUuid(r.item_id))
        .map((r) => r.item_id)
    )
  );

  const stayMap = new Map<string, WishlistStayDetail>();
  const experienceMap = new Map<string, WishlistExperienceDetail>();
  let stayQueryFailed = false;
  let experienceQueryFailed = false;

  if (stayIds.length > 0) {
    try {
      const { data, error } = await supabaseServer
        .from("hotel_rooms")
        .select(
          "id, title, location, price_per_night, image_url, beds, guests, rating, available_rooms"
        )
        .in("id", stayIds);

      if (error) {
        stayQueryFailed = true;
        console.warn("Failed to hydrate stay wishlist details:", error.message);
      } else if (Array.isArray(data)) {
        for (const row of data) {
          stayMap.set(String(row.id), row as WishlistStayDetail);
        }
      }
    } catch (err) {
      stayQueryFailed = true;
      console.warn("Unexpected error hydrating stay wishlist details:", err);
    }
  }

  if (experienceIds.length > 0) {
    try {
      const { data, error } = await supabaseServer
        .from("experiences")
        .select(
          "id, title, location, price, image_url, guests, rating, review_count, city"
        )
        .in("id", experienceIds);

      if (error) {
        experienceQueryFailed = true;
        console.warn(
          "Failed to hydrate experience wishlist details:",
          error.message
        );
      } else if (Array.isArray(data)) {
        for (const row of data) {
          experienceMap.set(String(row.id), row as WishlistExperienceDetail);
        }
      }
    } catch (err) {
      experienceQueryFailed = true;
      console.warn(
        "Unexpected error hydrating experience wishlist details:",
        err
      );
    }
  }

  const items: WishlistItemWithDetails[] = records.map((record) => {
    let details: WishlistItemDetail | null = null;
    let detailStatus: WishlistDetailStatus = "not_found";

    if (record.item_type === "stay") {
      if (stayQueryFailed && isValidUuid(record.item_id)) {
        detailStatus = "error";
      } else {
        details = stayMap.get(record.item_id) ?? null;
        detailStatus = details ? "found" : "not_found";
      }
    } else if (record.item_type === "experience") {
      if (experienceQueryFailed && isValidUuid(record.item_id)) {
        detailStatus = "error";
      } else {
        details = experienceMap.get(record.item_id) ?? null;
        detailStatus = details ? "found" : "not_found";
      }
    } else if (record.item_type === "car") {
      details = carCatalogMap.get(record.item_id) ?? null;
      detailStatus = details ? "found" : "not_found";
    }

    return {
      ...record,
      details,
      detailStatus,
    };
  });

  return {
    items,
    detailsError: stayQueryFailed || experienceQueryFailed,
  };
}

export function getCarCatalogDetail(itemId: string): WishlistCarDetail | null {
  return carCatalogMap.get(itemId) ?? null;
}
