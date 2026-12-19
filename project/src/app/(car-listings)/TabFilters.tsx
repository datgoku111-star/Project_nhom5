"use client";

import React, { Fragment, useState, useEffect, FC } from "react";
import { Dialog, Popover, Transition } from "@headlessui/react";
import ButtonPrimary from "@/shared/ButtonPrimary";
import ButtonThird from "@/shared/ButtonThird";
import ButtonClose from "@/shared/ButtonClose";
import Checkbox from "@/shared/Checkbox";
import Slider from "rc-slider";
import { useTranslation } from "react-i18next";
import { useCurrency } from "@/hooks/useCurrency";
import {
  convertDisplayRangeToUsd,
  convertUsdRangeToDisplay,
  formatDisplayAmount,
  getCurrencySliderConfig,
  getCurrencySymbol,
} from "@/lib/currency-range";

const typeOfCar = [
  { name: "Small", labelKey: "listingCarTypeSmall", descKey: "listingCarTypeSmallDesc" },
  { name: "Medium", labelKey: "listingCarTypeMedium", descKey: "listingCarTypeMediumDesc" },
  { name: "Large", labelKey: "listingCarTypeLarge", descKey: "listingCarTypeLargeDesc" },
  { name: "SUV", labelKey: "listingCarTypeSUV", descKey: "listingCarTypeSUVDesc" },
  { name: "Van", labelKey: "listingCarTypeVan", descKey: "listingCarTypeVanDesc" },
  { name: "Luxury", labelKey: "listingCarTypeLuxury", descKey: "listingCarTypeLuxuryDesc" },
  { name: "Motorbike", labelKey: "listingCarTypeMotorbike", descKey: "listingCarTypeMotorbikeDesc" },
];

export interface TabFiltersProps {
  rangePrices: number[];
  setRangePrices: (prices: number[]) => void;
  typeOfCarSelected: string[];
  setTypeOfCarSelected: (types: string[]) => void;
  maxUsd?: number;
}

