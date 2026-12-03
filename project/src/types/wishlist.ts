import { z } from "zod";

export const WISHLIST_ITEM_TYPES = ["stay", "experience", "car"] as const;

export type WishlistItemType = (typeof WISHLIST_ITEM_TYPES)[number];

export const wishlistItemTypeSchema = z.enum(WISHLIST_ITEM_TYPES, {
  errorMap: () => ({
    message: "item_type must be one of: stay, experience, car",
  }),
});

export const wishlistItemIdSchema = z
  .string({
    required_error: "item_id is required",
    invalid_type_error: "item_id must be a string",
  })
  .trim()
  .min(1, "item_id cannot be empty")
  .max(255, "item_id must not exceed 255 characters");

export const wishlistIdSchema = z
  .string({
    required_error: "Wishlist ID is required",
    invalid_type_error: "Wishlist ID must be a string",
  })
  .trim()
  .uuid("Invalid wishlist ID format");

export const createWishlistSchema = z.object({
  item_type: wishlistItemTypeSchema,
  item_id: wishlistItemIdSchema,
});

export type CreateWishlistInput = z.infer<typeof createWishlistSchema>;

export interface WishlistRecord {
  id: string;
  user_id: string;
  item_type: WishlistItemType;
  item_id: string;
  created_at: string;
}

export interface WishlistStayDetail {
  id: string;
  title: string;
  location: string;
  price_per_night: number;
  image_url: string | null;
  beds: number;
  guests: number;
  rating: number;
  available_rooms: number;
}

export interface WishlistExperienceDetail {
  id: string;
  title: string;
  location: string;
  price: number;
  image_url: string | null;
  guests: number;
  rating: number;
  review_count: number;
  city: string;
}

export interface WishlistCarDetail {
  id: string;
  title: string;
  address: string;
  price: string;
  featuredImage: string;
  galleryImgs: string[];
  seats: number;
  gearshift: string;
  reviewStart: number;
  reviewCount: number;
  href: string;
  saleOff?: string | null;
  isAds?: boolean | null;
  type?: string;
  description?: string;
  map: {
    lat: number;
    lng: number;
  };
}

export type WishlistItemDetail =
  | WishlistStayDetail
  | WishlistExperienceDetail
  | WishlistCarDetail;

export type WishlistDetailStatus = "found" | "not_found" | "error";

export interface WishlistItemWithDetails extends WishlistRecord {
  details?: WishlistItemDetail | null;
  detailStatus?: WishlistDetailStatus;
}

export interface WishlistListResponse {
  items: WishlistItemWithDetails[];
  count: number;
  detailsError?: boolean;
}

export interface WishlistToggleResponse {
  liked: boolean;
  action: "added" | "removed";
  item: WishlistRecord | null;
  removedId?: string;
}

export interface WishlistDeleteResponse {
  success: boolean;
  deletedId: string;
}

export function isValidUuid(value: string): boolean {
  return wishlistIdSchema.safeParse(value).success;
}
