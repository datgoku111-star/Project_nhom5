"use client";

import React, { useState, Fragment, useEffect, useId } from "react";
import { Transition, Dialog } from "@headlessui/react";
import NavMobile from "./Navigation/NavMobile";
import { Bars3Icon } from "@heroicons/react/24/outline";
import { usePathname } from "next/navigation";
import { useTranslation } from "react-i18next";
import { useRegisterOverlay } from "@/lib/ui-overlay";

export interface MenuBarProps {
  className?: string;
  iconClassName?: string;
  children?: React.ReactNode;
}

const MenuBar: React.FC<MenuBarProps> = ({
  className = "p-2.5 rounded-lg text-neutral-700 dark:text-neutral-300",
  iconClassName = "h-8 w-8",
  children,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const { t } = useTranslation();
  const pathname = usePathname();
  const instanceId = useId();

  useRegisterOverlay(`mobile-menu-${instanceId}`, isVisible);

  useEffect(() => {
    setIsVisible(false);
  }, [pathname]);

  useEffect(() => {
    if (!isVisible) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isVisible]);

  const handleOpenMenu = () => setIsVisible(true);
  const handleCloseMenu = () => setIsVisible(false);

  const renderContent = () => {
    return (
      <Transition appear show={isVisible} as={Fragment}>
        <Dialog
          as="div"
          className="relative z-[60] overflow-hidden"
          onClose={handleCloseMenu}
        >
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-200"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <Dialog.Overlay className="fixed inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-sm" />
          </Transition.Child>
          <div className="fixed inset-0 overflow-hidden">
            <div className="flex justify-end h-full">
              <Transition.Child
                as={Fragment}
                enter="transform transition ease-out duration-300"
                enterFrom="translate-x-full"
                enterTo="translate-x-0"
                leave="transform transition ease-in duration-200"
                leaveFrom="translate-x-0"
                leaveTo="translate-x-full"
              >
                <Dialog.Panel className="w-[88vw] max-w-sm h-[100dvh] bg-white dark:bg-neutral-900 overflow-hidden">
                  <NavMobile onClickClose={handleCloseMenu} />
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    );
  };

  return (
    <>
      <button
        type="button"
        aria-label={t("footerNavMenu")}
        aria-expanded={isVisible}
        onClick={handleOpenMenu}
        className={`focus:outline-none flex items-center justify-center ${className}`}
      >
        {children ?? <Bars3Icon className={iconClassName} />}
      </button>

      {renderContent()}
    </>
  );
};

export default MenuBar;
