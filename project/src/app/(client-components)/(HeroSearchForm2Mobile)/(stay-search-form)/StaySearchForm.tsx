"use client";

import React from "react";
import LocationInput from "../LocationInput";
import { useTranslation } from "react-i18next";

export interface StaySearchFormProps {
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: () => void;
  placeholder?: string;
}

const StaySearchForm: React.FC<StaySearchFormProps> = ({
  value = "",
  onChange,
  onSubmit,
  placeholder,
}) => {
  const { t } = useTranslation();

  return (
    <div className="w-full">
      <div className="w-full bg-white dark:bg-neutral-800 rounded-2xl shadow-lg">
        <LocationInput
          headingText={t("homeSearchButton")}
          placeholder={placeholder || t("searchRoomsPlaceholder")}
          defaultValue={value}
          onChange={onChange}
          onSubmit={onSubmit}
        />
      </div>
    </div>
  );
};

export default StaySearchForm;
