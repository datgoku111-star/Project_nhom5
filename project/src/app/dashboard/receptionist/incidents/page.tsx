"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  Filter,
  MessageSquarePlus,
  RefreshCw,
  Search,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import DashboardLayout from "@/app/dashboard/layout";
import { Route } from "@/routers/types";
import { INCIDENT_SEVERITY, INCIDENT_STATUS } from "@/contains/incident";
import {
  getAllowedNextStatuses,
  getIncidentSeverityBadgeClass,
  getIncidentSeverityLabel,
  getIncidentStatusBadgeClass,
  getIncidentStatusLabel,
  getIncidentTypeLabel,
} from "@/utils/incident-helper";
import type { RoomIncident } from "@/types/incident";
import IncidentTimeline from "@/components/incidents/IncidentTimeline";

export default function ReceptionistIncidentsPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [incidents, setIncidents] = useState<RoomIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [severityFilter, setSeverityFilter] = useState<string>("ALL");
  const [searchKeyword, setSearchKeyword] = useState<string>("");

  // Selected Incident Detail & Processing State
  const [selectedIncident, setSelectedIncident] = useState<RoomIncident | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [nextStatus, setNextStatus] = useState<string>("");
  const [processingNote, setProcessingNote] = useState<string>("");
  const [shareWithCustomer, setShareWithCustomer] = useState<boolean>(false);
  const [updating, setUpdating] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const isAuthorized = Boolean(user && ["ADMIN", "RECEPTIONIST"].includes(user.role));

  useEffect(() => {
    if (!isLoading && !isAuthorized) {
      router.push("/dashboard");
    }
  }, [isLoading, isAuthorized, router]);

  const fetchIncidents = useCallback(async () => {
    if (!isAuthorized) return;
    setRefreshing(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (severityFilter !== "ALL") params.set("severity", severityFilter);
      if (searchKeyword.trim()) params.set("search", searchKeyword.trim());

      const res = await fetch(`/api/incidents?${params.toString()}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error || "Không thể tải danh sách sự cố phòng.");
      }

      const list: RoomIncident[] = Array.isArray(json.data) ? json.data : [];
      setIncidents(list);

      // Đồng bộ lại đơn đang chọn nếu có
      setSelectedIncident((prev) => {
        if (!prev) return null;
        const found = list.find((item) => item.id === prev.id);
        return found || prev;
      });
    } catch (err: any) {
      setError(err.message || "Lỗi kết nối máy chủ khi tải danh sách sự cố.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthorized, statusFilter, severityFilter, searchKeyword]);

  useEffect(() => {
    if (isAuthorized) {
      fetchIncidents();
    }
  }, [isAuthorized, fetchIncidents]);

  const handleSelectIncident = async (incident: RoomIncident) => {
    setSelectedIncident(incident);
    setActionError("");
    setActionSuccess("");
    setProcessingNote("");
    setShareWithCustomer(false);
    const allowed = getAllowedNextStatuses(incident.incident_type, incident.status);
    setNextStatus(allowed[0] || "");

    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/incidents/${incident.id}`);
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.data) {
        setSelectedIncident(json.data);
        const freshAllowed = getAllowedNextStatuses(
          json.data.incident_type,
          json.data.status
        );
        setNextStatus(freshAllowed[0] || "");
      }
    } catch (err) {
      console.error("Failed to fetch incident detail:", err);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleUpdateStatus = async (targetStatus: string) => {
    if (!selectedIncident) return;
    setActionError("");
    setActionSuccess("");

    const trimmedNote = processingNote.trim();
    if (trimmedNote.length < 5) {
      setActionError("Vui lòng nhập ghi chú xử lý (tối thiểu 5 ký tự) trước khi cập nhật trạng thái.");
      return;
    }

    setUpdating(true);
    try {
      const res = await fetch(`/api/incidents/${selectedIncident.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          new_status: targetStatus,
          note: trimmedNote,
          is_internal: !shareWithCustomer,
          expected_status: selectedIncident.status,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409) {
          await fetchIncidents();
        }
        throw new Error(json.error || "Cập nhật trạng thái thất bại.");
      }

      const updated: RoomIncident = json.data;
      setSelectedIncident(updated);
      setProcessingNote("");
      setShareWithCustomer(false);
      const newAllowed = getAllowedNextStatuses(updated.incident_type, updated.status);
      setNextStatus(newAllowed[0] || "");
      setActionSuccess(
        `Đã cập nhật trạng thái sang "${getIncidentStatusLabel(updated.status)}" và lưu lịch sử xử lý.`
      );
      await fetchIncidents();
    } catch (err: any) {
      setActionError(err.message || "Đã xảy ra lỗi khi cập nhật trạng thái.");
    } finally {
      setUpdating(false);
    }
  };

  const handleAddNoteOnly = async () => {
    if (!selectedIncident) return;
    setActionError("");
    setActionSuccess("");

    const trimmedNote = processingNote.trim();
    if (trimmedNote.length < 5) {
      setActionError("Vui lòng nhập ghi chú xử lý (tối thiểu 5 ký tự).");
      return;
    }

    setUpdating(true);
    try {
      const res = await fetch(`/api/incidents/${selectedIncident.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ADD_NOTE",
          note: trimmedNote,
          is_internal: !shareWithCustomer,
          expected_status: selectedIncident.status,
        }),
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 409) {
          await fetchIncidents();
        }
        throw new Error(json.error || "Không thể lưu ghi chú xử lý.");
      }

      setSelectedIncident(json.data);
      setProcessingNote("");
      setShareWithCustomer(false);
      setActionSuccess("Đã lưu ghi chú quá trình xử lý vào lịch sử.");
      await fetchIncidents();
    } catch (err: any) {
      setActionError(err.message || "Đã xảy ra lỗi khi lưu ghi chú.");
    } finally {
      setUpdating(false);
    }
  };

  const summary = useMemo(() => {
    return {
      total: incidents.length,
      reported: incidents.filter((i) => i.status === INCIDENT_STATUS.REPORTED).length,
      inProgress: incidents.filter((i) =>
        [
          INCIDENT_STATUS.UNDER_REVIEW,
          INCIDENT_STATUS.CUSTOMER_NOTIFIED,
          INCIDENT_STATUS.APPROVED_CHARGE,
          INCIDENT_STATUS.ADDED_TO_INVOICE,
        ].includes(i.status as any)
      ).length,
      resolved: incidents.filter((i) =>
        [INCIDENT_STATUS.RESOLVED, INCIDENT_STATUS.CLOSED].includes(i.status as any)
      ).length,
    };
  }, [incidents]);

  if (isLoading || !isAuthorized) {
    return (
      <div className="container py-20 text-center">
        <div className="w-8 h-8 border-4 border-primary-6000 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-neutral-500 font-medium">Đang kiểm tra quyền truy cập...</p>
      </div>
    );
  }

  const getCustomerDisplayName = (inc: RoomIncident) =>
    inc.customer?.full_name ||
    inc.booking?.guest?.full_name ||
    inc.booking?.user?.full_name ||
    "Khách lưu trú";

  const allowedNextStatuses = selectedIncident
    ? getAllowedNextStatuses(selectedIncident.incident_type, selectedIncident.status)
    : [];

  const isTerminal =
    selectedIncident &&
    [INCIDENT_STATUS.CLOSED, INCIDENT_STATUS.CANCELLED].includes(selectedIncident.status as any);

  return (
    <DashboardLayout>
      <div className="container py-8 sm:py-10 mb-24 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-700 pb-6">
          <div>
            <Link
              href={"/dashboard/receptionist" as Route}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 hover:text-primary-6000 mb-2 md:hidden"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Quay lại Receptionist Console
            </Link>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1">
              <AlertTriangle className="w-4 h-4" />
              <span>Quầy Lễ Tân &bull; Tiếp nhận &amp; Xử lý</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white">
              Sự cố phòng
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              Theo dõi, tiếp nhận và cập nhật tiến độ xử lý các sự cố phòng do khách hàng gửi.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={fetchIncidents}
              disabled={refreshing}
              className="px-4 py-2.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-700 dark:text-neutral-200 font-semibold text-sm flex items-center gap-2 transition"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-primary-6000" : ""}`} />
              <span>Làm mới</span>
            </button>
            <Link
              href={"/dashboard/receptionist" as Route}
              className="px-4 py-2.5 rounded-xl border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-200 font-semibold text-sm transition"
            >
              Console Lễ tân
            </Link>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 rounded-2xl">
            <p className="text-xs font-bold uppercase text-neutral-500">Tổng sự cố</p>
            <p className="text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
              {summary.total}
            </p>
          </div>
          <div className="bg-white dark:bg-neutral-900 border border-blue-200 dark:border-blue-900/50 p-5 rounded-2xl">
            <p className="text-xs font-bold uppercase text-blue-600 dark:text-blue-400">Mới báo cáo</p>
            <p className="text-2xl font-extrabold text-blue-700 dark:text-blue-300 mt-1">
              {summary.reported}
            </p>
          </div>
          <div className="bg-white dark:bg-neutral-900 border border-amber-200 dark:border-amber-900/50 p-5 rounded-2xl">
            <p className="text-xs font-bold uppercase text-amber-600 dark:text-amber-400">Đang xử lý</p>
            <p className="text-2xl font-extrabold text-amber-700 dark:text-amber-300 mt-1">
              {summary.inProgress}
            </p>
          </div>
          <div className="bg-white dark:bg-neutral-900 border border-emerald-200 dark:border-emerald-900/50 p-5 rounded-2xl">
            <p className="text-xs font-bold uppercase text-emerald-600 dark:text-emerald-400">
              Đã giải quyết / Đóng
            </p>
            <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1">
              {summary.resolved}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-neutral-500">
            <Filter className="w-4 h-4" />
            <span>Bộ lọc &amp; Tìm kiếm</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1">Trạng thái</label>
              <select
                aria-label="Lọc theo trạng thái"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-neutral-100"
              >
                <option value="ALL">Tất cả trạng thái</option>
                {Object.values(INCIDENT_STATUS).map((st) => (
                  <option key={st} value={st}>
                    {getIncidentStatusLabel(st)} ({st})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-500 mb-1">
                Mức độ nghiêm trọng
              </label>
              <select
                aria-label="Lọc theo mức độ"
                value={severityFilter}
                onChange={(e) => setSeverityFilter(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-neutral-100"
              >
                <option value="ALL">Tất cả mức độ</option>
                {Object.values(INCIDENT_SEVERITY).map((sev) => (
                  <option key={sev} value={sev}>
                    {getIncidentSeverityLabel(sev)} ({sev})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-neutral-500 mb-1">
                Tìm kiếm nhanh
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  placeholder="Tìm theo mã sự cố (INC-...), số phòng, tên khách hàng, mã booking..."
                  className="w-full h-10 pl-9 pr-4 rounded-xl border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Error State */}
        {error && (
          <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={fetchIncidents}
              className="px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-900/40 font-semibold text-xs"
            >
              Thử lại
            </button>
          </div>
        )}

        {/* Selected Incident Detail & Processing Panel */}
        {selectedIncident && (
          <div className="bg-white dark:bg-neutral-900 border-2 border-primary-500/40 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="font-mono text-lg font-extrabold text-neutral-900 dark:text-white">
                    {selectedIncident.incident_code}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getIncidentSeverityBadgeClass(
                      selectedIncident.severity
                    )}`}
                  >
                    {getIncidentSeverityLabel(selectedIncident.severity)}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getIncidentStatusBadgeClass(
                      selectedIncident.status
                    )}`}
                  >
                    {getIncidentStatusLabel(selectedIncident.status)}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Gửi lúc: {new Date(selectedIncident.created_at).toLocaleString("vi-VN")}</span>
                  {selectedIncident.assigned_to?.full_name && (
                    <span>&bull; Phụ trách: {selectedIncident.assigned_to.full_name}</span>
                  )}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedIncident(null)}
                className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1"
              >
                <X className="w-4 h-4" /> Đóng chi tiết
              </button>
            </div>

            {loadingDetail && (
              <p className="text-xs text-primary-6000 font-medium">Đang đồng bộ lịch sử xử lý mới nhất...</p>
            )}

            {/* 3 Info Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Customer Info */}
              <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-neutral-500">
                  <User className="w-3.5 h-3.5" /> Thông tin khách hàng
                </div>
                <p className="font-bold text-sm text-neutral-900 dark:text-white">
                  {getCustomerDisplayName(selectedIncident)}
                </p>
                <p className="text-xs text-neutral-600 dark:text-neutral-300">
                  Email:{" "}
                  {selectedIncident.customer?.email ||
                    selectedIncident.booking?.guest?.email ||
                    selectedIncident.booking?.user?.email ||
                    "—"}
                </p>
                <p className="text-xs text-neutral-600 dark:text-neutral-300">
                  SĐT:{" "}
                  {selectedIncident.customer?.phone ||
                    selectedIncident.booking?.guest?.phone ||
                    selectedIncident.booking?.user?.phone ||
                    "—"}
                </p>
              </div>

              {/* Booking Info */}
              <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-neutral-500">
                  <Calendar className="w-3.5 h-3.5" /> Thông tin Booking
                </div>
                {selectedIncident.booking_id ? (
                  <>
                    <p className="font-mono font-bold text-sm text-neutral-900 dark:text-white">
                      #{selectedIncident.booking_id.slice(0, 8).toUpperCase()}
                    </p>
                    <p className="text-xs text-neutral-600 dark:text-neutral-300">
                      Lưu trú: {selectedIncident.booking?.check_in_date || "—"} &rarr;{" "}
                      {selectedIncident.booking?.check_out_date || "—"}
                    </p>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-neutral-600 dark:text-neutral-300">
                        Trạng thái: <strong>{selectedIncident.booking?.status || "—"}</strong>
                      </span>
                      <Link
                        href={`/bookings/${selectedIncident.booking_id}` as Route}
                        className="text-primary-6000 hover:underline font-semibold"
                      >
                        Xem booking
                      </Link>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-neutral-500">Sự cố nội bộ (không gắn booking)</p>
                )}
              </div>

              {/* Room Info */}
              <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-neutral-500">
                  <BedDouble className="w-3.5 h-3.5" /> Thông tin Phòng
                </div>
                <p className="font-bold text-sm text-neutral-900 dark:text-white">
                  Phòng {selectedIncident.room?.room_number || selectedIncident.room_id.slice(0, 8)}
                </p>
                <p className="text-xs text-neutral-600 dark:text-neutral-300">
                  Loại phòng: {selectedIncident.room?.room_type?.name || "—"}
                </p>
                <p className="text-xs text-neutral-600 dark:text-neutral-300">
                  Tầng: {selectedIncident.room?.floor ?? "—"} &bull; Trạng thái phòng:{" "}
                  <strong>{selectedIncident.room?.status || "—"}</strong>
                </p>
              </div>
            </div>

            {/* Customer Report & Staff Note */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-700 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-neutral-500">
                    <FileText className="w-3.5 h-3.5" /> Nội dung khách báo cáo
                  </div>
                  <p className="text-xs font-semibold text-primary-6000 dark:text-primary-400">
                    Loại sự cố: {getIncidentTypeLabel(selectedIncident.incident_type)}
                  </p>
                  <p className="text-sm text-neutral-800 dark:text-neutral-200 whitespace-pre-line">
                    {selectedIncident.description}
                  </p>
                </div>

                {selectedIncident.detailed_note && (
                  <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 space-y-1">
                    <p className="text-xs font-bold uppercase text-amber-700 dark:text-amber-300">
                      Ghi chú chi tiết ban đầu
                    </p>
                    <p className="text-sm text-neutral-800 dark:text-neutral-200">
                      {selectedIncident.detailed_note}
                    </p>
                  </div>
                )}

                {/* Processing Actions */}
                <div className="p-5 rounded-2xl border border-neutral-200 dark:border-neutral-700 space-y-4">
                  <h4 className="font-bold text-sm text-neutral-900 dark:text-white flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-primary-6000" />
                    <span>Xử lý &amp; Cập nhật trạng thái</span>
                  </h4>

                  {actionError && (
                    <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs sm:text-sm text-red-700 dark:text-red-300">
                      {actionError}
                    </div>
                  )}

                  {actionSuccess && (
                    <div className="p-3 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-xs sm:text-sm text-green-700 dark:text-green-300 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                      <span>{actionSuccess}</span>
                    </div>
                  )}

                  {isTerminal ? (
                    <p className="text-sm text-neutral-500 dark:text-neutral-400">
                      Đơn sự cố này đã ở trạng thái kết thúc ({getIncidentStatusLabel(selectedIncident.status)}), không thể chuyển trạng thái tiếp.
                    </p>
                  ) : (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1.5">
                          Ghi chú quá trình xử lý *
                        </label>
                        <textarea
                          rows={3}
                          value={processingNote}
                          onChange={(e) => setProcessingNote(e.target.value)}
                          placeholder="Nhập ghi chú tiếp nhận, kết quả kiểm tra hoặc phương án xử lý (tối thiểu 5 ký tự)..."
                          className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-900 text-sm text-neutral-900 dark:text-neutral-100"
                        />
                        <label className="mt-2.5 inline-flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-300 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={shareWithCustomer}
                            onChange={(e) => setShareWithCustomer(e.target.checked)}
                            className="h-4 w-4 rounded border-neutral-300 text-primary-6000 focus:ring-primary-500"
                          />
                          <span>
                            Hiển thị ghi chú / phản hồi này cho khách hàng (bỏ chọn để lưu ghi chú nội bộ)
                          </span>
                        </label>
                      </div>

                      {allowedNextStatuses.length > 0 && (
                        <div className="space-y-2">
                          <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                            Chọn trạng thái tiếp theo hợp lệ:
                          </label>
                          <div className="flex flex-wrap gap-2">
                            {allowedNextStatuses.map((statusOption) => {
                              const isCancel = statusOption === INCIDENT_STATUS.CANCELLED;
                              const isResolveOrClose =
                                statusOption === INCIDENT_STATUS.RESOLVED ||
                                statusOption === INCIDENT_STATUS.CLOSED;

                              return (
                                <button
                                  key={statusOption}
                                  type="button"
                                  disabled={updating}
                                  onClick={() => handleUpdateStatus(statusOption)}
                                  className={`px-4 py-2 rounded-xl text-xs font-bold transition disabled:opacity-50 ${
                                    isCancel
                                      ? "bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800"
                                      : isResolveOrClose
                                      ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                                      : "bg-primary-6000 hover:bg-primary-700 text-white shadow-sm"
                                  }`}
                                >
                                  {updating && nextStatus === statusOption
                                    ? "Đang cập nhật..."
                                    : `Chuyển: ${getIncidentStatusLabel(statusOption)}`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="pt-2 border-t border-neutral-200 dark:border-neutral-700 flex justify-end">
                        <button
                          type="button"
                          disabled={updating}
                          onClick={handleAddNoteOnly}
                          className="px-4 py-2 rounded-xl border border-neutral-300 dark:border-neutral-600 hover:bg-neutral-100 dark:hover:bg-neutral-800 text-xs font-semibold text-neutral-700 dark:text-neutral-200 flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <MessageSquarePlus className="w-4 h-4" />
                          <span>Lưu ghi chú (giữ nguyên trạng thái)</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* History Timeline */}
              <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-700 space-y-4">
                <h4 className="font-bold text-sm text-neutral-900 dark:text-white">
                  Lịch sử thay đổi trạng thái &amp; xử lý
                </h4>
                <IncidentTimeline history={selectedIncident.history || []} showVisibility />
              </div>
            </div>
          </div>
        )}

        {/* Incidents List Table */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-4 border-primary-6000 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-neutral-500">Đang tải danh sách sự cố phòng...</p>
            </div>
          ) : incidents.length === 0 ? (
            <div className="py-16 px-6 text-center space-y-2">
              <AlertTriangle className="w-10 h-10 text-neutral-300 mx-auto" />
              <p className="text-base font-semibold text-neutral-700 dark:text-neutral-300">
                Không có đơn sự cố phòng nào phù hợp
              </p>
              <p className="text-sm text-neutral-500 dark:text-neutral-400">
                Thử thay đổi bộ lọc trạng thái, mức độ hoặc từ khóa tìm kiếm.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-neutral-600 dark:text-neutral-300">
                <thead className="bg-neutral-50 dark:bg-neutral-800/80 text-neutral-800 dark:text-neutral-200 border-b border-neutral-200 dark:border-neutral-800">
                  <tr>
                    <th className="px-5 py-4 font-bold whitespace-nowrap">Mã sự cố</th>
                    <th className="px-5 py-4 font-bold whitespace-nowrap">Khách hàng</th>
                    <th className="px-5 py-4 font-bold whitespace-nowrap">Số phòng</th>
                    <th className="px-5 py-4 font-bold whitespace-nowrap">Mã booking</th>
                    <th className="px-5 py-4 font-bold whitespace-nowrap">Loại sự cố</th>
                    <th className="px-5 py-4 font-bold whitespace-nowrap">Mức độ</th>
                    <th className="px-5 py-4 font-bold whitespace-nowrap">Trạng thái</th>
                    <th className="px-5 py-4 font-bold whitespace-nowrap">Ngày tạo</th>
                    <th className="px-5 py-4 font-bold text-right whitespace-nowrap">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800">
                  {incidents.map((inc) => {
                    const isSelected = selectedIncident?.id === inc.id;
                    return (
                      <tr
                        key={inc.id}
                        className={`transition-colors ${
                          isSelected
                            ? "bg-primary-50/70 dark:bg-primary-900/20"
                            : "hover:bg-neutral-50/80 dark:hover:bg-neutral-800/50"
                        }`}
                      >
                        <td className="px-5 py-4 font-mono font-bold text-neutral-900 dark:text-white whitespace-nowrap">
                          {inc.incident_code}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap font-medium text-neutral-900 dark:text-white">
                          {getCustomerDisplayName(inc)}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap font-semibold">
                          {inc.room?.room_number ? `Phòng ${inc.room.room_number}` : inc.room_id.slice(0, 8)}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs whitespace-nowrap">
                          {inc.booking_id ? `#${inc.booking_id.slice(0, 8).toUpperCase()}` : "—"}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          {getIncidentTypeLabel(inc.incident_type)}
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getIncidentSeverityBadgeClass(
                              inc.severity
                            )}`}
                          >
                            {getIncidentSeverityLabel(inc.severity)}
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getIncidentStatusBadgeClass(
                              inc.status
                            )}`}
                          >
                            {getIncidentStatusLabel(inc.status)}
                          </span>
                        </td>
                        <td className="px-5 py-4 whitespace-nowrap text-xs text-neutral-500 dark:text-neutral-400">
                          {new Date(inc.created_at).toLocaleString("vi-VN")}
                        </td>
                        <td className="px-5 py-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleSelectIncident(inc)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-6000 hover:bg-primary-700 text-white text-xs font-semibold transition"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Chi tiết &amp; Xử lý</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
