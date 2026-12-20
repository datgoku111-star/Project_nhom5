"use client";

import React, { Fragment, useState, useEffect, FC } from "react";
import { useTranslation } from "react-i18next";
import { Dialog, Popover, Transition } from "@headlessui/react";
import ButtonPrimary from "@/shared/ButtonPrimary";
import ButtonThird from "@/shared/ButtonThird";
import ButtonClose from "@/shared/ButtonClose";
import Checkbox from "@/shared/Checkbox";
import Slider from "rc-slider";
import { useCurrency } from "@/hooks/useCurrency";
import {
  convertDisplayRangeToUsd,
  convertUsdRangeToDisplay,
  formatDisplayAmount,
  getCurrencySliderConfig,
  getCurrencySymbol,
} from "@/lib/currency-range";

const typeOfPlaces = [
  {
    name: "Single Room",
    labelKey: "listingRoomTypeSingle",
    descKey: "listingRoomTypeSingleDesc",
  },
  {
    name: "Double Room",
    labelKey: "listingRoomTypeDouble",
    descKey: "listingRoomTypeDoubleDesc",
  },
  {
    name: "Twin Room",
    labelKey: "listingRoomTypeTwin",
    descKey: "listingRoomTypeTwinDesc",
  },
  {
    name: "Triple Room",
    labelKey: "listingRoomTypeTriple",
    descKey: "listingRoomTypeTripleDesc",
  },
  {
    name: "Family Room",
    labelKey: "listingRoomTypeFamily",
    descKey: "listingRoomTypeFamilyDesc",
  },
];

export interface TabFiltersProps {
  typeOfPlace?: string[];
  setTypeOfPlace?: (val: string[]) => void;
  rangePrices?: number[];
  setRangePrices?: (val: number[]) => void;
  maxUsd?: number;
}

