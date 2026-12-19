"use client";

import { Popover, Transition } from "@headlessui/react";
import { GlobeAltIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import { FC, Fragment } from "react";
import { useTranslation } from "react-i18next";
import { useRouter } from "next/navigation";

export const headerLanguage = [
  {
    id: "en",
    active: true,
  },
  {
    id: "vn",
  },
];

interface LangDropdownProps {
  panelClassName?: string;
  className?: string;
  compact?: boolean;
}

function getLanguageLabel(languageId: string, t: (key: string) => string) {
  return languageId === "vn" ? t("vietnamese") : t("english");
}

const LangDropdown: FC<LangDropdownProps> = ({
  panelClassName = "top-full right-0 w-44 mt-2",
  className = "hidden md:flex",
  compact = false,
}) => {
  const { t, i18n } = useTranslation();
  const router = useRouter();

  const renderLang = (close: () => void) => {
    return (
      <div className="flex flex-col gap-1">
        {headerLanguage.map((item, index) => (
          <button
            key={index}
            type="button"
            onClick={() => {
              i18n.changeLanguage(item.id);
              router.refresh();
              close();
            }}
            className={`w-full flex items-center px-3 py-2 text-left transition duration-150 ease-in-out rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 focus:outline-none focus-visible:ring focus-visible:ring-orange-500 focus-visible:ring-opacity-50 ${
              i18n.language === item.id
                ? "bg-gray-100 dark:bg-gray-700 font-semibold"
                : "opacity-80"
            }`}
          >
            <p className="text-sm font-medium">
              {getLanguageLabel(item.id, t)}
            </p>
          </button>
        ))}
      </div>
    );
  };

  const currentLanguage = i18n.language === "vn" ? "vn" : "en";

  return (
    <>
      <Popover className={`LangDropdown relative ${className}`}>
        {({ open, close }) => (
          <>
            <Popover.Button
              className={`
                ${open ? "" : "text-opacity-80"}
             group self-center ${
               compact
                 ? "h-9 px-2.5 py-1.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs"
                 : "h-10 sm:h-12 px-3 py-1.5 text-sm"
             } inline-flex items-center text-gray-800 dark:text-neutral-200 font-medium hover:text-opacity-100 focus:outline-none `}
            >
              <GlobeAltIcon className={`${compact ? "w-4 h-4" : "w-5 h-5"} opacity-80 shrink-0`} />
              <span className={compact ? "mx-1 font-semibold" : "mx-2"}>
                {compact
                  ? currentLanguage.toUpperCase()
                  : getLanguageLabel(currentLanguage, t)}
              </span>
              <ChevronDownIcon
                className={`${open ? "-rotate-180" : "text-opacity-70"}
                  ${compact ? "w-3.5 h-3.5" : "ml-1 h-4 w-4"} group-hover:text-opacity-80 transition ease-in-out duration-150 shrink-0`}
                aria-hidden="true"
              />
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
              <Popover.Panel className={`absolute z-50 ${panelClassName}`}>
                <div className="p-2 rounded-2xl bg-white dark:bg-neutral-800 shadow-lg ring-1 ring-black ring-opacity-5">
                  {renderLang(close)}
                </div>
              </Popover.Panel>
            </Transition>
          </>
        )}
      </Popover>
    </>
  );
};
export default LangDropdown;
