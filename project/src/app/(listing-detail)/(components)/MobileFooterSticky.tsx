import React, { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import ModalSelectDate from "@/components/ModalSelectDate";
import ButtonPrimary from "@/shared/ButtonPrimary";
import converSelectedDateToString from "@/utils/converSelectedDateToString";
import ModalReserveMobile from "./ModalReserveMobile";
import { useCurrency } from "@/hooks/useCurrency";
import { DEFAULT_LANGUAGE, isAppLanguage, toFormattingLocale } from "@/lib/locale";
import { getStartOfToday, parseDateParam } from "@/lib/listing-utils";

const MobileFooterSticky = () => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t, i18n } = useTranslation();
  const { formatPrice } = useCurrency();
  const isExperiencePage = pathname?.includes("/listing-experiences-detail");

  const activeLanguage = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const dateLocale = toFormattingLocale(activeLanguage);

  const [startDate, setStartDate] = useState<Date | null>(() =>
    isExperiencePage
      ? parseDateParam(searchParams?.get("date") || searchParams?.get("checkIn")) ||
        getStartOfToday()
      : new Date()
  );
  const [endDate, setEndDate] = useState<Date | null>(
    new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
  );

  if (isExperiencePage) {
    const rawPrice = Number(
      String(searchParams?.get("price") || "199").replace(/[^0-9.-]/g, "")
    );
    const adultPrice = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : 199;
    const formattedSingleDate = startDate
      ? startDate.toLocaleDateString(dateLocale, {
          month: "short",
          day: "2-digit",
        })
      : t("listingDetailAddDate");

    return (
      <div className="block lg:hidden fixed bottom-0 inset-x-0 py-2 sm:py-3 bg-white dark:bg-neutral-800 border-t border-neutral-200 dark:border-neutral-6000 z-40">
        <div className="container flex items-center justify-between">
          <div>
            <span className="block text-xl font-semibold">
              {formatPrice(adultPrice, "USD")}
              <span className="ml-1 text-sm font-normal text-neutral-500 dark:text-neutral-400">
                {t("listingDetailPerPerson")}
              </span>
            </span>
            <ModalSelectDate
              mode="single"
              selectedDate={startDate}
              onChangeDate={(date) => setStartDate(date)}
              title={t("listingDetailExpAvailabilitySub")}
              renderChildren={({ openModal }) => (
                <span
                  onClick={openModal}
                  className="block text-sm underline font-medium cursor-pointer"
                >
                  {formattedSingleDate}
                </span>
              )}
            />
          </div>
          <ModalReserveMobile
            renderChildren={({ openModal }) => (
              <ButtonPrimary
                sizeClass="px-5 sm:px-7 py-3 !rounded-2xl"
                onClick={openModal}
              >
                {t("listingDetailReserve")}
              </ButtonPrimary>
            )}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="block lg:hidden fixed bottom-0 inset-x-0 py-2 sm:py-3 bg-white dark:bg-neutral-800 border-t border-neutral-200 dark:border-neutral-6000 z-40">
      <div className="container flex items-center justify-between">
        <div className="">
          <span className="block text-xl font-semibold">
            {formatPrice(311, "USD")}
            <span className="ml-1 text-sm font-normal text-neutral-500 dark:text-neutral-400">
              {t("listingDetailPerNight")}
            </span>
          </span>
          <ModalSelectDate
            renderChildren={({ openModal }) => (
              <span
                onClick={openModal}
                className="block text-sm underline font-medium cursor-pointer"
              >
                {converSelectedDateToString([startDate, endDate], dateLocale)}
              </span>
            )}
          />
        </div>
        <ModalReserveMobile
          renderChildren={({ openModal }) => (
            <ButtonPrimary
              sizeClass="px-5 sm:px-7 py-3 !rounded-2xl"
              onClick={openModal}
            >
              {t("listingDetailReserve")}
            </ButtonPrimary>
          )}
        />
      </div>
    </div>
  );
};

export default MobileFooterSticky;
