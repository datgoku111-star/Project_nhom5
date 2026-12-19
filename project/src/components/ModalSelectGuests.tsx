"use client";

import React, { FC, Fragment, useEffect, useState } from "react";
import { Dialog, Transition } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/solid";
import ButtonPrimary from "@/shared/ButtonPrimary";
import GuestsInput from "@/app/(client-components)/(HeroSearchForm2Mobile)/GuestsInput";
import { GuestsObject } from "@/app/(client-components)/type";
import { useTranslation } from "react-i18next";

interface ModalSelectGuestsProps {
  renderChildren?: (p: { openModal: () => void }) => React.ReactNode;
  defaultValue?: GuestsObject;
  onChange?: (data: GuestsObject) => void;
  minAdults?: number;
  infantsDesc?: string;
}

const ModalSelectGuests: FC<ModalSelectGuestsProps> = ({
  renderChildren,
  defaultValue,
  onChange,
  minAdults = 0,
  infantsDesc,
}) => {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [localGuests, setLocalGuests] = useState<GuestsObject>(
    defaultValue || {
      guestAdults: Math.max(minAdults, 1),
      guestChildren: 0,
      guestInfants: 0,
    }
  );

  useEffect(() => {
    if (defaultValue) {
      setLocalGuests({
        guestAdults: Math.max(minAdults, defaultValue.guestAdults ?? 0),
        guestChildren: Math.max(0, defaultValue.guestChildren ?? 0),
        guestInfants: Math.max(0, defaultValue.guestInfants ?? 0),
      });
    }
  }, [defaultValue, minAdults]);

  function closeModal() {
    setShowModal(false);
  }

  function openModal() {
    setShowModal(true);
  }

  const handleGuestsChange = (next: GuestsObject) => {
    setLocalGuests(next);
    onChange && onChange(next);
  };

  const renderButtonOpenModal = () => {
    return renderChildren ? (
      renderChildren({ openModal })
    ) : (
      <button onClick={openModal}>{t("modalSelectGuestsTrigger")}</button>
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

                    <div className="flex-1 pt-12 p-1 flex flex-col overflow-hidden">
                      <div className="flex-1 flex flex-col overflow-hidden bg-white dark:bg-neutral-800">
                        <div className="flex-1 flex flex-col transition-opacity animate-[myblur_0.4s_ease-in-out] overflow-auto">
                          <div
                            className={`flex-1 relative flex z-10 overflow-hidden`}
                          >
                            <GuestsInput
                              defaultValue={localGuests}
                              onChange={handleGuestsChange}
                              minAdults={minAdults}
                              infantsDesc={infantsDesc}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="px-4 py-3 bg-white dark:bg-neutral-900 border-t border-neutral-200 dark:border-neutral-700 flex justify-between">
                      <button
                        type="button"
                        className="underline font-semibold flex-shrink-0"
                        onClick={() => {
                          handleGuestsChange({
                            guestAdults: minAdults,
                            guestChildren: 0,
                            guestInfants: 0,
                          });
                        }}
                      >
                        {t("modalClearData")}
                      </button>
                      <ButtonPrimary
                        sizeClass="px-6 py-3 !rounded-xl"
                        onClick={() => {
                          closeModal();
                        }}
                      >
                        {t("modalSave")}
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

export default ModalSelectGuests;
