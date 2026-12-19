"use client";

import React, { Fragment, useState, useEffect, useMemo } from "react";
import { Dialog, Tab, Transition } from "@headlessui/react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { XMarkIcon } from "@heroicons/react/24/solid";
import { useRouter } from "next/navigation";
import ButtonSubmit from "./ButtonSubmit";
import { useTimeoutFn } from "react-use";
import StaySearchForm from "./(stay-search-form)/StaySearchForm";
import CarsSearchForm from "./(car-search-form)/CarsSearchForm";
import { useTranslation } from "react-i18next";
import { supabaseBrowser } from "@/lib/supabase";
import { DEMO_CAR_LISTINGS } from "@/data/listings";
import { matchesSearchQuery } from "@/lib/search-utils";
import {
  inferExperienceCategory,
  normalizeImageUrl,
  resolveCanonicalRoomPriceUsd,
} from "@/lib/listing-utils";
import { getRoomFeaturedImage, getRoomGalleryImages } from "@/lib/room-galleries";
import { getCarSpecs } from "@/lib/car-specs";
import { parsePriceUsd } from "@/lib/currency-range";
import { useCurrency } from "@/hooks/useCurrency";
import type { Route } from "next";

const MOBILE_TAB_KEYS = [
  "homeSearchTabStays",
  "homeSearchTabExperiences",
  "homeSearchTabCars",
] as const;

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  priceUsd: number;
  image: string;
  href: string;
  searchFields: Array<string | null | undefined>;
}

