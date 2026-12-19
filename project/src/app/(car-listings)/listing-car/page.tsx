import React, { FC } from "react";
import SectionGridFilterCard from "../SectionGridFilterCard";

export interface ListingCarPageProps {}

export const dynamic = "force-dynamic";

const ListingCarPage: FC<ListingCarPageProps> = () => {
  return (
    <div className="container relative z-10">
      <SectionGridFilterCard className="pt-8 lg:pt-12 pb-24 lg:pb-28" />
    </div>
  );
};

export default ListingCarPage;
