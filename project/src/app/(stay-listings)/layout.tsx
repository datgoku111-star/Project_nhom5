import BackgroundSection from "@/components/BackgroundSection";
import BgGlassmorphism from "@/components/BgGlassmorphism";
import SectionGridAuthorBox from "@/components/SectionGridAuthorBox";
import SectionSliderNewCategories from "@/components/SectionSliderNewCategories";
import React, { ReactNode } from "react";
import SectionHeroArchivePage from "../(server-components)/SectionHeroArchivePage";
import StayListingsRouteConditional from "./StayListingsRouteConditional";

const Layout = ({ children }: { children: ReactNode }) => {
  return (
    <div className={`nc-ListingStayPage relative `}>
      <BgGlassmorphism />

      {/* SECTION HERO */}
      <StayListingsRouteConditional>
        <div className="container pt-10 pb-24 lg:pt-16 lg:pb-28">
          <SectionHeroArchivePage currentPage="Stays" currentTab="Stays" />
        </div>
      </StayListingsRouteConditional>

      {children}

      <StayListingsRouteConditional>
        <div className="container overflow-hidden">
          {/* SECTION */}
          <div className="relative py-16 mb-24 lg:mb-28">
            <BackgroundSection className="bg-orange-50 dark:bg-black dark:bg-opacity-20 " />
            <SectionGridAuthorBox />
          </div>
        </div>
      </StayListingsRouteConditional>
    </div>
  );
};

export default Layout;
