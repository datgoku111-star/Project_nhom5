import React, { FC } from "react";
import { Nav } from "./(components)/Nav";

export interface CommonLayoutProps {
  children?: React.ReactNode;
}

const CommonLayout: FC<CommonLayoutProps> = ({ children }) => {
  return (
    <div className="nc-CommonLayoutAccount bg-neutral-50 dark:bg-neutral-900">
      <Nav />
      <div className="container pt-8 sm:pt-14 pb-28 lg:pb-32">{children}</div>
    </div>
  );
};

export default CommonLayout;
