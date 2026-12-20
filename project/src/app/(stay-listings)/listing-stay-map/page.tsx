import React, { FC } from "react";
import SectionGridHasMap from "../SectionGridHasMap";

export interface ListingStayMapPageProps {}

const ListingStayMapPage: FC<ListingStayMapPageProps> = ({}) => {
  return (
    <div className="container pb-24 lg:pb-28">
      <SectionGridHasMap />
    </div>
  );
};

export default ListingStayMapPage;
