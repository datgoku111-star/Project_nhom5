"use client";

import React, { FC } from "react";
import { DEMO_CAR_LISTINGS } from "@/data/listings";
import { CarDataType } from "@/data/types";
import StartRating from "@/components/StartRating";
import { useCurrency } from "@/hooks/useCurrency";
import BtnLikeIcon from "@/components/BtnLikeIcon";
import SaleOffBadge from "@/components/SaleOffBadge";
import Badge from "@/shared/Badge";
import Avatar from "@/shared/Avatar";
import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { getCarSpecs } from "@/lib/car-specs";
import { resolveAppLanguage } from "@/lib/locale";

export interface CarCardHProps {
  className?: string;
  data?: CarDataType;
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

const CarCardH: FC<CarCardHProps> = ({ className = "", data = DEMO_DATA }) => {
  const { formatPrice } = useCurrency();
  const { t, i18n } = useTranslation();
  const lang = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const {
    id,
    address,
    title,
    href,
    like,
    saleOff,
    isAds,
    price,
    reviewStart,
    reviewCount,
    author,
    featuredImage,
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
  const luggageLabel =
    specs.luggageUnit === "helmet"
      ? t(
          specs.luggage === 1
            ? "listingCarHelmets"
            : "listingCarHelmetsPlural",
          { count: specs.luggage }
        )
      : t(
          specs.luggage === 1
            ? "listingCarBagsCount"
            : "listingCarBagsCountPlural",
          { count: specs.luggage }
        );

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
      <div className="relative w-full flex items-center justify-center md:w-72 flex-shrink-0 border-r border-neutral-200/80 dark:border-neutral-700">
        <div className="w-full py-5 sm:py-0">
          {featuredImage ? (
            <Image
              alt={t("listingCarImageAlt")}
              className="w-full"
              src={featuredImage}
              sizes="(max-width: 640px) 100vw, 300px"
              width={300}
              height={169}
            />
          ) : (
            <div className="w-full h-full min-h-[150px] bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center">
              {t("listingNoImage")}
            </div>
          )}
        </div>
        <BtnLikeIcon isLiked={like} className="absolute right-3 top-3" />
        {saleOff && (
          <SaleOffBadge desc={saleOff} className="absolute left-3 top-3" />
        )}
      </div>
    );
  };

  const renderContent = () => {
    return (
      <div className="flex-grow p-3 sm:p-5 flex flex-col">
        <div className="space-y-2">
          <div className="flex items-center space-x-2">
            {isAds && <Badge name="ADS" color="green" />}
            <h2 className="text-xl font-semibold capitalize">
              <span className="line-clamp-1">{title}</span>
            </h2>
          </div>
          <div className="flex items-center space-x-4 text-sm text-neutral-500 dark:text-neutral-400">
            <StartRating reviewCount={reviewCount} point={reviewStart} />
            <span>·</span>
            <div className="flex items-center">
              <span className="hidden sm:inline-block text-base">
                <i className="las la-map-marked"></i>
              </span>
              <span className="sm:ml-2 line-clamp-1">{address}</span>
            </div>
          </div>
        </div>
        <div className="hidden sm:block w-14 border-b border-neutral-200/80 dark:border-neutral-700 my-4"></div>
        {/* SHOW MOBILE */}
        <div className="flex sm:hidden flex-wrap items-center text-sm text-neutral-500 dark:text-neutral-400 gap-x-2 gap-y-1 mt-4 sm:mt-0">
          {localizedType && (
            <>
              <span>{localizedType}</span>
              <span>·</span>
            </>
          )}
          <span>{t("listingSeats", { count: specs.seats })}</span>
          <span>·</span>
          <span>{localizedTransmission}</span>
        </div>
        {/* SHOW DESK */}
        <div className="hidden sm:flex flex-wrap items-center gap-x-6 gap-y-2">
          {localizedType && (
            <div className="flex items-center space-x-2">
              <i className="las la-car text-xl"></i>
              <span className="text-sm text-neutral-500 dark:text-neutral-400">
                {localizedType}
              </span>
            </div>
          )}
          <div className="flex items-center space-x-2">
            <i className="las la-user-friends text-xl"></i>
            <span className="text-sm text-neutral-500 dark:text-neutral-400">
              {t("listingSeats", { count: specs.seats })}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <i className="las la-dharmachakra text-xl"></i>
            <span className="text-sm text-neutral-500 dark:text-neutral-400">
              {localizedTransmission}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <i className="las la-suitcase text-xl"></i>
            <span className="text-sm text-neutral-500 dark:text-neutral-400">
              {luggageLabel}
            </span>
          </div>
        </div>

        <div className="w-14 border-b border-neutral-200/80 dark:border-neutral-700 my-4"></div>
        <div className="flex justify-between items-end">
          <div className="flex items-center space-x-3 text-sm text-neutral-700 dark:text-neutral-300">
            <Avatar imgUrl={author.avatar} userName={author.displayName} />
            <span className="hidden sm:inline-block">
              <span className="hidden sm:inline">{t("listingCarOwner")}</span>{" "}
              {author.displayName}
            </span>
          </div>
          <span className="text-lg font-semibold text-secondary-700">
            {formatPrice(parseFloat(price.toString().replace("$", "")) || 0, "USD")}
            {` `}
            <span className="text-sm text-neutral-500 dark:text-neutral-400 font-normal">
              {t("listingPerDay")}
            </span>
          </span>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`nc-CarCardH group relative bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-700 rounded-2xl overflow-hidden ${className}`}
    >
      <Link href={dynamicHref} className="flex flex-col md:flex-row">
        {renderSliderGallery()}
        {renderContent()}
      </Link>
    </div>
  );
};

export default CarCardH;
