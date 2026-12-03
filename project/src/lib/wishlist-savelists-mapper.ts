import { StaticImageData } from "next/image";
import {
  AuthorType,
  CarDataType,
  ExperiencesDataType,
  StayDataType,
  TaxonomyType,
} from "@/data/types";
import { Route } from "@/routers/types";
import {
  WishlistCarDetail,
  WishlistExperienceDetail,
  WishlistItemType,
  WishlistItemWithDetails,
  WishlistRecord,
  WishlistStayDetail,
} from "@/types/wishlist";

export type ImageSource = string | StaticImageData;

const NEUTRAL_AUTHOR: AuthorType = {
  id: "wishlist-author",
  firstName: "",
  lastName: "",
  displayName: "",
  avatar: "",
  count: 0,
  desc: "",
  jobName: "",
  href: "/" as Route,
};

function createCategory(
  name: string,
  listingType: TaxonomyType["listingType"]
): TaxonomyType {
  return {
    id: `wishlist-${listingType || "stay"}`,
    name,
    href: "/" as Route,
    taxonomy: "category",
    listingType,
  };
}

function resolveImage(
  imageUrl: string | null | undefined,
  placeholderImg: ImageSource
): ImageSource {
  const trimmed = typeof imageUrl === "string" ? imageUrl.trim() : "";
  return trimmed.length > 0 ? trimmed : placeholderImg;
}

export function mapStayDetailToCardData(
  detail: WishlistStayDetail,
  placeholderImg: ImageSource,
  categoryLabel = ""
): StayDataType {
  const primaryImg = resolveImage(detail.image_url, placeholderImg);
  return {
    id: detail.id,
    author: NEUTRAL_AUTHOR,
    date: "",
    href: "/listing-stay-detail" as Route,
    title: detail.title,
    featuredImage: primaryImg,
    commentCount: 0,
    viewCount: 0,
    address: detail.location,
    reviewStart: Number(detail.rating) || 0,
    reviewCount: 0,
    like: true,
    galleryImgs: [primaryImg],
    price: `$${detail.price_per_night}`,
    listingCategory: createCategory(categoryLabel, "stay"),
    maxGuests: Number(detail.guests) || 0,
    bedrooms: Number(detail.beds) || 0,
    bathrooms: 0,
    saleOff: null,
    isAds: null,
    availableRooms: detail.available_rooms,
    map: { lat: 0, lng: 0 },
  };
}

export function mapExperienceDetailToCardData(
  detail: WishlistExperienceDetail,
  placeholderImg: ImageSource,
  categoryLabel = ""
): ExperiencesDataType {
  const primaryImg = resolveImage(detail.image_url, placeholderImg);
  return {
    id: detail.id,
    author: NEUTRAL_AUTHOR,
    date: "",
    href: "/listing-experiences-detail" as Route,
    title: detail.title,
    featuredImage: primaryImg,
    commentCount: 0,
    viewCount: 0,
    address: detail.location,
    reviewStart: Number(detail.rating) || 0,
    reviewCount: Number(detail.review_count) || 0,
    like: true,
    galleryImgs: [primaryImg],
    price: `$${detail.price}`,
    listingCategory: createCategory(categoryLabel, "experiences"),
    maxGuests: Number(detail.guests) || 0,
    saleOff: null,
    isAds: null,
    city: detail.city,
    map: { lat: 0, lng: 0 },
  };
}

export function mapCarDetailToCardData(
  detail: WishlistCarDetail,
  placeholderImg: ImageSource
): CarDataType {
  const primaryImg = resolveImage(detail.featuredImage, placeholderImg);
  const galleryImgs =
    Array.isArray(detail.galleryImgs) && detail.galleryImgs.length > 0
      ? detail.galleryImgs.map((img) => resolveImage(img, placeholderImg))
      : [primaryImg];

  return {
    id: detail.id,
    author: NEUTRAL_AUTHOR,
    date: "",
    href: (detail.href || "/listing-car-detail") as Route,
    title: detail.title,
    featuredImage: primaryImg,
    commentCount: 0,
    viewCount: 0,
    address: detail.address,
    reviewStart: Number(detail.reviewStart) || 0,
    reviewCount: Number(detail.reviewCount) || 0,
    like: true,
    galleryImgs,
    price: detail.price,
    listingCategory: createCategory(detail.type || "", "car"),
    seats: Number(detail.seats) || 0,
    gearshift: detail.gearshift,
    saleOff: detail.saleOff ?? null,
    isAds: detail.isAds ?? null,
    description: detail.description,
    type: detail.type as CarDataType["type"],
    map: detail.map || { lat: 0, lng: 0 },
  };
}

export interface SynchronizeSavelistsOptions {
  hydratedItems: WishlistItemWithDetails[];
  contextItems: WishlistRecord[];
  contextReady: boolean;
  baselineContextIds: ReadonlySet<string> | null;
}

/**
 * Filter hydrated savelist items against WishlistContext when the context is
 * ready and had previously tracked those records (so un-liking via BtnLikeIcon
 * or deleting via removeWishlistById removes the item immediately without
 * mistaking an uninitialized/errored context for an empty wishlist).
 */
export function synchronizeSavelistItems({
  hydratedItems,
  contextItems,
  contextReady,
  baselineContextIds,
}: SynchronizeSavelistsOptions): WishlistItemWithDetails[] {
  if (!contextReady || !baselineContextIds) {
    return hydratedItems;
  }

  const currentContextIds = new Set(contextItems.map((item) => item.id));

  return hydratedItems.filter((item) => {
    // Only remove items that were known to context and subsequently removed from it
    if (baselineContextIds.has(item.id) && !currentContextIds.has(item.id)) {
      return false;
    }
    return true;
  });
}

export interface CategorizedSavelists {
  stay: WishlistItemWithDetails[];
  experience: WishlistItemWithDetails[];
  car: WishlistItemWithDetails[];
}

export function categorizeSavelistItems(
  items: WishlistItemWithDetails[]
): CategorizedSavelists {
  const result: CategorizedSavelists = {
    stay: [],
    experience: [],
    car: [],
  };

  for (const item of items) {
    if (item.item_type === "stay") {
      result.stay.push(item);
    } else if (item.item_type === "experience") {
      result.experience.push(item);
    } else if (item.item_type === "car") {
      result.car.push(item);
    }
  }

  return result;
}

export function getTabErrorState(
  tabItems: WishlistItemWithDetails[],
  detailsError: boolean
): { hasError: boolean; allErrored: boolean } {
  const erroredCount = tabItems.filter(
    (item) => item.detailStatus === "error"
  ).length;
  const hasError = detailsError || erroredCount > 0;
  const allErrored =
    tabItems.length > 0 && erroredCount === tabItems.length;
  return { hasError, allErrored };
}

export function isWishlistType(
  value: string
): value is WishlistItemType {
  return value === "stay" || value === "experience" || value === "car";
}
