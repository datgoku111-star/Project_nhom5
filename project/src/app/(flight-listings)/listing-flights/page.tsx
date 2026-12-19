import SectionHeroArchivePage from "@/app/(server-components)/SectionHeroArchivePage";
import BgGlassmorphism from "@/components/BgGlassmorphism";
import SectionSliderNewCategories from "@/components/SectionSliderNewCategories";
import React, { FC } from "react";
import { cookies } from "next/headers";
import { getServerTranslator } from "@/lib/i18n-server";
import { resolveAppLanguage } from "@/lib/locale";
import SectionGridFilterCard from "../SectionGridFilterCard";

export interface ListingFlightsPageProps {}

const ListingFlightsPage: FC<ListingFlightsPageProps> = ({}) => {
  const language = resolveAppLanguage(cookies().get("site-language")?.value);
  const t = getServerTranslator(language);
  return (
    <div className={`nc-ListingFlightsPage relative overflow-hidden `}>
      <BgGlassmorphism />

      <div className="container relative">
        {/* SECTION HERO */}
        <SectionHeroArchivePage
          currentPage="Flights"
          currentTab="Flights"
          listingType={
            <>
              <i className="text-2xl las la-plane-departure"></i>
              <span className="ml-2.5">{t("listingFlightsTotalSummary")}</span>
            </>
          }
          className="pt-10 pb-24 lg:pb-28 lg:pt-16 "
        />

        {/* SECTION */}
        <SectionGridFilterCard className="pb-24 lg:pb-28" />

        {/* SECTION 1 */}
        <SectionSliderNewCategories
          heading={`${t("listingExploreTopDest")} ✈`}
          subHeading={t("listingExploreTopDestSub")}
          categoryCardType="card4"
          itemPerRow={4}
        />

      </div>
    </div>
  );
};

export default ListingFlightsPage;
