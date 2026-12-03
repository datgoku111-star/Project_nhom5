"use client";

import React, { FC, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import { useWishlist } from "@/lib/wishlist-context";
import { WishlistItemType } from "@/types/wishlist";
import { Route } from "@/routers/types";

export interface BtnLikeIconProps {
  className?: string;
  colorClass?: string;
  isLiked?: boolean;
  itemId?: string;
  itemType?: WishlistItemType;
}

const BtnLikeIcon: FC<BtnLikeIconProps> = ({
  className = "",
  colorClass = "text-white bg-black bg-opacity-30 hover:bg-opacity-50",
  isLiked = false,
  itemId,
  itemType,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const { isWishlisted, isPending, toggleWishlist } = useWishlist();

  const [fallbackLiked, setFallbackLiked] = useState(isLiked);

  const isPersistent = Boolean(itemId && itemType);
  const likedState =
    isPersistent && itemType && itemId
      ? user
        ? isWishlisted(itemType, itemId)
        : false
      : fallbackLiked;
  const loading =
    isPersistent && itemType && itemId ? isPending(itemType, itemId) : false;

  const redirectToLogin = () => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    const callbackUrl = `${pathname || "/"}${search}`;
    router.push(
      `/hsrm-login?callbackUrl=${encodeURIComponent(callbackUrl)}` as Route,
    );
  };

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isPersistent || !itemId || !itemType) {
      setFallbackLiked((prev) => !prev);
      return;
    }

    if (authLoading || loading) {
      return;
    }

    if (!user) {
      redirectToLogin();
      return;
    }

    const result = await toggleWishlist(itemType, itemId);
    if (result.unauthorized) {
      redirectToLogin();
    }
  };

  const buttonTitle = likedState
    ? t("wishlistRemoveAction", { defaultValue: "Remove from wishlist" })
    : t("wishlistSaveAction", { defaultValue: "Save to wishlist" });

  return (
    <button
      type="button"
      className={`nc-BtnLikeIcon w-8 h-8 flex items-center justify-center rounded-full transition-colors ${
        loading ? "opacity-60 cursor-wait" : "cursor-pointer"
      } ${colorClass} ${
        likedState ? "nc-BtnLikeIcon--liked !text-red-500" : ""
      } ${className}`}
      data-nc-id="BtnLikeIcon"
      title={buttonTitle}
      aria-label={buttonTitle}
      aria-pressed={likedState}
      aria-busy={loading}
      disabled={loading}
      onClick={handleClick}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className={`h-5 w-5 ${loading ? "animate-pulse" : ""}`}
        fill={likedState ? "currentColor" : "none"}
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.5}
          d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
        />
      </svg>
    </button>
  );
};

export default BtnLikeIcon;
