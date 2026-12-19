"use client";

import React, { Fragment, FC, useEffect, useState } from "react";
import { Popover, Transition } from "@headlessui/react";
import NcInputNumber from "@/components/NcInputNumber";
import { UserPlusIcon } from "@heroicons/react/24/outline";
import ClearDataButton from "@/app/(client-components)/(HeroSearchForm)/ClearDataButton";
import { GuestsObject } from "@/app/(client-components)/type";
import { useTranslation } from "react-i18next";

export interface GuestsInputProps {
  className?: string;
  defaultValue?: GuestsObject;
  onChange?: (value: GuestsObject) => void;
}

const GuestsInput: FC<GuestsInputProps> = ({
  className = "flex-1",
  defaultValue,
  onChange,
}) => {
  const { t } = useTranslation();
  const [guestAdultsInputValue, setGuestAdultsInputValue] = useState(
    Math.max(1, defaultValue?.guestAdults ?? 2)
  );
  const [guestChildrenInputValue, setGuestChildrenInputValue] = useState(
    Math.max(0, defaultValue?.guestChildren ?? 1)
  );
  const [guestInfantsInputValue, setGuestInfantsInputValue] = useState(
    Math.max(0, defaultValue?.guestInfants ?? 0)
  );

  useEffect(() => {
    if (defaultValue?.guestAdults !== undefined) {
      setGuestAdultsInputValue(Math.max(1, defaultValue.guestAdults));
    }
    if (defaultValue?.guestChildren !== undefined) {
      setGuestChildrenInputValue(Math.max(0, defaultValue.guestChildren));
    }
    if (defaultValue?.guestInfants !== undefined) {
      setGuestInfantsInputValue(Math.max(0, defaultValue.guestInfants));
    }
  }, [
    defaultValue?.guestAdults,
    defaultValue?.guestChildren,
    defaultValue?.guestInfants,
  ]);

  const handleChangeData = (value: number, type: keyof GuestsObject) => {
    const newValue = {
      guestAdults: guestAdultsInputValue,
      guestChildren: guestChildrenInputValue,
      guestInfants: guestInfantsInputValue,
    };
    if (type === "guestAdults") {
      const next = Math.max(1, value);
      setGuestAdultsInputValue(next);
      newValue.guestAdults = next;
    }
    if (type === "guestChildren") {
      const next = Math.max(0, value);
      setGuestChildrenInputValue(next);
      newValue.guestChildren = next;
    }
    if (type === "guestInfants") {
      const next = Math.max(0, value);
      setGuestInfantsInputValue(next);
      newValue.guestInfants = next;
    }
    onChange && onChange(newValue);
  };

  const totalGuests =
    guestAdultsInputValue + guestChildrenInputValue + guestInfantsInputValue;

  const summaryParts = [
    t("listingDetailAdultsCount", { count: guestAdultsInputValue }),
  ];
  if (guestChildrenInputValue > 0) {
    summaryParts.push(
      t("listingDetailChildrenCount", { count: guestChildrenInputValue })
    );
  }
  if (guestInfantsInputValue > 0) {
    summaryParts.push(
      t("listingDetailInfantsCount", { count: guestInfantsInputValue })
    );
  }

  return (
    <Popover className={`flex relative ${className}`}>
      {({ open }) => (
        <>
          <div
            className={`flex-1 flex items-center focus:outline-none rounded-b-3xl ${
              open ? "shadow-lg" : ""
            }`}
          >
            <Popover.Button className="relative z-10 flex-1 flex text-left items-center p-3 space-x-3 focus:outline-none">
              <div className="text-neutral-300 dark:text-neutral-400">
                <UserPlusIcon className="w-5 h-5 lg:w-7 lg:h-7" />
              </div>
              <div className="flex-grow min-w-0">
                <span className="block xl:text-lg font-semibold">
                  {totalGuests} {t("listingDetailGuestsLabel")}
                </span>
                <span className="block mt-1 text-sm text-neutral-400 leading-none font-light truncate">
                  {summaryParts.join(", ")}
                </span>
              </div>

              {(guestAdultsInputValue > 1 ||
                guestChildrenInputValue > 0 ||
                guestInfantsInputValue > 0) &&
                open && (
                  <ClearDataButton
                    onClick={() => {
                      const reset = {
                        guestAdults: 1,
                        guestChildren: 0,
                        guestInfants: 0,
                      };
                      setGuestAdultsInputValue(reset.guestAdults);
                      setGuestChildrenInputValue(reset.guestChildren);
                      setGuestInfantsInputValue(reset.guestInfants);
                      onChange && onChange(reset);
                    }}
                  />
                )}
            </Popover.Button>
          </div>

          <Transition
            as={Fragment}
            enter="transition ease-out duration-200"
            enterFrom="opacity-0 translate-y-1"
            enterTo="opacity-100 translate-y-0"
            leave="transition ease-in duration-150"
            leaveFrom="opacity-100 translate-y-0"
            leaveTo="opacity-0 translate-y-1"
          >
            <Popover.Panel className="absolute right-0 z-10 w-full sm:min-w-[340px] max-w-sm bg-white dark:bg-neutral-800 top-full mt-3 py-5 sm:py-6 px-4 sm:px-8 rounded-3xl shadow-xl ring-1 ring-black ring-opacity-5 ">
              <NcInputNumber
                className="w-full"
                defaultValue={guestAdultsInputValue}
                onChange={(value) => handleChangeData(value, "guestAdults")}
                max={10}
                min={1}
                label={t("listingDetailAdultsLabel")}
                desc={t("listingDetailAdultsDesc")}
              />
              <NcInputNumber
                className="w-full mt-6"
                defaultValue={guestChildrenInputValue}
                onChange={(value) => handleChangeData(value, "guestChildren")}
                max={4}
                min={0}
                label={t("listingDetailChildrenLabel")}
                desc={t("listingDetailChildrenDesc")}
              />
              <NcInputNumber
                className="w-full mt-6"
                defaultValue={guestInfantsInputValue}
                onChange={(value) => handleChangeData(value, "guestInfants")}
                max={4}
                min={0}
                label={t("listingDetailInfantsLabel")}
                desc={t("listingDetailInfantsFreeDesc")}
              />
            </Popover.Panel>
          </Transition>
        </>
      )}
    </Popover>
  );
};

export default GuestsInput;
