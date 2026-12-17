"use client";

import React from "react";
import SectionHero from "@/app/(server-components)/SectionHero";
import { useTranslation } from "react-i18next";
import BgGlassmorphism from "@/components/BgGlassmorphism";
import SectionGridFeaturePlaces from "@/components/SectionGridFeaturePlaces";
import SectionHowItWork from "@/components/SectionHowItWork";

function PageHome() {
  const { t } = useTranslation();

  return (
    <main className="nc-PageHome relative overflow-hidden">
      {/* GLASSMOPHIN */}
      <BgGlassmorphism />

      <div className="container relative space-y-24 mb-24 lg:space-y-28 lg:mb-28">
        {/* SECTION HERO */}
        <SectionHero className="pt-10 lg:pt-16 lg:pb-16" />

        <SectionGridFeaturePlaces 
          cardType="card2" 
          heading={t("homeFeaturedRoomsHeading")}
          subHeading={t("homeFeaturedRoomsSubHeading")}
        />

        <SectionHowItWork />
      </div>
    </main>
  );
}

export default PageHome;