const HeroSearchForm2Mobile = () => {
  const { t } = useTranslation();
  const router = useRouter();
  const { formatPrice } = useCurrency();
  const [showModal, setShowModal] = useState(false);
  const [selectedTab, setSelectedTab] = useState(0);
  const [query, setQuery] = useState("");
  const [stays, setStays] = useState<SearchResultItem[]>([]);
  const [experiences, setExperiences] = useState<SearchResultItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);

  // FOR RESET ALL DATA WHEN CLICK CLEAR BUTTON
  const [showDialog, setShowDialog] = useState(false);
  let [, , resetIsShowingDialog] = useTimeoutFn(() => setShowDialog(true), 1);

  function closeModal() {
    setShowModal(false);
  }

  function openModal() {
    setShowModal(true);
  }

  // Build car index from DEMO_CAR_LISTINGS (same source as /listing-car)
  const cars = useMemo<SearchResultItem[]>(() => {
    return DEMO_CAR_LISTINGS.map((car) => {
      const specs = getCarSpecs({
        id: car.id,
        title: car.title,
        type: car.type,
        seats: car.seats,
        gearshift: car.gearshift,
      });
      const imgUrl =
        typeof car.featuredImage === "string"
          ? car.featuredImage
          : car.featuredImage
            ? (car.featuredImage as any).src || ""
            : "";
      const priceUsd = parsePriceUsd(car.price);
      const params = new URLSearchParams();
      if (car.id) params.set("id", String(car.id));
      params.set("title", car.title);
      params.set("price", String(priceUsd));
      if (imgUrl) params.set("img", imgUrl);
      params.set("seats", String(specs.seats));
      params.set("gearshift", car.gearshift);
      if (car.type) params.set("type", car.type);

      return {
        id: String(car.id),
        title: car.title,
        subtitle: [car.type, car.address].filter(Boolean).join(" • "),
        priceUsd,
        image: imgUrl,
        href: `${car.href}?${params.toString()}`,
        searchFields: [
          car.title,
          car.address,
          car.type,
          car.gearshift,
          car.listingCategory?.name,
        ],
      };
    });
  }, []);

  // Load real rooms & experiences from Supabase when modal opens
  useEffect(() => {
    if (!showModal || dataLoaded) return;
    let cancelled = false;

    const loadCatalog = async () => {
      setLoadingData(true);
      try {
        const [roomsRes, hotelRoomsResp, expResp] = await Promise.all([
          fetch("/api/rooms?all=true").catch(() => null),
          supabaseBrowser
            .from("hotel_rooms")
            .select("*")
            .order("created_at", { ascending: false }),
          supabaseBrowser
            .from("experiences")
            .select("*")
            .order("created_at", { ascending: false }),
        ]);

        if (cancelled) return;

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

        if (!hotelRoomsResp.error && Array.isArray(hotelRoomsResp.data)) {
          const stayItems: SearchResultItem[] = hotelRoomsResp.data.map(
            (h: any) => {
              const imgUrl = normalizeImageUrl(getRoomFeaturedImage(h)) || "";
              const gallery = getRoomGalleryImages(h);
              const priceUsd = resolveCanonicalRoomPriceUsd(
                basePriceByListing.get(h.id),
                h.price_per_night
              );
              const params = new URLSearchParams();
              params.set("id", String(h.id));
              params.set("title", h.title || "");
              params.set("price", String(priceUsd));
              if (imgUrl) params.set("img", imgUrl);
              if (h.address) params.set("address", h.address);
              if (h.beds !== undefined && h.beds !== null) {
                params.set("beds", String(h.beds));
              }
              if (gallery.length > 0) {
                params.set("gallery", gallery.join(","));
              }

              return {
                id: String(h.id),
                title: h.title || "",
                subtitle: h.address || "",
                priceUsd,
                image: imgUrl,
                href: `/listing-stay-detail?${params.toString()}`,
                searchFields: [h.title, h.address, h.description],
              };
            }
          );
          setStays(stayItems);
        }

        if (!expResp.error && Array.isArray(expResp.data)) {
          const expItems: SearchResultItem[] = expResp.data.map((exp: any) => {
            const safeCategory = inferExperienceCategory(
              exp.title,
              exp.category
            );
            const imgUrl = normalizeImageUrl(exp.image_url) || "";
            const priceUsd = Number(exp.price || 0);
            const params = new URLSearchParams();
            params.set("title", exp.title || "");
            params.set("price", String(priceUsd));
            if (imgUrl) params.set("img", imgUrl);
            params.set("category", safeCategory);
            if (exp.location) params.set("address", exp.location);

            return {
              id: String(exp.id),
              title: exp.title || "",
              subtitle: [exp.location, exp.city].filter(Boolean).join(" • "),
              priceUsd,
              image: imgUrl,
              href: `/listing-experiences-detail?${params.toString()}`,
              searchFields: [exp.title, exp.location, exp.city, safeCategory],
            };
          });
          setExperiences(expItems);
        }

        setDataLoaded(true);
      } catch (err) {
        console.error("Mobile search load error:", err);
      } finally {
        if (!cancelled) {
          setLoadingData(false);
        }
      }
    };

    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, [showModal, dataLoaded]);

  const activeItems =
    selectedTab === 0 ? stays : selectedTab === 1 ? experiences : cars;

  const trimmedQuery = query.trim();
  const filteredItems = useMemo(() => {
    if (!trimmedQuery) return [];
    return activeItems
      .filter((item) => matchesSearchQuery(trimmedQuery, item.searchFields))
      .slice(0, 6);
  }, [activeItems, trimmedQuery]);

  const handleSubmitSearch = () => {
    const basePath =
      selectedTab === 0
        ? "/listing-stay-map"
        : selectedTab === 1
          ? "/listing-experiences"
          : "/listing-car";
    const target = trimmedQuery
      ? `${basePath}?q=${encodeURIComponent(trimmedQuery)}`
      : basePath;
    closeModal();
    router.push(target as Route);
  };

  const handleSelectResult = (href: string) => {
    closeModal();
    router.push(href as Route);
  };

  const renderLiveResults = () => {
    if (!trimmedQuery) return null;

    if (loadingData && selectedTab !== 2) {
      return (
        <div className="mt-3 p-4 rounded-2xl bg-white dark:bg-neutral-800 shadow-sm text-center text-sm text-neutral-500">
          {t("searchLoadingResults")}
        </div>
      );
    }

    if (filteredItems.length === 0) {
      return (
        <div className="mt-3 p-4 rounded-2xl bg-white dark:bg-neutral-800 shadow-sm text-center text-sm text-neutral-500">
          {t("searchNoResults")}
        </div>
      );
    }

    return (
      <div className="mt-3 rounded-2xl bg-white dark:bg-neutral-800 shadow-lg divide-y divide-neutral-100 dark:divide-neutral-700 overflow-hidden">
        {filteredItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelectResult(item.href)}
            className="w-full p-3 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-700/60 transition-colors"
          >
            {item.image ? (
              <img
                src={item.image}
                alt={item.title}
                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-neutral-200 dark:bg-neutral-700"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl bg-neutral-200 dark:bg-neutral-700 shrink-0 flex items-center justify-center">
                <MagnifyingGlassIcon className="w-5 h-5 text-neutral-500" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                {item.title}
              </div>
              {item.subtitle && (
                <div className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                  {item.subtitle}
                </div>
              )}
            </div>
            {item.priceUsd > 0 && (
              <div className="text-xs font-bold text-primary-6000 dark:text-primary-400 shrink-0">
                {formatPrice(item.priceUsd, "USD")}
              </div>
            )}
          </button>
        ))}
      </div>
    );
  };

  const renderButtonOpenModal = () => {
    return (
      <button
        onClick={openModal}
        className="relative flex items-center w-full border border-neutral-200 dark:border-neutral-6000 px-4 py-2 pr-11 rounded-full shadow-lg"
      >
        <MagnifyingGlassIcon className="flex-shrink-0 w-5 h-5" />

        <div className="ml-3 flex-1 text-left overflow-hidden">
          <span className="block font-medium text-sm">
            {t("homeSearchButton")}
          </span>
          <span className="block mt-0.5 text-xs font-light text-neutral-500 dark:text-neutral-400">
            <span className="line-clamp-1">
              {`${t("homeSearchTabStays")} • ${t("homeSearchTabExperiences")} • ${t("homeSearchTabCars")}`}
            </span>
          </span>
        </div>

        <span className="absolute right-2 top-1/2 transform -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full border border-neutral-200 dark:border-neutral-6000 dark:text-neutral-300">
          <svg
            viewBox="0 0 16 16"
            aria-hidden="true"
            role="presentation"
            focusable="false"
            className="block w-4 h-4"
            fill="currentColor"
          >
            <path d="M5 8c1.306 0 2.418.835 2.83 2H14v2H7.829A3.001 3.001 0 1 1 5 8zm0 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2zm6-8a3 3 0 1 1-2.829 4H2V4h6.17A3.001 3.001 0 0 1 11 2zm0 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"></path>
          </svg>
        </span>
      </button>
    );
  };

  return (
    <div className="HeroSearchForm2Mobile">
      {renderButtonOpenModal()}
      <Transition appear show={showModal} as={Fragment}>
        <Dialog
          as="div"
          className="HeroSearchFormMobile__Dialog relative z-max"
          onClose={closeModal}
        >
          <div className="fixed inset-0 bg-neutral-100 dark:bg-neutral-900">
            <div className="flex h-full">
              <Transition.Child
                as={Fragment}
                enter="ease-out transition-transform"
                enterFrom="opacity-0 translate-y-52"
                enterTo="opacity-100 translate-y-0"
                leave="ease-in transition-transform"
                leaveFrom="opacity-100 translate-y-0"
                leaveTo="opacity-0 translate-y-52"
              >
                <Dialog.Panel className="relative h-full overflow-hidden flex-1 flex flex-col justify-between ">
                  {showDialog && (
                    <Tab.Group
                      manual
                      selectedIndex={selectedTab}
                      onChange={setSelectedTab}
                    >
                      <div className="absolute left-4 top-4">
                        <button type="button" onClick={closeModal}>
                          <XMarkIcon className="w-5 h-5 text-black dark:text-white" />
                        </button>
                      </div>

                      <Tab.List className="pt-12 flex w-full justify-center font-semibold text-sm sm:text-base text-neutral-500 dark:text-neutral-400 space-x-6 sm:space-x-8">
                        {MOBILE_TAB_KEYS.map((itemKey, index) => (
                          <Tab key={index} as={Fragment}>
                            {({ selected }) => (
                              <div className="relative focus:outline-none focus-visible:ring-0 outline-none select-none cursor-pointer">
                                <div
                                  className={`${
                                    selected
                                      ? "text-black dark:text-white"
                                      : ""
                                  }`}
                                >
                                  {t(itemKey)}
                                </div>
                                {selected && (
                                  <span className="absolute inset-x-0 top-full border-b-2 border-black dark:border-white"></span>
                                )}
                              </div>
                            )}
                          </Tab>
                        ))}
                      </Tab.List>
                      <div className="flex-1 pt-3 px-1.5 sm:px-4 flex overflow-hidden">
                        <Tab.Panels className="flex-1 overflow-y-auto hiddenScrollbar py-4">
                          <Tab.Panel>
                            <div className="transition-opacity animate-[myblur_0.4s_ease-in-out]">
                              <StaySearchForm
                                value={query}
                                onChange={setQuery}
                                onSubmit={handleSubmitSearch}
                                placeholder={t("searchRoomsPlaceholder")}
                              />
                              {renderLiveResults()}
                            </div>
                          </Tab.Panel>
                          <Tab.Panel>
                            <div className="transition-opacity animate-[myblur_0.4s_ease-in-out]">
                              <StaySearchForm
                                value={query}
                                onChange={setQuery}
                                onSubmit={handleSubmitSearch}
                                placeholder={t("searchExperiencesPlaceholder")}
                              />
                              {renderLiveResults()}
                            </div>
                          </Tab.Panel>
                          <Tab.Panel>
                            <div className="transition-opacity animate-[myblur_0.4s_ease-in-out]">
                              <CarsSearchForm
                                value={query}
                                onChange={setQuery}
                                onSubmit={handleSubmitSearch}
                              />
                              {renderLiveResults()}
                            </div>
                          </Tab.Panel>
                        </Tab.Panels>
                      </div>
                      <div className="px-4 py-3 bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-700 flex justify-between">
                        <button
                          type="button"
                          className="underline font-semibold flex-shrink-0"
                          onClick={() => {
                            setQuery("");
                            setShowDialog(false);
                            resetIsShowingDialog();
                          }}
                        >
                          {t("searchClearAll")}
                        </button>
                        <ButtonSubmit onClick={handleSubmitSearch} />
                      </div>
                    </Tab.Group>
                  )}
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </div>
  );
};

export default HeroSearchForm2Mobile;
