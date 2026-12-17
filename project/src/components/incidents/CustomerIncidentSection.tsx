"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, RefreshCw, Send, ChevronDown, ChevronUp } from "lucide-react";
import {
  CUSTOMER_REPORTABLE_INCIDENT_TYPES,
  INCIDENT_HISTORY_ACTIONS,
  INCIDENT_SEVERITY,
} from "@/contains/incident";
import {
  getIncidentSeverityBadgeClass,
  getIncidentSeverityLabel,
  getIncidentStatusBadgeClass,
  getIncidentStatusLabel,
  getIncidentTypeLabel,
} from "@/utils/incident-helper";
import type { RoomIncident } from "@/types/incident";
import IncidentTimeline from "./IncidentTimeline";

interface CustomerIncidentSectionProps {
  bookingId: string;
  bookingStatus: string;
  roomNumber?: string;
  roomTypeName?: string;
}

const VALID_REPORT_STATUSES = ["CONFIRMED", "CHECKED_IN"];

export default function CustomerIncidentSection({
  bookingId,
  bookingStatus,
  roomNumber,
  roomTypeName,
}: CustomerIncidentSectionProps) {
  const [incidents, setIncidents] = useState<RoomIncident[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [incidentType, setIncidentType] = useState<string>("MAINTENANCE");
  const [severity, setSeverity] = useState<string>("MEDIUM");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");

  const [expandedId, setExpandedId] = useState<string | null>(null);

  const canReport = VALID_REPORT_STATUSES.includes(bookingStatus);

  const fetchMyBookingIncidents = useCallback(async () => {
    setLoadingList(true);
    setListError("");
    try {
      const res = await fetch(`/api/incidents?booking_id=${encodeURIComponent(bookingId)}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Không thể tải danh sách sự cố đã báo cáo.");
      }
      const json = await res.json();
      setIncidents(Array.isArray(json.data) ? json.data : []);
    } catch (err: any) {
      setListError(err.message || "Lỗi kết nối khi tải danh sách sự cố.");
    } finally {
      setLoadingList(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (bookingId) {
      fetchMyBookingIncidents();
    }
  }, [bookingId, fetchMyBookingIncidents]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");

    const trimmedDesc = description.trim();
    if (trimmedDesc.length < 10) {
      setSubmitError("Mô tả chi tiết sự cố phải có ít nhất 10 ký tự.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: bookingId,
          incident_type: incidentType,
          severity,
          description: trimmedDesc,
        }),
      });

      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(resData.error || "Gửi báo cáo sự cố thất bại.");
      }

      const code = resData?.data?.incident_code || "";
      setSubmitSuccess(
        `Đã gửi báo cáo sự cố${code ? ` (${code})` : ""} thành công! Lễ tân sẽ tiếp nhận và xử lý sớm nhất.`
      );
      setDescription("");
      setShowForm(false);
      await fetchMyBookingIncidents();
    } catch (err: any) {
      setSubmitError(err.message || "Đã xảy ra lỗi khi gửi báo cáo sự cố.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="incident-section"
      className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-3xl shadow-sm p-6 sm:p-8 space-y-6 print:hidden"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1">
            <AlertTriangle className="w-4 h-4" />
            <span>Hỗ trợ lưu trú &amp; Sự cố phòng</span>
          </div>
          <h3 className="text-xl font-bold text-neutral-900 dark:text-white">
            Báo cáo sự cố phòng
          </h3>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            {roomNumber ? `Phòng ${roomNumber}${roomTypeName ? ` (${roomTypeName})` : ""} • ` : ""}
            Mã booking #{bookingId.slice(0, 8).toUpperCase()}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchMyBookingIncidents}
            disabled={loadingList}
            className="px-3.5 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingList ? "animate-spin" : ""}`} />
            <span>Làm mới</span>
          </button>

          {canReport && (
            <button
              type="button"
              onClick={() => {
                setShowForm((prev) => !prev);
                setSubmitError("");
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold shadow-sm transition flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>{showForm ? "Đóng biểu mẫu" : "Báo cáo sự cố phòng"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Trạng thái booking không đủ điều kiện */}
      {!canReport && (
        <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 text-sm text-neutral-600 dark:text-neutral-300">
          {bookingStatus === "CANCELLED"
            ? "Đơn đặt phòng đã bị hủy nên không thể tạo báo cáo sự cố mới."
            : bookingStatus === "CHECKED_OUT"
            ? "Đơn đặt phòng đã trả phòng (Check-out). Bạn vẫn có thể theo dõi lịch sử các đơn sự cố đã gửi bên dưới."
            : "Chức năng báo cáo sự cố phòng chỉ khả dụng khi đơn đặt phòng đã được xác nhận hoặc đang lưu trú."}
        </div>
      )}

      {/* Thông báo thành công */}
      {submitSuccess && (
        <div className="p-4 rounded-2xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 text-sm font-medium flex items-start gap-2.5">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <span>{submitSuccess}</span>
        </div>
      )}

      {/* Form báo cáo sự cố */}
      {canReport && showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-700 rounded-2xl p-5"
        >
          {submitError && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm font-medium">
              {submitError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="customer-incident-type"
                className="block text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 mb-1.5"
              >
                Loại sự cố *
              </label>
              <select
                id="customer-incident-type"
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              >
                {CUSTOMER_REPORTABLE_INCIDENT_TYPES.map((typeKey) => (
                  <option key={typeKey} value={typeKey}>
                    {getIncidentTypeLabel(typeKey)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="customer-incident-severity"
                className="block text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 mb-1.5"
              >
                Mức độ nghiêm trọng *
              </label>
              <select
                id="customer-incident-severity"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              >
                {Object.keys(INCIDENT_SEVERITY).map((sevKey) => (
                  <option key={sevKey} value={sevKey}>
                    {getIncidentSeverityLabel(sevKey)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="customer-incident-description"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 mb-1.5"
            >
              Mô tả chi tiết sự cố *
            </label>
            <textarea
              id="customer-incident-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              required
              placeholder="Vui lòng mô tả rõ vấn đề bạn gặp phải tại phòng (ví dụ: điều hòa không mát, vòi nước bị rò rỉ, thiếu khăn tắm...)"
              className="w-full px-3.5 py-3 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100 focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
            />
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
              Tối thiểu 10 ký tự. Không cần nhập mã phòng hay mã đặt phòng thủ công.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-primary-6000 hover:bg-primary-700 text-white text-sm font-semibold shadow-sm transition disabled:opacity-50 flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? "Đang gửi báo cáo..." : "Gửi báo cáo"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Danh sách sự cố đã gửi */}
      <div className="space-y-4">
        <h4 className="text-sm font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
          Các đơn sự cố đã gửi ({incidents.length})
        </h4>

        {loadingList ? (
          <div className="py-8 text-center text-sm text-neutral-500 dark:text-neutral-400 flex items-center justify-center gap-2">
            <div className="w-4 h-4 border-2 border-primary-6000 border-t-transparent rounded-full animate-spin" />
            <span>Đang tải danh sách sự cố...</span>
          </div>
        ) : listError ? (
          <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
            <span>{listError}</span>
            <button
              type="button"
              onClick={fetchMyBookingIncidents}
              className="px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-900/40 font-semibold text-xs hover:bg-red-200"
            >
              Thử lại
            </button>
          </div>
        ) : incidents.length === 0 ? (
          <div className="p-6 rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-700 text-center text-sm text-neutral-500 dark:text-neutral-400">
            Bạn chưa gửi báo cáo sự cố nào cho đặt phòng này.
          </div>
        ) : (
          <div className="space-y-3">
            {incidents.map((inc) => {
              const isExpanded = expandedId === inc.id;
              const publicReplies = (inc.history || []).filter(
                (h) =>
                  (h.action === INCIDENT_HISTORY_ACTIONS.PUBLIC_NOTE ||
                    h.action === INCIDENT_HISTORY_ACTIONS.STATUS_CHANGE_PUBLIC) &&
                  Boolean(h.note)
              );
              const latestPublicReply =
                publicReplies.length > 0 ? publicReplies[publicReplies.length - 1] : null;

              return (
                <div
                  key={inc.id}
                  className="rounded-2xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50/70 dark:bg-neutral-800/40 p-4 sm:p-5 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-sm text-neutral-900 dark:text-white">
                        {inc.incident_code}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getIncidentSeverityBadgeClass(
                          inc.severity
                        )}`}
                      >
                        Mức độ: {getIncidentSeverityLabel(inc.severity)}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getIncidentStatusBadgeClass(
                          inc.status
                        )}`}
                      >
                        {getIncidentStatusLabel(inc.status)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{new Date(inc.created_at).toLocaleString("vi-VN")}</span>
                    </div>
                  </div>

                  <div className="text-sm">
                    <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                      {getIncidentTypeLabel(inc.incident_type)}:
                    </span>{" "}
                    <span className="text-neutral-700 dark:text-neutral-300">{inc.description}</span>
                  </div>

                  {latestPublicReply?.note && (
                    <div className="text-xs sm:text-sm bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 rounded-xl p-3 text-neutral-700 dark:text-neutral-300">
                      <span className="font-semibold text-primary-6000 dark:text-primary-400">
                        Phản hồi từ lễ tân:
                      </span>{" "}
                      {latestPublicReply.note}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : inc.id)}
                      className="text-xs font-semibold text-primary-6000 hover:text-primary-700 flex items-center gap-1"
                    >
                      <span>{isExpanded ? "Ẩn lịch sử xử lý" : "Xem lịch sử xử lý"}</span>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-neutral-200 dark:border-neutral-700">
                      <IncidentTimeline history={inc.history || []} />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
