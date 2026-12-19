"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import { useTranslation } from "react-i18next";
import Logo from "@/shared/Logo";
import SocialsList1 from "@/shared/SocialsList1";
import type { Route } from "@/routers/types";

interface FooterLinkItem {
  href: Route;
  labelKey: string;
}

interface FooterMenuSection {
  id: string;
  titleKey: string;
  links: FooterLinkItem[];
}

const FOOTER_SECTIONS: FooterMenuSection[] = [
  {
    id: "explore",
    titleKey: "footerExplore",
    links: [
      { href: "/listing-stay-map" as Route, labelKey: "footerLinkStays" },
      {
        href: "/listing-experiences" as Route,
        labelKey: "footerLinkExperiences",
      },
      { href: "/listing-car" as Route, labelKey: "footerLinkCars" },
    ],
  },
  {
    id: "account",
    titleKey: "footerSectionAccount",
    links: [
      { href: "/bookings" as Route, labelKey: "footerLinkMyBookings" },
      { href: "/account-savelists" as Route, labelKey: "footerLinkWishlist" },
      { href: "/account" as Route, labelKey: "footerLinkProfile" },
    ],
  },
  {
    id: "support",
    titleKey: "footerSupport",
    links: [
      { href: "/about" as Route, labelKey: "footerLinkAbout" },
      { href: "/contact" as Route, labelKey: "footerLinkContact" },
    ],
  },
];

const Footer: React.FC = () => {
  const { t } = useTranslation();
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);

  const toggleSection = (sectionId: string) => {
    setOpenSectionId((prev) => (prev === sectionId ? null : sectionId));
  };

  return (
    <footer className="nc-Footer relative border-t border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900">
      <div className="container py-6 sm:py-12 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 md:gap-8">
          {/* Brand & Socials */}
          <div className="flex flex-row items-center justify-between md:flex-col md:items-start md:justify-start gap-4">
            <Logo className="w-20 sm:w-24 shrink-0" />
            <SocialsList1 className="flex items-center space-x-3 lg:space-x-0 lg:flex-col lg:space-y-2.5 lg:items-start" />
          </div>

          {/* Mobile: compact collapsible accordion rows (all collapsed by default) */}
          <div className="md:hidden divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800">
            {FOOTER_SECTIONS.map((section) => {
              const isOpen = openSectionId === section.id;
              return (
                <div key={section.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleSection(section.id)}
                    className="w-full flex items-center justify-between py-3 text-left text-sm font-semibold text-neutral-800 dark:text-neutral-200"
                  >
                    <span>{t(section.titleKey)}</span>
                    <ChevronDownIcon
                      className={`w-4 h-4 text-neutral-500 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <ul className="pb-3 space-y-2.5 text-sm">
                      {section.links.map((item) => (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            className="block py-0.5 text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-colors"
                          >
                            {t(item.labelKey)}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop: clean multi-column links */}
          {FOOTER_SECTIONS.map((section) => (
            <div key={section.id} className="hidden md:block text-sm">
              <h2 className="font-semibold text-neutral-800 dark:text-neutral-200">
                {t(section.titleKey)}
              </h2>
              <ul className="mt-4 space-y-3">
                {section.links.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="text-neutral-600 dark:text-neutral-300 hover:text-black dark:hover:text-white transition-colors"
                    >
                      {t(item.labelKey)}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Minimal copyright line */}
        <div className="mt-5 md:mt-10 md:pt-6 md:border-t md:border-neutral-200 dark:md:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
          <span>{t("footerCopyright")}</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
