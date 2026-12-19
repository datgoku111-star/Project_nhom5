"use client";

import React, { FC, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import AnyReactComponent from "@/components/AnyReactComponent/AnyReactComponent";
import GoogleMapReact from "google-map-react";
import { DEMO_STAY_LISTINGS } from "@/data/listings";
import ButtonClose from "@/shared/ButtonClose";
import Checkbox from "@/shared/Checkbox";
import Pagination from "@/shared/Pagination";
import TabFilters from "./TabFilters";
import StayCard2 from "@/components/StayCard2";
import { supabaseBrowser } from "@/lib/supabase";
import {
  getRoomDisplayTitle,
  getRoomFeaturedImage,
  getRoomGalleryImages,
} from "@/lib/room-galleries";
import { StayDataType } from "@/data/types";
import { DEMO_AUTHORS } from "@/data/authors";
import { DEMO_STAY_CATEGORIES } from "@/data/taxonomies";

export interface SectionGridHasMapProps {}

const SectionGridHasMap: FC<SectionGridHasMapProps> = () => {
  const pathname = usePathname();
  const hideMap = pathname === "/listing-stay-map";
  const [currentHoverID, setCurrentHoverID] = useState<string | number>(-1);
  const [showFullMapFixed, setShowFullMapFixed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  const [stayData, setStayData] = useState<StayDataType[]>(DEMO_STAY_LISTINGS);
  const [typeOfPlace, setTypeOfPlace] = useState<string[]>([]);
  const [rangePrices, setRangePrices] = useState<number[]>([]);
  const [location, setLocation] = useState<string>("");
  const pageSize = 12;

  useEffect(() => {
    const fetchHotels = async () => {
      try {
        const { data: dbData, error } = await supabaseBrowser
          .from("hotel_rooms")
          .select("*")
          .order("created_at", { ascending: false });

        if (error) throw error;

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
            title: getRoomDisplayTitle(h.title),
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
            reviewStart: h.rating,
            reviewCount: 28,
            price: `$${(1.1 + ((h.id.split("").reduce((acc: number, ch: string) => acc + ch.charCodeAt(0), 0) % 19) * 0.1)).toFixed(2)}`,
            maxGuests: h.guests,
            bedrooms: h.beds,
            bathrooms: 3,
            saleOff: "-10% today",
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
    // 1. Price
    if (rangePrices.length === 2) {
      const priceNum = Number(stay.price.replace('$', '').trim());
      if (priceNum < rangePrices[0] || priceNum > rangePrices[1]) {
        return false;
      }
    }

    // 2. Location
    if (location.trim() !== "") {
      const address = stay.address || "";
      if (!address.toLowerCase().includes(location.toLowerCase().trim())) {
        return false;
      }
    }

    // 5. Type of place
    if (typeOfPlace.length > 0) {
      const categoryName = stay.listingCategory?.name || "";
      const isMatch = typeOfPlace.some((t) => {
        return categoryName.toLowerCase().includes(t.toLowerCase());
      });
      if (!isMatch) {
        return false;
      }
    }

    return true;
  });

  const totalPages = Math.ceil(filteredStays.length / pageSize);
  const paginatedStays = filteredStays.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  const handleTypeOfPlaceChange = (value: string[]) => {
    setCurrentPage(1);
    setTypeOfPlace(value);
  };

  const handleRangePricesChange = (value: number[]) => {
    setCurrentPage(1);
    setRangePrices(value);
  };

  const handleLocationChange = (value: string) => {
    setCurrentPage(1);
    setLocation(value);
  };

  return (
    <div>
      <div className="relative flex min-h-screen">
        {/* CARDSSSS */}
        <div
          className={`min-h-screen w-full flex-shrink-0 pt-10 lg:pt-16 xl:px-8 ${
            hideMap ? "" : "xl:w-[60%] 2xl:w-[60%] max-w-[1184px]"
          }`}
        >
          <div className="mb-8 lg:mb-11">
            <TabFilters
              typeOfPlace={typeOfPlace}
              setTypeOfPlace={handleTypeOfPlaceChange}
              rangePrices={rangePrices}
              setRangePrices={handleRangePricesChange}
              location={location}
              setLocation={handleLocationChange}
            />
          </div>
          {filteredStays.length === 0 ? (
            <div className="text-center py-20 text-neutral-500">
              No stays match your selected filters. Please try resetting your filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-5 2xl:gap-x-6 gap-y-8">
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
                currentPage={currentPage}
                onPageChange={setCurrentPage}
                totalPages={totalPages}
              />
            </div>
          )}
        </div>

        {!hideMap && !showFullMapFixed && (
          <div
            className={`flex xl:hidden items-center justify-center fixed bottom-16 md:bottom-8 left-1/2 transform -translate-x-1/2 px-6 py-2 bg-neutral-900 text-white shadow-2xl rounded-full z-30  space-x-3 text-sm cursor-pointer`}
            onClick={() => setShowFullMapFixed(true)}
          >
            <i className="text-lg las la-map"></i>
            <span>Show map</span>
          </div>
        )}

        {/* MAPPPPP */}
        {!hideMap && (
          <div
            className={`xl:flex-1 xl:static xl:block ${
              showFullMapFixed ? "fixed inset-0 z-50" : "hidden"
            }`}
          >
            {showFullMapFixed && (
              <ButtonClose
                onClick={() => setShowFullMapFixed(false)}
                className="bg-white absolute z-50 left-3 top-3 shadow-lg rounded-xl w-10 h-10"
              />
            )}

            <div className="fixed xl:sticky top-0 xl:top-[88px] left-0 w-full h-full xl:h-[calc(100vh-88px)] rounded-md overflow-hidden">
              <div className="absolute bottom-5 left-3 lg:bottom-auto lg:top-2.5 lg:left-1/2 transform lg:-translate-x-1/2 py-2 px-4 bg-white dark:bg-neutral-800 shadow-xl z-10 rounded-2xl min-w-max">
                <Checkbox
                  className="text-xs xl:text-sm"
                  name="xx"
                  label="Search as I move the map"
                />
              </div>
              <GoogleMapReact
                defaultZoom={12}
                defaultCenter={filteredStays.length > 0 ? filteredStays[0].map : (stayData[0]?.map || { lat: 55.2094559, lng: 61.5594641 })}
                bootstrapURLKeys={{
                  key: "AIzaSyAGVJfZMAKYfZ71nzL_v5i3LjTTWnCYwTY",
                }}
                yesIWantToUseGoogleMapApiInternals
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
              </GoogleMapReact>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default SectionGridHasMap;
