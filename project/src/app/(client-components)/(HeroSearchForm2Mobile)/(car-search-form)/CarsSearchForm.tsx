"use client";

import React from "react";
import LocationInput from "../LocationInput";
import { useTranslation } from "react-i18next";

export interface CarsSearchFormProps {
  value?: string;
  onChange?: (value: string) => void;
  onSubmit?: () => void;
}

const CarsSearchForm: React.FC<CarsSearchFormProps> = ({
  value = "",
  onChange,
  onSubmit,
}) => {
  const { t } = useTranslation();

  return (
    <div className="w-full">
      <div className="w-full bg-white dark:bg-neutral-800 rounded-2xl shadow-lg">
        <LocationInput
          headingText={t("homeSearchButton")}
          placeholder={t("searchCarsPlaceholder")}
          defaultValue={value}
          onChange={onChange}
          onSubmit={onSubmit}
        />
      </div>
    </div>
  );
};

export default CarsSearchForm;
