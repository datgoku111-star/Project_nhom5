"use client";

import React, { FC, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import { useWishlist } from "@/lib/wishlist-context";
import { WishlistItemType } from "@/types/wishlist";
import { Route } from "@/routers/types";

export interface LikeSaveBtnsProps {
  itemId?: string;
  itemType?: WishlistItemType;
}

const LikeSaveBtns: FC<LikeSaveBtnsProps> = ({ itemId, itemType }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const { isWishlisted, isPending, toggleWishlist } = useWishlist();
  const [fallbackSaved, setFallbackSaved] = useState(false);

  const isPersistent = Boolean(itemId && itemType);
  const savedState =
    isPersistent && itemType && itemId
      ? user
        ? isWishlisted(itemType, itemId)
        : false
      : fallbackSaved;
  const loading =
    isPersistent && itemType && itemId ? isPending(itemType, itemId) : false;

  const redirectToLogin = () => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    const callbackUrl = `${pathname || "/"}${search}`;
    router.push(
      `/hsrm-login?callbackUrl=${encodeURIComponent(callbackUrl)}` as Route,
    );
  };

  const handleSave = async () => {
    if (!isPersistent || !itemId || !itemType) {
      setFallbackSaved((prev) => !prev);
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

  const saveLabel = savedState
    ? t("wishlistSaved", { defaultValue: "Saved" })
    : t("wishlistSave", { defaultValue: "Save" });

  return (
    <div className="flow-root">
      <div className="flex text-neutral-700 dark:text-neutral-300 text-sm -mx-3 -my-1.5">
        <button
          type="button"
          onClick={handleSave}
          disabled={loading}
          className={`py-1.5 px-3 flex items-center rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors ${
            loading ? "opacity-60 cursor-wait" : "cursor-pointer"
          } ${savedState ? "text-red-500" : ""}`}
          aria-pressed={savedState}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-5 w-5"
            fill={savedState ? "currentColor" : "none"}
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
          <span className="hidden sm:block ml-2.5">{saveLabel}</span>
        </button>
      </div>
    </div>
  );
};

export default LikeSaveBtns;
