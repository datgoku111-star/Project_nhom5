"use client";

import React, { FC, useState, useEffect, useRef, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import GoogleMapContainer from "@/components/GoogleMapContainer";
import { useRegisterOverlay } from "@/lib/ui-overlay";
import { DEMO_CAR_LISTINGS } from "@/data/listings";
import ButtonClose from "@/shared/ButtonClose";
import ButtonSecondary from "@/shared/ButtonSecondary";
import Checkbox from "@/shared/Checkbox";
import Pagination from "@/shared/Pagination";
import TabFilters from "./TabFilters";
import Heading2 from "@/shared/Heading2";
import CarCardH from "@/components/CarCardH";
import AnyReactComponent from "@/components/AnyReactComponent/AnyReactComponent";
import { parsePriceUsd } from "@/lib/currency-range";
import { Route } from "next";

export interface SectionGridHasMapProps {}

const PAGE_SIZE = 6;

function parsePageParam(raw: string | null): number {
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 ? num : 1;
}

function parseTypesParam(raw: string | null): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

function parsePriceRangeParams(
  minRaw: string | null,
  maxRaw: string | null
): number[] {
  if (minRaw === null && maxRaw === null) return [];
  const minVal = minRaw !== null ? Number(minRaw) : 0;
  const maxVal = maxRaw !== null ? Number(maxRaw) : 100;
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) return [];
  return [Math.max(0, minVal), Math.max(minVal, maxVal)];
}

