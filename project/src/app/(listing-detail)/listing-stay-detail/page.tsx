"use client";

import React, { FC, Fragment, useState, useEffect, Suspense, useMemo } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { ArrowRightIcon, Squares2X2Icon } from "@heroicons/react/24/outline";
import { useAuth } from "@/lib/auth-context";
import { useCurrency } from "@/hooks/useCurrency";
import CommentListing from "@/components/CommentListing";
import FiveStartIconForRate from "@/components/FiveStartIconForRate";
import StartRating from "@/components/StartRating";
import Avatar from "@/shared/Avatar";
import Badge from "@/shared/Badge";
import ButtonCircle from "@/shared/ButtonCircle";
import ButtonPrimary from "@/shared/ButtonPrimary";
import ButtonSecondary from "@/shared/ButtonSecondary";
import ButtonClose from "@/shared/ButtonClose";
import Input from "@/shared/Input";
import LikeSaveBtns from "@/components/LikeSaveBtns";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import { Amenities_demos, PHOTOS } from "./constant";
import StayDatesRangeInput from "./StayDatesRangeInput";
import GuestsInput from "./GuestsInput";
import SectionDateRange from "../SectionDateRange";
import { Route } from "next";
import { supabaseBrowser } from "@/lib/supabase";
import { getRoomFeaturedImage, getRoomGalleryImages } from "@/lib/room-galleries";
import { GuestsObject } from "../../(client-components)/type";
import {
  localizeStayCategory,
  resolveCanonicalRoomPriceUsd,
} from "@/lib/listing-utils";
import { resolveAppLanguage, toFormattingLocale } from "@/lib/locale";
import { buildGoogleMapsEmbedUrl } from "@/lib/map-utils";

export interface ListingStayDetailPageProps {}

