"use client";

import React, { FC, useEffect, useRef, useState, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import AnyReactComponent from "@/components/AnyReactComponent/AnyReactComponent";
import GoogleMapContainer from "@/components/GoogleMapContainer";
import { useRegisterOverlay } from "@/lib/ui-overlay";
import { DEMO_STAY_LISTINGS } from "@/data/listings";
import ButtonClose from "@/shared/ButtonClose";
import Checkbox from "@/shared/Checkbox";
import Pagination from "@/shared/Pagination";
import TabFilters from "./TabFilters";
import Heading2 from "@/shared/Heading2";
import PropertyCardH from "@/components/PropertyCardH";
import { Route } from "next";

const DEMO_EXPERIENCES = DEMO_STAY_LISTINGS.filter((_, i) => i < 12);
const PAGE_SIZE = 4;

function parsePageParam(raw: string | null): number {
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 ? num : 1;
}

export interface SectionGridHasMapProps {}

const SectionGridHasMapContent: FC<SectionGridHasMapProps> = () => {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const gridTopRef = useRef<HTMLDivElement>(null);

  const [currentHoverID, setCurrentHoverID] = useState<string | number>(-1);
  const [showFullMapFixed, setShowFullMapFixed] = useState(false);
  useRegisterOverlay("real-estate-map-fullscreen", showFullMapFixed);
  const [currentPage, setCurrentPage] = useState<number>(() =>
    parsePageParam(searchParams.get("page"))
  );

  useEffect(() => {
    setCurrentPage(parsePageParam(searchParams.get("page")));
  }, [searchParams]);

  const totalPages = Math.max(1, Math.ceil(DEMO_EXPERIENCES.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = DEMO_EXPERIENCES.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    const params = new URLSearchParams(searchParams?.toString() || "");
    if (page <= 1) params.delete("page");
    else params.set("page", String(page));
    const query = params.toString();
    router.replace((query ? `${pathname}?${query}` : pathname) as Route, {
      scroll: false,
    });
    if (gridTopRef.current) {
      gridTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div ref={gridTopRef} className="scroll-mt-24">
      <div className="relative flex min-h-screen">
        {/* CARDS */}
        <div className="min-h-screen w-full xl:w-[780px] 2xl:w-[880px] flex-shrink-0 xl:px-8 ">
          <Heading2
            heading={t("listingExperiencesTokyoHeading")}
            subHeading={
              <span className="block text-neutral-500 dark:text-neutral-400 mt-3">
                {t("listingExperiencesSummary")}
                <span className="mx-2">·</span>
                {t("listingArchiveDateSample")}
                <span className="mx-2">·</span>
                {t("listingArchiveGuestsSample")}
              </span>
            }
          />
          <div className="mb-8 lg:mb-11">
            <TabFilters />
          </div>
          <div className="grid grid-cols-1 gap-8">
            {paginatedItems.map((item) => (
              <div
                key={item.id}
                onMouseEnter={() => setCurrentHoverID((_) => item.id)}
                onMouseLeave={() => setCurrentHoverID((_) => -1)}
              >
                <PropertyCardH data={item} />
              </div>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex mt-16 justify-center items-center">
              <Pagination
                currentPage={safePage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </div>
          )}
        </div>

        {!showFullMapFixed && (
          <div
            className="flex xl:hidden items-center justify-center fixed bottom-20 md:bottom-8 left-1/2 transform -translate-x-1/2 px-6 py-2 bg-neutral-900 text-white shadow-2xl rounded-full z-20 space-x-3 text-sm cursor-pointer"
            onClick={() => setShowFullMapFixed(true)}
          >
            <i className="text-lg las la-map"></i>
            <span>{t("listingShowMap")}</span>
          </div>
        )}

        {/* MAP */}
        <div
          className={`xl:flex-grow xl:static xl:block ${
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
            <div className="absolute bottom-5 left-3 lg:bottom-auto lg:top-2.5 lg:left-1/2 transform lg:-translate-x-1/2 py-2 px-4 bg-white shadow-xl z-10 rounded-2xl min-w-max">
              <Checkbox
                className="text-xs xl:text-sm text-neutral-800"
                name="xx"
                label={t("listingSearchAsMoveMap")}
              />
            </div>

            <GoogleMapContainer
              isVisible={showFullMapFixed}
              bootstrapURLKeys={{
                key: "AIzaSyAGVJfZMAKYfZ71nzL_v5i3LjTTWnCYwTY",
              }}
              defaultZoom={12}
              defaultCenter={DEMO_EXPERIENCES[0].map}
            >
              {DEMO_EXPERIENCES.map((item) => (
                <AnyReactComponent
                  isSelected={currentHoverID === item.id}
                  key={item.id}
                  lat={item.map.lat}
                  lng={item.map.lng}
                  experiences={item}
                />
              ))}
            </GoogleMapContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

const SectionGridHasMap: FC<SectionGridHasMapProps> = () => {
  const { t } = useTranslation();
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-neutral-500">
          {t("listingLoading")}
        </div>
      }
    >
      <SectionGridHasMapContent />
    </Suspense>
  );
};

export default SectionGridHasMap;