const TabFilters: FC<TabFiltersProps> = ({
  rangePrices,
  setRangePrices,
  typeOfCarSelected,
  setTypeOfCarSelected,
  maxUsd = 100,
}) => {
  const { t } = useTranslation();
  const { currency, EXCHANGE_RATE } = useCurrency();
  const sliderConfig = getCurrencySliderConfig(
    { minUsd: 0, maxUsd, stepUsd: 1, stepVnd: 25000 },
    currency,
    EXCHANGE_RATE
  );
  const symbol = getCurrencySymbol(currency);

  const [isOpenMoreFilterMobile, setisOpenMoreFilterMobile] = useState(false);
  const [localDisplayRange, setLocalDisplayRange] = useState<[number, number]>(() =>
    convertUsdRangeToDisplay(rangePrices, currency, EXCHANGE_RATE, sliderConfig)
  );
  const [localTypeOfCar, setLocalTypeOfCar] = useState<string[]>(typeOfCarSelected);

  useEffect(() => {
    setLocalDisplayRange(
      convertUsdRangeToDisplay(rangePrices, currency, EXCHANGE_RATE, sliderConfig)
    );
  }, [rangePrices, currency, EXCHANGE_RATE, sliderConfig.max, sliderConfig.step]);

  useEffect(() => {
    setLocalTypeOfCar(typeOfCarSelected);
  }, [typeOfCarSelected]);

  const closeModalMoreFilterMobile = () => setisOpenMoreFilterMobile(false);
  const openModalMoreFilterMobile = () => setisOpenMoreFilterMobile(true);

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

  const renderTabsTypeOfCars = () => {
    return (
      <Popover className="relative">
        {({ close }) => (
          <>
            <Popover.Button
              className={`flex items-center justify-center px-4 py-2 text-sm rounded-full border border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-6000 focus:outline-none ${
                typeOfCarSelected.length > 0
                  ? "border-primary-500 bg-primary-50 text-primary-700"
                  : ""
              }`}
            >
              <span>
                {typeOfCarSelected.length > 0
                  ? `${t("listingCarTypeFilter")} (${typeOfCarSelected.length})`
                  : t("listingCarTypeFilter")}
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
                    {typeOfCar.map((item) => (
                      <div key={item.name}>
                        <Checkbox
                          name={item.name}
                          label={t(item.labelKey)}
                          subLabel={t(item.descKey)}
                          defaultChecked={localTypeOfCar.includes(item.name)}
                          onChange={(checked) => {
                            if (checked) {
                              setLocalTypeOfCar([...localTypeOfCar, item.name]);
                            } else {
                              setLocalTypeOfCar(
                                localTypeOfCar.filter((val) => val !== item.name)
                              );
                            }
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <div className="p-5 bg-neutral-50 dark:bg-neutral-900 dark:border-t dark:border-neutral-800 flex items-center justify-between">
                    <ButtonThird
                      onClick={() => {
                        setLocalTypeOfCar([]);
                        setTypeOfCarSelected([]);
                        close();
                      }}
                      sizeClass="px-4 py-2 sm:px-5"
                    >
                      {t("listingClear")}
                    </ButtonThird>
                    <ButtonPrimary
                      onClick={() => {
                        setTypeOfCarSelected(localTypeOfCar);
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
              min={sliderConfig.min}
              max={sliderConfig.max}
              step={sliderConfig.step}
              name="minPrice"
              id={`${inputPrefix}-minPrice`}
              className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-7 pr-3 sm:text-sm border-neutral-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 rounded-full text-neutral-900"
              value={localDisplayRange[0]}
              onChange={(e) => {
                const parsed = parseFloat(e.target.value);
                const minVal = Number.isNaN(parsed)
                  ? sliderConfig.min
                  : Math.max(sliderConfig.min, Math.min(sliderConfig.max, parsed));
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
              min={sliderConfig.min}
              max={sliderConfig.max}
              step={sliderConfig.step}
              name="maxPrice"
              id={`${inputPrefix}-maxPrice`}
              className="focus:ring-indigo-500 focus:border-indigo-500 block w-full pl-7 pr-3 sm:text-sm border-neutral-200 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-100 rounded-full text-neutral-900"
              value={localDisplayRange[1]}
              onChange={(e) => {
                const parsed = parseFloat(e.target.value);
                const maxVal = Number.isNaN(parsed)
                  ? sliderConfig.max
                  : Math.max(sliderConfig.min, Math.min(sliderConfig.max, parsed));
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

  const renderTabsPriceRange = () => {
    const isPriceActive = rangePrices.length === 2;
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
                isPriceActive
                  ? "border-primary-500 bg-primary-50 text-primary-700"
                  : "border-neutral-300 dark:border-neutral-700 hover:border-neutral-400 dark:hover:border-neutral-6000"
              }`}
            >
              <span>
                {isPriceActive
                  ? `${formatDisplayAmount(activeDisplay[0], currency)} – ${formatDisplayAmount(activeDisplay[1], currency)}`
                  : t("listingPriceRangeLabel")}
              </span>
              {isPriceActive &&
                renderXClear(() => {
                  setRangePrices([]);
                  setLocalDisplayRange([sliderConfig.min, sliderConfig.max]);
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
              <Popover.Panel className="absolute z-10 w-screen max-w-sm px-4 mt-3 left-0 sm:px-0">
                <div className="overflow-hidden rounded-2xl shadow-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700">
                  <div className="px-5 py-6">
                    {renderPriceSliderBlock("car-desktop")}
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

  const renderMoreFilterItem = (
    data: {
      name: string;
      labelKey?: string;
      descKey?: string;
      defaultChecked?: boolean;
    }[],
    selectedValues?: string[],
    onChangeValue?: (name: string, checked: boolean) => void
  ) => {
    const list1 = data.filter((_, i) => i < data.length / 2);
    const list2 = data.filter((_, i) => i >= data.length / 2);
    return (
      <div className="grid grid-cols-2 gap-y-7 gap-x-4 sm:gap-8">
        <div className="flex flex-col space-y-5">
          {list1.map((item) => (
            <Checkbox
              key={item.name}
              name={item.name}
              subLabel={item.descKey ? t(item.descKey) : undefined}
              label={item.labelKey ? t(item.labelKey) : item.name}
              defaultChecked={
                selectedValues
                  ? selectedValues.includes(item.name)
                  : !!item.defaultChecked
              }
              onChange={(checked) =>
                onChangeValue && onChangeValue(item.name, checked)
              }
            />
          ))}
        </div>
        <div className="flex flex-col space-y-5">
          {list2.map((item) => (
            <Checkbox
              key={item.name}
              name={item.name}
              subLabel={item.descKey ? t(item.descKey) : undefined}
              label={item.labelKey ? t(item.labelKey) : item.name}
              defaultChecked={
                selectedValues
                  ? selectedValues.includes(item.name)
                  : !!item.defaultChecked
              }
              onChange={(checked) =>
                onChangeValue && onChangeValue(item.name, checked)
              }
            />
          ))}
        </div>
      </div>
    );
  };

  const activeFilterCount =
    (typeOfCarSelected.length > 0 ? 1 : 0) + (rangePrices.length === 2 ? 1 : 0);

  const renderTabMobileFilter = () => {
    return (
      <div>
        <div
          className={`flex items-center justify-center px-4 py-2 text-sm rounded-full border focus:outline-none cursor-pointer ${
            activeFilterCount > 0
              ? "border-primary-500 bg-primary-50 text-primary-700"
              : "border-neutral-300 dark:border-neutral-700"
          }`}
          onClick={openModalMoreFilterMobile}
        >
          <span>
            {activeFilterCount > 0
              ? `${t("listingCarFilters")} (${activeFilterCount})`
              : t("listingCarFilters")}
          </span>
        </div>

        <Transition appear show={isOpenMoreFilterMobile} as={Fragment}>
          <Dialog
            as="div"
            className="fixed inset-0 z-50 overflow-y-auto"
            onClose={closeModalMoreFilterMobile}
          >
            <div className="min-h-screen text-center">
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

              <span
                className="inline-block h-screen align-middle"
                aria-hidden="true"
              >
                &#8203;
              </span>
              <Transition.Child
                className="inline-block py-8 px-2 h-screen w-full max-w-4xl"
                enter="ease-out duration-300"
                enterFrom="opacity-0 scale-95"
                enterTo="opacity-100 scale-100"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 scale-100"
                leaveTo="opacity-0 scale-95"
              >
                <div className="inline-flex flex-col w-full max-w-4xl text-left align-middle transition-all transform overflow-hidden rounded-2xl bg-white dark:bg-neutral-900 dark:border dark:border-neutral-700 dark:text-neutral-100 shadow-xl h-full">
                  <div className="relative flex-shrink-0 px-6 py-4 border-b border-neutral-200 dark:border-neutral-800 text-center">
                    <Dialog.Title
                      as="h3"
                      className="text-lg font-medium leading-6 text-gray-900 dark:text-white"
                    >
                      {t("listingCarFilters")}
                    </Dialog.Title>
                    <span className="absolute left-3 top-3">
                      <ButtonClose onClick={closeModalMoreFilterMobile} />
                    </span>
                  </div>

                  <div className="flex-grow overflow-y-auto">
                    <div className="px-4 sm:px-6 divide-y divide-neutral-200 dark:divide-neutral-800">
                      <div className="py-7">
                        <h3 className="text-xl font-medium">
                          {t("listingCarTypeFilter")}
                        </h3>
                        <div className="mt-6 relative">
                          {renderMoreFilterItem(
                            typeOfCar,
                            localTypeOfCar,
                            (name, checked) => {
                              if (checked) {
                                setLocalTypeOfCar([...localTypeOfCar, name]);
                              } else {
                                setLocalTypeOfCar(
                                  localTypeOfCar.filter((val) => val !== name)
                                );
                              }
                            }
                          )}
                        </div>
                      </div>

                      <div className="py-7">
                        <h3 className="text-xl font-medium">
                          {t("listingRangePrices")}
                        </h3>
                        <div className="mt-6 relative">
                          {renderPriceSliderBlock("car-mobile")}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 sm:p-6 flex-shrink-0 bg-neutral-50 dark:bg-neutral-900 dark:border-t dark:border-neutral-800 flex items-center justify-between">
                    <ButtonThird
                      onClick={() => {
                        setLocalTypeOfCar([]);
                        setLocalDisplayRange([sliderConfig.min, sliderConfig.max]);
                        setTypeOfCarSelected([]);
                        setRangePrices([]);
                        closeModalMoreFilterMobile();
                      }}
                      sizeClass="px-4 py-2 sm:px-5"
                    >
                      {t("listingClear")}
                    </ButtonThird>
                    <ButtonPrimary
                      onClick={() => {
                        setTypeOfCarSelected(localTypeOfCar);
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
        {renderTabsTypeOfCars()}
        {renderTabsPriceRange()}
      </div>
      <div className="flex lg:hidden items-center gap-3">
        {renderTabMobileFilter()}
      </div>
    </div>
  );
};

export default TabFilters;
