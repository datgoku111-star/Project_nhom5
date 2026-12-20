"use client";

import React, { FC, useEffect, useState, useRef, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import AnyReactComponent from "@/components/AnyReactComponent/AnyReactComponent";
import GoogleMapContainer from "@/components/GoogleMapContainer";
import { useRegisterOverlay } from "@/lib/ui-overlay";
import { DEMO_STAY_LISTINGS } from "@/data/listings";
import ButtonClose from "@/shared/ButtonClose";
import ButtonSecondary from "@/shared/ButtonSecondary";
import Checkbox from "@/shared/Checkbox";
import Pagination from "@/shared/Pagination";
import HeaderFilter from "@/components/HeaderFilter";
import TabFilters from "./TabFilters";
import StayCard2 from "@/components/StayCard2";
import { supabaseBrowser } from "@/lib/supabase";
import { getRoomFeaturedImage, getRoomGalleryImages } from "@/lib/room-galleries";
import { StayDataType } from "@/data/types";
import { DEMO_AUTHORS } from "@/data/authors";
import { DEMO_STAY_CATEGORIES } from "@/data/taxonomies";
import {
  resolveCanonicalRoomPriceUsd,
  resolveListingSaleOff,
} from "@/lib/listing-utils";
import { parsePriceUsd } from "@/lib/currency-range";
import { matchesSearchQuery } from "@/lib/search-utils";
import { Route } from "next";

export interface SectionGridHasMapProps {}

const CATEGORY_TABS = ["ALL", "Standard", "Deluxe", "Suite", "Family"];

function deriveRoomCategoryTab(title: string): string {
  const titleLower = title.toLowerCase();
  if (titleLower.includes("family")) return "Family";
  if (titleLower.includes("suite")) return "Suite";
  if (titleLower.includes("deluxe")) return "Deluxe";
  return "Standard";
}

function parsePageParam(raw: string | null): number {
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 ? num : 1;
}

const SectionGridHasMapContent: FC<SectionGridHasMapProps> = () => {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const gridTopRef = useRef<HTMLDivElement>(null);
  const hideMap = pathname === "/listing-stay-map";
  const [currentHoverID, setCurrentHoverID] = useState<string | number>(-1);
  const [showFullMapFixed, setShowFullMapFixed] = useState(false);
  useRegisterOverlay("stay-map-fullscreen", showFullMapFixed);
  const [currentPage, setCurrentPage] = useState<number>(() =>
    parsePageParam(searchParams.get("page"))
  );

  const [stayData, setStayData] = useState<StayDataType[]>(() =>
    DEMO_STAY_LISTINGS.map((item) => ({
      ...item,
      city: deriveRoomCategoryTab(item.title),
    }))
  );
  const [activeTab, setActiveTab] = useState<string>("ALL");
  const allTabLabel = t("allServices");
  const [typeOfPlace, setTypeOfPlace] = useState<string[]>([]);
  const [rangePrices, setRangePrices] = useState<number[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>(
    () => searchParams.get("q") || ""
  );
  const pageSize = 12;

  useEffect(() => {
    setCurrentPage(parsePageParam(searchParams.get("page")));
    setSearchQuery(searchParams.get("q") || "");
  }, [searchParams]);

  const updatePageParam = (page: number) => {
    const params = new URLSearchParams(searchParams?.toString() || "");
    if (page <= 1) params.delete("page");
    else params.set("page", String(page));
    const query = params.toString();
    router.replace((query ? `${pathname}?${query}` : pathname) as Route, {
      scroll: false,
    });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    updatePageParam(page);
    if (gridTopRef.current) {
      gridTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleClearFilters = () => {
    setCurrentPage(1);
    setActiveTab("ALL");
    setTypeOfPlace([]);
    setRangePrices([]);
    setSearchQuery("");
    const params = new URLSearchParams(searchParams?.toString() || "");
    params.delete("page");
    params.delete("q");
    const query = params.toString();
    router.replace((query ? `${pathname}?${query}` : pathname) as Route, {
      scroll: false,
    });
  };

  useEffect(() => {
    const fetchHotels = async () => {
      try {
        const [{ data: dbData, error }, roomsRes] = await Promise.all([
          supabaseBrowser
            .from("hotel_rooms")
            .select("*")
            .order("created_at", { ascending: false }),
          fetch("/api/rooms?all=true").catch(() => null),
        ]);

        if (error) throw error;

        const basePriceByListing = new Map<string, number>();
        if (roomsRes && roomsRes.ok) {
          const allRooms = await roomsRes.json();
          if (Array.isArray(allRooms)) {
            for (const r of allRooms) {
              if (
                r.hotel_room_id &&
                !basePriceByListing.has(r.hotel_room_id) &&
                Number(r.room_type?.base_price) > 0
              ) {
                basePriceByListing.set(
                  r.hotel_room_id,
                  Number(r.room_type.base_price)
                );
              }
            }
          }
        }

        const HOTEL_IMGS = [
          "https://images.pexels.com/photos/1539777/pexels-photo-1539777.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/6238683/pexels-photo-6238683.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/2029673/pexels-photo-2029673.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/4112557/pexels-photo-4112557.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/1643383/pexels-photo-1643383.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/1080719/pexels-photo-1080719.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/279867/pexels-photo-279867.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/4665034/pexels-photo-4665034.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/1484981/pexels-photo-1484981.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/189333/pexels-photo-189333.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/6238614/pexels-photo-6238614.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/1652423/pexels-photo-1652423.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/2736139/pexels-photo-2736139.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/3263716/pexels-photo-3263716.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/6238615/pexels-photo-6238615.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/2121120/pexels-photo-2121120.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/2867761/pexels-photo-2867761.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/3935330/pexels-photo-3935330.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/3316925/pexels-photo-3316925.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/2029163/pexels-photo-2029163.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/3741314/pexels-photo-3741314.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/974382/pexels-photo-974382.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/2507010/pexels-photo-2507010.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/6480707/pexels-photo-6480707.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/1428348/pexels-photo-1428348.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/5191371/pexels-photo-5191371.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/2133230/pexels-photo-2133230.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/1571453/pexels-photo-1571453.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/261146/pexels-photo-261146.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500",
          "https://images.pexels.com/photos/3659683/pexels-photo-3659683.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500"
        ];

        if (dbData && dbData.length > 0) {
          const mapped = dbData.map((h: any, index: number) => ({
            id: h.id,
            authorId: 10,
            date: "May 20, 2021",
            href: "/listing-stay-detail" as any,
            listingCategoryId: DEMO_STAY_CATEGORIES[index % 5].id,
            title: h.title,
            featuredImage: getRoomFeaturedImage(h.title, h.image_url),
            galleryImgs: getRoomGalleryImages(h.title, [
              h.image_url,
              HOTEL_IMGS[(index * 4) % HOTEL_IMGS.length],
              HOTEL_IMGS[(index * 4 + 1) % HOTEL_IMGS.length],
              HOTEL_IMGS[(index * 4 + 2) % HOTEL_IMGS.length],
              HOTEL_IMGS[(index * 4 + 3) % HOTEL_IMGS.length]
            ]),
            commentCount: 70,
            viewCount: 602,
            like: false,
            address: h.location,
            city: deriveRoomCategoryTab(h.title),
            reviewStart: h.rating,
            reviewCount: 28,
            price: `$${resolveCanonicalRoomPriceUsd(
              basePriceByListing.get(h.id),
              h.price_per_night
            )}`,
            maxGuests: h.guests,
            bedrooms: h.beds,
            bathrooms: 3,
            saleOff: resolveListingSaleOff(h),
            isAds: null,
            availableRooms: h.available_rooms,
            author: DEMO_AUTHORS[0],
            listingCategory: DEMO_STAY_CATEGORIES[index % 5],
            map: { 
              lat: 55.2094559 + (index * 0.01) - 0.03, 
              lng: 61.5594641 + (index * 0.01) - 0.03 
            }
          }));
          setStayData(mapped);
        }
      } catch (err) {
        console.warn("Could not load dynamic hotel_rooms from Supabase:", err);
      }
    };
    fetchHotels();
  }, []);

  const filteredStays = stayData.filter((stay) => {
    // 0. Category pill tab (Standard / Deluxe / Suite / Family)
    if (activeTab !== "ALL" && stay.city !== activeTab) {
      return false;
    }

    // 1. Price (canonical USD)
    if (rangePrices.length === 2) {
      const priceUsd = parsePriceUsd(stay.price);
      if (priceUsd < rangePrices[0] || priceUsd > rangePrices[1]) {
        return false;
      }
    }

    // 2. Type of place
    if (typeOfPlace.length > 0) {
      const categoryName = stay.listingCategory?.name || "";
      const isMatch = typeOfPlace.some((t) => {
        return categoryName.toLowerCase().includes(t.toLowerCase());
      });
      if (!isMatch) {
        return false;
      }
    }

    // 4. Search query (?q=)
    if (
      !matchesSearchQuery(searchQuery, [
        stay.title,
        stay.address,
        stay.listingCategory?.name,
      ])
    ) {
      return false;
    }

    return true;
  });

  const maxCatalogUsd = Math.max(
    500,
    Math.ceil(Math.max(...stayData.map((s) => parsePriceUsd(s.price)), 0) / 100) * 100
  );

  const totalPages = Math.max(1, Math.ceil(filteredStays.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStays = filteredStays.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const handleTypeOfPlaceChange = (value: string[]) => {
    setCurrentPage(1);
    setTypeOfPlace(value);
    updatePageParam(1);
  };

  const handleRangePricesChange = (value: number[]) => {
    setCurrentPage(1);
    setRangePrices(value);
    updatePageParam(1);
  };

  const handleTabChange = (label: string) => {
    setCurrentPage(1);
    setActiveTab(label === allTabLabel ? "ALL" : label);
    updatePageParam(1);
  };

  return (
    <div ref={gridTopRef} className="scroll-mt-24">
      <div className={hideMap ? "relative" : "relative flex min-h-screen"}>
        {/* CARDSSSS */}
        <div
          className={
            hideMap
              ? "w-full pt-10 lg:pt-16"
              : "min-h-screen w-full flex-shrink-0 pt-10 lg:pt-16 xl:px-8 xl:w-[60%] 2xl:w-[60%] max-w-[1184px]"
          }
        >
          {hideMap && (
            <HeaderFilter
              tabActive={activeTab === "ALL" ? allTabLabel : activeTab}
              subHeading={t("homeFeaturedRoomsSubHeading")}
              tabs={CATEGORY_TABS.map((tab) =>
                tab === "ALL" ? allTabLabel : tab
              )}
              heading={t("homeFeaturedRoomsHeading")}
              onClickTab={handleTabChange}
            />
          )}
          <div className={hideMap ? "mb-6 md:mb-8" : "mb-8 lg:mb-11"}>
            <TabFilters
              typeOfPlace={typeOfPlace}
              setTypeOfPlace={handleTypeOfPlaceChange}
              rangePrices={rangePrices}
              setRangePrices={handleRangePricesChange}
              maxUsd={maxCatalogUsd}
            />
          </div>
          {filteredStays.length === 0 ? (
            <div className="text-center py-20 space-y-4">
              <p className="text-neutral-500 dark:text-neutral-400">
                {t("listingNoStaysMatch")}
              </p>
              {(activeTab !== "ALL" ||
                rangePrices.length === 2 ||
                typeOfPlace.length > 0 ||
                searchQuery.trim() !== "") && (
                <ButtonSecondary onClick={handleClearFilters}>
                  {t("listingClearFilters")}
                </ButtonSecondary>
              )}
            </div>
          ) : (
            <div
              className={
                hideMap
                  ? "grid grid-cols-1 gap-6 md:gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                  : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 2xl:gap-x-6 gap-y-8"
              }
            >
              {paginatedStays.map((item) => (
                <div
                  key={item.id}
                  onMouseEnter={() => setCurrentHoverID((_) => item.id)}
                  onMouseLeave={() => setCurrentHoverID((_) => -1)}
                >
                  <StayCard2 data={item} />
                </div>
              ))}
            </div>
          )}
          {totalPages > 1 && (
            <div className="flex mt-16 justify-center items-center">
              <Pagination
                currentPage={safePage}
                onPageChange={handlePageChange}
                totalPages={totalPages}
              />
            </div>
          )}
        </div>

        {!hideMap && !showFullMapFixed && (
          <div
            className={`flex xl:hidden items-center justify-center fixed bottom-20 md:bottom-8 left-1/2 transform -translate-x-1/2 px-6 py-2 bg-neutral-900 text-white shadow-2xl rounded-full z-20 space-x-3 text-sm cursor-pointer`}
            onClick={() => setShowFullMapFixed(true)}
          >
            <i className="text-lg las la-map"></i>
            <span>{t("listingShowMap")}</span>
          </div>
        )}

        {/* MAPPPPP */}
        {!hideMap && (
          <div
            className={`xl:flex-1 xl:static xl:block ${
              showFullMapFixed ? "fixed inset-0 z-[60] bg-white dark:bg-neutral-900" : "hidden"
            }`}
          >
            {showFullMapFixed && (
              <ButtonClose
                onClick={() => setShowFullMapFixed(false)}
                className="bg-white dark:bg-neutral-900 absolute z-[70] left-3 top-3 shadow-lg rounded-xl w-10 h-10"
              />
            )}

            <div className="relative xl:sticky top-0 xl:top-[88px] left-0 w-full h-full min-h-[250px] xl:h-[calc(100vh-88px)] rounded-2xl xl:rounded-md overflow-hidden">
              <div className="absolute bottom-5 left-3 lg:bottom-auto lg:top-2.5 lg:left-1/2 transform lg:-translate-x-1/2 py-2 px-4 bg-white dark:bg-neutral-800 shadow-xl z-10 rounded-2xl min-w-max">
                <Checkbox
                  className="text-xs xl:text-sm"
                  name="xx"
                  label={t("listingSearchAsMoveMap")}
                />
              </div>
              <GoogleMapContainer
                isVisible={showFullMapFixed}
                defaultZoom={12}
                defaultCenter={filteredStays.length > 0 ? filteredStays[0].map : (stayData[0]?.map || { lat: 55.2094559, lng: 61.5594641 })}
                bootstrapURLKeys={{
                  key: "AIzaSyAGVJfZMAKYfZ71nzL_v5i3LjTTWnCYwTY",
                }}
              >
                {filteredStays.map((item) => (
                  <AnyReactComponent
                    isSelected={currentHoverID === item.id}
                    key={item.id}
                    lat={item.map.lat}
                    lng={item.map.lng}
                    listing={item}
                  />
                ))}
              </GoogleMapContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const SectionGridHasMap: FC<SectionGridHasMapProps> = () => {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<div className="py-20 text-center text-neutral-500">{t("listingLoading")}</div>}>
      <SectionGridHasMapContent />
    </Suspense>
  );
};

export default SectionGridHasMap;
