"use client";

import React, { FC, useState, useEffect } from "react";
import { DEMO_EXPERIENCES_LISTINGS } from "@/data/listings";
import { ExperiencesDataType } from "@/data/types";
import Pagination from "@/shared/Pagination";
import TabFilters from "./TabFilters";
import ExperiencesCard from "@/components/ExperiencesCard";
import HeaderFilter from "@/components/HeaderFilter";
import { supabaseBrowser } from "@/lib/supabase";
import { DEMO_AUTHORS } from "@/data/authors";
import { DEMO_EXPERIENCES_CATEGORIES } from "@/data/taxonomies";

export interface SectionGridFilterCardProps {
  className?: string;
  data?: ExperiencesDataType[];
}

const DEMO_DATA: ExperiencesDataType[] = DEMO_EXPERIENCES_LISTINGS.filter(
  (_, i) => i < 8
);

const SectionGridFilterCard: FC<SectionGridFilterCardProps> = ({
  className = "",
  data = DEMO_DATA,
}) => {
  const [activeTab, setActiveTab] = useState("All");
  const [experiences, setExperiences] = useState<ExperiencesDataType[]>([]);

  useEffect(() => {
    if (data && data !== DEMO_DATA) {
      const mappedInitial = data.map((item, index) => {
        let city = "New York";
        if (index === 2 || index === 3) city = "Tokyo";
        else if (index === 4 || index === 5) city = "Paris";
        else if (index >= 6) city = "London";
        return { ...item, city };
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
          const hanoiTitles = [
            "Ẩm thực Phố Cổ Hà Nội về đêm",
            "Tour xích lô dạo quanh Hồ Hoàn Kiếm",
            "Trải nghiệm pha cà phê trứng truyền thống",
            "Lớp học nấu phở bò & bún chả Hà Nội",
            "Thư giãn Spa & xông hơi thảo dược",
            "Ngắm hoàng hôn Hồ Tây bằng thuyền",
            "Khám phá Văn Miếu & Hoàng Thành Thăng Long",
            "Thưởng thức múa rối nước Thăng Long",
            "Đạp xe khám phá làng gốm Bát Tràng",
            "Trà chiều tại Rooftop Bar trung tâm Hà Nội",
            "Tour chụp ảnh áo dài tại Phố Cổ",
            "Thưởng thức nhạc sống & Jazz tại phòng trà",
          ];
          const hanoiAddresses = [
            "Hoàn Kiếm, Hà Nội",
            "Phố Cổ, Hoàn Kiếm, Hà Nội",
            "Tây Hồ, Hà Nội",
            "Ba Đình, Hà Nội",
            "Hai Bà Trưng, Hà Nội",
            "Đống Đa, Hà Nội",
          ];
          const mapped = dbData.map((exp: any, index: number) => ({
            id: exp.id,
            authorId: 10,
            date: "May 20, 2021",
            href: "/listing-experiences-detail" as any,
            listingCategoryId: 17,
            title: hanoiTitles[index % hanoiTitles.length],
            featuredImage: exp.image_url,
            galleryImgs: [
              exp.image_url,
              "https://images.pexels.com/photos/1268871/pexels-photo-1268871.jpeg?auto=compress&cs=tinysrgb&dpr=1&w=500"
            ],
            commentCount: 70,
            viewCount: 602,
            like: false,
            address: hanoiAddresses[index % hanoiAddresses.length],
            city: exp.city,
            reviewStart: exp.rating,
            reviewCount: exp.review_count || 28,
            price: `$${(1.1 + ((String(exp.id).split("").reduce((acc: number, ch: string) => acc + ch.charCodeAt(0), 0) % 19) * 0.1)).toFixed(2)}`,
            maxGuests: exp.guests,
            isAds: null,
            saleOff: null,
            author: DEMO_AUTHORS[0],
            listingCategory: DEMO_EXPERIENCES_CATEGORIES[0],
            map: { 
              lat: 55.2094559 + (index * 0.01) - 0.03, 
              lng: 61.5594641 + (index * 0.01) - 0.03 
            }
          }));
          setExperiences(mapped);
        } else {
          const mappedDemo = DEMO_DATA.map((item, index) => {
            let city = "New York";
            if (index === 2 || index === 3) city = "Tokyo";
            else if (index === 4 || index === 5) city = "Paris";
            else if (index >= 6) city = "London";
            return { ...item, city };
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
          return { ...item, city };
        });
        setExperiences(mappedDemo);
      }
    };
    fetchExperiences();
  }, [data]);

  const [rangePrices, setRangePrices] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 8;

  const filteredData = experiences.filter((item) => {
    if (activeTab !== "All" && item.city !== activeTab) return false;
    if (rangePrices.length === 2) {
      const priceNum =
        parseFloat(String(item.price).replace(/[^0-9.]/g, "")) || 0;
      if (priceNum < rangePrices[0] || priceNum > rangePrices[1]) {
        return false;
      }
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredData.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedData = filteredData.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  return (
    <div className={`nc-SectionGridFilterCard ${className}`}>
      <div className="mb-8 lg:mb-11">
        <TabFilters
          rangePrices={rangePrices}
          setRangePrices={(val) => {
            setRangePrices(val);
            setCurrentPage(1);
          }}
        />
      </div>
      <div className="grid grid-cols-1 gap-6 md:gap-8 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {paginatedData.map((stay) => (
          <ExperiencesCard key={stay.id} data={stay} />
        ))}
      </div>
      <div className="flex mt-16 justify-center items-center">
        <nav className="nc-Pagination inline-flex space-x-1 text-base font-medium">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => {
            const isActive = page === safePage;
            return (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`inline-flex w-11 h-11 items-center justify-center rounded-full focus:outline-none ${
                  isActive
                    ? "bg-primary-6000 text-white"
                    : "bg-white hover:bg-neutral-100 border border-neutral-200 text-neutral-6000 dark:text-neutral-400 dark:bg-neutral-900 dark:hover:bg-neutral-800 dark:border-neutral-700"
                }`}
              >
                {page}
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};

export default SectionGridFilterCard;
