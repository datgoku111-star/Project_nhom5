"use client";

import DatePicker from "react-datepicker";
import { Dialog, Transition } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/solid";
import React, { FC, Fragment, useEffect, useState } from "react";
import ButtonPrimary from "@/shared/ButtonPrimary";
import DatePickerCustomHeaderTwoMonth from "./DatePickerCustomHeaderTwoMonth";
import DatePickerCustomDay from "./DatePickerCustomDay";
import { getStartOfToday } from "@/lib/listing-utils";
import { useTranslation } from "react-i18next";
import { formatDatePickerWeekDay, resolveAppLanguage } from "@/lib/locale";

interface ModalSelectDateProps {
  renderChildren?: (p: { openModal: () => void }) => React.ReactNode;
  mode?: "range" | "single";
  selectedDate?: Date | null;
  selectedEndDate?: Date | null;
  onChangeDate?: (date: Date | null) => void;
  onChangeDateRange?: (dates: [Date | null, Date | null]) => void;
  title?: string;
  clearLabel?: string;
  saveLabel?: string;
}

const ModalSelectDate: FC<ModalSelectDateProps> = ({
  renderChildren,
  mode = "range",
  selectedDate,
  selectedEndDate,
  onChangeDate,
  onChangeDateRange,
  title,
  clearLabel,
  saveLabel,
}) => {
  const { t, i18n } = useTranslation();
  const activeLanguage = resolveAppLanguage(i18n.resolvedLanguage || i18n.language);
  const [showModal, setShowModal] = useState(false);

  const [startDate, setStartDate] = useState<Date | null>(
    selectedDate !== undefined ? selectedDate : new Date()
  );
  const [endDate, setEndDate] = useState<Date | null>(
    selectedEndDate !== undefined
      ? selectedEndDate
      : new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
  );

  useEffect(() => {
    if (selectedDate !== undefined) {
      setStartDate(selectedDate);
    }
  }, [selectedDate]);

  useEffect(() => {
    if (selectedEndDate !== undefined) {
      setEndDate(selectedEndDate);
    }
  }, [selectedEndDate]);

  const handleRangeChange = (dates: [Date | null, Date | null]) => {
    const [start, end] = dates;
    setStartDate(start);
    setEndDate(end);
    onChangeDateRange && onChangeDateRange(dates);
  };

  const handleSingleChange = (date: Date | null) => {
    setStartDate(date);
    setEndDate(date);
    onChangeDate && onChangeDate(date);
  };

  function closeModal() {
    setShowModal(false);
  }

  function openModal() {
    setShowModal(true);
  }

  const renderButtonOpenModal = () => {
    return renderChildren ? (
      renderChildren({ openModal })
    ) : (
      <button onClick={openModal}>{t("modalSelectDateTrigger")}</button>
    );
  };

  return (
    <>
      {renderButtonOpenModal()}
      <Transition appear show={showModal} as={Fragment}>
        <Dialog
          as="div"
          className="HeroSearchFormMobile__Dialog relative z-50"
          onClose={closeModal}
        >
          <div className="fixed inset-0 bg-neutral-100 dark:bg-neutral-900">
            <div className="flex h-full">
              <Transition.Child
                as={Fragment}
                enter="ease-out transition-transform"
                enterFrom="opacity-0 translate-y-52"
                enterTo="opacity-100 translate-y-0"
                leave="ease-in transition-transform"
                leaveFrom="opacity-100 translate-y-0"
                leaveTo="opacity-0 translate-y-52"
              >
                <Dialog.Panel className="relative h-full overflow-hidden flex-1 flex flex-col justify-between ">
                  <>
                    <div className="absolute left-4 top-4">
                      <button
                        type="button"
                        aria-label={t("modalCloseAria")}
                        className="focus:outline-none focus:ring-0"
                        onClick={closeModal}
                      >
                        <XMarkIcon className="w-5 h-5 text-black dark:text-white" />
                      </button>
                    </div>

                    <div className="flex-1 pt-12 p-1 flex flex-col overflow-auto">
                      <div className="flex-1 flex flex-col bg-white dark:bg-neutral-800">
                        <div className="flex-1 flex flex-col transition-opacity animate-[myblur_0.4s_ease-in-out] overflow-auto">
                          <div className="p-5 ">
                            <span className="block font-semibold text-xl sm:text-2xl">
                              {title || t("modalSelectDateTitle")}
                            </span>
                          </div>
                          <div className="flex-1 relative flex z-10 ">
                            <div className="overflow-hidden rounded-3xl ">
                              {mode === "single" ? (
                                <DatePicker
                                  selected={startDate}
                                  onChange={handleSingleChange}
                                  monthsShown={2}
                                  showPopperArrow={false}
                                  inline
                                  minDate={getStartOfToday()}
                                  formatWeekDay={(day) => formatDatePickerWeekDay(day, activeLanguage)}
                                  renderCustomHeader={(p) => (
                                    <DatePickerCustomHeaderTwoMonth {...p} />
                                  )}
                                  renderDayContents={(day, date) => (
                                    <DatePickerCustomDay
                                      dayOfMonth={day}
                                      date={date}
                                    />
                                  )}
                                />
                              ) : (
                                <DatePicker
                                  selected={startDate}
                                  onChange={handleRangeChange}
                                  startDate={startDate}
                                  endDate={endDate}
                                  selectsRange
                                  monthsShown={2}
                                  showPopperArrow={false}
                                  inline
                                  minDate={getStartOfToday()}
                                  formatWeekDay={(day) => formatDatePickerWeekDay(day, activeLanguage)}
                                  renderCustomHeader={(p) => (
                                    <DatePickerCustomHeaderTwoMonth {...p} />
                                  )}
                                  renderDayContents={(day, date) => (
                                    <DatePickerCustomDay
                                      dayOfMonth={day}
                                      date={date}
                                    />
                                  )}
                                />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="px-4 py-3 bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-700 flex justify-between">
                      <button
                        type="button"
                        className="underline font-semibold flex-shrink-0"
                        onClick={() => {
                          if (mode === "single") {
                            handleSingleChange(null);
                          } else {
                            handleRangeChange([null, null]);
                          }
                        }}
                      >
                        {clearLabel || t("modalClearDates")}
                      </button>
                      <ButtonPrimary
                        sizeClass="px-6 py-3 !rounded-xl"
                        onClick={() => {
                          closeModal();
                        }}
                      >
                        {saveLabel || t("modalSave")}
                      </ButtonPrimary>
                    </div>
                  </>
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  );
};

export default ModalSelectDate;