const TabFilters: FC<TabFiltersProps> = ({
  typeOfPlace = [],
  setTypeOfPlace = () => {},
  rangePrices = [],
  setRangePrices = () => {},
  maxUsd = 2000,
}) => {
  const { t } = useTranslation();
  const { currency, EXCHANGE_RATE } = useCurrency();
  const sliderConfig = getCurrencySliderConfig(
    { minUsd: 0, maxUsd, stepUsd: 5, stepVnd: 100000 },
    currency,
    EXCHANGE_RATE
  );
  const symbol = getCurrencySymbol(currency);

  const [isOpenMoreFilterMobile, setisOpenMoreFilterMobile] = useState(false);

  // Local state kept synced when parent resets filters or currency changes
  const [localTypeOfPlace, setLocalTypeOfPlace] =
    useState<string[]>(typeOfPlace);
  const [localDisplayRange, setLocalDisplayRange] = useState<[number, number]>(
    () =>
      convertUsdRangeToDisplay(
        rangePrices,
        currency,
        EXCHANGE_RATE,
        sliderConfig
      )
  );
  useEffect(() => {
    setLocalTypeOfPlace(typeOfPlace);
  }, [typeOfPlace]);

  useEffect(() => {
    setLocalDisplayRange(
      convertUsdRangeToDisplay(
        rangePrices,
        currency,
        EXCHANGE_RATE,
        sliderConfig
      )
    );
  }, [rangePrices, currency, EXCHANGE_RATE, sliderConfig.max, sliderConfig.step]);

  const closeModalMoreFilterMobile = () => setisOpenMoreFilterMobile(false);
  const openModalMoreFilterMobile = () => setisOpenMoreFilterMobile(true);

  const activeFilterCount =
    (typeOfPlace.length > 0 ? 1 : 0) + (rangePrices.length === 2 ? 1 : 0);

  const clearAllFilters = () => {
    setLocalTypeOfPlace([]);
    setTypeOfPlace([]);
    setLocalDisplayRange([sliderConfig.min, sliderConfig.max]);
    setRangePrices([]);
  };

  const toggleTypeOfPlace = (name: string, checked: boolean) => {
    setLocalTypeOfPlace((prev) =>
      checked ? (prev.includes(name) ? prev : [...prev, name]) : prev.filter((item) => item !== name)
    );
  };

  const renderXClear = (onClick?: (e: React.MouseEvent) => void) => {
    return (
      <span
        onClick={(e) => {
          if (onClick) {
            e.stopPropagation();
            onClick(e);
          }
        }}
        className="w-4 h-4 rounded-full bg-primary-500 text-white flex items-center justify-center ml-3 cursor-pointer"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="h-3 w-3"
          viewBox="0 0 20 20"
          fill="currentColor"
        >
          <path
            fillRule="evenodd"
            d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
            clipRule="evenodd"
          />
        </svg>
      </span>
    );
  };

  const renderTabsTypeOfPlace = () => {
    return (
      <Popover className="relative">
        {({ close }) => (
          <>
            <Popover.Button
              className={`flex items-center justify-center px-4 py-2 text-sm rounded-full border focus:outline-none ${
                typeOfPlace.length > 0
                  ? "border-primary-500 bg-primary-50 text-primary-700"
                  : "border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-6000"
              }`}
            >
              <span>
                {typeOfPlace.length > 0
                  ? `${t("listingTypeOfPlaceLabel")} (${typeOfPlace.length})`
                  : t("listingTypeOfPlaceLabel")}
              </span>
              <i className="las la-angle-down ml-2"></i>
            </Popover.Button>
            <Transition
              as={Fragment}
              enter="transition ease-out duration-200"
              enterFrom="opacity-0 translate-y-1"
              enterTo="opacity-100 translate-y-0"
              leave="transition ease-in duration-150"
              leaveFrom="opacity-100 translate-y-0"
              leaveTo="opacity-0 translate-y-1"
            >
              <Popover.Panel className="absolute z-10 w-screen max-w-sm px-4 mt-3 left-0 sm:px-0 lg:max-w-md">
                <div className="overflow-hidden rounded-2xl shadow-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700">
                  <div className="relative flex flex-col px-5 py-6 space-y-5">
                    {typeOfPlaces.map((item) => {
                      const isChecked = localTypeOfPlace.includes(item.name);
                      return (
                        <div key={item.name}>
                          <Checkbox
                            key={`desktop-${item.name}-${isChecked}`}
                            name={`desktop-${item.name}`}
                            label={t(item.labelKey)}
                            subLabel={t(item.descKey)}
                            defaultChecked={isChecked}
                            onChange={(checked) =>
                              toggleTypeOfPlace(item.name, checked)
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="p-5 bg-neutral-50 dark:bg-neutral-900 dark:border-t dark:border-neutral-800 flex items-center justify-between">
                    <ButtonThird
                      onClick={() => {
                        setLocalTypeOfPlace([]);
                        setTypeOfPlace([]);
                        close();
                      }}
                      sizeClass="px-4 py-2 sm:px-5"
                    >
                      {t("listingClear")}
                    </ButtonThird>
                    <ButtonPrimary
                      onClick={() => {
                        setTypeOfPlace(localTypeOfPlace);
                        close();
                      }}
                      sizeClass="px-4 py-2 sm:px-5"
                    >
                      {t("listingApply")}
                    </ButtonPrimary>
                  </div>
                </div>
              </Popover.Panel>
            </Transition>
          </>
        )}
      </Popover>
    );
  };

  const renderPriceSliderBlock = (inputPrefix: string) => (
    <div className="relative flex flex-col space-y-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="font-medium">{t("listingPricePerDay")}</span>
          <span className="text-xs font-semibold text-primary-6000 dark:text-primary-400">
            {formatDisplayAmount(localDisplayRange[0], currency)} –{" "}
            {formatDisplayAmount(localDisplayRange[1], currency)}
          </span>
        </div>
        <Slider
          range
          className="text-red-400"
          min={sliderConfig.min}
          max={sliderConfig.max}
          step={sliderConfig.step}
          value={localDisplayRange}
          allowCross={false}
          onChange={(e) => setLocalDisplayRange(e as [number, number])}
        />
      </div>

      <div className="flex justify-between space-x-5">
        <div className="flex-1">
          <label
            htmlFor={`${inputPrefix}-minPrice`}
            className="block text-sm font-medium text-neutral-700 dark:text-neutral-300"
          >
            {t("listingMinPrice")}
          </label>
          <div className="mt-1 relative rounded-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <span className="text-neutral-500 sm:text-sm">{symbol}</span>
            </div>
            <input
              type="number"
              step={sliderConfig.step}
              min={sliderConfig.min}
              max={sliderConfig.max}
              name="minPrice"
              id={`${inputPrefix}-minPrice`}
              className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-7 pr-3 sm:text-sm border-neutral-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 rounded-full text-neutral-900"
              value={localDisplayRange[0]}
              onChange={(e) => {
                const parsed = parseFloat(e.target.value);
                const minVal = Number.isNaN(parsed)
                  ? sliderConfig.min
                  : Math.max(
                      sliderConfig.min,
                      Math.min(sliderConfig.max, parsed)
                    );
                setLocalDisplayRange([
                  Math.min(minVal, localDisplayRange[1]),
                  localDisplayRange[1],
                ]);
              }}
            />
          </div>
        </div>
        <div className="flex-1">
          <label
            htmlFor={`${inputPrefix}-maxPrice`}
            className="block text-sm font-medium text-neutral-700 dark:text-neutral-300"
          >
            {t("listingMaxPrice")}
          </label>
          <div className="mt-1 relative rounded-md">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <span className="text-neutral-500 sm:text-sm">{symbol}</span>
            </div>
            <input
              type="number"
              step={sliderConfig.step}
              min={sliderConfig.min}
              max={sliderConfig.max}
              name="maxPrice"
              id={`${inputPrefix}-maxPrice`}
              className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-7 pr-3 sm:text-sm border-neutral-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 rounded-full text-neutral-900"
              value={localDisplayRange[1]}
              onChange={(e) => {
                const parsed = parseFloat(e.target.value);
                const maxVal = Number.isNaN(parsed)
                  ? sliderConfig.max
                  : Math.max(
                      sliderConfig.min,
                      Math.min(sliderConfig.max, parsed)
                    );
                setLocalDisplayRange([
                  localDisplayRange[0],
                  Math.max(maxVal, localDisplayRange[0]),
                ]);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );

  const renderTabsPriceRage = () => {
    const hasRangeFilter = rangePrices.length === 2;
    const activeDisplay = convertUsdRangeToDisplay(
      rangePrices,
      currency,
      EXCHANGE_RATE,
      sliderConfig
    );

    return (
      <Popover className="relative">
        {({ close }) => (
          <>
            <Popover.Button
              className={`flex items-center justify-center px-4 py-2 text-sm rounded-full border focus:outline-none ${
                hasRangeFilter
                  ? "border-primary-500 bg-primary-50 text-primary-700"
                  : "border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-6000"
              }`}
            >
              <span>
                {hasRangeFilter
                  ? `${formatDisplayAmount(activeDisplay[0], currency)} – ${formatDisplayAmount(activeDisplay[1], currency)}`
                  : t("listingRangePrices")}
              </span>
              {hasRangeFilter &&
                renderXClear(() => {
                  setLocalDisplayRange([sliderConfig.min, sliderConfig.max]);
                  setRangePrices([]);
                })}
            </Popover.Button>
            <Transition
              as={Fragment}
              enter="transition ease-out duration-200"
              enterFrom="opacity-0 translate-y-1"
              enterTo="opacity-100 translate-y-0"
              leave="transition ease-in duration-150"
              leaveFrom="opacity-100 translate-y-0"
              leaveTo="opacity-0 translate-y-1"
            >
              <Popover.Panel className="absolute z-10 w-screen max-w-sm px-4 mt-3 left-0 sm:px-0 ">
                <div className="overflow-hidden rounded-2xl shadow-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700">
                  <div className="px-5 py-6">
                    {renderPriceSliderBlock("stay-desktop")}
                  </div>
                  <div className="p-5 bg-neutral-50 dark:bg-neutral-900 dark:border-t dark:border-neutral-800 flex items-center justify-between">
                    <ButtonThird
                      onClick={() => {
                        setLocalDisplayRange([sliderConfig.min, sliderConfig.max]);
                        setRangePrices([]);
                        close();
                      }}
                      sizeClass="px-4 py-2 sm:px-5"
                    >
                      {t("listingClear")}
                    </ButtonThird>
                    <ButtonPrimary
                      onClick={() => {
                        setRangePrices(
                          convertDisplayRangeToUsd(
                            localDisplayRange,
                            currency,
                            EXCHANGE_RATE
                          )
                        );
                        close();
                      }}
                      sizeClass="px-4 py-2 sm:px-5"
                    >
                      {t("listingApply")}
                    </ButtonPrimary>
                  </div>
                </div>
              </Popover.Panel>
            </Transition>
          </>
        )}
      </Popover>
    );
  };

  const renderTabMoreFilterMobile = () => {
    const hasActive = activeFilterCount > 0;
    return (
      <div>
        <div
          className={`flex lg:hidden items-center justify-center px-4 py-2 text-sm rounded-full border focus:outline-none cursor-pointer ${
            hasActive
              ? "border-primary-500 bg-primary-50 text-primary-700"
              : "border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-6000"
          }`}
          onClick={openModalMoreFilterMobile}
        >
          <span>
            {hasActive
              ? `${t("listingMoreFilters")} (${activeFilterCount})`
              : t("listingMoreFilters")}
          </span>
          {hasActive && renderXClear(clearAllFilters)}
        </div>

        <Transition appear show={isOpenMoreFilterMobile} as={Fragment}>
          <Dialog
            as="div"
            className="fixed inset-0 z-50 overflow-y-auto"
            onClose={closeModalMoreFilterMobile}
          >
            <div className="min-h-screen px-2 py-8 flex items-center justify-center text-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0"
                enterTo="opacity-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100"
                leaveTo="opacity-0"
              >
                <Dialog.Overlay className="fixed inset-0 bg-black bg-opacity-40 dark:bg-opacity-60" />
              </Transition.Child>

              <Transition.Child
                className="relative z-10 w-full max-w-lg max-h-[90dvh] flex flex-col"
                enter="ease-out duration-300"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <div className="flex flex-col w-full max-h-[90dvh] text-left align-middle transition-all transform overflow-hidden rounded-2xl bg-white dark:bg-neutral-900 dark:border dark:border-neutral-700 dark:text-neutral-100 shadow-xl">
                  <div className="relative flex-shrink-0 px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 text-center">
                    <Dialog.Title
                      as="h3"
                      className="text-lg font-medium leading-6 text-gray-900 dark:text-neutral-100"
                    >
                      {t("listingMoreFiltersTitle")}
                    </Dialog.Title>
                    <span className="absolute left-3 top-3">
                      <ButtonClose onClick={closeModalMoreFilterMobile} />
                    </span>
                  </div>

                  <div className="flex-grow overflow-y-auto">
                    <div className="px-4 sm:px-6 divide-y divide-neutral-200 dark:divide-neutral-800">
                      {/* Type of room */}
                      <div className="py-6">
                        <h3 className="text-lg font-medium">
                          {t("listingTypeOfPlaceLabel")}
                        </h3>
                        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {typeOfPlaces.map((item) => {
                            const isChecked = localTypeOfPlace.includes(
                              item.name
                            );
                            return (
                              <Checkbox
                                key={`mobile-${item.name}-${isChecked}`}
                                name={`mobile-${item.name}`}
                                label={t(item.labelKey)}
                                subLabel={t(item.descKey)}
                                defaultChecked={isChecked}
                                onChange={(checked) =>
                                  toggleTypeOfPlace(item.name, checked)
                                }
                              />
                            );
                          })}
                        </div>
                      </div>

                      {/* Price range */}
                      <div className="py-6">
                        <h3 className="text-lg font-medium">
                          {t("listingRangePrices")}
                        </h3>
                        <div className="mt-5 relative">
                          {renderPriceSliderBlock("stay-mobile")}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 sm:p-6 flex-shrink-0 bg-neutral-50 dark:bg-neutral-900 dark:border-t dark:border-neutral-800 flex items-center justify-between">
                    <ButtonThird
                      onClick={() => {
                        clearAllFilters();
                        closeModalMoreFilterMobile();
                      }}
                      sizeClass="px-4 py-2 sm:px-5"
                    >
                      {t("listingClear")}
                    </ButtonThird>
                    <ButtonPrimary
                      onClick={() => {
                        setTypeOfPlace(localTypeOfPlace);
                        setRangePrices(
                          convertDisplayRangeToUsd(
                            localDisplayRange,
                            currency,
                            EXCHANGE_RATE
                          )
                        );
                        closeModalMoreFilterMobile();
                      }}
                      sizeClass="px-4 py-2 sm:px-5"
                    >
                      {t("listingApply")}
                    </ButtonPrimary>
                  </div>
                </div>
              </Transition.Child>
            </div>
          </Dialog>
        </Transition>
      </div>
    );
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="hidden lg:flex flex-wrap items-center gap-3">
        {renderTabsTypeOfPlace()}
        {renderTabsPriceRage()}
      </div>
      <div className="flex lg:hidden items-center gap-3">
        {renderTabMoreFilterMobile()}
      </div>
    </div>
  );
};

export default TabFilters;
