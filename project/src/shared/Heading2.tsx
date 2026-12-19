"use client";

import React from "react";
import { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export interface Heading2Props {
  heading?: ReactNode;
  subHeading?: ReactNode;
  className?: string;
}

const Heading2: React.FC<Heading2Props> = ({
  className = "",
  heading,
  subHeading,
}) => {
  const { t } = useTranslation();
  return (
    <div className={`mb-12 lg:mb-16 ${className}`}>
      <h2 className="text-4xl font-semibold">
        {heading || t("listingStaysHeading")}
      </h2>
      {subHeading ? (
        subHeading
      ) : (
        <span className="block text-neutral-500 dark:text-neutral-400 mt-3">
          {t("listingStaysSummary")}
          <span className="mx-2">·</span>
          {t("listingArchiveDateSample")}
          <span className="mx-2">·</span>
          {t("listingArchiveGuestsSample")}
        </span>
      )}
    </div>
  );
};

export default Heading2;
