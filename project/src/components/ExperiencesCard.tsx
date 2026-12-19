"use client";

import React, { FC } from "react";
import GallerySlider from "@/components/GallerySlider";
import { DEMO_EXPERIENCES_LISTINGS } from "@/data/listings";
import { ExperiencesDataType } from "@/data/types";
import StartRating from "@/components/StartRating";
import { useCurrency } from "@/hooks/useCurrency";
import BtnLikeIcon from "@/components/BtnLikeIcon";
import SaleOffBadge from "@/components/SaleOffBadge";
import Badge from "@/shared/Badge";
import Link from "next/link";
import { MapPinIcon } from "@heroicons/react/24/outline";
import { useTranslation } from "react-i18next";
import {
  buildUniqueImageUrls,
  inferExperienceCategory,
  normalizeImageUrl,
} from "@/lib/listing-utils";

export interface ExperiencesCardProps {
  className?: string;
  ratioClass?: string;
  data?: ExperiencesDataType;
  size?: "default" | "small";
}

const DEMO_DATA: ExperiencesDataType = DEMO_EXPERIENCES_LISTINGS[0];

const ExperiencesCard: FC<ExperiencesCardProps> = ({
  size = "default",
  className = "",
  data = DEMO_DATA,
  ratioClass = "aspect-w-3 aspect-h-3",
}) => {
  const { formatPrice } = useCurrency();
  const { t } = useTranslation();
  const {
    galleryImgs,
    address,
    title,
    href,
    like,
    saleOff,
    isAds,
    price,
    reviewStart,
    reviewCount,
    id,
    listingCategory,
  } = data;

  const rawGallery = (galleryImgs || [])
    .map((img) => (typeof img === "string" ? img : (img as any)?.src || ""))
    .filter(Boolean);
  const imgUrl = normalizeImageUrl(rawGallery[0]) || "";
  const uniqueGallery = buildUniqueImageUrls(imgUrl, rawGallery.slice(1));
  const safeCategory = inferExperienceCategory(title, listingCategory?.name);
  const galleryQuery =
    uniqueGallery.length > 1
      ? `&gallery=${encodeURIComponent(JSON.stringify(uniqueGallery))}`
      : "";
  const dynamicHref = `${href}?title=${encodeURIComponent(title)}&price=${encodeURIComponent(price.toString().replace('$', '').split(' ')[0])}&img=${encodeURIComponent(imgUrl)}&category=${encodeURIComponent(safeCategory)}&address=${encodeURIComponent(address)}${galleryQuery}` as any;

  const renderSliderGallery = () => {
    return (
      <div className="relative w-full rounded-2xl overflow-hidden ">
        <GallerySlider
          uniqueID={`ExperiencesCard_${id}`}
          ratioClass={ratioClass}
          galleryImgs={galleryImgs}
          href={dynamicHref}
        />
        <BtnLikeIcon
          itemId={String(id)}
          itemType="experience"
          isLiked={like}
          className="absolute right-3 top-3"
        />
        {saleOff && (
          <SaleOffBadge desc={saleOff} className="absolute left-3 top-3" />
        )}
      </div>
    );
  };

  const renderContent = () => {
    return (
      <div className={size === "default" ? "py-4 space-y-3" : "p-3 space-y-1"}>
        <div className="space-y-2">
          <div className="flex items-center text-neutral-500 dark:text-neutral-400 text-sm space-x-2">
            {size === "default" && <MapPinIcon className="w-4 h-4" />}
            <span className="">{address}</span>
          </div>

          <div className="flex items-center space-x-2">
            {isAds && <Badge name="ADS" color="green" />}
            <h2
              className={` font-medium capitalize ${
                size === "default" ? "text-base" : "text-base"
              }`}
            >
              <span className="line-clamp-1">{title}</span>
            </h2>
          </div>
        </div>
        <div className="border-b border-neutral-100 dark:border-neutral-800"></div>
        <div className="flex justify-between items-center">
          <span className="text-base font-semibold">
            {formatPrice(parseFloat(price.toString().replace('$', '')) || 0, 'USD')}
            {` `}
            {size === "default" && (
              <span className="text-sm text-neutral-500 dark:text-neutral-400 font-normal">
                {t("listingPerPerson")}
              </span>
            )}
          </span>
          <StartRating reviewCount={reviewCount} point={reviewStart} />
        </div>
      </div>
    );
  };

  return (
    <div className={`nc-ExperiencesCard group relative ${className}`}>
      {renderSliderGallery()}
      <Link href={dynamicHref}>{renderContent()}</Link>
    </div>
  );
};

export default ExperiencesCard;
