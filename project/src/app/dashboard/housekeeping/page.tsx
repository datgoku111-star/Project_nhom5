"use client";

import React, { useState, useEffect } from "react";
import { Sparkles, CheckCircle2, AlertTriangle, RefreshCw, Layers, ShieldAlert, Wrench, Check, X, User, ArrowRight, BedDouble, Clock, CheckCheck, Plus, ClipboardList, Shirt, Truck, SprayCan, Zap } from "lucide-react";
import ButtonPrimary from "@/shared/ButtonPrimary";
import ButtonThird from "@/shared/ButtonThird";
import { useAuth } from "@/lib/auth-context";
import { useCurrency } from "@/hooks/useCurrency";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";
import { DEFAULT_LANGUAGE, isAppLanguage, toFormattingLocale } from "@/lib/locale";
import TechnicalIssueCard from "@/components/shared/TechnicalIssueCard";
import { stripEmptyParentheses } from "@/lib/technical-issue";

export interface RoomTurnover {
  id: string;
  room_number: string;
  floor: number;
  status: "AVAILABLE" | "IN_USE" | "DIRTY" | "CLEANING" | "MAINTENANCE";
  notes?: string;
  room_type?: {
    name: string;
  };
  last_cleaned?: string;
}

export default function HousekeepingDashboardHub() {
  const { t, i18n } = useTranslation();
  const { formatPrice } = useCurrency();
  const { user, isLoading: authLoading } = useAuth();
  const router = useRouter();
  const formattingLocale = toFormattingLocale(
    isAppLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE,
  );
  const [activeWorkflow, setActiveWorkflow] = useState<"DIRTY_FLOW" | "MAINTENANCE_FLOW" | "IN_USE_FLOW" | "AVAILABLE_FLOW" | "LAUNDRY_FLOW" | "CHECKOUT_FLOW">("DIRTY_FLOW");
    const [checkoutRequests, setCheckoutRequests] = useState<any[]>([]);
  const [reportingRoomId, setReportingRoomId] = useState<string | null>(null);
  const [selectedDamages, setSelectedDamages] = useState<{name: string, price: number}[]>([]);
  const [customDamageName, setCustomDamageName] = useState("");
  const [customDamagePrice, setCustomDamagePrice] = useState("");
  const [isSubmittingDamage, setIsSubmittingDamage] = useState(false);
  
  const PREDEFINED_DAMAGES = [
    { name: t("hkDamageBlanket"), price: 50000 },
    { name: t("hkDamagePillow"), price: 40000 },
    { name: t("hkDamageKettle"), price: 30000 },
    { name: t("hkDamageAc"), price: 100000 },
  ];
  
  const handleToggleDamage = (damage: {name: string, price: number}) => {
    setSelectedDamages(prev => 
      prev.find(d => d.name === damage.name) 
        ? prev.filter(d => d.name !== damage.name)
        : [...prev, damage]
    );
  };
  
  const submitDamageReport = async () => {
    if (!reportingRoomId) return;
    
    let allDamages = [...selectedDamages];
    if (customDamageName && customDamagePrice) {
      allDamages.push({ name: customDamageName, price: Number(customDamagePrice) || 0 });
    }
    
    if (allDamages.length === 0) {
      alert(t("housekeepingSelectDamage"));
      return;
    }
    
    const totalCharge = allDamages.reduce((sum, item) => sum + item.price, 0);
    const description = allDamages
      .map((d) => {
        const cleanName = stripEmptyParentheses(d.name);
        if (d.price > 0) {
          return `${cleanName} (${d.price.toLocaleString(formattingLocale)} VND)`;
        }
        return cleanName;
      })
      .filter(Boolean)
      .join(", ");
    
    setIsSubmittingDamage(true);
    try {
      const res = await fetch('/api/incidents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          room_id: reportingRoomId,
          incident_type: 'DAMAGE',
          severity: 'MEDIUM',
          description: description,
          estimated_charge: totalCharge,
          is_chargeable: true
        })
      });
      
      if (!res.ok) throw new Error(t("housekeepingReportIncidentFailed"));
      
      await changeStatus(reportingRoomId, "MAINTENANCE", t("hkDamagePrefix", { desc: description }));
      setReportingRoomId(null);
      setSelectedDamages([]);
      setCustomDamageName("");
      setCustomDamagePrice("");
    } catch (err) {
      alert(t("housekeepingReportDamageError", { message: (err as Error).message }));
    } finally {
      setIsSubmittingDamage(false);
    }
  };
  const [rooms, setRooms] = useState<RoomTurnover[]>([]);
  const [loading, setLoading] = useState(true);
  const [laundryOrders, setLaundryOrders] = useState<any[]>([]);
  const [laundryLoading, setLaundryLoading] = useState(true);

  useEffect(() => {
    if (!authLoading) {
      if (!user || !["ADMIN", "HOUSEKEEPING", "RECEPTIONIST"].includes(user.role)) {
        router.push("/dashboard");
      }
    }
  }, [user, authLoading, router]);

  const fetchRooms = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/rooms?all=true");
      const coRes = await fetch("/api/housekeeping/checkout-requests");
      
      if (coRes.ok) {
        const coData = await coRes.json();
        setCheckoutRequests(coData);
      }

      if (!res.ok) throw new Error(t("housekeepingLoadRoomsFailed"));
      const data = await res.json();
      setRooms(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Housekeeping fetch error:", err);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchLaundryOrders = async () => {
    try {
      const res = await fetch("/api/laundry-bookings");
      if (res.ok) {
        const data = await res.json();
        setLaundryOrders(data || []);
      }
    } catch (err) {
      console.error("Failed to fetch laundry orders:", err);
    } finally {
      setLaundryLoading(false);
    }
  };

  const handleUpdateLaundryStatus = async (id: string, status: string, statusText: string) => {
    if (statusText === "rejected" && !confirm(t("laundryOrdersRejectConfirm"))) {
      return;
    }
    try {
      const res = await fetch(`/api/laundry-bookings?id=${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, status_text: statusText }),
      });
      if (res.ok) {
        fetchLaundryOrders();
      } else {
        alert(t("housekeepingLaundryUpdateFailed"));
      }
    } catch (err) {
      console.error("Failed to update laundry status:", err);
    }
  };

  useEffect(() => {
    fetchRooms();
    fetchLaundryOrders();
    const interval = setInterval(fetchLaundryOrders, 10000);
    return () => clearInterval(interval);
  }, []);

  const changeStatus = async (roomId: string, newStatus: RoomTurnover["status"], additionalNotes?: string) => {
    const backupRooms = [...rooms];
    const updatedNotes = additionalNotes !== undefined ? additionalNotes : "";

    setRooms((prev) =>
      prev.map((r) => {
        if (r.id === roomId) {
          const finalNotes = additionalNotes !== undefined ? additionalNotes : r.notes;
          const language = isAppLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LANGUAGE;
          const updatedTime = newStatus === "AVAILABLE" ? t("housekeepingJustFinished", { time: new Date().toLocaleTimeString(toFormattingLocale(language), { hour: "2-digit", minute: "2-digit" }) }) : r.last_cleaned;
          return { ...r, status: newStatus, notes: finalNotes, last_cleaned: updatedTime };
        }
        return r;
      })
    );

    try {
      const res = await fetch(`/api/rooms/${roomId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, notes: updatedNotes }),
      });
      if (!res.ok) {
        const errData = await res.json();
        setRooms(backupRooms);
        alert(t("housekeepingUpdateError", { message: errData.error || t("housekeepingRequestRejected") }));
      }
    } catch (err) {
      console.error("Failed status change:", err);
      setRooms(backupRooms);
      alert(t("housekeepingNetworkError"));
    }
  };

  const dirtyRooms = rooms.filter((r) => r.status === "DIRTY" || r.status === "CLEANING");
  const maintenanceRooms = rooms.filter((r) => r.status === "MAINTENANCE");
  const inUseRooms = rooms.filter((r) => r.status === "IN_USE");
  const availableRooms = rooms.filter((r) => r.status === "AVAILABLE");

  const handleCompleteInspection = async (bookingId: string, roomId: string, hasDamage: boolean) => {
    let damageDescription = "";
    let estimatedCharge = 0;

    if (hasDamage) {
      damageDescription = prompt(t("housekeepingDamageDescriptionPrompt")) || "";
      if (!damageDescription.trim()) {
        alert(t("housekeepingDamageDescriptionRequired"));
        return;
      }
      const chargeStr = prompt(t("housekeepingEstimatedChargePrompt"), "0");
      estimatedCharge = parseInt(chargeStr || "0", 10);
      if (isNaN(estimatedCharge) || estimatedCharge < 0) {
        alert(t("housekeepingInvalidAmount"));
        return;
      }
    }

    try {
      const res = await fetch("/api/housekeeping/checkout-requests/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookingId, roomId, hasDamage, damageDescription, estimatedCharge }),
      });
      if (res.ok) {
        alert(t("housekeepingInspectionCompleted"));
        fetchRooms();
      } else {
        const err = await res.json();
        alert(t("housekeepingInspectionError", { message: err.error }));
      }
    } catch (err) {
      console.error(err);
      alert(t("housekeepingInspectionFailed"));
    }
  };

  return (
    <div className="p-4 sm:p-6 md:p-8 pb-28 space-y-6 sm:space-y-8 bg-neutral-50 dark:bg-neutral-900 min-h-screen">
      {/* Top Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-neutral-800 p-4 sm:p-6 rounded-3xl border border-neutral-200 dark:border-neutral-700 shadow-sm">
        <div className="flex items-start sm:items-center gap-3 sm:gap-4">
          <div className="w-11 h-11 sm:w-14 sm:h-14 shrink-0 rounded-2xl bg-primary-50 dark:bg-primary-900/30 text-primary-6000 dark:text-primary-400 flex items-center justify-center">
            <Sparkles className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-neutral-900 dark:text-white flex flex-wrap items-center gap-2 sm:gap-3">
              <span>{t("housekeepingTitle")}</span>
              <span className="text-[11px] sm:text-xs font-semibold px-2.5 sm:px-3 py-1 rounded-full bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-300 border border-primary-100 dark:border-primary-800/60">
                {t("housekeepingSpecializedFlows", { count: 5 })}
              </span>
            </h1>
            <p className="text-neutral-500 dark:text-neutral-400 text-xs sm:text-sm mt-1">
              {t("housekeepingSubtitle")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start md:self-auto">
          <ButtonThird
            onClick={fetchRooms}
            sizeClass="px-4 py-2.5"
            className="border border-neutral-200 dark:border-neutral-600 bg-neutral-50 dark:bg-neutral-900/60 hover:bg-neutral-100 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 text-xs font-bold"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            {t("carOrdersReload")}
          </ButtonThird>
        </div>
      </div>

      {/* KPI Stats Overview */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
        <div
          onClick={() => setActiveWorkflow("CHECKOUT_FLOW")}
          className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all cursor-pointer ${
            activeWorkflow === "CHECKOUT_FLOW"
              ? "bg-primary-6000 border-primary-6000 text-white shadow-lg shadow-primary-6000/20"
              : "bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-600/60 text-neutral-900 dark:text-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs sm:text-sm font-semibold leading-snug ${activeWorkflow === "CHECKOUT_FLOW" ? "text-primary-50" : "text-neutral-700 dark:text-neutral-200"}`}>
              {t("housekeepingCheckoutInspect")}
            </p>
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activeWorkflow === "CHECKOUT_FLOW" ? "bg-white/15 text-white" : "bg-primary-50 dark:bg-primary-900/40 text-primary-6000 dark:text-primary-400"}`}>
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 tabular-nums">{checkoutRequests.length}</h3>
          <p className={`text-[11px] sm:text-xs mt-1 ${activeWorkflow === "CHECKOUT_FLOW" ? "text-primary-100" : "text-neutral-500 dark:text-neutral-400"}`}>{t("housekeepingCheckoutRequests")}</p>
        </div>

        <div
          onClick={() => setActiveWorkflow("DIRTY_FLOW")}
          className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all cursor-pointer ${
            activeWorkflow === "DIRTY_FLOW"
              ? "bg-primary-6000 border-primary-6000 text-white shadow-lg shadow-primary-6000/20"
              : "bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-600/60 text-neutral-900 dark:text-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs sm:text-sm font-semibold leading-snug ${activeWorkflow === "DIRTY_FLOW" ? "text-primary-50" : "text-neutral-700 dark:text-neutral-200"}`}>
              {t("housekeepingDirtyFlow")}
            </p>
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activeWorkflow === "DIRTY_FLOW" ? "bg-white/15 text-white" : "bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400"}`}>
              <Sparkles className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 tabular-nums">{dirtyRooms.length}</h3>
          <p className={`text-[11px] sm:text-xs mt-1 ${activeWorkflow === "DIRTY_FLOW" ? "text-primary-100" : "text-neutral-500 dark:text-neutral-400"}`}>{t("housekeepingRecentlyCheckedOut")}</p>
        </div>

        <div
          onClick={() => setActiveWorkflow("MAINTENANCE_FLOW")}
          className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all cursor-pointer ${
            activeWorkflow === "MAINTENANCE_FLOW"
              ? "bg-primary-6000 border-primary-6000 text-white shadow-lg shadow-primary-6000/20"
              : "bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-600/60 text-neutral-900 dark:text-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs sm:text-sm font-semibold leading-snug ${activeWorkflow === "MAINTENANCE_FLOW" ? "text-primary-50" : "text-neutral-700 dark:text-neutral-200"}`}>
              {t("housekeepingMaintenanceFlow")}
            </p>
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activeWorkflow === "MAINTENANCE_FLOW" ? "bg-white/15 text-white" : "bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400"}`}>
              <Wrench className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 tabular-nums">{maintenanceRooms.length}</h3>
          <p className={`text-[11px] sm:text-xs mt-1 ${activeWorkflow === "MAINTENANCE_FLOW" ? "text-primary-100" : "text-neutral-500 dark:text-neutral-400"}`}>{t("housekeepingTechnicalRepair")}</p>
        </div>

        <div
          onClick={() => setActiveWorkflow("IN_USE_FLOW")}
          className={`p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all cursor-pointer ${
            activeWorkflow === "IN_USE_FLOW"
              ? "bg-primary-6000 border-primary-6000 text-white shadow-lg shadow-primary-6000/20"
              : "bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-600/60 text-neutral-900 dark:text-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs sm:text-sm font-semibold leading-snug ${activeWorkflow === "IN_USE_FLOW" ? "text-primary-50" : "text-neutral-700 dark:text-neutral-200"}`}>
              {t("housekeepingInUseFlow")}
            </p>
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activeWorkflow === "IN_USE_FLOW" ? "bg-white/15 text-white" : "bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"}`}>
              <Layers className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 tabular-nums">{inUseRooms.length}</h3>
          <p className={`text-[11px] sm:text-xs mt-1 ${activeWorkflow === "IN_USE_FLOW" ? "text-primary-100" : "text-neutral-500 dark:text-neutral-400"}`}>{t("housekeepingDailyCleaning")}</p>
        </div>

        <div
          onClick={() => setActiveWorkflow("AVAILABLE_FLOW")}
          className={`col-span-2 lg:col-span-1 p-4 sm:p-5 rounded-2xl sm:rounded-3xl border transition-all cursor-pointer ${
            activeWorkflow === "AVAILABLE_FLOW"
              ? "bg-primary-6000 border-primary-6000 text-white shadow-lg shadow-primary-6000/20"
              : "bg-white dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 hover:border-primary-300 dark:hover:border-primary-600/60 text-neutral-900 dark:text-white"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-xs sm:text-sm font-semibold leading-snug ${activeWorkflow === "AVAILABLE_FLOW" ? "text-primary-50" : "text-neutral-700 dark:text-neutral-200"}`}>
              {t("housekeepingAvailableFlow")}
            </p>
            <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activeWorkflow === "AVAILABLE_FLOW" ? "bg-white/15 text-white" : "bg-secondary-50 dark:bg-secondary-900/30 text-secondary-6000 dark:text-secondary-400"}`}>
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <h3 className="text-2xl sm:text-3xl font-extrabold mt-3 tabular-nums">{availableRooms.length}</h3>
          <p className={`text-[11px] sm:text-xs mt-1 ${activeWorkflow === "AVAILABLE_FLOW" ? "text-primary-100" : "text-neutral-500 dark:text-neutral-400"}`}>{t("housekeepingCleanReady")}</p>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <div className="flex bg-neutral-100 dark:bg-neutral-800 p-1.5 rounded-2xl border border-neutral-200 dark:border-neutral-700 w-full lg:w-fit max-w-full overflow-x-auto hiddenScrollbar gap-1">
        <button
          type="button"
          onClick={() => setActiveWorkflow("DIRTY_FLOW")}
          className={`px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
            activeWorkflow === "DIRTY_FLOW"
              ? "bg-primary-6000 text-white shadow-sm"
              : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-neutral-700/70"
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          {t("housekeepingDirtyTab", { count: dirtyRooms.length })}
        </button>

        <button
          type="button"
          onClick={() => setActiveWorkflow("MAINTENANCE_FLOW")}
          className={`px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
            activeWorkflow === "MAINTENANCE_FLOW"
              ? "bg-primary-6000 text-white shadow-sm"
              : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-neutral-700/70"
          }`}
        >
          <Wrench className="w-4 h-4 shrink-0" />
          {t("housekeepingMaintenanceTab", { count: maintenanceRooms.length })}
        </button>

        <button
          type="button"
          onClick={() => setActiveWorkflow("IN_USE_FLOW")}
          className={`px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
            activeWorkflow === "IN_USE_FLOW"
              ? "bg-primary-6000 text-white shadow-sm"
              : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-neutral-700/70"
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          {t("housekeepingInUseTab", { count: inUseRooms.length })}
        </button>

        <button
          type="button"
          onClick={() => setActiveWorkflow("AVAILABLE_FLOW")}
          className={`px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
            activeWorkflow === "AVAILABLE_FLOW"
              ? "bg-primary-6000 text-white shadow-sm"
              : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-neutral-700/70"
          }`}
        >
          <CheckCheck className="w-4 h-4 shrink-0" />
          {t("housekeepingAvailableTab", { count: availableRooms.length })}
        </button>

        <button
          type="button"
          onClick={() => setActiveWorkflow("LAUNDRY_FLOW")}
          className={`px-3.5 sm:px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
            activeWorkflow === "LAUNDRY_FLOW"
              ? "bg-primary-6000 text-white shadow-sm"
              : "text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-white/70 dark:hover:bg-neutral-700/70"
          }`}
        >
          <Shirt className="w-4 h-4 shrink-0" />
          {t("housekeepingLaundryTab", { count: laundryOrders.filter(o => ["assigned", "washing", "washed", "ready_to_receive", "delivering"].includes(o.status_text)).length })}
        </button>
      </div>

      {/* WORKFLOW 5: CHECKOUT INSPECTION FLOW */}
      {activeWorkflow === "CHECKOUT_FLOW" && (
        <div className="bg-white dark:bg-neutral-800 rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-neutral-200 dark:border-neutral-700 space-y-6">
          <div className="border-b border-neutral-200/70 dark:border-neutral-700 pb-4">
            <h2 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-primary-6000 dark:text-primary-400 shrink-0" />
              <span>{t("housekeepingCheckoutInspectionTitle")}</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {t("housekeepingCheckoutInspectionDesc")}
            </p>
          </div>

          {checkoutRequests.length === 0 ? (
            <div className="p-10 sm:p-12 text-center text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-900/50 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700 text-sm">
              {t("housekeepingNoCheckoutRequests")}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {checkoutRequests.map((req) => (
                <div key={req.id} className="bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-700/80 p-4 sm:p-6 rounded-2xl sm:rounded-3xl flex flex-col justify-between space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-200 border border-primary-100 dark:border-primary-700/50 font-bold px-3 py-1 rounded-full text-xs sm:text-sm">
                        {t("bookingsRoomNumber", { number: req.room?.room_number })}
                      </span>
                      <h4 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white mt-2.5">
                        {req.user?.full_name || req.guest?.full_name}
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-primary-700 dark:text-primary-200 bg-primary-50 dark:bg-primary-900/40 border border-primary-200/70 dark:border-primary-700/60 px-2.5 py-1 rounded-full">
                      {t("housekeepingAwaitingInspection")}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => handleCompleteInspection(req.id, req.room_id, false)}
                      className="flex-1 min-w-[140px] bg-secondary-6000 hover:bg-secondary-700 text-white font-bold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs sm:text-sm"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {t("housekeepingRoomNormal")}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCompleteInspection(req.id, req.room_id, true)}
                      className="bg-white dark:bg-neutral-800 hover:bg-rose-50 dark:hover:bg-rose-900/30 text-rose-600 dark:text-rose-400 border border-neutral-200 dark:border-neutral-600 font-semibold py-2.5 px-4 rounded-xl transition-colors text-xs sm:text-sm flex items-center gap-1.5"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      {t("housekeepingReportDamageLoss")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* WORKFLOW 1: DIRTY TURNOVER FLOW */}
      {activeWorkflow === "DIRTY_FLOW" && (
        <div className="bg-white dark:bg-neutral-800 rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-neutral-200 dark:border-neutral-700 space-y-6">
          <div className="border-b border-neutral-200/70 dark:border-neutral-700 pb-4">
            <h2 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-primary-6000 dark:text-primary-400 shrink-0" />
              <span>{t("housekeepingDirtySectionTitle")}</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {t("housekeepingDirtySectionDesc")}
            </p>
          </div>

          {dirtyRooms.length === 0 ? (
            <div className="p-10 sm:p-12 text-center text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-900/50 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700 text-sm">
              {t("housekeepingNoDirtyRooms")}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {dirtyRooms.map((room) => (
                <div key={room.id} className="bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-700/80 p-4 sm:p-6 rounded-2xl sm:rounded-3xl flex flex-col justify-between space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-200 border border-primary-100 dark:border-primary-700/50 font-bold px-3 py-1 rounded-full text-xs sm:text-sm">
                        {t("bookingsRoomNumber", { number: room.room_number })}
                      </span>
                      <h4 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white mt-2.5">
                        {room.room_type?.name || "Deluxe Ocean"} — {t("adminRoomsFloorValue", { floor: room.floor })}
                      </h4>
                    </div>
                    {room.status === "DIRTY" ? (
                      <span className="text-[11px] font-bold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-900/40 border border-amber-200 dark:border-amber-700/60 px-2.5 py-1 rounded-full">
                        {t("adminRoomsStatusDirty")}
                      </span>
                    ) : (
                      <span className="text-[11px] font-bold text-blue-700 dark:text-blue-200 bg-blue-50 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-700/60 px-2.5 py-1 rounded-full animate-pulse">
                        {t("adminRoomsStatusCleaning")}
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    {room.notes && (
                      <TechnicalIssueCard
                        raw={room.notes}
                        variant="compact"
                        plainLabel={t("housekeepingRequestsNotes")}
                      />
                    )}
                    <div className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" /> {t("housekeepingLastCleaned")}: {room.last_cleaned || t("housekeepingYesterday")}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5 pt-2">
                    {room.status === "DIRTY" && (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => changeStatus(room.id, "CLEANING", t("hkActionQuickCleanNote"))}
                          className="flex-1 min-w-[120px] bg-primary-6000 hover:bg-primary-700 text-white font-bold py-2.5 px-3 rounded-xl transition-colors flex items-center justify-center gap-1.5 text-xs"
                        >
                          <Zap className="w-3.5 h-3.5 shrink-0" />
                          {t("housekeepingQuickClean")}
                        </button>
                        <button
                          type="button"
                          onClick={() => changeStatus(room.id, "CLEANING", t("hkActionDeepCleanNote"))}
                          className="flex-1 min-w-[120px] bg-white dark:bg-neutral-800 hover:bg-primary-50 dark:hover:bg-primary-900/30 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-700/60 font-bold py-2.5 px-3 rounded-xl transition-colors flex items-center justify-center gap-1.5 text-xs"
                        >
                          <SprayCan className="w-3.5 h-3.5 shrink-0" />
                          {t("housekeepingDeepClean")}
                        </button>
                      </div>
                    )}
                    
                    {room.status === "CLEANING" && (
                      <button
                        type="button"
                        onClick={() => changeStatus(room.id, "AVAILABLE")}
                        className="w-full bg-secondary-6000 hover:bg-secondary-700 text-white font-bold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs sm:text-sm"
                      >
                        <Sparkles className="w-4 h-4 shrink-0" />
                        {t("housekeepingCompleteCleaning")}
                      </button>
                    )}
                    
                    {room.status === "DIRTY" && (
                      <button
                        type="button"
                        onClick={() => setReportingRoomId(room.id)}
                        className="bg-white dark:bg-neutral-800 hover:bg-rose-50 dark:hover:bg-rose-900/30 text-rose-600 dark:text-rose-400 border border-neutral-200 dark:border-neutral-600 font-semibold py-2 px-4 rounded-xl transition-colors text-xs flex items-center justify-center gap-1.5 w-full"
                        title={t("housekeepingReportTechnicalTitle")}
                      >
                        <Wrench className="w-3.5 h-3.5 shrink-0" />
                        {t("housekeepingReportMaintenance")}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* WORKFLOW 2: MAINTENANCE & INCIDENT FLOW */}
      {activeWorkflow === "MAINTENANCE_FLOW" && (
        <div className="bg-white dark:bg-neutral-800 rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-neutral-200 dark:border-neutral-700 space-y-6">
          <div className="border-b border-neutral-200/70 dark:border-neutral-700 pb-4">
            <h2 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2.5">
              <Wrench className="w-5 h-5 text-primary-6000 dark:text-primary-400 shrink-0" />
              <span>{t("housekeepingMaintenanceSectionTitle")}</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {t("housekeepingMaintenanceSectionDesc")}
            </p>
          </div>

          {maintenanceRooms.length === 0 ? (
            <div className="p-10 sm:p-12 text-center text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-900/50 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700 text-sm">
              {t("housekeepingNoMaintenance")}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {maintenanceRooms.map((room) => (
                <div key={room.id} className="bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-700/80 p-4 sm:p-6 rounded-2xl sm:rounded-3xl flex flex-col justify-between space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-200 border border-primary-100 dark:border-primary-700/50 font-bold px-3 py-1 rounded-full text-xs sm:text-sm">
                        {t("bookingsRoomNumber", { number: room.room_number })}
                      </span>
                      <h4 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white mt-2.5">
                        {room.room_type?.name || "Presidential Suite"} — {t("adminRoomsFloorValue", { floor: room.floor })}
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-900/40 border border-rose-200 dark:border-rose-700/60 px-2.5 py-1 rounded-full">
                      {t("housekeepingMaintenanceLocked")}
                    </span>
                  </div>

                  {room.notes?.trim() ? (
                    <TechnicalIssueCard raw={room.notes} variant="full" />
                  ) : (
                    <div className="bg-white dark:bg-neutral-800 p-3.5 rounded-2xl text-xs sm:text-sm text-neutral-800 dark:text-neutral-200 border border-rose-200/70 dark:border-rose-700/50 flex items-start gap-2.5">
                      <Wrench className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-bold text-rose-700 dark:text-rose-300 mr-1">
                          {t("housekeepingTechnicalIncident")}:
                        </strong>
                        {t("housekeepingCheckingUtilities")}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3 pt-2">
                    {user?.role === "HOUSEKEEPING" ? (
                      <div className="text-xs text-neutral-500 dark:text-neutral-400 italic text-center w-full py-2.5 px-3 bg-white dark:bg-neutral-800 border border-neutral-200/80 dark:border-neutral-700 rounded-xl">
                        {t("housekeepingMaintenancePermission")}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => changeStatus(room.id, "AVAILABLE", t("hkActionRepairedNote"))}
                        className="w-full bg-primary-6000 hover:bg-primary-700 text-white font-bold py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs sm:text-sm"
                      >
                        <CheckCheck className="w-4 h-4 shrink-0" />
                        {t("housekeepingCompleteMaintenance")}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* WORKFLOW 3: IN_USE STAYOVER CLEANING FLOW */}
      {activeWorkflow === "IN_USE_FLOW" && (
        <div className="bg-white dark:bg-neutral-800 rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-neutral-200 dark:border-neutral-700 space-y-6">
          <div className="border-b border-neutral-200/70 dark:border-neutral-700 pb-4">
            <h2 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2.5">
              <ClipboardList className="w-5 h-5 text-primary-6000 dark:text-primary-400 shrink-0" />
              <span>{t("housekeepingStayoverSectionTitle")}</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {t("housekeepingStayoverSectionDesc")}
            </p>
          </div>

          {inUseRooms.length === 0 ? (
            <div className="p-10 sm:p-12 text-center text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-900/50 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700 text-sm">
              {t("housekeepingNoStayoverRooms")}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {inUseRooms.map((room) => (
                <div key={room.id} className="bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-700/80 p-4 sm:p-6 rounded-2xl sm:rounded-3xl flex flex-col justify-between space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-200 border border-primary-100 dark:border-primary-700/50 font-bold px-3 py-1 rounded-full text-xs sm:text-sm">
                        {t("bookingsRoomNumber", { number: room.room_number })}
                      </span>
                      <h4 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white mt-2.5">
                        {room.room_type?.name || "Family King"} — {t("adminRoomsFloorValue", { floor: room.floor })}
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-blue-700 dark:text-blue-200 bg-blue-50 dark:bg-blue-900/40 border border-blue-200 dark:border-blue-700/60 px-2.5 py-1 rounded-full">
                      {t("adminRoomsStatusInUse")}
                    </span>
                  </div>

                  {room.notes && (
                    <TechnicalIssueCard
                      raw={room.notes}
                      variant="compact"
                      plainLabel={t("housekeepingGuestRequest")}
                    />
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        alert(t("housekeepingDailyCleaningSuccess", { room: room.room_number }));
                        changeStatus(room.id, "IN_USE", t("hkActionStayoverDoneNote"));
                      }}
                      className="flex-1 min-w-[140px] bg-primary-6000 hover:bg-primary-700 text-white font-bold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 text-xs sm:text-sm"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {t("housekeepingConfirmDailyCleaning")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const reason = prompt(t("housekeepingStayoverIssuePrompt"), t("housekeepingStayoverIssueDefault"));
                        if (reason !== null) changeStatus(room.id, "MAINTENANCE", reason);
                      }}
                      className="bg-white dark:bg-neutral-800 hover:bg-rose-50 dark:hover:bg-rose-900/30 text-rose-600 dark:text-rose-400 border border-neutral-200 dark:border-neutral-600 font-semibold py-2.5 px-3 rounded-xl transition-colors text-xs"
                      title={t("housekeepingReportMaintenance")}
                    >
                      {t("housekeepingReportDamage")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* WORKFLOW 4: AVAILABLE AUDIT FLOW */}
      {activeWorkflow === "AVAILABLE_FLOW" && (
        <div className="bg-white dark:bg-neutral-800 rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-neutral-200 dark:border-neutral-700 space-y-6">
          <div className="border-b border-neutral-200/70 dark:border-neutral-700 pb-4">
            <h2 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2.5">
              <CheckCheck className="w-5 h-5 text-secondary-6000 dark:text-secondary-400 shrink-0" />
              <span>{t("housekeepingAvailableSectionTitle")}</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {t("housekeepingAvailableSectionDesc")}
            </p>
          </div>

          {availableRooms.length === 0 ? (
            <div className="p-10 sm:p-12 text-center text-neutral-500 dark:text-neutral-400 bg-neutral-50 dark:bg-neutral-900/50 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700 text-sm">
              {t("housekeepingNoAvailableRooms")}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
              {availableRooms.map((room) => (
                <div key={room.id} className="bg-neutral-50 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-700/80 p-4 sm:p-6 rounded-2xl sm:rounded-3xl flex flex-col justify-between space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <span className="inline-flex items-center bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-200 border border-primary-100 dark:border-primary-700/50 font-bold px-3 py-1 rounded-full text-xs sm:text-sm">
                        {t("bookingsRoomNumber", { number: room.room_number })}
                      </span>
                      <h4 className="text-base font-bold text-neutral-900 dark:text-white mt-2.5">
                        {room.room_type?.name || "Deluxe Ocean"} — {t("adminRoomsFloorValue", { floor: room.floor })}
                      </h4>
                    </div>
                    <span className="text-[11px] font-bold text-secondary-700 dark:text-secondary-200 bg-secondary-50 dark:bg-secondary-900/40 border border-secondary-200 dark:border-secondary-700/60 px-2.5 py-1 rounded-full">
                      {t("adminRoomsStatusAvailable")}
                    </span>
                  </div>

                  <div className="text-xs text-neutral-500 dark:text-neutral-400 space-y-1">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 shrink-0" />
                      <span>{t("housekeepingLastInspection")}: {room.last_cleaned || t("housekeepingThisMorning")}</span>
                    </div>
                    {room.notes && (
                      <TechnicalIssueCard
                        raw={room.notes}
                        variant="compact"
                        plainLabel={t("housekeepingRequestsNotes")}
                      />
                    )}
                  </div>

                  {user?.role === "HOUSEKEEPING" ? (
                    <div className="text-[11px] text-neutral-500 dark:text-neutral-400 italic text-center w-full py-2 px-3 bg-white dark:bg-neutral-800 rounded-xl border border-neutral-200/80 dark:border-neutral-700">
                      {t("housekeepingAvailablePermission")}
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-neutral-200/70 dark:border-neutral-700/80 flex flex-wrap justify-between gap-2 w-full">
                      <button
                        type="button"
                        onClick={() => changeStatus(room.id, "DIRTY", t("hkActionRecleanNote"))}
                        className="text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-100 dark:hover:bg-amber-900/50 border border-amber-200 dark:border-amber-700/50 py-2 px-3 rounded-xl transition-colors"
                      >
                        {t("housekeepingCleanAgain")}
                      </button>
                      <button
                        type="button"
                        onClick={() => changeStatus(room.id, "MAINTENANCE", t("hkActionTechFaultNote"))}
                        className="text-xs font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-700/50 py-2 px-3 rounded-xl transition-colors"
                      >
                        {t("housekeepingLockMaintenance")}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* WORKFLOW 5: LAUNDRY SERVICES OPERATION FLOW */}
      {activeWorkflow === "LAUNDRY_FLOW" && (
        <div className="bg-white dark:bg-neutral-800 rounded-3xl p-4 sm:p-6 md:p-8 shadow-sm border border-neutral-200 dark:border-neutral-700 space-y-6">
          <div className="border-b border-neutral-200/70 dark:border-neutral-700 pb-4">
            <h2 className="text-lg sm:text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2.5">
              <Shirt className="w-5 h-5 text-primary-6000 dark:text-primary-400 shrink-0" />
              <span>{t("housekeepingLaundrySectionTitle")}</span>
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {t("housekeepingLaundrySectionDesc")}
            </p>
          </div>

          {laundryLoading ? (
            <div className="text-center py-10">
              <div className="w-6 h-6 border-2 border-primary-6000 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">{t("laundryOrdersLoading")}</p>
            </div>
          ) : laundryOrders.length === 0 ? (
            <div className="p-12 text-center text-neutral-500 bg-neutral-50 dark:bg-neutral-900/50 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700">
              {t("housekeepingNoLaundryOrders")}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {laundryOrders.map((order) => {
                const isPending = order.status_text === "pending";
                const isAssigned = order.status_text === "assigned";
                const isWashing = order.status_text === "washing";
                const isWashed = order.status_text === "washed";
                const isReadyToReceive = order.status_text === "ready_to_receive";
                const isDelivering = order.status_text === "delivering";
                const isDelivered = order.status_text === "delivered";
                const isRejected = order.status_text === "rejected";

                let statusBadge = "";
                let cardBorder = "";

                if (isPending) {
                  statusBadge = `⏳ ${t("laundryOrdersStatusPending", { defaultValue: "Pending approval" })}`;
                  cardBorder = "border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-neutral-900/60";
                } else if (isAssigned) {
                  statusBadge = `⏳ ${t("housekeepingLaundryWaitingPickup")}`;
                  cardBorder = "border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-neutral-900/60";
                } else if (isWashing) {
                  statusBadge = `🌀 ${t("laundryOrdersStatusWashing")}`;
                  cardBorder = "border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-neutral-900/60";
                } else if (isWashed) {
                  statusBadge = `👕 ${t("housekeepingLaundryWashedWaitingGuest")}`;
                  cardBorder = "border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-neutral-900/60";
                } else if (isReadyToReceive) {
                  statusBadge = `⏳ ${t("laundryOrdersWaitingDeliveryApproval")}`;
                  cardBorder = "border-primary-300 dark:border-primary-700/60 bg-primary-50/40 dark:bg-primary-900/15 animate-pulse";
                } else if (isDelivering) {
                  statusBadge = `🚚 ${t("laundryOrdersStatusDelivering")}`;
                  cardBorder = "border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-neutral-900/60";
                } else if (isDelivered) {
                  statusBadge = `✅ ${t("laundryOrdersStatusDelivered")}`;
                  cardBorder = "border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-neutral-900/60";
                } else {
                  statusBadge = `❌ ${t("carOrdersStatusRejected")}`;
                  cardBorder = "border-neutral-200 dark:border-neutral-700/80 bg-neutral-50 dark:bg-neutral-900/60";
                }

                const roomLabel = order.booking?.room?.room_number || order.room_number || "—";
                const guestName = order.booking?.user?.full_name || order.booking?.guest?.full_name || t("carOrdersAnonymous");
                const serviceTypeLabel =
                  order.service_type === "Wash & Fold"
                    ? t("laundryOrdersWashFold")
                    : order.service_type === "Dry Cleaning"
                      ? t("laundryOrdersDryCleaning")
                      : t("laundryOrdersPressingOnly");

                return (
                  <div key={order.id} className={`border p-4 sm:p-6 rounded-2xl sm:rounded-3xl flex flex-col justify-between space-y-4 transition-colors ${cardBorder}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="inline-flex items-center bg-primary-50 dark:bg-primary-900/40 text-primary-700 dark:text-primary-200 border border-primary-100 dark:border-primary-700/50 font-bold px-3 py-1 rounded-full text-xs">
                          {t("bookingsRoomNumber", { number: roomLabel })}
                        </span>
                        <h4 className="text-base font-bold text-neutral-900 dark:text-white mt-2.5">
                          {t("kitchenOrderCode")}: #{order.id.slice(0, 8).toUpperCase()}
                        </h4>
                      </div>
                      <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-200">
                        {statusBadge}
                      </span>
                    </div>

                    <div className="text-xs space-y-2">
                      <div className="font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-neutral-500" />
                        <span>{t("carOrdersCustomer")}: <span className="font-bold text-neutral-900 dark:text-white">{guestName}</span></span>
                      </div>
                      <div className="font-semibold text-neutral-700 dark:text-neutral-300">
                        {t("laundryOrdersServiceType")}: <span className="text-indigo-600 dark:text-indigo-400 font-black">{serviceTypeLabel}</span>
                      </div>
                      
                      {/* Items */}
                      <div className="bg-white/90 dark:bg-neutral-900/60 p-3 rounded-2xl border border-neutral-200/70 dark:border-neutral-700/80 space-y-1.5">
                        <span className="text-[10px] text-neutral-500 dark:text-neutral-400 font-bold uppercase block tracking-wider mb-1">{t("laundryOrdersClothingList")}:</span>
                        {order.items?.map((it: any, i: number) => (
                          <div key={i} className="flex justify-between items-center gap-2 text-xs text-neutral-800 dark:text-neutral-200">
                            <span className="font-semibold truncate">{it.quantity}x {it.service?.name.replace("Laundry - ", "")}</span>
                            <span className="text-neutral-500 dark:text-neutral-400 font-mono text-[10px] shrink-0 tabular-nums">
                              ({t("laundryOrdersPricePerItem", {
                                price: formatPrice(Number(it.unit_price || 0), "VND"),
                              })})
                            </span>
                          </div>
                        ))}
                      </div>

                      {order.customer_notes && (
                        <div className="p-3 bg-amber-50 dark:bg-amber-900/20 rounded-2xl text-[11px] italic text-neutral-700 dark:text-neutral-200 border border-amber-200/70 dark:border-amber-700/50">
                          <strong>{t("laundryOrdersCustomerNotes")}:</strong> {order.customer_notes}
                        </div>
                      )}
                      
                      <div className="flex flex-wrap justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400 pt-2 border-t border-neutral-200/70 dark:border-neutral-700/80">
                        <span>{t("laundryOrdersOrderedAt")}: {new Date(order.created_at).toLocaleTimeString(formattingLocale)} - {new Date(order.created_at).toLocaleDateString(formattingLocale)}</span>
                        <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums">{t("bookingDetailGrandTotal")}: {formatPrice(Number(order.total_amount || 0), "VND")}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-2">
                      {user?.role === "HOUSEKEEPING" ? (
                        <>
                          {isPending && (
                            <div className="text-[10px] text-neutral-500 italic text-center w-full py-2 bg-neutral-100 dark:bg-neutral-800 rounded-xl">
                              ⏳ {t("laundryOrdersWaitingApproval")}
                            </div>
                          )}

                          {isAssigned && (
                            <button
                              onClick={() => handleUpdateLaundryStatus(order.id, "IN_PROGRESS", "washing")}
                              className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-950/20 dark:text-red-400 border border-red-200 dark:border-red-900/50 font-bold py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 text-xs"
                            >
                              🌀 {t("laundryOrdersStartWashing")}
                            </button>
                          )}

                          {isWashing && (
                            <button
                              onClick={() => handleUpdateLaundryStatus(order.id, "IN_PROGRESS", "washed")}
                              className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2.5 px-4 rounded-xl transition-all shadow flex items-center justify-center gap-2 text-xs"
                            >
                              👕 {t("laundryOrdersMarkWashed")}
                            </button>
                          )}

                          {isReadyToReceive && (
                            <div className="text-[10px] text-neutral-500 italic text-center w-full py-2 bg-neutral-100 dark:bg-neutral-800 rounded-xl">
                              ⏳ {t("laundryOrdersWaitingDeliveryApproval")}
                            </div>
                          )}

                          {isDelivering && (
                            <button
                              type="button"
                              onClick={() => handleUpdateLaundryStatus(order.id, "COMPLETED", "delivered")}
                              className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl transition-colors shadow flex items-center justify-center gap-2 text-xs"
                            >
                              <Truck className="w-4 h-4" /> {t("laundryOrdersMarkDelivered")}
                            </button>
                          )}

                          {isWashed && (
                            <div className="text-[10px] text-neutral-500 italic text-center w-full py-2 bg-neutral-100 dark:bg-neutral-800 rounded-xl">
                              ⏳ {t("laundryOrdersWaitingCustomerReady")}
                            </div>
                          )}
                        </>
                      ) : (
                        <>
                          {isPending && (
                            <>
                              <button
                                onClick={() => handleUpdateLaundryStatus(order.id, "CANCELLED", "rejected")}
                                className="px-4 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-red-600 dark:text-red-400 font-extrabold text-xs transition-colors flex items-center gap-1"
                              >
                                <X className="w-3.5 h-3.5" /> {t("carOrdersReject")}
                              </button>
                              <button
                                onClick={() => handleUpdateLaundryStatus(order.id, "IN_PROGRESS", "assigned")}
                                className="flex-1 px-4 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-xl font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-1.5"
                              >
                                <Check className="w-4 h-4" /> {t("laundryOrdersApproveAndAssign")}
                              </button>
                            </>
                          )}

                          {isAssigned && (
                            <div className="text-[10px] text-neutral-500 italic text-center w-full py-2 bg-neutral-100 dark:bg-neutral-800 rounded-xl flex items-center justify-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-purple-500 animate-spin" /> {t("laundryOrdersAssignedWaitingPickup", { room: roomLabel })}
                            </div>
                          )}

                          {isWashing && (
                            <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold text-center w-full py-2 bg-amber-50 dark:bg-amber-950/20 rounded-xl flex items-center justify-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-amber-500 animate-spin" /> {t("laundryOrdersHousekeepingWashing")}
                            </div>
                          )}

                          {isWashed && (
                            <div className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold text-center w-full py-2 bg-indigo-50 dark:bg-indigo-950/20 rounded-xl flex items-center justify-center gap-1.5">
                              <Truck className="w-3.5 h-3.5 text-indigo-500" /> {t("laundryOrdersWaitingCustomerReady")}
                            </div>
                          )}

                          {isReadyToReceive && (
                            <button
                              onClick={() => handleUpdateLaundryStatus(order.id, "IN_PROGRESS", "delivering")}
                              className="flex-1 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-extrabold text-xs shadow-md transition-all flex items-center justify-center gap-1.5"
                            >
                              <Check className="w-4 h-4" /> {t("laundryOrdersApproveDelivery")}
                            </button>
                          )}

                          {isDelivering && (
                            <div className="text-[10px] text-blue-600 dark:text-blue-400 font-bold text-center w-full py-2 bg-blue-50 dark:bg-blue-950/20 rounded-xl animate-pulse">
                              🚚 {t("laundryOrdersReturningItems")}
                            </div>
                          )}
                        </>
                      )}

                      {isDelivered && (
                        <div className="text-xs text-emerald-600 dark:text-emerald-400 font-bold text-center w-full py-2 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                          ✓ {t("laundryOrdersDeliveredAndCharged")}
                        </div>
                      )}

                      {isRejected && (
                        <div className="text-xs text-red-600 dark:text-red-400 font-bold text-center w-full py-2 bg-red-500/10 rounded-xl border border-red-500/20">
                          {t("laundryOrdersRejected")}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
