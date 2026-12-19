"use client";

import React, { Suspense } from "react";
import { useTranslation } from "react-i18next";
import CheckOutPagePageMain from "./PageMain";

const CheckoutPage = () => {
  const { t } = useTranslation();
  return (
    <Suspense fallback={<div className="py-20 text-center text-neutral-500">{t("listingLoading")}</div>}>
      <CheckOutPagePageMain />
    </Suspense>
  );
};

export default CheckoutPage;
