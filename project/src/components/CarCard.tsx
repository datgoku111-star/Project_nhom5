"use client";

import React, { FC } from "react";
import { DEMO_CAR_LISTINGS } from "@/data/listings";
import { CarDataType } from "@/data/types";
import StartRating from "@/components/StartRating";
import { useCurrency } from "@/hooks/useCurrency";
import BtnLikeIcon from "@/components/BtnLikeIcon";
import SaleOffBadge from "@/components/SaleOffBadge";
import Badge from "@/shared/Badge";
import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { getCarSpecs } from "@/lib/car-specs";
import { resolveAppLanguage } from "@/lib/locale";

export interface CarCardProps {
  className?: string;
  data?: CarDataType;
  size?: "default" | "small";
}

const DEMO_DATA: CarDataType = DEMO_CAR_LISTINGS[0];

const CAR_TYPE_LABEL_KEYS: Record<string, string> = {
  small: "listingCarTypeSmall",
  medium: "listingCarTypeMedium",
  large: "listingCarTypeLarge",
  suv: "listingCarTypeSUV",
  van: "listingCarTypeVan",
  luxury: "listingCarTypeLuxury",
  motorbike: "listingCarTypeMotorbike",
};

const CarCard: FC<CarCardProps> = ({
  size = "default",
  className = "",
  data = DEMO_DATA,
}) => {
  const { formatPrice } = useCurrency();
  const { t, i18n } = useTranslation();
  const lang = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const {
    id,
    featuredImage,
    title,
    href,
    like,
    saleOff,
    isAds,
    price,
    reviewStart,
    reviewCount,
    seats,
    gearshift,
    type,
  } = data;

  const specs = getCarSpecs({ id, title, type, seats, gearshift });
  const localizedType = type
    ? t(CAR_TYPE_LABEL_KEYS[type.toLowerCase()] || type)
    : "";
  const localizedTransmission =
    lang === "vn" ? specs.transmission.vn : specs.transmission.en;

  const imgUrl =
    typeof featuredImage === "string"
      ? featuredImage
      : featuredImage
        ? (featuredImage as any).src
        : "";
  const params = new URLSearchParams();
  if (id) params.set("id", String(id));
  params.set("title", title);
  params.set("price", price.toString().replace("$", "").split(" ")[0]);
  if (imgUrl) params.set("img", imgUrl);
  params.set("seats", String(specs.seats));
  params.set("gearshift", gearshift);
  if (type) params.set("type", type);
  const dynamicHref = `${href}?${params.toString()}` as any;

  const renderSliderGallery = () => {
    return (
      <div className="relative w-full rounded-2xl overflow-hidden">
        <div className="aspect-w-16 aspect-h-9 ">
          {featuredImage ? (
            <Image
              fill
              src={featuredImage}
              alt={t("listingCarImageAlt")}
              sizes="(max-width: 640px) 100vw, 350px"
            />
          ) : (
            <div className="w-full h-full bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center">
              {t("listingNoImage")}
            </div>
          )}
        </div>
        <BtnLikeIcon
          itemId={String(id)}
          itemType="car"
          isLiked={like}
          className="absolute right-3 top-3 z-[1]"
        />
        {saleOff && <SaleOffBadge desc={saleOff} className="absolute left-3 top-3" />}
      </div>
    );
  };

  const renderContent = () => {
    return (
      <div className={size === "default" ? "p-5 space-y-4" : "p-3 space-y-2"}>
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            {isAds && <Badge name="ADS" color="green" />}
            <h2
              className={`capitalize ${
                size === "default"
                  ? "text-xl font-semibold"
                  : "text-base font-medium"
              }`}
            >
              <span className="line-clamp-1">{title}</span>
            </h2>
          </div>
          <div className="flex flex-wrap items-center text-neutral-500 dark:text-neutral-400 text-sm gap-x-2 gap-y-1">
            {localizedType && (
              <>
                <span>{localizedType}</span>
                <span>-</span>
              </>
            )}
            <span>{t("listingSeats", { count: specs.seats })}</span>
            <span>-</span>
            <span>{localizedTransmission}</span>
          </div>
        </div>
        <div className="w-14 border-b border-neutral-100 dark:border-neutral-800"></div>
        <div className="flex justify-between items-center">
          <span className="text-base font-semibold">
            {formatPrice(parseFloat(price.toString().replace("$", "")) || 0, "USD")}
            {` `}
            {size === "default" && (
              <span className="text-sm text-neutral-500 dark:text-neutral-400 font-normal">
                {t("listingPerDay")}
              </span>
            )}
          </span>
          <StartRating reviewCount={reviewCount} point={reviewStart} />
        </div>
      </div>
    );
  };

  return (
    <div
      className={`nc-CarCard group relative border border-neutral-200 dark:border-neutral-700 rounded-3xl overflow-hidden bg-white dark:bg-neutral-900 ${className}`}
      data-nc-id="CarCard"
    >
      <Link href={dynamicHref} className="flex flex-col">
        {renderSliderGallery()}
        {renderContent()}
      </Link>
    </div>
  );
};

export default CarCard;
