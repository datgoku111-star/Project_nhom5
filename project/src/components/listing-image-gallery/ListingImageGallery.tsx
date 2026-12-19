"use client";

import "./styles/index.css";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FC, Fragment, useEffect, useRef } from "react";
import Modal from "./components/Modal";
import type { ListingGalleryImage } from "./utils/types";
import { useLastViewedPhoto } from "./utils/useLastViewedPhoto";
import { ArrowSmallLeftIcon } from "@heroicons/react/24/outline";
import { Dialog, Transition } from "@headlessui/react";
import { Route } from "next";
import { useTranslation } from "react-i18next";
import { useRegisterOverlay } from "@/lib/ui-overlay";

const PHOTOS: string[] = [
  "https://images.pexels.com/photos/6129967/pexels-photo-6129967.jpeg?auto=compress&cs=tinysrgb&dpr=3&h=750&w=1260",
  "https://images.pexels.com/photos/7163619/pexels-photo-7163619.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260",
  "https://images.pexels.com/photos/6527036/pexels-photo-6527036.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260",
  "https://images.pexels.com/photos/6969831/pexels-photo-6969831.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260",
  "https://images.pexels.com/photos/6438752/pexels-photo-6438752.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260",
  "https://images.pexels.com/photos/1320686/pexels-photo-1320686.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260",
  "https://images.pexels.com/photos/261394/pexels-photo-261394.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260",
  "https://images.pexels.com/photos/2861361/pexels-photo-2861361.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=750&w=1260",
];

export const DEMO_IMAGE: ListingGalleryImage[] = [...PHOTOS].map(
  (item, index): ListingGalleryImage => {
    return {
      id: index,
      url: item,
    };
  }
);

export const getNewParam = ({
  paramName = "photoId",
  value,
  currentSearch,
}: {
  paramName?: string;
  value: string | number;
  currentSearch?: string;
}) => {
  const source =
    typeof currentSearch === "string"
      ? currentSearch
      : typeof document !== "undefined"
        ? document.location.search
        : "";
  const params = new URLSearchParams(source);
  params.set(paramName, String(value));
  return params.toString();
};

interface Props {
  images?: ListingGalleryImage[];
  onClose?: () => void;
  isShowModal: boolean;
}

const ListingImageGallery: FC<Props> = ({
  images = DEMO_IMAGE,
  onClose,
  isShowModal,
}) => {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const photoId = searchParams?.get("photoId");
  const router = useRouter();
  const [lastViewedPhoto, setLastViewedPhoto] = useLastViewedPhoto();

  const lastViewedPhotoRef = useRef<HTMLDivElement>(null);
  const thisPathname = usePathname();
  useRegisterOverlay("photo-gallery", isShowModal);
  const validImages = images.filter((img) => Boolean(img?.url));
  useEffect(() => {
    // This effect keeps track of the last viewed photo in the modal to keep the index page in sync when the user navigates back
    if (lastViewedPhoto && !photoId) {
      lastViewedPhotoRef.current?.scrollIntoView({ block: "center" });
      setLastViewedPhoto(null);
    }
  }, [photoId, lastViewedPhoto, setLastViewedPhoto]);

  const handleClose = () => {
    onClose && onClose();
  };

  const renderContent = () => {
    const isSingleImage = validImages.length === 1;

    return (
      <div className=" ">
        {photoId && (
          <Modal
            images={validImages}
            onClose={() => {
              // @ts-ignore
              setLastViewedPhoto(photoId);
              const params = new URLSearchParams(searchParams?.toString() || "");
              params.delete("photoId");
              const query = params.toString();
              router.push(
                (query ? `${thisPathname}?${query}` : thisPathname) as Route,
                { scroll: false }
              );
            }}
          />
        )}

        <div
          className={
            isSingleImage
              ? "max-w-3xl mx-auto"
              : "columns-1 gap-4 sm:columns-2 xl:columns-3"
          }
        >
          {validImages.map(({ id, url }) => (
            <div
              key={id}
              onClick={() => {
                const newQuery = getNewParam({
                  value: id,
                  currentSearch: searchParams?.toString() || "",
                });
                router.push(`${thisPathname}?${newQuery}` as Route, {
                  scroll: false,
                });
              }}
              ref={id === Number(lastViewedPhoto) ? lastViewedPhotoRef : null}
              className="after:content group relative mb-5 block w-full cursor-zoom-in after:pointer-events-none after:absolute after:inset-0 after:rounded-lg after:shadow-highlight focus:outline-none"
            >
              <Image
                alt={t("galleryPhotoAlt")}
                className="w-full h-auto transform rounded-lg brightness-90 transition will-change-auto group-hover:brightness-110 focus:outline-none"
                style={{
                  transform: "translate3d(0, 0, 0)",
                }}
                src={url}
                width={720}
                height={480}
                sizes="(max-width: 640px) 100vw, (max-width: 1280px) 50vw, 350px"
              />
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <>
      <Transition appear show={isShowModal} as={Fragment}>
        <Dialog as="div" className="relative z-50" onClose={handleClose}>
          <Transition.Child
            as={Fragment}
            enter="ease-out duration-300"
            enterFrom="opacity-0"
            enterTo="opacity-100"
            leave="ease-in duration-200"
            leaveFrom="opacity-100"
            leaveTo="opacity-0"
          >
            <div className="fixed inset-0 bg-white dark:bg-neutral-900" />
          </Transition.Child>

          <div className="fixed inset-0 overflow-y-auto">
            <div className="sticky z-10 top-0 px-4 py-3 xl:px-10 flex items-center justify-between gap-3 border-b border-neutral-100 dark:border-neutral-800 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  aria-label={t("galleryBackAria")}
                  title={t("galleryBackAria")}
                  className="shrink-0 focus:outline-none focus:ring-2 focus:ring-primary-500/40 w-10 h-10 -ml-1.5 rounded-full flex items-center justify-center text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors"
                  onClick={handleClose}
                >
                  <ArrowSmallLeftIcon className="w-6 h-6" />
                </button>
                <span className="text-sm sm:text-base font-medium text-neutral-900 dark:text-neutral-100 truncate">
                  {t("galleryTitle")}
                </span>
              </div>
              <span className="shrink-0 text-xs sm:text-sm font-medium tabular-nums text-neutral-600 dark:text-neutral-300">
                {t("galleryCounter", {
                  current: Math.min(1, validImages.length),
                  total: validImages.length,
                })}
              </span>
            </div>

            <div className="flex min-h-full items-center justify-center sm:p-4 pt-4 text-center">
              <Transition.Child
                as={Fragment}
                enter="ease-out duration-300"
                enterFrom="opacity-0 translate-y-5"
                enterTo="opacity-100 translate-y-0"
                leave="ease-in duration-200"
                leaveFrom="opacity-100 translate-y-0"
                leaveTo="opacity-0 translate-y-5"
              >
                <Dialog.Panel className="w-full max-w-screen-lg mx-auto transform p-4 pt-0 text-left transition-all ">
                  {renderContent()}
                </Dialog.Panel>
              </Transition.Child>
            </div>
          </div>
        </Dialog>
      </Transition>
    </>
  );
};

export default ListingImageGallery;
