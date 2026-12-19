"use client";

import BackgroundSection from "@/components/BackgroundSection";
import ListingImageGallery from "@/components/listing-image-gallery/ListingImageGallery";
import SectionSliderNewCategories from "@/components/SectionSliderNewCategories";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import React, { ReactNode } from "react";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { useTranslation } from "react-i18next";
import MobileFooterSticky from "./(components)/MobileFooterSticky";
import { imageGallery as listingStayImageGallery } from "./listing-stay-detail/constant";
import { imageGallery as listingCarImageGallery } from "./listing-car-detail/constant";
import { imageGallery as listingExperienceImageGallery } from "./listing-experiences-detail/constant";
import { Route } from "next";

import { DEMO_CAR_LISTINGS } from "@/data/listings";
import { getRoomGalleryImages, hasCustomRoomGallery } from "@/lib/room-galleries";
import {
  buildUniqueImageUrls,
  parseGalleryParam,
} from "@/lib/listing-utils";

const DetailtLayout = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const thisPathname = usePathname();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const modal = searchParams?.get("modal");

  const getFallbackRoute = (): Route => {
    if (thisPathname?.includes("/listing-car-detail")) {
      return "/listing-car" as Route;
    }
    if (thisPathname?.includes("/listing-experiences-detail")) {
      return "/listing-experiences" as Route;
    }
    return "/listing-stay-map" as Route;
  };

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(getFallbackRoute());
  };

  const handleCloseModalImageGallery = () => {
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.delete("modal");
    params.delete("photoId");
    const query = params.toString();
    router.push((query ? `${thisPathname}?${query}` : thisPathname) as Route, {
      scroll: false,
    });
  };

  const getImageGalleryListing = () => {
    if (thisPathname?.includes("/listing-stay-detail")) {
      const titleParam = searchParams?.get("title");
      if (hasCustomRoomGallery(titleParam)) {
        return getRoomGalleryImages(titleParam).map((url, index) => ({
          id: index,
          url,
        }));
      }
      const galleryParam = searchParams?.get("gallery");
      if (galleryParam) {
        const urls = galleryParam.split(",");
        return urls.map((url, index) => ({ id: index, url }));
      }
      return listingStayImageGallery;
    }
    if (thisPathname?.includes("/listing-car-detail")) {
      const idParam = searchParams?.get("id");
      const titleParam = searchParams?.get("title");
      const imgParam = searchParams?.get("img");
      const galleryParam = searchParams?.get("gallery");
      const currentCar = DEMO_CAR_LISTINGS.find(
        (car) =>
          (idParam && String(car.id) === idParam) ||
          (titleParam && car.title.toLowerCase() === titleParam.toLowerCase())
      );
      const carGalleryUrls = currentCar?.galleryImgs
        ? currentCar.galleryImgs.map((img) =>
            typeof img === "string" ? img : (img as any)?.src || ""
          )
        : [];
      const urls = buildUniqueImageUrls(imgParam, [
        ...parseGalleryParam(galleryParam),
        ...carGalleryUrls,
      ]);
      if (urls.length > 0) {
        return urls.map((url, index) => ({ id: index, url }));
      }
      return listingCarImageGallery;
    }
    if (thisPathname?.includes("/listing-experiences-detail")) {
      const imgParam = searchParams?.get("img");
      const galleryParam = searchParams?.get("gallery");
      const urls = buildUniqueImageUrls(imgParam, parseGalleryParam(galleryParam));
      if (urls.length > 0) {
        return urls.map((url, index) => ({ id: index, url }));
      }
      return listingExperienceImageGallery;
    }

    return [];
  };

  return (
    <div className="ListingDetailPage">
      <ListingImageGallery
        isShowModal={modal === "PHOTO_TOUR_SCROLLABLE"}
        onClose={handleCloseModalImageGallery}
        images={getImageGalleryListing()}
      />

      <div className="container pt-3 pb-2.5 sm:pt-4 sm:pb-3">
        <button
          type="button"
          onClick={handleBack}
          aria-label={t("listingDetailBack", { defaultValue: "Back" })}
          className="inline-flex items-center gap-2 -ml-2 px-3 py-2 min-h-[40px] rounded-full text-sm font-medium text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
        >
          <ArrowLeftIcon className="w-5 h-5 shrink-0" />
          <span>{t("listingDetailBack", { defaultValue: "Back" })}</span>
        </button>
      </div>

      <div className="container ListingDetailPage__content">{children}</div>

      {/* STICKY FOOTER MOBILE */}
      <MobileFooterSticky />
    </div>
  );
};

export default DetailtLayout;
