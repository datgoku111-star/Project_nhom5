"use client";

import React, { FC, useState, useEffect, useRef, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import AnyReactComponent from "@/components/AnyReactComponent/AnyReactComponent";
import GoogleMapContainer from "@/components/GoogleMapContainer";
import { useRegisterOverlay } from "@/lib/ui-overlay";
import { DEMO_EXPERIENCES_LISTINGS } from "@/data/listings";
import ButtonClose from "@/shared/ButtonClose";
import ButtonSecondary from "@/shared/ButtonSecondary";
import Checkbox from "@/shared/Checkbox";
import Pagination from "@/shared/Pagination";
import TabFilters from "./TabFilters";
import ExperiencesCardH from "@/components/ExperiencesCardH";
import HeaderFilter from "@/components/HeaderFilter";
import { supabaseBrowser } from "@/lib/supabase";
import { DEMO_AUTHORS } from "@/data/authors";
import { DEMO_EXPERIENCES_CATEGORIES } from "@/data/taxonomies";
import {
  inferExperienceCategory,
  resolveListingSaleOff,
} from "@/lib/listing-utils";
import { parsePriceUsd } from "@/lib/currency-range";
import { Route } from "next";

export interface SectionGridHasMapProps {}

const PAGE_SIZE = 8;

const CATEGORY_ALIASES: Record<string, string> = {
  "food and drink": "food & drink",
  "art and culture": "culture & heritage",
  "art & culture": "culture & heritage",
  "nature and outdoors": "nature & outdoors",
  "wellness and spa": "wellness & spa",
};

function normalizeCategoryKey(value: string): string {
  const lower = value.trim().toLowerCase();
  return CATEGORY_ALIASES[lower] || lower;
}

function parsePageParam(raw: string | null): number {
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 ? num : 1;
}

function parseCategoriesParam(raw: string | null): string[] {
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
  const maxVal = maxRaw !== null ? Number(maxRaw) : 500;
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
  useRegisterOverlay("experience-map-fullscreen", showFullMapFixed);
  const [activeTab, setActiveTab] = useState("All");
  const [rangePrices, setRangePrices] = useState<number[]>(() =>
    parsePriceRangeParams(searchParams.get("minPrice"), searchParams.get("maxPrice"))
  );
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    parseCategoriesParam(searchParams.get("types"))
  );
  const [currentPage, setCurrentPage] = useState<number>(() =>
    parsePageParam(searchParams.get("page"))
  );
  const [experiences, setExperiences] = useState<any[]>([]);

  useEffect(() => {
    setCurrentPage(parsePageParam(searchParams.get("page")));
    setSelectedCategories(parseCategoriesParam(searchParams.get("types")));
    setRangePrices(
      parsePriceRangeParams(searchParams.get("minPrice"), searchParams.get("maxPrice"))
    );
  }, [searchParams]);

  const updateUrl = (updates: {
    page?: number;
    types?: string[];
    range?: number[];
  }) => {
    const params = new URLSearchParams(searchParams?.toString() || "");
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
    router.replace((query ? `${pathname}?${query}` : pathname) as Route, {
      scroll: false,
    });
  };

  const handleRangePricesChange = (nextRange: number[]) => {
    setRangePrices(nextRange);
    setCurrentPage(1);
    updateUrl({ range: nextRange, page: 1 });
  };

  const handleCategoriesChange = (nextCategories: string[]) => {
    setSelectedCategories(nextCategories);
    setCurrentPage(1);
    updateUrl({ types: nextCategories, page: 1 });
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    updateUrl({ page });
    if (gridTopRef.current) {
      gridTopRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  useEffect(() => {
    const fetchExperiences = async () => {
      try {
        const { data: dbData, error } = await supabaseBrowser
          .from("experiences")
          .select("*")
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (dbData && dbData.length > 0) {
          const mapped = dbData.map((exp: any, index: number) => ({
            id: exp.id,
            authorId: 10,
            date: "May 20, 2021",
            href: "/listing-experiences-detail" as any,
            listingCategoryId: 17,
            title: exp.title,
            featuredImage: exp.image_url,
            galleryImgs: [exp.image_url].filter(Boolean),
            commentCount: 70,
            viewCount: 602,
            like: false,
            address: exp.location,
            city: exp.city,
            reviewStart: exp.rating,
            reviewCount: exp.review_count || 28,
            price: `$${exp.price}`,
            maxGuests: exp.guests,
            isAds: null,
            saleOff: resolveListingSaleOff(exp),
            author: DEMO_AUTHORS[0],
            listingCategory: {
              ...DEMO_EXPERIENCES_CATEGORIES[0],
              name: inferExperienceCategory(exp.title, exp.category),
            },
            map: {
              lat: 55.2094559 + (index * 0.01) - 0.03,
              lng: 61.5594641 + (index * 0.01) - 0.03,
            },
          }));
          setExperiences(mapped);
        } else {
          const mappedDemo = DEMO_EXPERIENCES_LISTINGS.filter((_, i) => i < 12).map((item, index) => {
            let city = "New York";
            if (index === 2 || index === 3 || index === 8 || index === 9) city = "Tokyo";
            else if (index === 4 || index === 5 || index === 10) city = "Paris";
            else if (index >= 6) city = "London";
            return {
              ...item,
              city,
              listingCategory: {
                ...item.listingCategory,
                name: inferExperienceCategory(item.title, item.listingCategory?.name),
              },
            };
          });
          setExperiences(mappedDemo);
        }
      } catch (err) {
        console.warn("Could not load dynamic experiences from Supabase:", err);
        const mappedDemo = DEMO_EXPERIENCES_LISTINGS.filter((_, i) => i < 12).map((item, index) => {
          let city = "New York";
          if (index === 2 || index === 3 || index === 8 || index === 9) city = "Tokyo";
          else if (index === 4 || index === 5 || index === 10) city = "Paris";
          else if (index >= 6) city = "London";
          return {
            ...item,
            city,
            listingCategory: {
              ...item.listingCategory,
              name: inferExperienceCategory(item.title, item.listingCategory?.name),
            },
          };
        });
        setExperiences(mappedDemo);
      }
    };
    fetchExperiences();
  }, []);

  const normalizedSelected = selectedCategories.map(normalizeCategoryKey);

  const filteredExperiences = experiences.filter((item) => {
    if (activeTab !== "All" && item.city !== activeTab) return false;
    if (rangePrices.length === 2) {
      const priceUsd = parsePriceUsd(item.price);
      if (priceUsd < rangePrices[0] || priceUsd > rangePrices[1]) return false;
    }
    if (normalizedSelected.length > 0) {
      const itemCategory = normalizeCategoryKey(
        inferExperienceCategory(item.title, item.listingCategory?.name)
      );
      if (!normalizedSelected.includes(itemCategory)) return false;
    }
    return true;
  });

  const maxCatalogUsd = Math.max(
    100,
    Math.ceil(Math.max(...experiences.map((item) => parsePriceUsd(item.price)), 0) / 10) * 10
  );

  const totalPages = Math.max(1, Math.ceil(filteredExperiences.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedExperiences = filteredExperiences.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  return (
    <div ref={gridTopRef} className="scroll-mt-24">
      <div className="relative flex min-h-screen">
        {/* CARDS */}
        <div className="min-h-screen w-full xl:w-[780px] 2xl:w-[880px] flex-shrink-0 xl:px-8 ">
          <HeaderFilter
            tabActive={activeTab}
            heading={t("listingExperiencesHeading")}
            subHeading={
              <span className="block text-neutral-500 dark:text-neutral-400 mt-3">
                {t("listingExperiencesSummary")}
                <span className="mx-2">·</span>
                {t("listingArchiveDateSample")}
                <span className="mx-2">·</span>
                {t("listingArchiveGuestsSample")}
              </span>
            }
            tabs={["All", "Hà Nội"]}
            onClickTab={(val) => {
              setActiveTab(val);
              setCurrentPage(1);
              updateUrl({ page: 1 });
            }}
          />
          <div className="mb-8 lg:mb-11">
            <TabFilters
              rangePrices={rangePrices}
              setRangePrices={handleRangePricesChange}
              selectedCategories={selectedCategories}
              setSelectedCategories={handleCategoriesChange}
              maxUsd={maxCatalogUsd}
            />
          </div>
          {filteredExperiences.length === 0 ? (
            <div className="text-center py-20 space-y-4">
              <p className="text-neutral-500 dark:text-neutral-400">
                {t("listingNoExperiencesMatch")}
              </p>
              {(rangePrices.length === 2 ||
                selectedCategories.length > 0 ||
                activeTab !== "All") && (
                <ButtonSecondary
                  onClick={() => {
                    setRangePrices([]);
                    setSelectedCategories([]);
                    setActiveTab("All");
                    setCurrentPage(1);
                    updateUrl({ range: [], types: [], page: 1 });
                  }}
                >
                  {t("listingClearFilters")}
                </ButtonSecondary>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8">
              {paginatedExperiences.map((item) => (
                <div
                  key={item.id}
                  onMouseEnter={() => setCurrentHoverID((_) => item.id)}
                  onMouseLeave={() => setCurrentHoverID((_) => -1)}
                >
                  <ExperiencesCardH data={item} />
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
                filteredExperiences.length > 0
                  ? filteredExperiences[0].map
                  : experiences[0]?.map || { lat: 55.2094559, lng: 61.5594641 }
              }
            >
              {filteredExperiences.map((item) => (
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
