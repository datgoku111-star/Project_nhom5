"use client";

import { Route } from "@/routers/types";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { CreateIncidentSchema, CreateIncidentInput } from "@/types/incident";
import { INCIDENT_TYPES, INCIDENT_SEVERITY } from "@/contains/incident";
import { useAuth } from "@/lib/auth-context";
import { useTranslation } from "react-i18next";

interface RoomOption {
  id: string;
  label: string;
  bookingId?: string;
}

export default function IncidentForm() {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [submitError, setSubmitError] = useState<string>("");
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [loadingRooms, setLoadingRooms] = useState<boolean>(true);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateIncidentInput>({
    resolver: zodResolver(CreateIncidentSchema),
    defaultValues: {
      estimated_charge: 0,
      is_chargeable: false,
    },
  });

  useEffect(() => {
    let active = true;
    const loadRooms = async () => {
      setLoadingRooms(true);
      try {
        if (user?.role === "CUSTOMER") {
          const res = await fetch("/api/bookings");
          if (res.ok && active) {
            const data = await res.json();
            const list = Array.isArray(data) ? data : data?.bookings || [];
            const mapped: RoomOption[] = list
              .filter(
                (b: any) =>
                  b?.room?.id && ["CONFIRMED", "CHECKED_IN"].includes(b.status)
              )
              .map((b: any) => ({
                id: b.room.id,
                bookingId: b.id,
                label: `${t("listingDetailRoomLabel", { number: b.room.room_number })} (${t("listingDetailFloorLabel", { floor: b.room.floor })})${b.room.room_type?.name ? ` - ${b.room.room_type.name}` : ""}`,
              }));
            setRooms(mapped);
            if (mapped.length > 0) {
              setValue("room_id", mapped[0].id);
              if (mapped[0].bookingId) {
                setValue("booking_id", mapped[0].bookingId);
              }
            }
          }
        } else {
          const res = await fetch("/api/rooms?all=true");
          if (res.ok && active) {
            const data = await res.json();
            const list = Array.isArray(data) ? data : data?.rooms || [];
            const mapped: RoomOption[] = list.map((r: any) => ({
              id: r.id,
              label: `${t("listingDetailRoomLabel", { number: r.room_number })} (${t("listingDetailFloorLabel", { floor: r.floor })})${r.room_type?.name ? ` - ${r.room_type.name}` : ""}`,
            }));
            setRooms(mapped);
            if (mapped.length > 0) {
              setValue("room_id", mapped[0].id);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load rooms for incident form:", err);
      } finally {
        if (active) setLoadingRooms(false);
      }
    };

    loadRooms();
    return () => {
      active = false;
    };
  }, [user?.role, setValue, t]);

  const onSubmit = async (data: CreateIncidentInput) => {
    setSubmitError("");
    try {
      const selectedRoom = rooms.find((r) => r.id === data.room_id);
      const payload = {
        ...data,
        ...(selectedRoom?.bookingId ? { booking_id: selectedRoom.bookingId } : {}),
      };
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json();
        setSubmitError(errorData.error || t("adminIncidentsSaveError"));
        return;
      }

      // Tạo thành công, quay về trang phù hợp và làm mới dữ liệu
      if (user?.role === "ADMIN") {
        router.push("/admin/incidents" as Route);
      } else if (user?.role === "RECEPTIONIST") {
        router.push("/dashboard/receptionist/incidents" as Route);
      } else {
        router.push("/bookings" as Route);
      }
      router.refresh();
    } catch (error) {
      setSubmitError(t("adminIncidentsConnectionError"));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 bg-white dark:bg-gray-800 p-6 rounded-lg shadow ring-1 ring-black ring-opacity-5">
      {submitError && (
        <div className="p-4 mb-4 text-sm text-red-700 bg-red-100 rounded-lg dark:bg-red-900/30 dark:text-red-400">
          {submitError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        {/* Chọn phòng trực tiếp (tự ánh xạ UUID của phòng trong DB) */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t("adminIncidentsRoomField")} *</label>
          <select
            {...register("room_id")}
            disabled={loadingRooms}
            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:bg-gray-900 dark:border-gray-700 sm:text-sm"
          >
            <option value="">
              {loadingRooms ? t("adminIncidentsLoadingRooms") : t("adminIncidentsRoomPlaceholder")}
            </option>
            {rooms.map((room) => (
              <option key={room.id} value={room.id}>
                {room.label}
              </option>
            ))}
          </select>
          {errors.room_id && <p className="mt-1 text-sm text-red-500">{t("adminIncidentsRoomValidation")}</p>}
        </div>

        {/* Loại sự cố */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t("adminIncidentsTypeField")} *</label>
          <select
            {...register("incident_type")}
            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:bg-gray-900 dark:border-gray-700 sm:text-sm"
          >
            {Object.keys(INCIDENT_TYPES).map((key) => (
              <option key={key} value={key}>{t(`adminIncidentType${key}`)}</option>
            ))}
          </select>
          {errors.incident_type && <p className="mt-1 text-sm text-red-500">{t("adminIncidentsTypeValidation")}</p>}
        </div>

        {/* Mức độ */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t("adminIncidentsSeverityField")} *</label>
          <select
            {...register("severity")}
            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:bg-gray-900 dark:border-gray-700 sm:text-sm"
          >
            {Object.keys(INCIDENT_SEVERITY).map((key) => (
              <option key={key} value={key}>{t(`adminIncidentSeverity${key}`)}</option>
            ))}
          </select>
          {errors.severity && <p className="mt-1 text-sm text-red-500">{t("adminIncidentsSeverityValidation")}</p>}
        </div>

        {/* Chi phí dự kiến */}
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t("adminIncidentsCostField")}</label>
          <input
            type="number"
            {...register("estimated_charge", { valueAsNumber: true })}
            className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:bg-gray-900 dark:border-gray-700 sm:text-sm"
          />
          {errors.estimated_charge && <p className="mt-1 text-sm text-red-500">{t("adminIncidentsCostValidation")}</p>}
        </div>
      </div>

      {/* Có tính phí không */}
      <div className="flex items-center">
        <input
          type="checkbox"
          {...register("is_chargeable")}
          id="is_chargeable"
          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
        />
        <label htmlFor="is_chargeable" className="ml-2 block text-sm text-gray-900 dark:text-gray-300">
          {t("adminIncidentsChargeableField")}
        </label>
      </div>

      {/* Mô tả */}
      <div>
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">{t("adminIncidentsDescriptionField")} *</label>
        <textarea
          {...register("description")}
          rows={3}
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 dark:bg-gray-900 dark:border-gray-700 sm:text-sm"
          placeholder={t("adminIncidentsDescriptionPlaceholder")}
        />
        {errors.description && <p className="mt-1 text-sm text-red-500">{t("adminIncidentsDescriptionValidation")}</p>}
      </div>

      <div className="flex justify-end pt-4 border-t border-gray-200 dark:border-gray-700">
        <button
          type="button"
          onClick={() => router.push('/admin/incidents' as Route)}
          className="mr-3 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600 dark:hover:bg-gray-700"
        >
          {t("adminIncidentsCancel")}
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex justify-center px-4 py-2 text-sm font-medium text-white bg-indigo-600 border border-transparent rounded-md shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:opacity-50"
        >
          {isSubmitting ? t("adminIncidentsProcessing") : t("adminIncidentsSave")}
        </button>
      </div>
    </form>
  );
}
