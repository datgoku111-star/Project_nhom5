"use client";

import React, { ReactNode } from "react";
import { usePathname } from "next/navigation";

interface StayListingsRouteConditionalProps {
  children: ReactNode;
}

const StayListingsRouteConditional = ({
  children,
}: StayListingsRouteConditionalProps) => {
  const pathname = usePathname();

  return pathname === "/listing-stay-map" ? null : <>{children}</>;
};

export default StayListingsRouteConditional;
