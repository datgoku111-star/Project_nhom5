"use client";

import React, { FC, useState, useEffect, useRef, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { DEMO_CAR_LISTINGS } from "@/data/listings";
import { CarDataType } from "@/data/types";
import Pagination from "@/shared/Pagination";
import TabFilters from "./TabFilters";
import CarCard from "@/components/CarCard";
import ButtonSecondary from "@/shared/ButtonSecondary";
import { parsePriceUsd } from "@/lib/currency-range";
import { matchesSearchQuery } from "@/lib/search-utils";
import { Route } from "next";

export interface SectionGridFilterCardProps {
  className?: string;
  data?: CarDataType[];
}

const DEMO_DATA: CarDataType[] = DEMO_CAR_LISTINGS;
// 3 rows x 4 columns on xl+ desktop viewports.
const PAGE_SIZE = 12;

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

const SectionGridFilterCardContent: FC<SectionGridFilterCardProps> = ({
  className = "",
  data = DEMO_DATA,
}) => {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const gridTopRef = useRef<HTMLDivElement>(null);

  const [rangePrices, setRangePrices] = useState<number[]>(() =>
    parsePriceRangeParams(searchParams.get("minPrice"), searchParams.get("maxPrice"))
  );
  const [typeOfCarSelected, setTypeOfCarSelected] = useState<string[]>(() =>
    parseTypesParam(searchParams.get("types"))
  );
  const [currentPage, setCurrentPage] = useState<number>(() =>
    parsePageParam(searchParams.get("page"))
  );
  const [searchQuery, setSearchQuery] = useState<string>(
    () => searchParams.get("q") || ""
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
    const nextQuery = params.get("q") || "";

    setCurrentPage((prev) => (prev === nextPage ? prev : nextPage));
    setTypeOfCarSelected((prev) =>
      prev.join(",") === nextTypes.join(",") ? prev : nextTypes
    );
    setRangePrices((prev) =>
      prev.join(",") === nextRange.join(",") ? prev : nextRange
    );
    setSearchQuery((prev) => (prev === nextQuery ? prev : nextQuery));
  };

  // Sync with Next.js route navigations (e.g. clicking header links) and direct URL loads
  useEffect(() => {
    const liveSearch =
      typeof window !== "undefined" ? window.location.search : searchParamsString;
    applyParamsToState(liveSearch);
  }, [searchParamsString]);

  // Sync with browser Back/Forward navigation when URL is updated via History API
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
      q?: string;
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
    if (updates.q !== undefined) {
      if (!updates.q.trim()) params.delete("q");
      else params.set("q", updates.q.trim());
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

  const handleClearFilters = () => {
    setRangePrices([]);
    setTypeOfCarSelected([]);
    setSearchQuery("");
    setCurrentPage(1);
    updateUrl({ range: [], types: [], q: "", page: 1 }, "replace");
  };

  const filteredData = data.filter((car) => {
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

    if (
      !matchesSearchQuery(searchQuery, [
        car.title,
        car.address,
        car.type,
        car.gearshift,
        car.listingCategory?.name,
      ])
    ) {
      return false;
    }

    return true;
  });

  const maxCatalogUsd = Math.max(
    100,
    Math.ceil(Math.max(...data.map((car) => parsePriceUsd(car.price)), 0) / 10) * 10
  );

  const totalPages = Math.max(1, Math.ceil(filteredData.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedData = filteredData.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const hasActiveFilters =
    rangePrices.length === 2 ||
    typeOfCarSelected.length > 0 ||
    searchQuery.trim() !== "";

  return (
    <div ref={gridTopRef} className={`nc-SectionGridFilterCard relative z-10 scroll-mt-24 ${className}`}>
      <div className="mb-8 lg:mb-11">
        <TabFilters
          rangePrices={rangePrices}
          setRangePrices={handleRangePricesChange}
          typeOfCarSelected={typeOfCarSelected}
          setTypeOfCarSelected={handleTypeOfCarChange}
          maxUsd={maxCatalogUsd}
        />
      </div>

      {filteredData.length === 0 ? (
        <div className="text-center py-20 space-y-4">
          <p className="text-neutral-500">{t("listingNoCarsMatch")}</p>
          {hasActiveFilters && (
            <ButtonSecondary onClick={handleClearFilters}>
              {t("listingClearFilters")}
            </ButtonSecondary>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {paginatedData.map((car) => (
              <CarCard key={car.id} data={car} />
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
        </>
      )}
    </div>
  );
};

const SectionGridFilterCard: FC<SectionGridFilterCardProps> = (props) => {
  const { t } = useTranslation();
  return (
    <Suspense
      fallback={
        <div className="py-20 text-center text-neutral-500">
          {t("listingLoading")}
        </div>
      }
    >
      <SectionGridFilterCardContent {...props} />
    </Suspense>
  );
};

export default SectionGridFilterCard;
