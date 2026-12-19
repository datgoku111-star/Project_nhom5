"use client";

import React, { FC } from "react";
import DatePicker from "react-datepicker";
import { useTranslation } from "react-i18next";
import DatePickerCustomHeaderTwoMonth from "@/components/DatePickerCustomHeaderTwoMonth";
import DatePickerCustomDay from "@/components/DatePickerCustomDay";
import { getStartOfToday } from "@/lib/listing-utils";
import { formatDatePickerWeekDay, resolveAppLanguage } from "@/lib/locale";

export interface SectionExperienceDateProps {
  selectedDate: Date | null;
  onChangeDate: (date: Date | null) => void;
}

const SectionExperienceDate: FC<SectionExperienceDateProps> = ({
  selectedDate,
  onChangeDate,
}) => {
  const { t, i18n } = useTranslation();
  const activeLanguage = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);

  return (
    <div className="listingSection__wrap overflow-hidden">
      {/* HEADING */}
      <div>
        <h2 className="text-2xl font-semibold">
          {t("listingDetailExpAvailability")}
        </h2>
        <span className="block mt-2 text-neutral-500 dark:text-neutral-400">
          {t("listingDetailExpAvailabilitySub")}
        </span>
      </div>
      <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

      {/* SINGLE-DATE INLINE CALENDAR */}
      <div>
        <DatePicker
          selected={selectedDate}
          onChange={(date: Date | null) => onChangeDate(date)}
          monthsShown={2}
          showPopperArrow={false}
          inline
          minDate={getStartOfToday()}
          formatWeekDay={(day) => formatDatePickerWeekDay(day, activeLanguage)}
          renderCustomHeader={(p) => (
            <DatePickerCustomHeaderTwoMonth {...p} />
          )}
          renderDayContents={(day, date) => (
            <DatePickerCustomDay dayOfMonth={day} date={date} />
          )}
        />
      </div>
    </div>
  );
};

export default SectionExperienceDate;