const ListingStayDetailPage: FC<ListingStayDetailPageProps> = ({}) => {
  const { formatPrice } = useCurrency();
  const { t, i18n } = useTranslation();
  const dateLocale = toFormattingLocale(
    resolveAppLanguage(i18n.resolvedLanguage || i18n.language)
  );
  const formatRoomStatus = (status: string) => {
    switch (status) {
      case "AVAILABLE":
        return t("listingDetailStatusAvailable");
      case "IN_USE":
        return t("listingDetailStatusInUse");
      case "DIRTY":
        return t("listingDetailStatusDirty");
      case "CLEANING":
        return t("listingDetailStatusCleaning");
      case "MAINTENANCE":
        return t("listingDetailStatusMaintenance");
      default:
        return status;
    }
  };
  const getRoomBedTypeLabel = (notes?: string | null): string | null => {
    if (!notes) return null;
    const prefix = notes.split("|")[0]?.trim().toUpperCase();
    if (prefix === "SINGLE") return t("listingDetailRoomSingle");
    if (prefix === "DOUBLE") return t("listingDetailRoomDouble");
    return null;
  };
  const searchParams = useSearchParams();
  const idParam = searchParams.get("id") || "";
  const titleParam = searchParams.get("title") || "Beach House in Collingwood";
  const priceParam = searchParams.get("price") || "119";
  const imgParam = getRoomFeaturedImage(titleParam, searchParams.get("img") || "");
  const categoryParam = searchParams.get("category") || "Wooden house";
  const displayCategory = localizeStayCategory(categoryParam, t);
  const addressParam = searchParams.get("address") || "Tokyo, Jappan";
  const bedsParam = searchParams.get("beds") || "6";
  const galleryParam = getRoomGalleryImages(
    titleParam,
    searchParams.get("gallery")?.split(",") || PHOTOS
  );

  const parseDateQueryParam = (value: string | null): Date | null => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split("-").map(Number);
    const parsed = new Date(year, month - 1, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  };
  const checkInQuery = parseDateQueryParam(searchParams.get("checkIn"));
  const checkOutQuery = parseDateQueryParam(searchParams.get("checkOut"));
  const hasValidDateRange =
    Boolean(checkInQuery && checkOutQuery && checkOutQuery > checkInQuery);

  const [startDate, setStartDate] = useState<Date | null>(
    () => (hasValidDateRange ? checkInQuery : new Date())
  );
  const [endDate, setEndDate] = useState<Date | null>(
    () =>
      hasValidDateRange
        ? checkOutQuery
        : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
  );
  const [guests, setGuests] = useState<GuestsObject>(() => ({
    guestAdults: Math.max(1, Number(searchParams.get("adults")) || 2),
    guestChildren: searchParams.has("children")
      ? Math.max(0, Number(searchParams.get("children")) || 0)
      : 1,
    guestInfants: searchParams.has("infants")
      ? Math.max(0, Number(searchParams.get("infants")) || 0)
      : 1,
  }));
  const [availableRooms, setAvailableRooms] = useState<any[]>([]);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const [hotelRoomData, setHotelRoomData] = useState<any>(null);
  const [occupancyData, setOccupancyData] = useState<any[]>([]);
  const [liveRoom, setLiveRoom] = useState<any>(null);

  const listingId = idParam || hotelRoomData?.id || "";

  const allRoomsOfListing = useMemo(() => {
    if (!listingId) return [];
    return occupancyData.filter((r) => r.hotel_room_id === listingId);
  }, [occupancyData, listingId]);

  const selectedRoomData = useMemo(() => {
    return availableRooms.find(r => r.id === selectedRoomId) || null;
  }, [availableRooms, selectedRoomId]);

  // 1. Fetch static hotel product data from DB (prefer direct id match)
  useEffect(() => {
    let active = true;
    const fetchHotelRoom = async () => {
      setHotelRoomData(null);
      try {
        const query = supabaseBrowser.from("hotel_rooms").select("*");
        const { data } = idParam
          ? await query.eq("id", idParam).maybeSingle()
          : await query.eq("title", titleParam).maybeSingle();
        if (active && data) {
          setHotelRoomData(data);
        }
      } catch (err) {
        console.error("Failed to fetch hotel room info:", err);
      }
    };
    fetchHotelRoom();
    return () => {
      active = false;
    };
  }, [idParam, titleParam]);

  // 2. Fetch occupancy calendar for all rooms
  const fetchOccupancyData = async () => {
    try {
      const res = await fetch("/api/rooms/occupancy");
      if (res.ok) {
        const data = await res.json();
        setOccupancyData(data || []);
      }
    } catch (err) {
      console.error("Failed to fetch room occupancy:", err);
    }
  };

  useEffect(() => {
    fetchOccupancyData();
  }, []);

  // 2.5 Fetch specific live room info matching the title
  useEffect(() => {
    const fetchLiveRoom = async () => {
      try {
        const res = await fetch("/api/rooms?all=true");
        if (res.ok) {
          const rooms = await res.json();
          const getRoomNumberByTitle = (title: string): string => {
            const t = title.toLowerCase();
            if (t.includes("cedars")) return "101";
            if (t.includes("ship & castle") || t.includes("ship and castle")) return "102";
            if (t.includes("bell")) return "103";
            if (t.includes("windmill")) return "201";
            if (t.includes("holiday inn")) return "202";
            if (t.includes("half moon")) return "203";
            if (t.includes("white horse")) return "301";
            if (t.includes("unicorn")) return "302";
            return "101";
          };
          const num = getRoomNumberByTitle(titleParam);
          const found = (rooms || []).find((r: any) => r.room_number === num);
          if (found) {
            setLiveRoom(found);
          }
        }
      } catch (err) {
        console.error("Failed to load live room info for detail page:", err);
      }
    };
    fetchLiveRoom();

    const channel = supabaseBrowser
      .channel("live_rooms_detail")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms" },
        (payload) => {
          console.log("Realtime room change on detail page:", payload);
          fetchLiveRoom();
        }
      )
      .subscribe();

    return () => {
      supabaseBrowser.removeChannel(channel);
    };
  }, [titleParam]);
  // 3. Check live rooms available for selected dates (strictly scoped to this listing)
  useEffect(() => {
    if (!startDate || !endDate || !listingId) {
      setAvailableRooms([]);
      setSelectedRoomId("");
      return;
    }
    const checkInStr = startDate.toISOString().split("T")[0];
    const checkOutStr = endDate.toISOString().split("T")[0];

    const checkAvailability = async () => {
      setCheckingAvailability(true);
      try {
        const res = await fetch(
          `/api/rooms?checkIn=${checkInStr}&checkOut=${checkOutStr}&hotelRoomId=${encodeURIComponent(listingId)}`
        );
        if (res.ok) {
          const data = await res.json();
          const roomsToUse = (data || []).filter(
            (r: any) => r.hotel_room_id === listingId
          );
          setAvailableRooms(roomsToUse);

          if (roomsToUse.length > 0) {
            // Keep selected room if it is still available, otherwise default to first available
            setSelectedRoomId((prevId) => {
              const stillAvailable = roomsToUse.some((r: any) => r.id === prevId);
              return stillAvailable ? prevId : roomsToUse[0].id;
            });
          } else {
            setSelectedRoomId("");
          }
        }
        // Refresh occupancy calendar too
        fetchOccupancyData();
      } catch (err) {
        console.error("Failed to check room availability:", err);
      } finally {
        setCheckingAvailability(false);
      }
    };

    checkAvailability();
  }, [startDate, endDate, listingId]);

  let [isOpenModalAmenities, setIsOpenModalAmenities] = useState(false);

  const thisPathname = usePathname();
  const router = useRouter();

  const { user } = useAuth();
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [commentInput, setCommentInput] = useState("");
  const [ratingInput, setRatingInput] = useState(5);
  const [submitLoading, setSubmitLoading] = useState(false);

  useEffect(() => {
    const fetchFeedbacks = async () => {
      try {
        const res = await fetch(
          `/api/feedbacks?title=${encodeURIComponent(titleParam)}`,
        );
        if (res.ok) {
          const data = await res.json();
          setFeedbacks(data);
        }
      } catch (err) {
        console.error("Failed to fetch feedbacks:", err);
      }
    };
    fetchFeedbacks();
  }, [titleParam]);

  const excludeDateIntervals = useMemo(() => {
    if (!selectedRoomData || !occupancyData) return [];
    const roomOcc = occupancyData.find((r) => r.id === selectedRoomData.id);
    if (!roomOcc || !roomOcc.bookedRanges) return [];
    return roomOcc.bookedRanges.map((range: any) => ({
      start: new Date(range.checkIn),
      end: new Date(range.checkOut),
    }));
  }, [selectedRoomData, occupancyData]);

  // Reuse hotelRoomData (loaded via select("*")) instead of querying the
  // optional google_map_url column directly, which may not exist yet in DB.
  const displayAddress = useMemo(() => {
    return hotelRoomData?.location || addressParam || "Tokyo, Japan";
  }, [hotelRoomData, addressParam]);

  const mapEmbedUrl = useMemo(() => {
    const fallbackQuery =
      displayAddress || `${titleParam} ${addressParam}`.trim() || "Tokyo, Japan";
    const storedMapUrl =
      typeof hotelRoomData?.google_map_url === "string"
        ? hotelRoomData.google_map_url
        : "";
    return buildGoogleMapsEmbedUrl(storedMapUrl, fallbackQuery);
  }, [hotelRoomData, displayAddress, titleParam, addressParam]);

  const externalMapUrl = useMemo(() => {
    const storedMapUrl =
      typeof hotelRoomData?.google_map_url === "string"
        ? hotelRoomData.google_map_url.trim()
        : "";
    if (/^https?:\/\//i.test(storedMapUrl)) {
      return storedMapUrl;
    }
    const query =
      displayAddress || `${titleParam} ${addressParam}`.trim() || "Tokyo, Japan";
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
  }, [hotelRoomData, displayAddress, titleParam, addressParam]);

  const handleSubmitFeedback = async () => {
    if (!user) {
      alert(t("listingDetailLoginToComment"));
      return;
    }
    if (!commentInput.trim()) {
      alert(t("listingDetailCommentRequired"));
      return;
    }

    setSubmitLoading(true);
    try {
      const res = await fetch("/api/feedbacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          comment: commentInput,
          rating: ratingInput,
          listing_title: titleParam,
          room_id: selectedRoomId || searchParams.get("id") || undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || t("listingDetailCommentSubmitError"));
      }

      const newFeedback = await res.json();
      setFeedbacks((prev) => [newFeedback, ...prev]);
      setCommentInput("");
    } catch (err: any) {
      alert(err.message || t("listingDetailCommentGeneralError"));
    } finally {
      setSubmitLoading(false);
    }
  };

  function closeModalAmenities() {
    setIsOpenModalAmenities(false);
  }

  function openModalAmenities() {
    setIsOpenModalAmenities(true);
  }

  const handleOpenModalImageGallery = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("modal", "PHOTO_TOUR_SCROLLABLE");
    router.push(`${thisPathname}?${params.toString()}` as Route, {
      scroll: false,
    });
  };

  const renderSection1 = () => {
    return (
      <div className="listingSection__wrap !space-y-6">
        {/* 1 */}
        <div className="flex justify-between items-center">
          <Badge name={displayCategory} />
          <LikeSaveBtns
            itemId={searchParams.get("id") || selectedRoomId || undefined}
            itemType="stay"
          />
        </div>

        {/* 2 */}
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold">
          {titleParam}
        </h2>

        {/* 3 */}
        <div className="flex items-center space-x-4">
          <StartRating />
          <span>·</span>
          <span>
            <i className="las la-map-marker-alt"></i>
            <span className="ml-1"> {displayAddress}</span>
          </span>
        </div>

        {/* 5 */}
        <div className="w-full border-b border-neutral-100 dark:border-neutral-700" />

        {/* 6 */}
        <div className="flex items-center justify-between xl:justify-start space-x-8 xl:space-x-12 text-sm text-neutral-700 dark:text-neutral-300">
          <div className="flex items-center space-x-3">
            <i className=" las la-door-closed text-2xl"></i>
            <span className=" ">
              <span className="hidden sm:inline-block">{displayCategory}</span>
              <span className="sm:hidden">{displayCategory}</span>
            </span>
          </div>
          <div className="flex items-center space-x-3">
            <i className=" las la-bath text-2xl"></i>
            <span className=" ">
              3{" "}
              <span className="hidden sm:inline-block">
                {t("listingDetailBaths")}
              </span>
            </span>
          </div>
          <div className="flex items-center space-x-3">
            <i className=" las la-door-open text-2xl"></i>
            <span className=" ">
              2{" "}
              <span className="hidden sm:inline-block">
                {t("listingDetailBedrooms")}
              </span>
            </span>
          </div>
        </div>
      </div>
    );
  };

  const getStayDescription = () => {
    const formattedNightPrice = formatPrice(Number(priceParam) || 119, "USD");
    const p1 = t("stayDescP1", {
      title: titleParam,
      category: displayCategory.toLowerCase(),
      address: displayAddress,
      price: formattedNightPrice,
    });
    const p2 = t("stayDescP2", { beds: bedsParam });
    const p3 = t("stayDescP3", { title: titleParam });

    return { p1, p2, p3 };
  };

  const renderSection2 = () => {
    const { p1, p2, p3 } = getStayDescription();
    return (
      <div className="listingSection__wrap">
        <h2 className="text-2xl font-semibold">
          {t("listingDetailStayInformation")}
        </h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
        <div className="text-neutral-6000 dark:text-neutral-300 space-y-4">
          <p>{p1}</p>
          <p>{p2}</p>
          <p>{p3}</p>
        </div>
      </div>
    );
  };

  const renderSection3 = () => {
    return (
      <div className="listingSection__wrap">
        <div>
          <h2 className="text-2xl font-semibold">
            {t("listingDetailAmenities")}
          </h2>
          <span className="block mt-2 text-neutral-500 dark:text-neutral-400">
            {t("listingDetailAmenitiesSubtitle")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
        {/* 6 */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 text-sm text-neutral-700 dark:text-neutral-300 ">
          {Amenities_demos.filter((_, i) => i < 12).map((item) => (
            <div key={item.nameKey} className="flex items-center space-x-3">
              <i className={`text-3xl las ${item.icon}`}></i>
              <span className=" ">{t(item.nameKey)}</span>
            </div>
          ))}
        </div>

        {/* ----- */}
        {Amenities_demos.length > 12 && (
          <>
            <div className="w-14 border-b border-neutral-200"></div>
            <div>
              <ButtonSecondary onClick={openModalAmenities}>
                {t("listingDetailViewMoreAmenities", {
                  count: Amenities_demos.length,
                })}
              </ButtonSecondary>
            </div>
          </>
        )}
        {renderMotalAmenities()}
      </div>
    );
  };

  const renderMotalAmenities = () => {
    return (
      <Transition appear show={isOpenModalAmenities} as={Fragment}>
        <Dialog
          as="div"
          className="fixed inset-0 z-50 overflow-y-auto"
          onClose={closeModalAmenities}
        >
          <div className="min-h-screen px-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0"
              enterTo="opacity-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
            >
              <Dialog.Overlay className="fixed inset-0 bg-black bg-opacity-40" />
            </Transition.Child>

            {/* This element is to trick the browser into centering the modal contents. */}
            <span
              className="inline-block h-screen align-middle"
              aria-hidden="true"
            >
              &#8203;
            </span>
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <div className="inline-block py-8 h-screen w-full max-w-4xl">
                <div className="inline-flex pb-2 flex-col w-full text-left align-middle transition-all transform overflow-hidden rounded-2xl bg-white dark:bg-neutral-900 dark:border dark:border-neutral-700 dark:text-neutral-100 shadow-xl h-full">
                  <div className="relative flex-shrink-0 px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 text-center">
                    <h3
                      className="text-lg font-medium leading-6 text-gray-900 dark:text-neutral-100"
                      id="headlessui-dialog-title-70"
                    >
                      {t("listingDetailAmenities")}
                    </h3>
                    <span className="absolute left-3 top-3">
                      <ButtonClose onClick={closeModalAmenities} />
                    </span>
                  </div>
                  <div className="px-8 overflow-auto text-neutral-700 dark:text-neutral-300 divide-y divide-neutral-200 dark:divide-neutral-800">
                    {Amenities_demos.map((item) => (
                      <div
                        key={item.nameKey}
                        className="flex items-center py-2.5 sm:py-4 lg:py-5 space-x-5 lg:space-x-8"
                      >
                        <i
                          className={`text-4xl text-neutral-6000 las ${item.icon}`}
                        ></i>
                        <span>{t(item.nameKey)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Transition.Child>
          </div>
        </Dialog>
      </Transition>
    );
  };

  const renderSectionOccupancySchedule = () => {
    return (
      <div className="listingSection__wrap !space-y-6">
        <div>
          <h2 className="text-2xl font-semibold">{t("listingDetailAvailabilitySchedule")}</h2>
          <span className="block mt-2 text-neutral-500 dark:text-neutral-400">
            {t("listingDetailAvailabilityScheduleSub")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />
        
        <div className="overflow-x-auto rounded-2xl border border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-sm">
          <table className="min-w-full divide-y divide-neutral-200 dark:divide-neutral-800 text-left text-sm text-neutral-500 dark:text-neutral-400">
            <thead className="bg-neutral-50 dark:bg-neutral-800/80 text-xs font-semibold text-neutral-700 dark:text-neutral-300 uppercase tracking-wider">
              <tr>
                <th scope="col" className="px-6 py-4">{t("listingDetailColRoomFloor")}</th>
                <th scope="col" className="px-6 py-4">{t("listingDetailColRoomType")}</th>
                <th scope="col" className="px-6 py-4">{t("listingDetailColToday")}</th>
                <th scope="col" className="px-6 py-4">{t("listingDetailColUpcomingBookings")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800 bg-white dark:bg-neutral-900/40">
              {allRoomsOfListing.length > 0 ? (
                allRoomsOfListing.map((room) => {
                  const todayStr = new Date().toISOString().split("T")[0];
                  const isOccupiedToday = room.bookedRanges?.some((b: any) => {
                    return todayStr >= b.checkIn && todayStr < b.checkOut;
                  });

                  return (
                    <tr key={room.id} className="hover:bg-neutral-50/50 dark:hover:bg-neutral-800/20 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap font-medium text-neutral-900 dark:text-neutral-100">
                        <span className="font-bold text-neutral-900 dark:text-white">{t("listingDetailRoomLabel", { number: room.room_number })}</span> <span className="text-xs text-neutral-400">({t("listingDetailFloorLabel", { floor: room.floor })})</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200">
                          {room.room_type || "Standard"}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {(() => {
                          if (room.status === 'CLEANING') {
                            return (
                              <span className="inline-flex items-center text-xs font-semibold text-purple-600 dark:text-purple-400">
                                <span className="w-1.5 h-1.5 rounded-full bg-purple-600 dark:bg-purple-400 mr-1.5 animate-pulse"></span>
                                {formatRoomStatus('CLEANING')}
                              </span>
                            );
                          }
                          if (room.status === 'DIRTY') {
                            return (
                              <span className="inline-flex items-center text-xs font-semibold text-red-600 dark:text-red-400">
                                <span className="w-1.5 h-1.5 rounded-full bg-red-600 dark:bg-red-400 mr-1.5 animate-pulse"></span>
                                {formatRoomStatus('DIRTY')}
                              </span>
                            );
                          }
                          if (room.status === 'MAINTENANCE') {
                            return (
                              <span className="inline-flex items-center text-xs font-semibold text-amber-600 dark:text-amber-400">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-600 dark:bg-amber-400 mr-1.5"></span>
                                {formatRoomStatus('MAINTENANCE')}
                              </span>
                            );
                          }
                          if (isOccupiedToday) {
                            return (
                              <span className="inline-flex items-center text-xs font-semibold text-blue-600 dark:text-blue-400">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-600 dark:bg-blue-400 mr-1.5 animate-pulse"></span>
                                {formatRoomStatus('IN_USE')}
                              </span>
                            );
                          }
                          return (
                            <span className="inline-flex items-center text-xs font-semibold text-green-600 dark:text-green-400">
                              <span className="w-1.5 h-1.5 rounded-full bg-green-600 dark:bg-green-400 mr-1.5"></span>
                              {formatRoomStatus('AVAILABLE')}
                            </span>
                          );
                        })()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {room.bookedRanges && room.bookedRanges.length > 0 ? (
                            room.bookedRanges.map((b: any, idx: number) => {
                              const checkInFormatted = new Date(b.checkIn).toLocaleDateString(dateLocale, {
                                day: "2-digit",
                                month: "2-digit"
                              });
                              const checkOutFormatted = new Date(b.checkOut).toLocaleDateString(dateLocale, {
                                day: "2-digit",
                                month: "2-digit"
                              });
                              return (
                                <span 
                                  key={idx} 
                                  className="inline-flex items-center px-2.5 py-1 m-1 rounded-lg text-xs font-mono font-medium bg-red-50 text-red-700 border border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-900/50 shadow-sm"
                                >
                                  {checkInFormatted} → {checkOutFormatted}
                                </span>
                              );
                            })
                          ) : (
                            <span className="text-xs text-neutral-400 dark:text-neutral-500 italic">
                              {t("listingDetailNoUpcomingBookings")}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-sm text-neutral-400 dark:text-neutral-500">
                    {t("listingDetailLoadingSchedule")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderSection5 = () => {
    return (
      <div className="listingSection__wrap">
        {/* HEADING */}
        <h2 className="text-2xl font-semibold">{t("listingDetailHostInfo")}</h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>

        {/* host */}
        <div className="flex items-center space-x-4">
          <Avatar
            hasChecked
            hasCheckedClass="w-4 h-4 -top-0.5 right-0.5"
            sizeClass="h-14 w-14"
            radius="rounded-full"
          />
          <div>
            <a className="block text-xl font-medium" href="##">
              Kevin Francis
            </a>
            <div className="mt-1.5 flex items-center text-sm text-neutral-500 dark:text-neutral-400">
              <StartRating />
              <span className="mx-2">·</span>
              <span> {t("listingDetailPlacesCount", { count: 12 })}</span>
            </div>
          </div>
        </div>

        {/* desc */}
        <span className="block text-neutral-6000 dark:text-neutral-300">
          {t("listingDetailHostDesc")}
        </span>

        {/* info */}
        <div className="block text-neutral-500 dark:text-neutral-400 space-y-2.5">
          <div className="flex items-center space-x-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span>{t("listingDetailJoinedDate")}</span>
          </div>
          <div className="flex items-center space-x-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
              />
            </svg>
            <span>{t("listingDetailResponseRate")}</span>
          </div>
          <div className="flex items-center space-x-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>

            <span>{t("listingDetailFastResponse")}</span>
          </div>
        </div>

        {/* == */}
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
        <div>
          <ButtonSecondary href="/author">{t("listingDetailSeeHostProfile")}</ButtonSecondary>
        </div>
      </div>
    );
  };

  const renderSection6 = () => {
    return (
      <div className="listingSection__wrap">
        {/* HEADING */}
        <h2 className="text-2xl font-semibold">
          {t("listingDetailReviewsTitle", { count: feedbacks.length })}
        </h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>

        {/* Content */}
        <div className="space-y-5">
          <FiveStartIconForRate
            iconClass="w-6 h-6"
            className="space-x-0.5"
            defaultPoint={ratingInput}
            onChange={(p) => setRatingInput(p)}
          />
          <div className="relative">
            <Input
              fontClass=""
              sizeClass="h-16 px-4 py-3"
              rounded="rounded-3xl"
              placeholder={
                user
                  ? t("listingDetailShareThoughts")
                  : t("listingDetailLoginToReview")
              }
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              disabled={!user || submitLoading}
            />
            <ButtonCircle
              className="absolute right-2 top-1/2 transform -translate-y-1/2"
              size=" w-12 h-12 "
              onClick={handleSubmitFeedback}
              disabled={!user || submitLoading}
            >
              <ArrowRightIcon className="w-5 h-5" />
            </ButtonCircle>
          </div>
        </div>

        {/* comment */}
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {feedbacks.length > 0 ? (
            feedbacks.map((item) => (
              <CommentListing
                key={item.id}
                className="py-8"
                data={{
                  name:
                    item.user?.full_name ||
                    item.user?.email?.split("@")[0] ||
                    t("accountMenuUser"),
                  avatar: "",
                  date: new Date(item.created_at).toLocaleDateString(dateLocale, {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  }),
                  comment: item.comment,
                  starPoint: item.rating,
                }}
              />
            ))
          ) : (
            <p className="text-neutral-500 dark:text-neutral-400 py-8 text-sm">
              {t("listingDetailNoReviewsYet")}
            </p>
          )}
        </div>
      </div>
    );
  };

  const renderSection7 = () => {
    return (
      <div className="listingSection__wrap">
        {/* HEADING */}
        <div>
          <h2 className="text-2xl font-semibold">{t("listingDetailLocation")}</h2>
          <span className="block mt-2 text-neutral-500 dark:text-neutral-400">
            {displayAddress}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* MAP */}
        <div className="space-y-3">
          <div className="relative w-full h-[280px] sm:h-[360px] min-h-[250px] ring-1 ring-black/10 dark:ring-white/10 rounded-2xl overflow-hidden bg-neutral-100 dark:bg-neutral-800 z-0">
            <iframe
              src={mapEmbedUrl}
              title={t("listingDetailMapTitle", { title: titleParam })}
              className="block w-full h-full border-0"
              style={{ width: "100%", height: "100%", border: 0 }}
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <a
            href={externalMapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary-6000 hover:underline"
          >
            <span>{t("listingDetailOpenInMaps", { defaultValue: "Open in Google Maps" })}</span>
            <ArrowRightIcon className="w-4 h-4" />
          </a>
        </div>
      </div>
    );
  };

  const renderSection8 = () => {
    return (
      <div className="listingSection__wrap">
        {/* HEADING */}
        <h2 className="text-2xl font-semibold">{t("listingDetailThingsToKnow")}</h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* CONTENT */}
        <div>
          <h4 className="text-lg font-semibold">{t("listingDetailCancellationPolicy")}</h4>
          <span className="block mt-3 text-neutral-500 dark:text-neutral-400">
            {t("listingDetailStayCancelText1")} <br />
            {t("listingDetailStayCancelText2")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* CONTENT */}
        <div>
          <h4 className="text-lg font-semibold">{t("listingDetailCheckInTimeTitle")}</h4>
          <div className="mt-3 text-neutral-500 dark:text-neutral-400 max-w-md text-sm sm:text-base">
            <div className="flex space-x-10 justify-between p-3 bg-neutral-100 dark:bg-neutral-800 rounded-lg">
              <span>{t("listingDetailCheckInLabel")}</span>
              <span>14:00 - 22:00</span>
            </div>
            <div className="flex space-x-10 justify-between p-3">
              <span>{t("listingDetailCheckOutLabel")}</span>
              <span>07:00 - 12:00</span>
            </div>
          </div>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* CONTENT */}
        <div>
          <h4 className="text-lg font-semibold">{t("listingDetailSpecialNote")}</h4>
          <div className="prose sm:prose">
            <ul className="mt-3 text-neutral-500 dark:text-neutral-400 space-y-2">
              <li>{t("listingDetailStayNote1")}</li>
              <li>{t("listingDetailStayNote2")}</li>
            </ul>
          </div>
        </div>
      </div>
    );
  };

  const renderSidebar = () => {
    const linkedBasePrice =
      selectedRoomData?.room_type?.base_price ??
      allRoomsOfListing.find((r) => Number(r.base_price) > 0)?.base_price ??
      null;
    const priceVal =
      resolveCanonicalRoomPriceUsd(
        linkedBasePrice,
        hotelRoomData?.price_per_night ?? priceParam
      ) ||
      Number(priceParam) ||
      119;
    const nights =
      startDate && endDate
        ? Math.max(
            1,
            Math.ceil(
              (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24),
            ),
          )
        : 1;
    const subtotal = priceVal * nights;
    const total = subtotal;

    return (
      <div className="listingSectionSidebar__wrap shadow-xl">
        {/* PRICE */}
        <div className="flex justify-between">
          <span className="text-3xl font-semibold">
            {formatPrice(priceVal, "USD")}
            <span className="ml-1 text-base font-normal text-neutral-500 dark:text-neutral-400">
              {t("listingDetailPerNight")}
            </span>
          </span>
          <StartRating />
        </div>

        {/* FORM */}
        <form className="flex flex-col border border-neutral-200 dark:border-neutral-700 rounded-3xl ">
          <StayDatesRangeInput
            className="flex-1 z-[11]"
            startDate={startDate}
            endDate={endDate}
            onChangeDate={(dates) => {
              setStartDate(dates[0]);
              setEndDate(dates[1]);
            }}
            minDate={new Date()}
            excludeDateIntervals={excludeDateIntervals}
          />
          <div className="w-full border-b border-neutral-200 dark:border-neutral-700"></div>
          <GuestsInput className="flex-1" defaultValue={guests} onChange={(val) => setGuests(val)} />
        </form>

        {/* SUM */}
        <div className="flex flex-col space-y-4">
          <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
            <span>{formatPrice(priceVal, "USD")} x {t("listingDetailNightsCount", { count: nights })}</span>
            <span>{formatPrice(subtotal, "USD")}</span>
          </div>
          <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
            <span>{t("listingDetailServiceCharge")}</span>
            <span>{formatPrice(0, "USD")}</span>
          </div>
          <div className="border-b border-neutral-200 dark:border-neutral-700"></div>
          <div className="flex justify-between font-semibold">
            <span>{t("listingDetailTotal")}</span>
            <span>{formatPrice(total, "USD")}</span>
          </div>
        </div>

        {/* AVAILABILITY INFO */}
        <div className="bg-neutral-50 dark:bg-neutral-800/50 p-4 rounded-2xl border border-neutral-100 dark:border-neutral-800 space-y-2.5 text-sm">
          {checkingAvailability ? (
            <div className="flex items-center justify-center space-x-2 py-1 text-neutral-500">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-primary-6000 border-t-transparent"></div>
              <span>{t("listingDetailCheckingAvailability")}</span>
            </div>
          ) : (() => {
            const availableCount = availableRooms.length;
            return (
              <div className="space-y-3">
                <div
                  className={`flex justify-between items-center font-semibold ${
                    availableCount > 0 ? "text-green-600" : "text-red-600"
                  }`}
                >
                  <span>
                    {availableCount > 0
                      ? t("listingDetailAvailableStatus")
                      : t("listingDetailFullyBooked")}
                  </span>
                  <span
                    className={`text-xs px-2.5 py-1 rounded-lg ${
                      availableCount > 0
                        ? "bg-green-50 dark:bg-green-900/20"
                        : "bg-red-50 dark:bg-red-900/20"
                    }`}
                  >
                    {t("listingDetailRoomsReady", { count: availableCount })}
                  </span>
                </div>

                {allRoomsOfListing.length > 0 && (
                  <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2 mt-2">
                    <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                      {t("listingDetailSelectRoomPrompt")}
                    </span>
                    <div className="max-h-72 overflow-y-auto overscroll-contain space-y-2 pr-2">
                      {allRoomsOfListing.map((room) => {
                        const isAvailable = availableRooms.some(ar => ar.id === room.id);
                        const isUnavailableForDates = !isAvailable && startDate && endDate;
                        return (
                          <label
                            key={room.id}
                            className={`flex items-center justify-between p-2 rounded-xl cursor-pointer border transition-all ${
                              selectedRoomId === room.id
                                ? "border-primary-6000 bg-primary-50 dark:bg-primary-900/10"
                                : "border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                            } ${isUnavailableForDates ? "opacity-60 bg-neutral-100 dark:bg-neutral-900" : ""}`}
                          >
                            <div className="flex items-center space-x-3">
                              <input
                                type="radio"
                                name="selectedRoom"
                                className="text-primary-6000 focus:ring-primary-6000"
                                checked={selectedRoomId === room.id}
                                onChange={() => setSelectedRoomId(room.id)}
                              />
                              <div className="text-sm">
                                <div className="font-semibold text-neutral-800 dark:text-neutral-200">
                                  {t("listingDetailRoomLabel", { number: room.room_number })} ({t("listingDetailFloorLabel", { floor: room.floor })})
                                  {isUnavailableForDates && (
                                    <span className="ml-2 text-[10px] font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
                                      {room.status === "AVAILABLE"
                                        ? t("listingDetailFullyBooked")
                                        : formatRoomStatus(room.status)}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-neutral-500 dark:text-neutral-400">
                                  {(() => {
                                    const bedLabel = getRoomBedTypeLabel(room.notes);
                                    const statusText = `${t("listingDetailRoomStatusLabel")}: ${formatRoomStatus(room.status)}`;
                                    return bedLabel ? `${bedLabel} - ${statusText}` : statusText;
                                  })()}
                                </div>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* SUBMIT */}
        {(() => {
          if (!startDate || !endDate) {
            return (
              <button 
                type="button" 
                disabled 
                className="w-full py-3 bg-neutral-100 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500 rounded-3xl font-semibold cursor-not-allowed text-center text-sm"
              >
                {t("listingDetailSelectDatesBtn")}
              </button>
            );
          }

          if (!selectedRoomId) {
            return (
              <button 
                type="button" 
                disabled 
                className="w-full py-3 bg-neutral-100 dark:bg-neutral-800 text-neutral-400 dark:text-neutral-500 rounded-3xl font-semibold cursor-not-allowed text-center text-sm"
              >
                {t("listingDetailSelectRoomBtn")}
              </button>
            );
          }

          // Check if selected room is actually available
          const isAvailable = availableRooms.some(r => r.id === selectedRoomId);
          if (!isAvailable) {
            return (
              <button 
                type="button" 
                disabled 
                className="w-full py-3 bg-red-100 dark:bg-red-900/30 text-red-500 dark:text-red-400 rounded-3xl font-semibold cursor-not-allowed text-center text-sm"
              >
                {t("listingDetailRoomUnavailableBtn")}
              </button>
            );
          }

          return (
            <ButtonPrimary href={`/checkout?title=${encodeURIComponent(titleParam)}&price=${encodeURIComponent(String(priceVal))}&img=${encodeURIComponent(imgParam)}&category=${encodeURIComponent(categoryParam)}&address=${encodeURIComponent(addressParam)}&beds=${bedsParam}&checkIn=${startDate.toISOString().split('T')[0]}&checkOut=${endDate.toISOString().split('T')[0]}&adults=${guests.guestAdults}&children=${guests.guestChildren}&infants=${guests.guestInfants}&roomId=${selectedRoomId}` as any}>
              {t("listingDetailReserve")}
            </ButtonPrimary>
          );
        })()}
      </div>
    );
  };

  return (
    <div className="nc-ListingStayDetailPage">
      {/*  HEADER */}
      <header className="rounded-md sm:rounded-xl">
        <div className="relative grid grid-cols-3 sm:grid-cols-4 gap-1 sm:gap-2">
          <div
            className="col-span-2 row-span-3 sm:row-span-2 relative rounded-md sm:rounded-xl overflow-hidden cursor-pointer"
            onClick={handleOpenModalImageGallery}
          >
            <Image
              fill
              className="object-cover rounded-md sm:rounded-xl"
              src={imgParam || galleryParam[0]}
              alt=""
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 50vw"
            />
            <div className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity"></div>
          </div>
          {(() => {
            const secondaryPhotos = galleryParam.filter((_, i) => i >= 1 && i < 5);
            return secondaryPhotos.map((item, index) => {
              const isWideBottomTile = secondaryPhotos.length === 3 && index === 2;
              return (
                <div
                  key={index}
                  className={`relative rounded-md sm:rounded-xl overflow-hidden ${
                    index >= 3 ? "hidden sm:block" : ""
                  } ${isWideBottomTile ? "sm:col-span-2" : ""}`}
                >
                  <div
                    className={
                      isWideBottomTile
                        ? "aspect-w-4 aspect-h-3 sm:aspect-w-12 sm:aspect-h-5"
                        : "aspect-w-4 aspect-h-3 sm:aspect-w-6 sm:aspect-h-5"
                    }
                  >
                    <Image
                      fill
                      className="object-cover rounded-md sm:rounded-xl "
                      src={item || ""}
                      alt=""
                      sizes={isWideBottomTile ? "800px" : "400px"}
                    />
                  </div>

                  {/* OVERLAY */}
                  <div
                    className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity cursor-pointer"
                    onClick={handleOpenModalImageGallery}
                  />
                </div>
              );
            });
          })()}

          <button
            className="absolute hidden md:flex md:items-center md:justify-center left-3 bottom-3 px-4 py-2 rounded-xl bg-neutral-100 text-neutral-500 hover:bg-neutral-200 z-10"
            onClick={handleOpenModalImageGallery}
          >
            <Squares2X2Icon className="w-5 h-5" />
            <span className="ml-2 text-neutral-800 text-sm font-medium">
              {t("listingDetailShowAllPhotos")}
            </span>
          </button>
        </div>
      </header>

      {/* MAIN */}
      <main className=" relative z-10 mt-11 flex flex-col lg:flex-row ">
        {/* CONTENT */}
        <div className="w-full lg:w-3/5 xl:w-2/3 space-y-8 lg:space-y-10 lg:pr-10">
          {renderSection1()}
          {renderSection2()}
          {renderSection3()}
          {renderSectionOccupancySchedule()}
          <SectionDateRange excludeDateIntervals={excludeDateIntervals} />
          {renderSection6()}
          {renderSection7()}
          {renderSection8()}
        </div>

        {/* SIDEBAR */}
        <div className="hidden lg:block flex-grow mt-14 lg:mt-0">
          <div className="sticky top-28 pb-10">{renderSidebar()}</div>
        </div>
      </main>
    </div>
  );
};

const ListingStayDetailPageWrapper = () => {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<div className="py-20 text-center text-neutral-500">{t("listingDetailLoading")}</div>}>
      <ListingStayDetailPage />
    </Suspense>
  );
};

export default ListingStayDetailPageWrapper;
