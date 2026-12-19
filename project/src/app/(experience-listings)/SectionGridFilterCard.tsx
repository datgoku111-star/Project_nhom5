"use client";

import React, { FC, useState, useEffect, useRef, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { DEMO_EXPERIENCES_LISTINGS } from "@/data/listings";
import { ExperiencesDataType } from "@/data/types";
import TabFilters from "./TabFilters";
import ExperiencesCard from "@/components/ExperiencesCard";
import Pagination from "@/shared/Pagination";
import { supabaseBrowser } from "@/lib/supabase";
import { DEMO_AUTHORS } from "@/data/authors";
import { DEMO_EXPERIENCES_CATEGORIES } from "@/data/taxonomies";
import {
  inferExperienceCategory,
  resolveListingSaleOff,
} from "@/lib/listing-utils";
import { parsePriceUsd } from "@/lib/currency-range";
import { matchesSearchQuery } from "@/lib/search-utils";
import { Route } from "next";
import ButtonSecondary from "@/shared/ButtonSecondary";

export interface SectionGridFilterCardProps {
  className?: string;
  data?: ExperiencesDataType[];
}

const DEMO_DATA: ExperiencesDataType[] = DEMO_EXPERIENCES_LISTINGS.filter(
  (_, i) => i < 8
);

const ITEMS_PER_PAGE = 8;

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

const SectionGridFilterCardContent: FC<SectionGridFilterCardProps> = ({
  className = "",
  data = DEMO_DATA,
}) => {
  const { t } = useTranslation();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const gridTopRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState("All");
  const [experiences, setExperiences] = useState<ExperiencesDataType[]>([]);
  const [rangePrices, setRangePrices] = useState<number[]>(() =>
    parsePriceRangeParams(searchParams.get("minPrice"), searchParams.get("maxPrice"))
  );
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    parseCategoriesParam(searchParams.get("types"))
  );
  const [currentPage, setCurrentPage] = useState<number>(() =>
    parsePageParam(searchParams.get("page"))
  );
  const [searchQuery, setSearchQuery] = useState<string>(
    () => searchParams.get("q") || ""
  );

  useEffect(() => {
    setCurrentPage(parsePageParam(searchParams.get("page")));
    setSelectedCategories(parseCategoriesParam(searchParams.get("types")));
    setRangePrices(
      parsePriceRangeParams(searchParams.get("minPrice"), searchParams.get("maxPrice"))
    );
    setSearchQuery(searchParams.get("q") || "");
  }, [searchParams]);

  const updateUrl = (updates: {
    page?: number;
    types?: string[];
    range?: number[];
    q?: string;
  }) => {
    const params = new URLSearchParams(searchParams?.toString() || "");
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

  const handleClearFilters = () => {
    setRangePrices([]);
    setSelectedCategories([]);
    setActiveTab("All");
    setSearchQuery("");
    setCurrentPage(1);
    updateUrl({ range: [], types: [], q: "", page: 1 });
  };

  useEffect(() => {
    if (data && data !== DEMO_DATA) {
      const mappedInitial = data.map((item, index) => {
        let city = "New York";
        if (index === 2 || index === 3) city = "Tokyo";
        else if (index === 4 || index === 5) city = "Paris";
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
      setExperiences(mappedInitial);
      return;
    }

    const fetchExperiences = async () => {
      try {
        const { data: dbData, error } = await supabaseBrowser
          .from("experiences")
          .select("*")
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (dbData && dbData.length > 0) {
          const mapped = dbData.map((exp: any, index: number) => {
            const categoryName = inferExperienceCategory(exp.title, exp.category);
            return {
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
                name: categoryName,
              },
              map: {
                lat: 55.2094559 + index * 0.01 - 0.03,
                lng: 61.5594641 + index * 0.01 - 0.03,
              },
            };
          });
          setExperiences(mapped);
        } else {
          const mappedDemo = DEMO_DATA.map((item, index) => {
            let city = "New York";
            if (index === 2 || index === 3) city = "Tokyo";
            else if (index === 4 || index === 5) city = "Paris";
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
        const mappedDemo = DEMO_DATA.map((item, index) => {
          let city = "New York";
          if (index === 2 || index === 3) city = "Tokyo";
          else if (index === 4 || index === 5) city = "Paris";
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
  }, [data]);

  const normalizedSelected = selectedCategories.map(normalizeCategoryKey);

  const filteredData = experiences.filter((item) => {
    if (activeTab !== "All" && item.city !== activeTab) return false;
    if (rangePrices.length === 2) {
      const priceUsd = parsePriceUsd(item.price);
      if (priceUsd < rangePrices[0] || priceUsd > rangePrices[1]) {
        return false;
      }
    }
    if (normalizedSelected.length > 0) {
      const itemCategory = normalizeCategoryKey(
        inferExperienceCategory(item.title, item.listingCategory?.name)
      );
      if (!normalizedSelected.includes(itemCategory)) {
        return false;
      }
    }
    if (
      !matchesSearchQuery(searchQuery, [
        item.title,
        item.address,
        item.city,
        item.listingCategory?.name,
      ])
    ) {
      return false;
    }
    return true;
  });

  const maxCatalogUsd = Math.max(
    100,
    Math.ceil(Math.max(...experiences.map((item) => parsePriceUsd(item.price)), 0) / 10) * 10
  );

  const totalPages = Math.max(1, Math.ceil(filteredData.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedData = filteredData.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const hasActiveFilters =
    rangePrices.length === 2 ||
    selectedCategories.length > 0 ||
    activeTab !== "All" ||
    searchQuery.trim() !== "";

  return (
    <div ref={gridTopRef} className={`nc-SectionGridFilterCard scroll-mt-24 ${className}`}>
      <div className="mb-8 lg:mb-11">
        <TabFilters
          rangePrices={rangePrices}
          setRangePrices={handleRangePricesChange}
          selectedCategories={selectedCategories}
          setSelectedCategories={handleCategoriesChange}
          maxUsd={maxCatalogUsd}
        />
      </div>
      {filteredData.length === 0 ? (
        <div className="text-center py-20 space-y-4">
          <p className="text-neutral-500 dark:text-neutral-400">
            {t("listingNoExperiencesMatch")}
          </p>
          {hasActiveFilters && (
            <ButtonSecondary onClick={handleClearFilters}>
              {t("listingClearFilters")}
            </ButtonSecondary>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 md:gap-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {paginatedData.map((stay) => (
              <ExperiencesCard key={stay.id} data={stay} />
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
