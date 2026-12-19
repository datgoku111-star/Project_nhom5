"use client";

import React, { FC, useState, useEffect, Suspense } from "react";
import { ArrowRightIcon, Squares2X2Icon } from "@heroicons/react/24/outline";
import { useAuth } from "@/lib/auth-context";
import { useCurrency } from "@/hooks/useCurrency";
import CommentListing from "@/components/CommentListing";
import FiveStartIconForRate from "@/components/FiveStartIconForRate";
import Avatar from "@/shared/Avatar";
import Badge from "@/shared/Badge";
import ButtonCircle from "@/shared/ButtonCircle";
import ButtonPrimary from "@/shared/ButtonPrimary";
import ButtonSecondary from "@/shared/ButtonSecondary";
import Input from "@/shared/Input";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import LikeSaveBtns from "@/components/LikeSaveBtns";
import StartRating from "@/components/StartRating";
import { includes_demo, PHOTOS } from "./constant";
import Image from "next/image";
import StayDatesRangeInput from "./StayDatesRangeInput";
import GuestsInput from "./GuestsInput";
import SectionExperienceDate from "./SectionExperienceDate";
import { Route } from "next";
import {
  buildUniqueImageUrls,
  calculateExperiencePricing,
  formatDateParam,
  getStartOfToday,
  localizeExperienceCategory,
  parseDateParam,
  parseGalleryParam,
  resolveExperienceCategory,
} from "@/lib/listing-utils";
import { DEFAULT_LANGUAGE, isAppLanguage, toFormattingLocale } from "@/lib/locale";

import { GuestsObject } from "../../(client-components)/type";

export interface ListingExperiencesDetailPageProps {}

const ListingExperiencesDetailPage: FC<
  ListingExperiencesDetailPageProps
