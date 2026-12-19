"use client";

import React, { FC, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/lib/auth-context";
import { localizeExperienceCategory } from "@/lib/listing-utils";
import Link from "next/link";
import { 
  Calendar, 
  MapPin, 
  Sparkles, 
  Compass, 
  Clock, 
  CheckCircle2, 
  Backpack, 
  ChevronRight,
  ArrowRight,
  AlertTriangle,
  Loader2
} from "lucide-react";

export interface ItineraryItem {
  time: string;
  title: string;
  description: string;
}

export interface ExperienceDetails {
  gatheringTime: string;
  gatheringLocation: string;
  accessories: string[];
  endingLocation: string;
  timeline: ItineraryItem[];
}

export interface BookedExperience {
  bookingId: string;
  title: string;
  category: string;
  checkInDate: string;
  checkOutDate: string;
  totalAmount: number;
}

function buildItineraryMaps(t: (key: string) => string): Record<string, ExperienceDetails> {
  return {
    climbing: {
      gatheringTime: "07:00 AM",
      gatheringLocation: t("itinClimbingStart"),
      accessories: [
        t("itinClimbingGear1"),
        t("itinClimbingGear2"),
        t("itinClimbingGear3"),
        t("itinClimbingGear4"),
        t("itinClimbingGear5"),
      ],
      endingLocation: t("itinClimbingEnd"),
      timeline: [
        { time: "07:00 - 07:30", title: t("bookingItineraryClimbingStep1Title"), description: t("bookingItineraryClimbingStep1Desc") },
        { time: "07:30 - 11:30", title: t("bookingItineraryClimbingStep2Title"), description: t("bookingItineraryClimbingStep2Desc") },
        { time: "11:30 - 12:30", title: t("bookingItineraryClimbingStep3Title"), description: t("bookingItineraryClimbingStep3Desc") },
        { time: "12:30 - 15:30", title: t("bookingItineraryClimbingStep4Title"), description: t("bookingItineraryClimbingStep4Desc") },
        { time: "15:30 - 16:30", title: t("bookingItineraryClimbingStep5Title"), description: t("bookingItineraryClimbingStep5Desc") },
      ],
    },
    rowing: {
      gatheringTime: "08:30 AM",
      gatheringLocation: t("itinRowingStart"),
      accessories: [
        t("itinRowingGear1"),
        t("itinRowingGear2"),
        t("itinRowingGear3"),
        t("itinRowingGear4"),
        t("itinRowingGear5"),
      ],
      endingLocation: t("itinRowingStart"),
      timeline: [
        { time: "08:30 - 09:00", title: t("bookingItineraryRowingStep1Title"), description: t("bookingItineraryRowingStep1Desc") },
        { time: "09:00 - 11:30", title: t("bookingItineraryRowingStep2Title"), description: t("bookingItineraryRowingStep2Desc") },
        { time: "11:30 - 12:30", title: t("bookingItineraryRowingStep3Title"), description: t("bookingItineraryRowingStep3Desc") },
        { time: "12:30 - 13:30", title: t("bookingItineraryRowingStep4Title"), description: t("bookingItineraryRowingStep4Desc") },
      ],
    },
    swimming: {
      gatheringTime: "09:00 AM",
      gatheringLocation: t("itinSwimStart"),
      accessories: [
        t("itinSwimGear1"),
        t("itinSwimGear2"),
        t("itinSwimGear3"),
        t("itinSwimGear4"),
      ],
      endingLocation: t("itinSwimEnd"),
      timeline: [
        { time: "09:00 - 09:15", title: t("bookingItinerarySwimmingStep1Title"), description: t("bookingItinerarySwimmingStep1Desc") },
        { time: "09:15 - 10:30", title: t("bookingItinerarySwimmingStep2Title"), description: t("bookingItinerarySwimmingStep2Desc") },
        { time: "10:30 - 11:30", title: t("bookingItinerarySwimmingStep3Title"), description: t("bookingItinerarySwimmingStep3Desc") },
      ],
    },
    skiing: {
      gatheringTime: "08:00 AM",
      gatheringLocation: t("itinSkiStart"),
      accessories: [
        t("itinSkiGear1"),
        t("itinSkiGear2"),
        t("itinSkiGear3"),
        t("itinSkiGear4"),
      ],
      endingLocation: t("itinSkiEnd"),
      timeline: [
        { time: "08:00 - 08:45", title: t("itinSkiStep1Title"), description: t("itinSkiStep1Desc") },
        { time: "08:45 - 11:30", title: t("itinSkiStep2Title"), description: t("itinSkiStep2Desc") },
        { time: "11:30 - 12:30", title: t("itinSkiStep3Title"), description: t("itinSkiStep3Desc") },
        { time: "12:30 - 15:00", title: t("itinSkiStep4Title"), description: t("itinSkiStep4Desc") },
      ],
    },
    default: {
      gatheringTime: "08:00 AM",
      gatheringLocation: t("itinDefaultStart"),
      accessories: [
        t("itinDefaultGear1"),
        t("itinDefaultGear2"),
        t("itinDefaultGear3"),
      ],
      endingLocation: t("itinDefaultStart"),
      timeline: [
        { time: "08:00 - 08:30", title: t("bookingItineraryDefaultStep1Title"), description: t("bookingItineraryDefaultStep1Desc") },
        { time: "08:30 - 11:30", title: t("bookingItineraryDefaultStep2Title"), description: t("bookingItineraryDefaultStep2Desc") },
        { time: "11:30 - 13:00", title: t("bookingItineraryDefaultStep3Title"), description: t("bookingItineraryDefaultStep3Desc") },
        { time: "13:00 - 15:30", title: t("bookingItineraryDefaultStep4Title"), description: t("bookingItineraryDefaultStep4Desc") },
        { time: "15:30 - 16:00", title: t("bookingItineraryDefaultStep5Title"), description: t("bookingItineraryDefaultStep5Desc") },
      ],
    },
  };
}

const ExperienceItineraryPage: FC = () => {
  const { t } = useTranslation();
  const { user, isLoading: authLoading } = useAuth();
  const [experiences, setExperiences] = useState<BookedExperience[]>([]);
  const [selectedExpIndex, setSelectedExpIndex] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    const fetchBookedExperiences = async () => {
      try {
        setLoading(true);
        const res = await fetch("/api/bookings");
        if (!res.ok) throw new Error(t("itinLoadError"));
        
        const data = await res.json();
        if (Array.isArray(data)) {
          const validExps: BookedExperience[] = [];
          
          data.forEach((b: any) => {
            if (b.status === "CONFIRMED" || b.status === "CHECKED_IN") {
              if (b.special_requests) {
                try {
                  const reqObj = JSON.parse(b.special_requests);
                  if (reqObj && reqObj.isExperience === true) {
                    validExps.push({
                      bookingId: b.id,
                      title: reqObj.title || b.room?.room_type?.name || t("itinFallbackExp"),
                      category: reqObj.category || "Experience",
                      checkInDate: b.check_in_date,
                      checkOutDate: b.check_out_date,
                      totalAmount: Number(b.total_amount)
                    });
                  }
                } catch (e) {
                  // Skip invalid JSON
                }
              }
            }
          });

          // Scan counter-added experience service orders
          for (const b of data) {
            if (b.status === "CHECKED_IN") {
              try {
                const ordersRes = await fetch(`/api/orders?booking_id=${b.id}`);
                if (ordersRes.ok) {
                  const orders = await ordersRes.json();
                  if (Array.isArray(orders)) {
                    orders.forEach((order: any) => {
                      if (order.status === "IN_PROGRESS" || order.status === "COMPLETED") {
                        order.items?.forEach((item: any) => {
                          const nameLower = (item.service_name || "").toLowerCase();
                          let key = "";
                          if (nameLower.includes("climbing") || nameLower.includes("leo núi")) key = "climbing";
                          else if (nameLower.includes("rowing") || nameLower.includes("chèo thuyền")) key = "rowing";
                          else if (nameLower.includes("swimming") || nameLower.includes("bể bơi") || nameLower.includes("tắm biển")) key = "swimming";
                          else if (nameLower.includes("skiing") || nameLower.includes("trượt tuyết")) key = "skiing";
                          
                          if (key) {
                            validExps.push({
                              bookingId: `${b.id}-service-${item.id}`,
                              title: key,
                              category: "Experience (Counter)",
                              checkInDate: b.check_in_date,
                              checkOutDate: b.check_out_date,
                              totalAmount: Number(item.subtotal || 0)
                            });
                          }
                        });
                      }
                    });
                  }
                }
              } catch (err) {
                console.error("Failed to fetch service orders for booking:", b.id, err);
              }
            }
          }

          setExperiences(validExps);
        }
      } catch (err: any) {
        console.error("Fetch experiences itinerary failed:", err);
        setError(t("itinDataError"));
      } finally {
        setLoading(false);
      }
    };

    fetchBookedExperiences();
  }, [user, authLoading, t]);

  // Render Loading state
  if (authLoading || loading) {
    return (
      <div className="container py-24 flex flex-col items-center justify-center min-h-[450px]">
        <Loader2 className="w-10 h-10 animate-spin text-emerald-600 mb-4" />
        <p className="text-neutral-500 text-sm">{t("itinLoading")}</p>
      </div>
    );
  }

  // Render Login required state
  if (!user) {
    return (
      <div className="container py-20 flex flex-col items-center justify-center max-w-xl text-center min-h-[450px]">
        <div className="w-16 h-16 bg-neutral-100 dark:bg-neutral-800 rounded-full flex items-center justify-center mb-6">
          <Compass className="w-8 h-8 text-neutral-400" />
        </div>
        <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{t("itinLoginTitle")}</h3>
        <p className="text-neutral-500 mt-2 text-sm max-w-sm">
          {t("itinLoginDesc")}
        </p>
        <Link href="/login?callbackUrl=/listing-experiences-map" className="mt-6 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl transition-all shadow-md">
          {t("itinLoginBtn")}
        </Link>
      </div>
    );
  }

  // Render No booked experiences
  if (experiences.length === 0) {
    return (
      <div className="container py-24 flex flex-col items-center justify-center max-w-xl text-center min-h-[450px]">
        <div className="w-20 h-20 bg-emerald-50 dark:bg-emerald-950/20 rounded-full flex items-center justify-center mb-6 border border-emerald-100 dark:border-emerald-900/40">
          <Compass className="w-10 h-10 text-emerald-600 animate-pulse" />
        </div>
        <h3 className="text-2xl font-bold text-neutral-900 dark:text-white">{t("itinEmptyTitle")}</h3>
        <p className="text-neutral-500 mt-2.5 text-sm max-w-sm leading-relaxed">
          {t("itinEmptyDesc")}
        </p>
        <Link href="/listing-experiences" className="mt-8 px-6 py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl transition-all shadow-lg flex items-center gap-2">
          {t("itinExploreBtn")}
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  // Active schedule details mapping
  const currentExp = experiences[selectedExpIndex];
  const titleLower = currentExp.title.toLowerCase();
  const itineraryMaps = buildItineraryMaps(t);
  
  let details = itineraryMaps.default;
  if (titleLower.includes("climbing") || titleLower.includes("leo núi")) {
    details = itineraryMaps.climbing;
  } else if (titleLower.includes("rowing") || titleLower.includes("chèo thuyền") || titleLower.includes("row")) {
    details = itineraryMaps.rowing;
  } else if (titleLower.includes("swimming") || titleLower.includes("bơi")) {
    details = itineraryMaps.swimming;
  } else if (titleLower.includes("skiing") || titleLower.includes("trượt tuyết")) {
    details = itineraryMaps.skiing;
  }

  const displayCategory =
    currentExp.category === "Experience (Counter)"
      ? t("bookedExpCounterCategory")
      : localizeExperienceCategory(currentExp.category, t);

  return (
    <div className="container py-16 mb-24 lg:mb-32 max-w-5xl">
      {/* Title Header */}
      <div className="text-center md:text-left border-b border-neutral-200 dark:border-neutral-700 pb-6 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-emerald-600 text-sm font-bold tracking-wider uppercase flex items-center gap-1.5 justify-center md:justify-start">
            <Sparkles className="w-4 h-4" />
            {t("itinEyebrow")}
          </span>
          <h2 className="text-3xl font-extrabold text-neutral-900 dark:text-white mt-1">
            {t("itinHeading")}
          </h2>
        </div>

        {/* Dropdown switch if multiple experience bookings exist */}
        {experiences.length > 1 && (
          <div className="flex items-center gap-2 justify-center">
            <label className="text-xs text-neutral-500 font-bold">{t("itinSelectOther")}</label>
            <select
              value={selectedExpIndex}
              onChange={(e) => setSelectedExpIndex(Number(e.target.value))}
              className="bg-white dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-750 px-3 py-2 rounded-xl text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-neutral-700 dark:text-neutral-250 cursor-pointer"
            >
              {experiences.map((exp, idx) => (
                <option key={exp.bookingId} value={idx}>
                  {exp.title} ({exp.checkInDate})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {error && (
        <div className="p-4 bg-red-100 text-red-800 rounded-xl mb-6 flex items-center gap-2">
          <AlertTriangle className="w-5 h-5" />
          {error}
        </div>
      )}

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Side: Summary Card & Accessories */}
        <div className="lg:col-span-1 space-y-6">
          {/* Quick info card */}
          <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-750 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
              <span className="text-[11px] font-extrabold text-emerald-800 bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 px-3 py-1 rounded-full uppercase">
                {displayCategory}
              </span>
              <span className="text-xs text-neutral-400 font-mono">ID: #{currentExp.bookingId.substring(0, 8)}</span>
            </div>
            
            <h3 className="text-xl font-bold text-neutral-900 dark:text-white capitalize">
              {currentExp.title}
            </h3>

            <div className="space-y-3 pt-2 text-sm text-neutral-600 dark:text-neutral-300">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-neutral-400 shrink-0" />
                <span>{t("itinDepartureDate")} <strong>{currentExp.checkInDate}</strong></span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-neutral-400 shrink-0" />
                <span>{t("itinGatheringTime")} <strong className="text-emerald-600">{details.gatheringTime}</strong></span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs text-neutral-400 block font-semibold">{t("itinStartPoint")}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 leading-tight block">{details.gatheringLocation}</span>
                </div>
              </div>
              <div className="flex items-start gap-2 pt-1 border-t border-neutral-100 dark:border-neutral-800">
                <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <span className="text-xs text-neutral-400 block font-semibold">{t("itinEndPoint")}</span>
                  <span className="font-semibold text-neutral-800 dark:text-neutral-200 leading-tight block">{details.endingLocation}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Included Accessories */}
          <div className="bg-emerald-50/40 dark:bg-emerald-950/10 rounded-3xl border border-emerald-200/40 dark:border-emerald-900/30 p-6 space-y-4">
            <h4 className="font-bold text-neutral-950 dark:text-white flex items-center gap-2 text-base">
              <Backpack className="w-5 h-5 text-emerald-600" />
              {t("itinGearTitle")}
            </h4>
            <p className="text-xs text-neutral-500 leading-relaxed">
              {t("itinGearNote")}
            </p>
            <ul className="space-y-2 text-sm text-neutral-700 dark:text-neutral-300">
              {details.accessories.map((acc, index) => (
                <li key={index} className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{acc}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right Side: Detailed Timeline Itinerary */}
        <div className="lg:col-span-2 bg-white dark:bg-neutral-900 rounded-3xl border border-neutral-200 dark:border-neutral-750 p-6 md:p-8 shadow-sm">
          <h3 className="text-xl font-bold text-neutral-950 dark:text-white mb-6 flex items-center gap-2">
            <Compass className="w-5 h-5 text-emerald-600" />
            {t("itinScheduleTitle")}
          </h3>
          
          <div className="relative border-l border-neutral-200 dark:border-neutral-800 ml-4 md:ml-6 pl-6 space-y-8">
            {details.timeline.map((item, index) => (
              <div key={index} className="relative">
                {/* Timeline node icon */}
                <span className="absolute -left-[35px] md:-left-[43px] top-0 flex items-center justify-center w-6 h-6 md:w-8 md:h-8 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 ring-4 ring-white dark:ring-neutral-900 font-bold text-xs md:text-sm">
                  {index + 1}
                </span>

                {/* Timeline content details */}
                <div className="space-y-1.5 bg-neutral-50 dark:bg-neutral-900/40 border border-neutral-100 dark:border-neutral-800/40 p-4 rounded-2xl hover:shadow-md transition-all">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs font-bold text-emerald-600 font-mono bg-emerald-50 dark:bg-emerald-900/20 px-2.5 py-0.5 rounded-lg w-fit">
                      {item.time}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-neutral-900 dark:text-white pt-0.5">
                    {item.title}
                  </h4>
                  <p className="text-sm text-neutral-500 dark:text-neutral-400 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default ExperienceItineraryPage;
