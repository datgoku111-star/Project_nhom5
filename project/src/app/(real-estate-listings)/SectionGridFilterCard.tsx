"use client";

import React, { FC, useEffect, useRef, useState, Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { DEMO_STAY_LISTINGS } from "@/data/listings";
import { StayDataType } from "@/data/types";
import Pagination from "@/shared/Pagination";
import TabFilters from "./TabFilters";
import Heading2 from "@/shared/Heading2";
import PropertyCardH from "@/components/PropertyCardH";
import { Route } from "next";

export interface SectionGridFilterCardProps {
  className?: string;
  data?: StayDataType[];
}

const DEMO_DATA: StayDataType[] = DEMO_STAY_LISTINGS.filter((_, i) => i < 8);
const PAGE_SIZE = 4;

function parsePageParam(raw: string | null): number {
  const num = Number(raw);
  return Number.isInteger(num) && num >= 1 ? num : 1;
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
  const [currentPage, setCurrentPage] = useState<number>(() =>
    parsePageParam(searchParams.get("page"))
  );

  useEffect(() => {
    setCurrentPage(parsePageParam(searchParams.get("page")));
  }, [searchParams]);

  const totalPages = Math.max(1, Math.ceil(data.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedData = data.slice(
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
    <div ref={gridTopRef} className={`nc-SectionGridFilterCard scroll-mt-24 ${className}`}>
      <Heading2
        heading={t("listingPropertyTokyoHeading")}
        subHeading={
          <span className="block text-neutral-500 dark:text-neutral-400 mt-3">
            {t("listingPropertySummary")}
            <span className="mx-2">·</span>
            {t("listingArchiveDateSample")}
          </span>
        }
      />

      <div className="mb-8 lg:mb-11">
        <TabFilters />
      </div>
      <div className="grid grid-cols-1 gap-6 md:gap-8 xl:grid-cols-2 ">
        {paginatedData.map((stay) => (
          <PropertyCardH key={stay.id} data={stay} />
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