> = ({}) => {
  const { formatPrice } = useCurrency();
  const { t, i18n } = useTranslation();
  const activeLanguage = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const dateLocale = toFormattingLocale(activeLanguage);
  const searchParams = useSearchParams();
  const titleParam = searchParams.get("title") || "Trang An Boat Tour & Mua Cave";
  const priceParam = searchParams.get("price") || "199";
  const parsedPrice = Number(String(priceParam).replace(/[^0-9.-]/g, ""));
  const adultPrice = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : 199;
  const imgParam = searchParams.get("img") || "";
  const galleryParam = searchParams.get("gallery") || "";
  const uniqueGalleryImages = buildUniqueImageUrls(
    imgParam,
    parseGalleryParam(galleryParam)
  );
  const primaryImg = uniqueGalleryImages[0] || PHOTOS[0];
  const heroImages =
    uniqueGalleryImages.length > 0 ? uniqueGalleryImages : [PHOTOS[0]];
  const categoryParam = resolveExperienceCategory(
    searchParams.get("category"),
    "Experience"
  );
  const displayCategory = localizeExperienceCategory(
    searchParams.get("category"),
    t
  );
  const addressParam = searchParams.get("address") || t("listingDetailDefaultAddress");

  const [selectedDate, setSelectedDate] = useState<Date | null>(
    () => parseDateParam(searchParams.get("date") || searchParams.get("checkIn")) || getStartOfToday()
  );
  const [guests, setGuests] = useState<GuestsObject>({
    guestAdults: Math.max(1, Number(searchParams.get("adults")) || 2),
    guestChildren: Math.max(0, Number(searchParams.get("children")) || 0),
    guestInfants: Math.max(0, Number(searchParams.get("infants")) || 0),
  });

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
        const res = await fetch(`/api/feedbacks?title=${encodeURIComponent(titleParam)}`);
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

  const handleOpenModalImageGallery = () => {
    const params = new URLSearchParams(searchParams?.toString() || "");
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
          <Badge color="pink" name={displayCategory} />
          <LikeSaveBtns />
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
            <span className="ml-1"> {addressParam}</span>
          </span>
        </div>

        {/* 5 */}
        <div className="w-full border-b border-neutral-100 dark:border-neutral-700" />

        {/* 6 */}
        <div className="flex items-center justify-between xl:justify-start space-x-8 xl:space-x-12 text-sm text-neutral-700 dark:text-neutral-300">
          <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 text-center sm:text-left sm:space-x-3 ">
            <i className="las la-clock text-2xl"></i>
            <span className="">{t("listingDetailExpDuration")}</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 text-center sm:text-left sm:space-x-3 ">
            <i className="las la-user-friends text-2xl"></i>
            <span className="">{t("listingDetailExpMaxPeople")}</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 text-center sm:text-left sm:space-x-3 ">
            <i className="las la-language text-2xl"></i>
            <span className="">{t("listingDetailExpLanguages")}</span>
          </div>
        </div>
      </div>
    );
  };

  const getExperienceDescription = () => {
    const titleLower = titleParam.toLowerCase();
    const formattedPrice = formatPrice(Number(priceParam) || 199, "USD");
    const params = {
      title: titleParam,
      address: addressParam,
      price: formattedPrice,
      category: displayCategory.toLowerCase(),
    };

    // 1. Water & Boat Adventure
    if (
      titleLower.includes("market") ||
      titleLower.includes("interactive") ||
      titleLower.includes("boat") ||
      titleLower.includes("water") ||
      titleLower.includes("river") ||
      titleLower.includes("sea") ||
      titleLower.includes("lake") ||
      titleLower.includes("grotto") ||
      titleLower.includes("trang an")
    ) {
      return {
        p1: t("expDescWaterP1", params),
        p2: t("expDescWaterP2"),
        p3: t("expDescWaterP3"),
      };
    }

    // 2. Mountain & Hiking Adventure
    if (
      titleLower.includes("hiking") ||
      titleLower.includes("climbing") ||
      titleLower.includes("rock") ||
      titleLower.includes("mountain") ||
      titleLower.includes("backpacking") ||
      titleLower.includes("trek") ||
      titleLower.includes("outdoor") ||
      titleLower.includes("cave") ||
      titleLower.includes("forest") ||
      titleLower.includes("rope") ||
      titleLower.includes("deploy") ||
      titleLower.includes("integrated") ||
      titleLower.includes("solutions")
    ) {
      return {
        p1: t("expDescHikingP1", params),
        p2: t("expDescHikingP2"),
        p3: t("expDescHikingP3"),
      };
    }

    // 3. Surfing & Watersports Lesson
    if (
      titleLower.includes("surf") ||
      titleLower.includes("holistic") ||
      titleLower.includes("deliverables") ||
      titleLower.includes("productize")
    ) {
      return {
        p1: t("expDescSurfP1", params),
        p2: t("expDescSurfP2"),
        p3: t("expDescSurfP3"),
      };
    }

    // 4. Health & Fitness Workshop
    if (
      titleLower.includes("e-services") ||
      titleLower.includes("deliver") ||
      titleLower.includes("dynamic") ||
      titleLower.includes("fitness") ||
      titleLower.includes("yoga") ||
      titleLower.includes("stretch") ||
      titleLower.includes("run") ||
      titleLower.includes("workout")
    ) {
      return {
        p1: t("expDescFitnessP1", params),
        p2: t("expDescFitnessP2"),
        p3: t("expDescFitnessP3"),
      };
    }

    // 5. Culinary & Local Food Tasting
    if (
      titleLower.includes("cook") ||
      titleLower.includes("chef") ||
      titleLower.includes("food") ||
      titleLower.includes("dining") ||
      titleLower.includes("culinary") ||
      titleLower.includes("eat") ||
      titleLower.includes("coffee") ||
      titleLower.includes("restaurant")
    ) {
      return {
        p1: t("expDescCulinaryP1", params),
        p2: t("expDescCulinaryP2"),
        p3: t("expDescCulinaryP3"),
      };
    }

    // 6. Default
    return {
      p1: t("expDescDefaultP1", params),
      p2: t("expDescDefaultP2"),
      p3: t("expDescDefaultP3"),
    };
  };

  const getCustomExperienceDescription = (
    title: string,
    address: string,
    price: string
  ) => {
    const formattedPrice = formatPrice(Number(price) || 199, "USD");
    const prefixMap: Record<string, string> = {
      "Ẩm thực Phố Cổ Hà Nội về đêm": "expCustomFood",
      "Tour xích lô dạo quanh Hồ Hoàn Kiếm": "expCustomCyclo",
      "Trải nghiệm pha cà phê trứng truyền thống": "expCustomCoffee",
      "Lớp học nấu phở bò & bún chả Hà Nội": "expCustomCooking",
      "Thư giãn Spa & xông hơi thảo dược": "expCustomSpa",
      "Ngắm hoàng hôn Hồ Tây bằng thuyền": "expCustomSunset",
      "Khám phá Văn Miếu & Hoàng Thành Thăng Long": "expCustomHeritage",
      "Thưởng thức múa rối nước Thăng Long": "expCustomPuppet",
    };
    const prefix = prefixMap[title];
    if (!prefix) {
      return getExperienceDescription();
    }
    return {
      p1: t(`${prefix}P1`, { address, price: formattedPrice }),
      p2: t(`${prefix}P2`),
      p3: t(`${prefix}P3`),
    };
  };

  const renderSection2 = () => {
    const { p1, p2, p3 } = getCustomExperienceDescription(
      titleParam,
      addressParam,
      priceParam
    );
    return (
      <div className="listingSection__wrap">
        <h2 className="text-2xl font-semibold">{t("listingDetailExpDescriptionTitle")}</h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
        <div className="text-neutral-6000 dark:text-neutral-300 space-y-4">
          <p>{p1}</p>
          <p>{p2}</p>
          <p>{p3}</p>
        </div>
      </div>
    );
  };

  const getCustomIncludes = (title: string): string[] | null => {
    const prefixMap: Record<string, string> = {
      "Ẩm thực Phố Cổ Hà Nội về đêm": "expCustomFoodInc",
      "Tour xích lô dạo quanh Hồ Hoàn Kiếm": "expCustomCycloInc",
      "Trải nghiệm pha cà phê trứng truyền thống": "expCustomCoffeeInc",
      "Lớp học nấu phở bò & bún chả Hà Nội": "expCustomCookingInc",
      "Thư giãn Spa & xông hơi thảo dược": "expCustomSpaInc",
      "Ngắm hoàng hôn Hồ Tây bằng thuyền": "expCustomSunsetInc",
      "Khám phá Văn Miếu & Hoàng Thành Thăng Long": "expCustomHeritageInc",
      "Thưởng thức múa rối nước Thăng Long": "expCustomPuppetInc",
    };
    const prefix = prefixMap[title];
    if (!prefix) return null;
    return [1, 2, 3, 4].map((idx) => t(`${prefix}${idx}`));
  };

  const renderSection3 = () => {
    const customItems = getCustomIncludes(titleParam);
    const items =
      customItems ||
      includes_demo.filter((_, i) => i < 12).map((item) => t(item.nameKey));

    return (
      <div className="listingSection__wrap">
        <div>
          <h2 className="text-2xl font-semibold">{t("listingDetailIncludeTitle")}</h2>
          <span className="block mt-2 text-neutral-500 dark:text-neutral-400">
            {t("listingDetailIncludedInPrice")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
        {/* 6 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-sm text-neutral-700 dark:text-neutral-300 ">
          {items.map((label, idx) => (
            <div key={idx} className="flex items-center space-x-3">
              <i className="las la-check-circle text-2xl"></i>
              <span>{label}</span>
            </div>
          ))}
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
        <h2 className="text-2xl font-semibold">{t("listingDetailReviewsTitle", { count: feedbacks.length })}</h2>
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
              placeholder={user ? t("listingDetailShareThoughts") : t("listingDetailLoginToReview")}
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
                  name: item.user?.full_name || item.user?.email?.split("@")[0] || t("accountMenuUser"),
                  avatar: "",
                  date: new Date(item.created_at).toLocaleDateString(dateLocale, {
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                  }),
                  comment: item.comment,
                  starPoint: item.rating,
                }}
              />
            ))
          ) : (
            <p className="text-neutral-500 dark:text-neutral-400 py-8 text-sm">{t("listingDetailNoReviewsYet")}</p>
          )}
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
            {t("listingDetailExpCancelText")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* CONTENT */}
        <div>
          <h4 className="text-lg font-semibold">{t("listingDetailGuestRequirements")}</h4>
          <span className="block mt-3 text-neutral-500 dark:text-neutral-400">
            {t("listingDetailExpGuestReqText")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* CONTENT */}
        <div>
          <h4 className="text-lg font-semibold">{t("listingDetailWhatToBring")}</h4>
          <div className="prose sm:prose">
            <ul className="mt-3 text-neutral-500 dark:text-neutral-400 space-y-2">
              <li>{t("listingDetailExpBring1")}</li>
              <li>{t("listingDetailExpBring2")}</li>
            </ul>
          </div>
        </div>
      </div>
    );
  };

  const renderSidebar = () => {
    const pricing = calculateExperiencePricing({
      adultPrice,
      adults: guests.guestAdults ?? 1,
      children: guests.guestChildren ?? 0,
      infants: guests.guestInfants ?? 0,
    });
    const dateStr = formatDateParam(selectedDate);
    const canReserve = Boolean(selectedDate) && pricing.adults >= 1;
    const checkoutParams = new URLSearchParams({
      type: "experience",
      title: titleParam,
      price: String(pricing.adultPrice),
      img: primaryImg,
      category: categoryParam,
      address: addressParam,
      date: dateStr,
      checkIn: dateStr,
      checkOut: dateStr,
      adults: String(pricing.adults),
      children: String(pricing.children),
      infants: String(pricing.infants),
    });

    return (
      <div className="listingSectionSidebar__wrap shadow-xl">
        {/* PRICE */}
        <div className="flex justify-between">
          <span className="text-3xl font-semibold">
            {formatPrice(pricing.adultPrice, "USD")}
            <span className="ml-1 text-base font-normal text-neutral-500 dark:text-neutral-400">
              {t("listingDetailPerPerson")}
            </span>
          </span>
          <StartRating />
        </div>

        {/* FORM */}
        <form className="flex flex-col border border-neutral-200 dark:border-neutral-700 rounded-3xl ">
          <StayDatesRangeInput
            className="flex-1 z-[11]"
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
          />
          <GuestsInput
            className="flex-1"
            defaultValue={guests}
            onChange={(val) => setGuests(val)}
          />
        </form>

        {/* PRICE BREAKDOWN */}
        <div className="flex flex-col space-y-4">
          <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
            <span>
              {formatPrice(pricing.adultPrice, "USD")} x{" "}
              {t("listingDetailAdultsCount", { count: pricing.adults })}
            </span>
            <span>{formatPrice(pricing.adultSubtotal, "USD")}</span>
          </div>
          {pricing.children > 0 && (
            <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
              <span>
                {formatPrice(pricing.childPrice, "USD")} x{" "}
                {t("listingDetailChildrenCount", { count: pricing.children })}
              </span>
              <span>{formatPrice(pricing.childSubtotal, "USD")}</span>
            </div>
          )}
          {pricing.infants > 0 && (
            <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
              <span>
                {t("listingDetailInfantsCount", { count: pricing.infants })}
              </span>
              <span>{t("listingDetailInfantsFree")}</span>
            </div>
          )}
          <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
            <span>{t("listingDetailServiceCharge")}</span>
            <span>{formatPrice(pricing.serviceFee, "USD")}</span>
          </div>
          <div className="border-b border-neutral-200 dark:border-neutral-700"></div>
          <div className="flex justify-between font-semibold">
            <span>{t("listingDetailTotal")}</span>
            <span>{formatPrice(pricing.total, "USD")}</span>
          </div>
        </div>

        {/* SUBMIT */}
        {canReserve ? (
          <ButtonPrimary href={`/checkout?${checkoutParams.toString()}` as any}>
            {t("listingDetailReserve")}
          </ButtonPrimary>
        ) : (
          <div className="space-y-2">
            <ButtonPrimary disabled className="w-full opacity-60 cursor-not-allowed">
              {t("listingDetailReserve")}
            </ButtonPrimary>
            <p className="text-xs text-center text-red-500">
              {!selectedDate
                ? t("listingDetailExpSelectDatePrompt")
                : t("listingDetailAtLeastOneAdult")}
            </p>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={` nc-ListingExperiencesDetailPage `}>
      {/* SINGLE HEADER */}
      <header className="rounded-md sm:rounded-xl">
        <div
          className={
            heroImages.length === 1
              ? "relative rounded-md sm:rounded-xl overflow-hidden"
              : heroImages.length === 2
                ? "relative grid grid-cols-1 sm:grid-cols-2 gap-1 sm:gap-2"
                : heroImages.length === 3
                  ? "relative grid grid-cols-3 gap-1 sm:gap-2"
                  : "relative grid grid-cols-4 gap-1 sm:gap-2"
          }
        >
          {heroImages.length === 1 ? (
            <div
              className="relative w-full h-[300px] sm:h-[420px] lg:h-[500px] rounded-md sm:rounded-xl overflow-hidden cursor-pointer"
              onClick={handleOpenModalImageGallery}
            >
              <Image
                alt={titleParam}
                fill
                className="object-cover rounded-md sm:rounded-xl"
                src={heroImages[0]}
                sizes="(max-width: 768px) 100vw, 1200px"
                priority
              />
              <div className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity"></div>
            </div>
          ) : heroImages.length === 2 ? (
            heroImages.map((item, index) => (
              <div
                key={item}
                className="relative aspect-w-4 aspect-h-3 rounded-md sm:rounded-xl overflow-hidden cursor-pointer"
                onClick={handleOpenModalImageGallery}
              >
                <Image
                  alt={`${titleParam} ${index + 1}`}
                  fill
                  className="object-cover w-full h-full rounded-md sm:rounded-xl"
                  src={item}
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
                <div className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity"></div>
              </div>
            ))
          ) : heroImages.length === 3 ? (
            <>
              <div
                className="col-span-2 row-span-2 relative rounded-md sm:rounded-xl overflow-hidden cursor-pointer min-h-[280px]"
                onClick={handleOpenModalImageGallery}
              >
                <Image
                  alt={titleParam}
                  fill
                  className="object-cover rounded-md sm:rounded-xl"
                  src={heroImages[0]}
                  sizes="(max-width: 768px) 100vw, 66vw"
                  priority
                />
                <div className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity"></div>
              </div>
              {heroImages.slice(1, 3).map((item, index) => (
                <div
                  key={item}
                  className="relative rounded-md sm:rounded-xl overflow-hidden cursor-pointer"
                  onClick={handleOpenModalImageGallery}
                >
                  <div className="aspect-w-4 aspect-h-3">
                    <Image
                      alt={`${titleParam} ${index + 2}`}
                      fill
                      className="object-cover w-full h-full rounded-md sm:rounded-xl"
                      src={item}
                      sizes="400px"
                    />
                  </div>
                  <div className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity" />
                </div>
              ))}
            </>
          ) : (
            <>
              <div
                className="col-span-3 row-span-3 relative rounded-md sm:rounded-xl overflow-hidden cursor-pointer"
                onClick={handleOpenModalImageGallery}
              >
                <Image
                  alt={titleParam}
                  fill
                  className="object-cover rounded-md sm:rounded-xl"
                  src={heroImages[0]}
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 50vw"
                  priority
                />
                <div className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity"></div>
              </div>
              {heroImages.slice(1, 4).map((item, index) => (
                <div
                  key={item}
                  className="relative rounded-md sm:rounded-xl overflow-hidden"
                >
                  <div className="aspect-w-4 aspect-h-3">
                    <Image
                      alt={`${titleParam} ${index + 2}`}
                      fill
                      className="object-cover w-full h-full rounded-md sm:rounded-xl"
                      src={item}
                      sizes="400px"
                    />
                  </div>
                  <div
                    className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity cursor-pointer"
                    onClick={handleOpenModalImageGallery}
                  />
                </div>
              ))}
            </>
          )}

          <div
            className="absolute hidden md:flex md:items-center md:justify-center left-3 bottom-3 px-4 py-2 rounded-xl bg-neutral-100 text-neutral-500 cursor-pointer hover:bg-neutral-200 z-10"
            onClick={handleOpenModalImageGallery}
          >
            <Squares2X2Icon className="h-5 w-5" />
            <span className="ml-2 text-neutral-800 text-sm font-medium">
              {t("listingDetailShowAllPhotos")}
            </span>
          </div>
        </div>
      </header>

      {/* MAIn */}
      <main className="relative z-10 mt-11 flex flex-col lg:flex-row ">
        {/* CONTENT */}
        <div className="w-full lg:w-3/5 xl:w-2/3 space-y-8 lg:pr-10 lg:space-y-10">
          {renderSection1()}
          {renderSection2()}
          {renderSection3()}
          <SectionExperienceDate
            selectedDate={selectedDate}
            onChangeDate={setSelectedDate}
          />

          {renderSection6()}
          {renderSection8()}
        </div>

        {/* SIDEBAR */}
        <div className="hidden lg:block flex-grow mt-14 lg:mt-0">
          <div className="sticky top-28">{renderSidebar()}</div>
        </div>
      </main>
    </div>
  );
};

const ListingExperiencesDetailPageWrapper = () => {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<div className="py-20 text-center text-neutral-500">{t("listingDetailLoading")}</div>}>
      <ListingExperiencesDetailPage />
    </Suspense>
  );
};

export default ListingExperiencesDetailPageWrapper;
