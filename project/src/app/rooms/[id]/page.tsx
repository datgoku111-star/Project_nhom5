import React from "react";
import { getRoomById } from "@/lib/db/rooms";
import { notFound } from "next/navigation";
import Image from "next/image";
import ButtonPrimary from "@/shared/ButtonPrimary";
import Link from "next/link";
import { CheckIcon } from "lucide-react";
import { cookies } from "next/headers";
import { resolveAppLanguage, toFormattingLocale } from "@/lib/locale";
import { getServerTranslator } from "@/lib/i18n-server";

export default async function RoomDetailPage({ params }: { params: { id: string } }) {
  const language = resolveAppLanguage(cookies().get("site-language")?.value);
  const formattingLocale = toFormattingLocale(language);
  const t = getServerTranslator(language);
  const room = await getRoomById(params.id).catch(() => null);

  if (!room || !room.room_type) {
    notFound();
  }

  const rt = room.room_type;
  const statusLabel = (() => {
    switch (room.status) {
      case "AVAILABLE":
        return t("listingDetailStatusAvailable");
      case "IN_USE":
        return t("listingDetailStatusInUse");
      case "DIRTY":
        return t("listingDetailStatusDirty");
      case "CLEANING":
        return t("listingDetailStatusCleaning");
      case "MAINTENANCE":
        return t("listingDetailStatusMaintenance");
      default:
        return room.status;
    }
  })();

  return (
    <div className="container py-16 mb-24 lg:mb-32 space-y-10">
      {/* Header */}
      <div className="space-y-2">
        <h2 className="text-3xl font-semibold sm:text-4xl">
          {t("roomsRoomHeading", { type: rt.name, number: room.room_number })}
        </h2>
        <div className="flex items-center text-neutral-500 dark:text-neutral-400 space-x-4 text-sm mt-2">
          <span className="font-medium text-neutral-900 dark:text-white">{t("roomsHotelLabel")}</span>
          <span>•</span>
          <span>{t("roomsLocationLabel")}</span>
        </div>
        <div className="flex items-center text-neutral-500 dark:text-neutral-400 space-x-4 mt-2">
          <span>{t("roomsFloor", { floor: room.floor })}</span>
          <span>•</span>
          <span>{t("roomsMaxGuests", { count: rt.max_occupancy })}</span>
          <span>•</span>
          <span className={room.status === "AVAILABLE" ? "text-green-600" : "text-amber-600"}>
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Gallery */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="relative aspect-[4/3] rounded-2xl overflow-hidden">
          <Image
            src={rt.images[0] || "/images/placeholder.png"}
            alt={rt.name}
            fill
            className="object-cover"
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          {rt.images.slice(1, 5).map((img, i) => (
            <div key={i} className="relative aspect-[4/3] rounded-2xl overflow-hidden">
              <Image src={img} alt="" fill className="object-cover" />
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-10">
        {/* Main Content */}
        <div className="flex-grow space-y-8">
          <div>
            <h3 className="text-2xl font-semibold">{t("roomsAboutTitle")}</h3>
            <div className="w-14 border-b border-neutral-200 dark:border-neutral-700 my-4"></div>
            <p className="text-neutral-600 dark:text-neutral-300">
              {rt.description || t("roomsNoDescription")}
            </p>
          </div>

          <div>
            <h3 className="text-2xl font-semibold">{t("roomsAmenitiesTitle")}</h3>
            <div className="w-14 border-b border-neutral-200 dark:border-neutral-700 my-4"></div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {rt.amenities.map((amenity, index) => (
                <div key={index} className="flex items-center space-x-3">
                  <CheckIcon className="w-5 h-5 text-primary-6000" />
                  <span className="text-neutral-600 dark:text-neutral-300">{amenity}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Sidebar / Booking Panel */}
        <div className="lg:w-1/3 flex-shrink-0">
          <div className="sticky top-28 p-6 rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-xl">
            <div className="text-2xl font-semibold mb-6 flex items-end">
              {new Intl.NumberFormat(formattingLocale, { style: "currency", currency: "VND" }).format(rt.base_price)}
              <span className="text-sm font-normal text-neutral-500 ml-1">{t("listingPerNight")}</span>
            </div>

            <form action={`/book/${room.id}`} method="GET" className="space-y-4">
              <label className="block">
                <span className="text-neutral-800 dark:text-neutral-200 text-sm">{t("roomsCheckIn")}</span>
                <input
                  type="date"
                  name="checkIn"
                  required
                  className="block w-full h-11 px-4 py-3 mt-1 text-sm font-normal rounded-2xl border-neutral-200 focus:border-primary-300 focus:ring focus:ring-primary-200 focus:ring-opacity-50 bg-white dark:border-neutral-700 dark:focus:ring-primary-6000 dark:focus:ring-opacity-25 dark:bg-neutral-900"
                />
              </label>
              <label className="block">
                <span className="text-neutral-800 dark:text-neutral-200 text-sm">{t("roomsCheckOut")}</span>
                <input
                  type="date"
                  name="checkOut"
                  required
                  className="block w-full h-11 px-4 py-3 mt-1 text-sm font-normal rounded-2xl border-neutral-200 focus:border-primary-300 focus:ring focus:ring-primary-200 focus:ring-opacity-50 bg-white dark:border-neutral-700 dark:focus:ring-primary-6000 dark:focus:ring-opacity-25 dark:bg-neutral-900"
                />
              </label>
              
              <div className="pt-4 border-t border-neutral-200 dark:border-neutral-700">
                {room.status === "AVAILABLE" ? (
                  <ButtonPrimary type="submit" className="w-full h-12">
                    {t("roomsBookNow")}
                  </ButtonPrimary>
                ) : (
                  <div className="space-y-3">
                    <ButtonPrimary disabled className="w-full h-12 bg-neutral-400">
                      {t("roomsUnavailable")}
                    </ButtonPrimary>
                    {(room as any).deadline && (
                      <div className="text-center text-sm font-medium text-red-500 bg-red-50 dark:bg-red-900/20 p-3 rounded-xl border border-red-100 dark:border-red-900/30">
                        {t("roomsAvailableFromDate", { date: (room as any).deadline })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
