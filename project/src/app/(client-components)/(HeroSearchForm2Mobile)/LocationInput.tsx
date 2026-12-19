"use client";

import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import React, { useState, useEffect, useRef, FC } from "react";
import { useTranslation } from "react-i18next";

interface Props {
  onClick?: () => void;
  onChange?: (value: string) => void;
  onSubmit?: () => void;
  className?: string;
  defaultValue?: string;
  headingText?: string;
  placeholder?: string;
}

const LocationInput: FC<Props> = ({
  onChange = () => {},
  onSubmit,
  className = "",
  defaultValue = "",
  headingText,
  placeholder,
}) => {
  const { t } = useTranslation();
  const [value, setValue] = useState("");
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    setValue(defaultValue);
  }, [defaultValue]);

  return (
    <div className={`${className}`} ref={containerRef}>
      <div className="p-5">
        <span className="block font-semibold text-xl sm:text-2xl">
          {headingText || t("homeSearchButton")}
        </span>
        <div className="relative mt-5">
          <input
            className={`block w-full bg-transparent border px-4 py-3 pr-12 border-neutral-900 dark:border-neutral-200 rounded-xl focus:ring-0 focus:outline-none text-base leading-none placeholder-neutral-500 dark:placeholder-neutral-300 truncate font-bold placeholder:truncate`}
            placeholder={placeholder || t("homeSearchButton")}
            value={value}
            onChange={(e) => {
              const nextValue = e.currentTarget.value;
              setValue(nextValue);
              onChange && onChange(nextValue);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && onSubmit) {
                e.preventDefault();
                onSubmit();
              }
            }}
            ref={inputRef}
          />
          <button
            type="button"
            onClick={onSubmit}
            aria-label={t("homeSearchButton")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2"
          >
            <MagnifyingGlassIcon className="w-5 h-5 text-neutral-700 dark:text-neutral-400" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default LocationInput;