const SectionGridHasMapContent: FC<SectionGridHasMapProps> = () => {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const gridTopRef = useRef<HTMLDivElement>(null);

  const [currentHoverID, setCurrentHoverID] = useState<string | number>(-1);
  const [showFullMapFixed, setShowFullMapFixed] = useState(false);
  useRegisterOverlay("car-map-fullscreen", showFullMapFixed);
  const [rangePrices, setRangePrices] = useState<number[]>(() =>
    parsePriceRangeParams(searchParams.get("minPrice"), searchParams.get("maxPrice"))
  );
  const [typeOfCarSelected, setTypeOfCarSelected] = useState<string[]>(() =>
    parseTypesParam(searchParams.get("types"))
  );
  const [currentPage, setCurrentPage] = useState<number>(() =>
    parsePageParam(searchParams.get("page"))
  );

  const searchParamsString = searchParams?.toString() || "";

  const applyParamsToState = (rawSearch: string) => {
    const params = new URLSearchParams(rawSearch);
    const nextPage = parsePageParam(params.get("page"));
    const nextTypes = parseTypesParam(params.get("types"));
    const nextRange = parsePriceRangeParams(
      params.get("minPrice"),
      params.get("maxPrice")
    );

    setCurrentPage((prev) => (prev === nextPage ? prev : nextPage));
    setTypeOfCarSelected((prev) =>
      prev.join(",") === nextTypes.join(",") ? prev : nextTypes
    );
    setRangePrices((prev) =>
      prev.join(",") === nextRange.join(",") ? prev : nextRange
    );
  };

  useEffect(() => {
    const liveSearch =
      typeof window !== "undefined" ? window.location.search : searchParamsString;
    applyParamsToState(liveSearch);
  }, [searchParamsString]);

  useEffect(() => {
    const handlePopState = () => {
      applyParamsToState(window.location.search);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const updateUrl = (
    updates: {
      page?: number;
      types?: string[];
      range?: number[];
    },
    mode: "push" | "replace" = "replace"
  ) => {
    const baseSearch =
      typeof window !== "undefined" ? window.location.search : searchParamsString;
    const params = new URLSearchParams(baseSearch);
    if (updates.page !== undefined) {
      if (updates.page <= 1) params.delete("page");
      else params.set("page", String(updates.page));
    }
    if (updates.types !== undefined) {
      if (updates.types.length === 0) params.delete("types");
      else params.set("types", updates.types.join(","));
    }
    if (updates.range !== undefined) {
      if (updates.range.length !== 2) {
        params.delete("minPrice");
        params.delete("maxPrice");
      } else {
        params.set("minPrice", String(updates.range[0]));
        params.set("maxPrice", String(updates.range[1]));
      }
    }
    const query = params.toString();
    const nextUrl = query ? `${pathname}?${query}` : pathname;
    if (typeof window !== "undefined") {
      if (mode === "push") {
        window.history.pushState(null, "", nextUrl);
      } else {
        window.history.replaceState(null, "", nextUrl);
      }
    } else {
      router.replace(nextUrl as Route, { scroll: false });
    }
  };

  const handleRangePricesChange = (nextRange: number[]) => {
    setRangePrices(nextRange);
    setCurrentPage(1);
    updateUrl({ range: nextRange, page: 1 }, "replace");
  };

  const handleTypeOfCarChange = (nextTypes: string[]) => {
    setTypeOfCarSelected(nextTypes);
    setCurrentPage(1);
    updateUrl({ types: nextTypes, page: 1 }, "replace");
  };

  const handlePageChange = (page: number) => {
    const nextPage = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(nextPage);
    updateUrl({ page: nextPage }, "push");
    if (gridTopRef.current) {
      gridTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const filteredCars = DEMO_CAR_LISTINGS.filter((car) => {
    if (rangePrices.length === 2) {
      const priceUsd = parsePriceUsd(car.price);
      if (priceUsd < rangePrices[0] || priceUsd > rangePrices[1]) {
        return false;
      }
    }

    if (typeOfCarSelected.length > 0) {
      const normalizedCarType = (car.type || "").trim().toLowerCase();
      const matched = typeOfCarSelected.some(
        (selected) => selected.trim().toLowerCase() === normalizedCarType
      );
      if (!matched) {
        return false;
      }
    }

    return true;
  });

  const maxCatalogUsd = Math.max(
    100,
    Math.ceil(
      Math.max(...DEMO_CAR_LISTINGS.map((car) => parsePriceUsd(car.price)), 0) / 10
    ) * 10
  );

  const totalPages = Math.max(1, Math.ceil(filteredCars.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCars = filteredCars.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  return (
    <div ref={gridTopRef} className="relative z-10 scroll-mt-24">
      <div className="relative flex min-h-screen">
        {/* CARDS */}
        <div className="min-h-screen w-full xl:w-[780px] 2xl:w-[880px] flex-shrink-0 xl:px-8 ">
          <Heading2
            heading={t("listingCarsTokyoHeading")}
            subHeading={
              <span className="block text-neutral-500 dark:text-neutral-400 mt-3">
                {t("listingCarsCountLabel", { count: filteredCars.length })}
                <span className="mx-2">·</span>
                {t("listingArchiveDateSample")}
              </span>
            }
          />
          <div className="mb-8 lg:mb-11">
            <TabFilters
              rangePrices={rangePrices}
              setRangePrices={handleRangePricesChange}
              typeOfCarSelected={typeOfCarSelected}
              setTypeOfCarSelected={handleTypeOfCarChange}
              maxUsd={maxCatalogUsd}
            />
          </div>

          {filteredCars.length === 0 ? (
            <div className="text-center py-20 space-y-4">
              <p className="text-neutral-500">{t("listingNoCarsMatch")}</p>
              <ButtonSecondary
                onClick={() => {
                  setRangePrices([]);
                  setTypeOfCarSelected([]);
                  setCurrentPage(1);
                  updateUrl({ range: [], types: [], page: 1 });
                }}
              >
                {t("listingClearFilters")}
              </ButtonSecondary>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8">
              {paginatedCars.map((item) => (
                <div
                  key={item.id}
                  onMouseEnter={() => setCurrentHoverID((_) => item.id)}
                  onMouseLeave={() => setCurrentHoverID((_) => -1)}
                >
                  <CarCardH data={item} />
                </div>
              ))}
            </div>
          )}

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
              defaultCenter={
                filteredCars[0]?.map || { lat: 55.2094559, lng: 61.5594641 }
              }
            >
              {filteredCars.map((item) => (
                <AnyReactComponent
                  isSelected={currentHoverID === item.id}
                  key={item.id}
                  lat={item.map.lat}
                  lng={item.map.lng}
                  car={item}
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
