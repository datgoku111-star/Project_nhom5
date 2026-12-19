"use client";

import React, { useState, useEffect, useRef, useCallback, Suspense } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useRouter, useSearchParams } from "next/navigation";
import ButtonPrimary from "@/shared/ButtonPrimary";
import Input from "@/shared/Input";
import type { Room } from "@/types/hotel";
import type { Route } from "@/routers/types";
import ReceptionistServiceHub from "@/components/ReceptionistServiceHub";
import {
  CheckInConfirmModal,
  type CheckInConfirmKind,
} from "@/components/checkin/CheckInConfirmModal";
import {
  Search,
  CheckCircle2,
  AlertTriangle,
  Calendar,
  User,
  Home,
  FileText,
  Phone,
  RefreshCw,
  LogOut,
  LogIn,
  PlusCircle,
  DollarSign,
  Utensils,
  ExternalLink,
  X,
  Loader2,
} from "lucide-react";
import DashboardLayout from "../dashboard/layout";
import { useTranslation } from "react-i18next";
import { useCurrency } from "@/hooks/useCurrency";
import {
  isExperienceOrCarBooking,
  normalizeUnitPriceToVnd,
} from "@/lib/booking-meta";
import { formatExactVnd } from "@/lib/admin-payments";
import {
  PAYOS_MIN_AMOUNT_VND,
  ROOM_VAT_RATE,
  calculateWalkInTotals,
  getTodayDateString,
  sanitizeIdDocumentInput,
  validateIdDocument,
  type CheckInPaymentMethod,
  type IdCardType,
  type IdValidationError,
  type WalkInPaymentMode,
} from "@/lib/checkin-utils";

type ActiveTab = "checkin" | "checkout" | "walkin" | "services";
type CheckInStatusFilter = "CONFIRMED,PENDING" | "CONFIRMED" | "PENDING";

const EMPTY_GUEST_FORM = {
  full_name: "",
  id_card_number: "",
  id_card_type: "CCCD" as IdCardType,
  nationality: "Vietnam",
  address: "",
  phone: "",
  email: "",
};

function CheckInContent() {
  const { t } = useTranslation();
  const { currency, formatPrice: formatCurrencyPrice } = useCurrency();
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlBookingId = searchParams?.get("bookingId");
  const urlMode = searchParams?.get("mode");
  const urlRoomId = searchParams?.get("roomId");
  const urlCheckIn = searchParams?.get("checkIn");
  const urlCheckOut = searchParams?.get("checkOut");
  const todayStr = getTodayDateString();

  const [activeTab, setActiveTab] = useState<ActiveTab>(
    urlMode === "checkout"
      ? "checkout"
      : urlMode === "services"
      ? "services"
      : urlRoomId || urlMode === "walkin"
      ? "walkin"
      : "checkin"
  );

  const [checkInStatusFilter, setCheckInStatusFilter] =
    useState<CheckInStatusFilter>("CONFIRMED,PENDING");
  const [searchKeyword, setSearchKeyword] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [booking, setBooking] = useState<any | null>(null);

  // Walk-In State
  const [availableRooms, setAvailableRooms] = useState<Room[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [walkInDates, setWalkInDates] = useState({
    check_in: urlCheckIn || todayStr,
    check_out:
      urlCheckOut ||
      (() => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        return getTodayDateString(d);
      })(),
    num_guests: 1,
  });
  const [walkInPaymentMode, setWalkInPaymentMode] =
    useState<WalkInPaymentMode>("FULL");
  const [walkInPaymentMethod, setWalkInPaymentMethod] =
    useState<CheckInPaymentMethod>("CASH");
  const [walkInDepositInput, setWalkInDepositInput] = useState<string>("");
  const [walkInTxRef, setWalkInTxRef] = useState("");
  const [walkInShowQR, setWalkInShowQR] = useState(false);
  const [walkInDraftBookingId, setWalkInDraftBookingId] = useState<
    string | null
  >(null);
  const [walkInQRUrl, setWalkInQRUrl] = useState<string | null>(null);
  const [walkInRawQR, setWalkInRawQR] = useState<string | null>(null);
  const [walkInOrderCode, setWalkInOrderCode] = useState<number | null>(null);
  const [walkInQrPaid, setWalkInQrPaid] = useState(false);

  const [guestForm, setGuestForm] = useState(EMPTY_GUEST_FORM);

  // Check-Out Payment State
  const [paymentMethod, setPaymentMethod] =
    useState<CheckInPaymentMethod>("CASH");
  const [showQR, setShowQR] = useState(false);
  const [payosQRUrl, setPayosQRUrl] = useState<string | null>(null);
  const [payosRawQR, setPayosRawQR] = useState<string | null>(null);
  const [payosOrderCode, setPayosOrderCode] = useState<number | null>(null);
  const [checkoutQrPaid, setCheckoutQrPaid] = useState(false);
  const [transactionRef, setTransactionRef] = useState("");
  const [checkoutDetails, setCheckoutDetails] = useState<any | null>(null);
  const [loadingCheckout, setLoadingCheckout] = useState(false);

  // Action Loading, Confirmation & Messages
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [completedBookingId, setCompletedBookingId] = useState<string | null>(
    null
  );
  const [confirmKind, setConfirmKind] = useState<CheckInConfirmKind | null>(
    null
  );

  const checkoutAutoCompletedRef = useRef(false);
  const walkInAutoCompletedRef = useRef(false);

  const resetCheckoutQRState = useCallback(() => {
    setShowQR(false);
    setPayosQRUrl(null);
    setPayosRawQR(null);
    setPayosOrderCode(null);
    setCheckoutQrPaid(false);
    checkoutAutoCompletedRef.current = false;
  }, []);

  const resetWalkInQRState = useCallback(() => {
    setWalkInShowQR(false);
    setWalkInQRUrl(null);
    setWalkInRawQR(null);
    setWalkInOrderCode(null);
    setWalkInQrPaid(false);
    walkInAutoCompletedRef.current = false;
  }, []);

  const cancelWalkInDraftIfAny = useCallback(async (draftId: string | null) => {
    if (!draftId) return;
    try {
      await fetch(
        `/api/checkin/walkin?bookingId=${encodeURIComponent(draftId)}`,
        { method: "DELETE" }
      );
    } catch (err) {
      console.error("Failed to release walk-in draft booking:", err);
    }
  }, []);

  useEffect(() => {
    if (!isLoading && (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role))) {
      router.push("/dashboard");
    }
  }, [user, isLoading, router]);

  const fetchAvailableRoomsForWalkIn = useCallback(async () => {
    if (walkInDates.check_out <= walkInDates.check_in) {
      setAvailableRooms([]);
      return;
    }
    try {
      const res = await fetch(
        `/api/rooms?checkIn=${encodeURIComponent(
          walkInDates.check_in
        )}&checkOut=${encodeURIComponent(walkInDates.check_out)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setAvailableRooms(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error("Error fetching rooms for walkin:", err);
    }
  }, [walkInDates.check_in, walkInDates.check_out]);

  const handleSearchQuery = useCallback(
    async (query: string, statusOverride?: string) => {
      setIsSearching(true);
      setError("");
      try {
        let url = `/api/bookings/search?query=${encodeURIComponent(
          query.trim()
        )}`;
        const resolvedStatus =
          statusOverride !== undefined
            ? statusOverride
            : activeTab === "checkout"
            ? "CHECKED_IN"
            : activeTab === "checkin"
            ? checkInStatusFilter
            : "";
        if (resolvedStatus) {
          url += `&status=${encodeURIComponent(resolvedStatus)}`;
        }
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) throw new Error(t("checkinSearchFailed"));
        const data = await res.json();
        const rows = Array.isArray(data) ? data : [];
        setSearchResults(
          rows.filter((b: any) => !isExperienceOrCarBooking(b.special_requests))
        );
      } catch (err: any) {
        setError(err.message || t("checkinSearchError"));
      } finally {
        setIsSearching(false);
      }
    },
    [activeTab, checkInStatusFilter, t]
  );

  useEffect(() => {
    if (!user || !["ADMIN", "RECEPTIONIST"].includes(user.role)) return;
    if (activeTab === "walkin") {
      fetchAvailableRoomsForWalkIn();
    } else if (activeTab === "checkout" || activeTab === "checkin") {
      handleSearchQuery("");
    }
  }, [
    user,
    activeTab,
    checkInStatusFilter,
    fetchAvailableRoomsForWalkIn,
    handleSearchQuery,
  ]);

  const fetchCheckoutDetails = useCallback(async (bookingId: string) => {
    setLoadingCheckout(true);
    try {
      const res = await fetch(`/api/checkin/${bookingId}/checkout`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setCheckoutDetails(data);
      } else {
        console.error("Failed to fetch checkout details");
      }
    } catch (err) {
      console.error("Error fetching checkout details:", err);
    } finally {
      setLoadingCheckout(false);
    }
  }, []);

  const handleSelectBooking = useCallback(
    (selected: any) => {
      setError("");
      setSuccess("");
      setCompletedBookingId(null);
      resetCheckoutQRState();

      if (["CANCELLED", "CHECKED_OUT"].includes(selected.status)) {
        setError(t("checkinCannotProcessStatus", { status: selected.status }));
        return;
      }
      setBooking(selected);

      if (selected.status === "CHECKED_IN") {
        setActiveTab("checkout");
        setPaymentMethod("CASH");
        setTransactionRef(
          "TXN-" + Math.random().toString(36).substring(2, 9).toUpperCase()
        );
        fetchCheckoutDetails(selected.id);
      } else if (
        selected.status === "CONFIRMED" ||
        selected.status === "PENDING"
      ) {
        setActiveTab("checkin");
        setCheckoutDetails(null);
        const idTypeRaw = String(
          selected.guest?.id_card_type || "CCCD"
        ).toUpperCase();
        const safeIdType: IdCardType =
          idTypeRaw === "PASSPORT" || idTypeRaw === "DRIVERS_LICENSE"
            ? idTypeRaw
            : "CCCD";

        setGuestForm({
          full_name: selected.guest?.full_name || selected.user?.full_name || "",
          id_card_number: selected.guest?.id_card_number || "",
          id_card_type: safeIdType,
          nationality: selected.guest?.nationality || "Vietnam",
          address: selected.guest?.address || "",
          phone: selected.guest?.phone || selected.user?.phone || "",
          email: selected.guest?.email || selected.user?.email || "",
        });
      }
    },
    [fetchCheckoutDetails, resetCheckoutQRState, t]
  );

  // Auto-select from URL query parameters
  useEffect(() => {
    if (urlBookingId && searchResults.length > 0 && !booking) {
      const found = searchResults.find((b) => b.id === urlBookingId);
      if (found) handleSelectBooking(found);
    }
  }, [urlBookingId, searchResults, booking, handleSelectBooking]);

  useEffect(() => {
    if (urlRoomId && availableRooms.length > 0 && !selectedRoom) {
      const found = availableRooms.find((r) => r.id === urlRoomId);
      if (found) setSelectedRoom(found);
    }
  }, [urlRoomId, availableRooms, selectedRoom]);

  // Helper formatters synced with global currency context
  const formatMoney = (val: number) => {
    const vndVal = normalizeUnitPriceToVnd(val);
    return formatCurrencyPrice(vndVal, "VND");
  };

  const formatSignedVnd = (rawVnd: number) => {
    const rounded = Math.round(Number(rawVnd) || 0);
    const sign = rounded < 0 ? "-" : "";
    return `${sign}${formatCurrencyPrice(Math.abs(rounded), "VND")}`;
  };

  const renderAmountWithVndHint = (rawVnd: number, className = "") => {
    const rounded = Math.round(Number(rawVnd) || 0);
    return (
      <span className={`inline-flex flex-col items-end ${className}`}>
        <span>{formatSignedVnd(rounded)}</span>
        {currency === "USD" && (
          <span className="text-[11px] font-mono font-normal opacity-75">
            {rounded < 0 ? `-${formatExactVnd(Math.abs(rounded))}` : formatExactVnd(rounded)}
          </span>
        )}
      </span>
    );
  };

  const calculateNights = (checkIn: string, checkOut: string) => {
    if (!checkIn || !checkOut) return 1;
    const d1 = new Date(checkIn);
    const d2 = new Date(checkOut);
    const diff = Math.ceil((d2.getTime() - d1.getTime()) / (1000 * 3600 * 24));
    return diff > 0 ? diff : 1;
  };

  const getIdErrorMessage = (err: IdValidationError): string => {
    switch (err) {
      case "CCCD_INVALID":
        return t("checkinIdCccdInvalid");
      case "PASSPORT_INVALID":
        return t("checkinIdPassportInvalid");
      case "DRIVERS_LICENSE_INVALID":
        return t("checkinIdLicenseInvalid");
      default:
        return t("checkinGuestIdentityRequired");
    }
  };

  const getIdHint = (idType: IdCardType): string => {
    switch (idType) {
      case "PASSPORT":
        return t("checkinIdHintPassport");
      case "DRIVERS_LICENSE":
        return t("checkinIdHintLicense");
      default:
        return t("checkinIdHintCccd");
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "CONFIRMED":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 border-green-200 dark:border-green-800";
      case "PENDING":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-800";
      case "CHECKED_IN":
        return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200 dark:border-purple-800";
      case "CANCELLED":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300 border-red-200 dark:border-red-800";
      case "CHECKED_OUT":
        return "bg-neutral-200 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-300 border-neutral-300 dark:border-neutral-700";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const getBookingStatusLabel = (status: string) => {
    switch (status) {
      case "CONFIRMED":
        return t("bookingsStatusConfirmed");
      case "PENDING":
        return t("bookingsStatusPending");
      case "CHECKED_IN":
        return t("bookingsStatusCheckedIn");
      case "CHECKED_OUT":
        return t("bookingsStatusCheckedOut");
      case "CANCELLED":
        return t("bookingsStatusCancelled");
      default:
        return status;
    }
  };

  const isBookingEarlyCheckIn = Boolean(
    booking?.check_in_date &&
      String(booking.check_in_date).slice(0, 10) > todayStr
  );
  const isWalkInDateInvalid = walkInDates.check_out <= walkInDates.check_in;
  const isWalkInFutureDate = walkInDates.check_in > todayStr;

  const checkoutBalanceDue = Math.round(
    Number(checkoutDetails?.grand_total ?? 0)
  );
  const checkoutIsRefund = Boolean(checkoutDetails) && checkoutBalanceDue < 0;
  const checkoutIsSettled = Boolean(checkoutDetails) && checkoutBalanceDue === 0;

  const walkInBasePriceVnd = selectedRoom
    ? normalizeUnitPriceToVnd(
        selectedRoom.room_type?.base_price ||
          (selectedRoom.room_type as any)?.base_price_per_night ||
          0
      )
    : 0;
  const walkInNights = calculateNights(
    walkInDates.check_in,
    walkInDates.check_out
  );
  const parsedCustomDeposit =
    walkInDepositInput.trim() === "" ? null : Number(walkInDepositInput);
  const walkInTotals = calculateWalkInTotals(
    walkInNights,
    walkInBasePriceVnd,
    walkInPaymentMode,
    parsedCustomDeposit
  );

  // Full clean reset across all 4 tabs
  const resetAllState = async (tab: ActiveTab) => {
    if (walkInDraftBookingId && !walkInQrPaid) {
      await cancelWalkInDraftIfAny(walkInDraftBookingId);
      setWalkInDraftBookingId(null);
    }
    setActiveTab(tab);
    setBooking(null);
    setSelectedRoom(null);
    setError("");
    setSuccess("");
    setCompletedBookingId(null);
    setCheckoutDetails(null);
    setGuestForm(EMPTY_GUEST_FORM);
    setPaymentMethod("CASH");
    setWalkInPaymentMode("FULL");
    setWalkInPaymentMethod("CASH");
    setWalkInDepositInput("");
    setWalkInTxRef("");
    setConfirmKind(null);
    resetCheckoutQRState();
    resetWalkInQRState();
  };

  // Validate guest form before opening confirm modal or submitting
  const validateGuestForm = (): boolean => {
    if (!guestForm.full_name.trim()) {
      setError(t("checkinGuestIdentityRequired"));
      return false;
    }
    const idError = validateIdDocument(
      guestForm.id_card_type,
      guestForm.id_card_number
    );
    if (idError) {
      setError(getIdErrorMessage(idError));
      return false;
    }
    return true;
  };

  // Action 1: Check-In
  const openCheckInConfirm = () => {
    if (!booking) return;
    setError("");
    if (isBookingEarlyCheckIn) {
      setError(
        t("checkinEarlyCheckInBlocked", {
          date: String(booking.check_in_date).slice(0, 10),
        })
      );
      return;
    }
    if (!validateGuestForm()) return;
    setConfirmKind("checkin");
  };

  const confirmCheckIn = async () => {
    if (!booking) return;
    setActionLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          booking_id: booking.id,
          guest: guestForm,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || t("checkinFailed"));
      }

      setConfirmKind(null);
      setCompletedBookingId(booking.id);
      setSuccess(
        t("checkinSuccess", {
          room: booking.room?.room_number,
          type: booking.room?.room_type?.name,
        })
      );
      setBooking(null);
      handleSearchQuery(searchKeyword);
    } catch (err: any) {
      setError(err.message);
      setConfirmKind(null);
    } finally {
      setActionLoading(false);
    }
  };

  // Action 2: Check-Out
  const completeCheckOut = useCallback(
    async (overrideOrderCode?: number | null) => {
      if (!booking) return;
      setActionLoading(true);
      setError("");
      setSuccess("");
      try {
        const effectiveOrderCode =
          overrideOrderCode !== undefined ? overrideOrderCode : payosOrderCode;
        const effectiveMethod =
          checkoutBalanceDue <= 0 ? "CASH" : paymentMethod;
        const effectiveRef =
          effectiveMethod === "BANK_TRANSFER" && effectiveOrderCode
            ? `${effectiveOrderCode}_checkout`
            : transactionRef || `TXN-COUNTER-${Date.now()}`;

        const res = await fetch(`/api/checkin/${booking.id}/checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            payment_method:
              effectiveMethod === "BANK_TRANSFER" ? "TRANSFER" : effectiveMethod,
            amount: checkoutBalanceDue,
            transaction_ref: effectiveRef,
            payos_order_code:
              effectiveMethod === "BANK_TRANSFER"
                ? effectiveOrderCode || undefined
                : undefined,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || t("checkinCheckoutFailed"));
        }

        const checkedOutId = booking.id;
        setConfirmKind(null);
        resetCheckoutQRState();
        setCompletedBookingId(checkedOutId);
        setSuccess(
          checkoutBalanceDue < 0
            ? t("checkinCheckoutRefundSuccess", {
                room: booking.room?.room_number,
                amount: formatExactVnd(Math.abs(checkoutBalanceDue)),
              })
            : t("checkinCheckoutSuccess", {
                room: booking.room?.room_number,
              })
        );
        setBooking(null);
        setCheckoutDetails(null);
        handleSearchQuery(searchKeyword);
      } catch (err: any) {
        setError(err.message);
        setConfirmKind(null);
        checkoutAutoCompletedRef.current = false;
      } finally {
        setActionLoading(false);
      }
    },
    [
      booking,
      checkoutBalanceDue,
      handleSearchQuery,
      paymentMethod,
      payosOrderCode,
      resetCheckoutQRState,
      searchKeyword,
      t,
      transactionRef,
    ]
  );

  const handleCheckoutButtonClick = async () => {
    if (!booking) return;
    setError("");
    if (
      checkoutBalanceDue > 0 &&
      paymentMethod === "BANK_TRANSFER" &&
      !showQR
    ) {
      if (checkoutBalanceDue < PAYOS_MIN_AMOUNT_VND) {
        setError(
          t("checkinPayOSMinAmountError", {
            min: formatExactVnd(PAYOS_MIN_AMOUNT_VND),
          })
        );
        return;
      }
      setActionLoading(true);
      try {
        const payOSRes = await fetch("/api/payment/create-embedded-link", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            bookingId: booking.id,
            type: "checkout",
            roomName: `Checkout Room ${booking.room?.room_number}`,
            totalPrice: checkoutBalanceDue,
          }),
        });
        const payOSData = await payOSRes.json();
        if (!payOSRes.ok) {
          throw new Error(payOSData.error || t("checkinPayOSCreateError"));
        }

        setPayosQRUrl(payOSData.qrImageUrl || payOSData.qrCode);
        setPayosRawQR(payOSData.qrCode || null);
        setPayosOrderCode(payOSData.orderCode);
        setTransactionRef(`${payOSData.orderCode}_checkout`);
        setCheckoutQrPaid(false);
        checkoutAutoCompletedRef.current = false;
        setShowQR(true);
      } catch (err: any) {
        setError(err.message || t("checkinVietQRCreateError"));
      } finally {
        setActionLoading(false);
      }
      return;
    }
    setConfirmKind("checkout");
  };

  // Auto-poll PayOS status for Check-Out VietQR
  useEffect(() => {
    if (
      !showQR ||
      !payosOrderCode ||
      checkoutQrPaid ||
      !booking ||
      activeTab !== "checkout"
    ) {
      return;
    }

    let cancelled = false;
    const pollStatus = async () => {
      try {
        const res = await fetch(`/api/payment/check/${payosOrderCode}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (data.status === "PAID" && !cancelled) {
          setCheckoutQrPaid(true);
          if (!checkoutAutoCompletedRef.current) {
            checkoutAutoCompletedRef.current = true;
            await completeCheckOut(payosOrderCode);
          }
        }
      } catch {
        // Ignore transient network errors while polling
      }
    };

    const timer = window.setInterval(pollStatus, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [activeTab, booking, checkoutQrPaid, completeCheckOut, payosOrderCode, showQR]);

  // Action 3: Walk-In (Instant atomic or VietQR 2-phase)
  const completeWalkInQR = useCallback(
    async (draftBookingId: string, orderCode: number) => {
      setActionLoading(true);
      setError("");
      setSuccess("");
      try {
        const res = await fetch("/api/checkin/walkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phase: "complete_qr",
            booking_id: draftBookingId,
            order_code: orderCode,
            guest: guestForm,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || t("checkinWalkInStepFailed"));
        }

        const roomNumber = selectedRoom?.room_number || "";
        const guestName = guestForm.full_name;
        resetWalkInQRState();
        setWalkInDraftBookingId(null);
        setSelectedRoom(null);
        setGuestForm(EMPTY_GUEST_FORM);
        setCompletedBookingId(data.booking_id || draftBookingId);
        setSuccess(
          t("checkinWalkInSuccess", { room: roomNumber, guest: guestName })
        );
        fetchAvailableRoomsForWalkIn();
      } catch (err: any) {
        setError(err.message);
        walkInAutoCompletedRef.current = false;
      } finally {
        setActionLoading(false);
      }
    },
    [
      fetchAvailableRoomsForWalkIn,
      guestForm,
      resetWalkInQRState,
      selectedRoom,
      t,
    ]
  );

  // Auto-poll PayOS status for Walk-In VietQR
  useEffect(() => {
    if (
      !walkInShowQR ||
      !walkInOrderCode ||
      !walkInDraftBookingId ||
      walkInQrPaid ||
      activeTab !== "walkin"
    ) {
      return;
    }

    let cancelled = false;
    const pollStatus = async () => {
      try {
        const res = await fetch(`/api/payment/check/${walkInOrderCode}`, {
          cache: "no-store",
        });
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (data.status === "PAID" && !cancelled) {
          setWalkInQrPaid(true);
          if (!walkInAutoCompletedRef.current) {
            walkInAutoCompletedRef.current = true;
            await completeWalkInQR(walkInDraftBookingId, walkInOrderCode);
          }
        }
      } catch {
        // Ignore transient network errors while polling
      }
    };

    const timer = window.setInterval(pollStatus, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    activeTab,
    completeWalkInQR,
    walkInDraftBookingId,
    walkInOrderCode,
    walkInQrPaid,
    walkInShowQR,
  ]);

  const validateWalkInBeforeAction = (): boolean => {
    if (!selectedRoom) {
      setError(t("checkinSelectAvailableRoom"));
      return false;
    }
    if (isWalkInDateInvalid) {
      setError(t("checkinWalkInInvalidDateRange"));
      return false;
    }
    if (isWalkInFutureDate) {
      setError(t("checkinWalkInFutureDateBlocked", { date: walkInDates.check_in }));
      return false;
    }
    if (!validateGuestForm()) return false;
    if (walkInPaymentMode === "DEPOSIT" && walkInTotals.amountDueNow <= 0) {
      setError(t("checkinWalkInDepositRequired"));
      return false;
    }
    if (
      walkInPaymentMode !== "PAY_LATER" &&
      walkInPaymentMethod === "BANK_TRANSFER" &&
      walkInTotals.amountDueNow < PAYOS_MIN_AMOUNT_VND
    ) {
      setError(
        t("checkinPayOSMinAmountError", {
          min: formatExactVnd(PAYOS_MIN_AMOUNT_VND),
        })
      );
      return false;
    }
    return true;
  };

  const handleWalkInButtonClick = async () => {
    setError("");
    if (walkInShowQR && walkInDraftBookingId && walkInOrderCode) {
      await completeWalkInQR(walkInDraftBookingId, walkInOrderCode);
      return;
    }
    if (!validateWalkInBeforeAction()) return;

    if (
      walkInPaymentMode !== "PAY_LATER" &&
      walkInPaymentMethod === "BANK_TRANSFER"
    ) {
      setActionLoading(true);
      try {
        const res = await fetch("/api/checkin/walkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            phase: "create_qr",
            room_id: selectedRoom?.id,
            check_in_date: walkInDates.check_in,
            check_out_date: walkInDates.check_out,
            num_guests: walkInDates.num_guests,
            payment_mode: walkInPaymentMode,
            payment_method: "BANK_TRANSFER",
            deposit_amount:
              walkInPaymentMode === "DEPOSIT"
                ? walkInTotals.amountDueNow
                : undefined,
            guest: guestForm,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || t("checkinPayOSCreateError"));
        }

        setWalkInDraftBookingId(data.booking_id);
        setWalkInOrderCode(data.orderCode);
        setWalkInQRUrl(data.qrImageUrl || data.qrCode);
        setWalkInRawQR(data.qrCode || null);
        setWalkInTxRef(data.transaction_ref || `${data.orderCode}_checkout`);
        setWalkInQrPaid(false);
        walkInAutoCompletedRef.current = false;
        setWalkInShowQR(true);
      } catch (err: any) {
        setError(err.message || t("checkinVietQRCreateError"));
      } finally {
        setActionLoading(false);
      }
      return;
    }

    setConfirmKind("walkin");
  };

  const confirmWalkInInstant = async () => {
    if (!selectedRoom) return;
    setActionLoading(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/checkin/walkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase: "instant",
          room_id: selectedRoom.id,
          check_in_date: walkInDates.check_in,
          check_out_date: walkInDates.check_out,
          num_guests: walkInDates.num_guests,
          payment_mode: walkInPaymentMode,
          payment_method: walkInPaymentMethod,
          deposit_amount:
            walkInPaymentMode === "DEPOSIT"
              ? walkInTotals.amountDueNow
              : undefined,
          transaction_ref: walkInTxRef || undefined,
          guest: guestForm,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || t("checkinWalkInCreateFailed"));
      }

      setConfirmKind(null);
      setCompletedBookingId(data.booking_id || null);
      setSuccess(
        t("checkinWalkInSuccess", {
          room: selectedRoom.room_number,
          guest: guestForm.full_name,
        })
      );
      setSelectedRoom(null);
      setGuestForm(EMPTY_GUEST_FORM);
      setWalkInDepositInput("");
      setWalkInTxRef("");
      fetchAvailableRoomsForWalkIn();
    } catch (err: any) {
      setError(err.message);
      setConfirmKind(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelWalkInQR = async () => {
    const draftId = walkInDraftBookingId;
    resetWalkInQRState();
    setWalkInDraftBookingId(null);
    if (draftId) {
      await cancelWalkInDraftIfAny(draftId);
      fetchAvailableRoomsForWalkIn();
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearchQuery(searchKeyword);
  };

  const buildConfirmProps = () => {
    if (confirmKind === "checkin" && booking) {
      return {
        title: t("checkinConfirmModalCheckInTitle"),
        description: t("checkinConfirmModalCheckInDesc", {
          room: booking.room?.room_number,
        }),
        confirmLabel: t("checkinConfirmAssignRoom"),
        rows: [
          {
            label: t("checkinPrimaryGuest"),
            value: guestForm.full_name,
          },
          {
            label: t("checkinIdCardNumber"),
            value: `${guestForm.id_card_type} • ${guestForm.id_card_number}`,
          },
          {
            label: t("checkinStayDuration"),
            value: `${booking.check_in_date} → ${booking.check_out_date}`,
          },
        ],
        onConfirm: confirmCheckIn,
      };
    }

    if (confirmKind === "checkout" && booking) {
      return {
        title: t("checkinConfirmModalCheckOutTitle"),
        description: t("checkinConfirmModalCheckOutDesc", {
          room: booking.room?.room_number,
        }),
        confirmLabel: t("checkinConfirmCheckout"),
        rows: [
          {
            label: t("checkinTotalInvoice"),
            value: formatMoney(
              (checkoutDetails?.subtotal || 0) +
                (checkoutDetails?.vat_amount || 0)
            ),
          },
          {
            label: t("checkinDepositPaid"),
            value: `-${formatMoney(checkoutDetails?.deposit_paid || 0)}`,
          },
          checkoutIsRefund
            ? {
                label: t("checkinRefundDueToGuest"),
                value: formatExactVnd(Math.abs(checkoutBalanceDue)),
                emphasis: "positive" as const,
              }
            : checkoutIsSettled
            ? {
                label: t("checkinAmountDue"),
                value: formatExactVnd(0),
                emphasis: "positive" as const,
              }
            : {
                label: t("checkinAmountDue"),
                value:
                  currency === "USD"
                    ? `${formatCurrencyPrice(
                        checkoutBalanceDue,
                        "VND"
                      )} (${formatExactVnd(checkoutBalanceDue)})`
                    : formatExactVnd(checkoutBalanceDue),
              },
          ...(checkoutBalanceDue > 0
            ? [
                {
                  label: t("bookingDetailChoosePaymentMethod"),
                  value:
                    paymentMethod === "BANK_TRANSFER"
                      ? t("bookingDetailPaymentTransfer")
                      : t("bookingDetailPaymentCash"),
                },
              ]
            : []),
        ],
        onConfirm: () => completeCheckOut(),
      };
    }

    if (confirmKind === "walkin" && selectedRoom) {
      return {
        title: t("checkinConfirmModalWalkInTitle"),
        description: t("checkinConfirmModalWalkInDesc", {
          room: selectedRoom.room_number,
        }),
        confirmLabel: t("checkinCreateWalkInNow"),
        rows: [
          {
            label: t("checkinPrimaryGuest"),
            value: guestForm.full_name,
          },
          {
            label: t("checkinIdCardNumber"),
            value: `${guestForm.id_card_type} • ${guestForm.id_card_number}`,
          },
          {
            label: t("checkinWalkInPaymentMode"),
            value:
              walkInPaymentMode === "FULL"
                ? t("checkinWalkInModeFull")
                : walkInPaymentMode === "DEPOSIT"
                ? t("checkinWalkInModeDeposit")
                : t("checkinWalkInModePayLater"),
            emphasis:
              walkInPaymentMode === "PAY_LATER"
                ? ("warning" as const)
                : ("normal" as const),
          },
          {
            label: t("checkinWalkInAmountDueNow"),
            value:
              currency === "USD"
                ? `${formatCurrencyPrice(
                    walkInTotals.amountDueNow,
                    "VND"
                  )} (${formatExactVnd(walkInTotals.amountDueNow)})`
                : formatExactVnd(walkInTotals.amountDueNow),
          },
          ...(walkInPaymentMode !== "PAY_LATER"
            ? [
                {
                  label: t("bookingDetailChoosePaymentMethod"),
                  value:
                    walkInPaymentMethod === "BANK_TRANSFER"
                      ? t("bookingDetailPaymentTransfer")
                      : t("bookingDetailPaymentCash"),
                },
              ]
            : []),
        ],
        onConfirm: confirmWalkInInstant,
      };
    }

    return null;
  };

  const confirmProps = buildConfirmProps();

  if (isLoading) {
    return (
      <div className="container py-20 text-center">{t("checkinLoading")}</div>
    );
  }

  return (
    <div className="container py-8 sm:py-10 pb-24 lg:pb-32 space-y-6 sm:space-y-8">
      {/* Header & Mode Switcher */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 border-b border-neutral-200 dark:border-neutral-700 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-neutral-900 dark:text-white flex items-center gap-3">
            <span>{t("checkinPortalTitle")}</span>
          </h1>
          <p className="text-neutral-500 dark:text-neutral-400 mt-1 text-xs sm:text-sm">
            {t("checkinPortalSubtitle")}
          </p>
        </div>

        {/* Operating Mode Tabs */}
        <div className="flex bg-neutral-100 dark:bg-neutral-800 p-1.5 rounded-2xl gap-1 overflow-x-auto">
          <button
            type="button"
            onClick={() => resetAllState("checkin")}
            className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 ${
              activeTab === "checkin"
                ? "bg-primary-6000 text-white shadow-md shadow-primary-6000/20"
                : "text-neutral-600 dark:text-neutral-300 hover:bg-white/50 dark:hover:bg-neutral-700/50"
            }`}
          >
            <LogIn className="w-4 h-4 shrink-0" />
            <span>{t("checkinDeskTab")}</span>
          </button>

          <button
            type="button"
            onClick={() => resetAllState("checkout")}
            className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 ${
              activeTab === "checkout"
                ? "bg-amber-600 text-white shadow-md shadow-amber-600/20"
                : "text-neutral-600 dark:text-neutral-300 hover:bg-white/50 dark:hover:bg-neutral-700/50"
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t("checkinCheckoutBillingTab")}</span>
          </button>

          <button
            type="button"
            onClick={() => resetAllState("walkin")}
            className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 ${
              activeTab === "walkin"
                ? "bg-green-600 text-white shadow-md shadow-green-600/20"
                : "text-neutral-600 dark:text-neutral-300 hover:bg-white/50 dark:hover:bg-neutral-700/50"
            }`}
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span>{t("checkinWalkInTab")}</span>
          </button>

          <button
            type="button"
            onClick={() => resetAllState("services")}
            className={`px-3 sm:px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 ${
              activeTab === "services"
                ? "bg-purple-600 text-white shadow-md shadow-purple-600/20"
                : "text-neutral-600 dark:text-neutral-300 hover:bg-white/50 dark:hover:bg-neutral-700/50"
            }`}
          >
            <Utensils className="w-4 h-4 shrink-0" />
            <span>{t("checkinServicesTab")}</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {error && (
        <div
          role="alert"
          className="p-4 bg-red-100 border border-red-200 text-red-800 dark:bg-red-950/60 dark:border-red-800 dark:text-red-200 rounded-2xl flex items-start justify-between gap-3 text-sm font-semibold"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-5 h-5 flex-shrink-0 text-red-500 mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError("")}
            aria-label={t("adminPaymentsDismiss")}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="p-4 bg-green-100 border border-green-200 text-green-800 dark:bg-green-950/60 dark:border-green-800 dark:text-green-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm font-semibold"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-green-600 dark:text-green-400 mt-0.5" />
            <span>{success}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {completedBookingId && (
              <Link
                href={`/bookings/${completedBookingId}` as Route}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-green-700 hover:bg-green-800 text-white text-xs font-bold transition-colors"
              >
                <span>{t("checkinViewPrintInvoice")}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setSuccess("");
                setCompletedBookingId(null);
              }}
              aria-label={t("adminPaymentsDismiss")}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      {activeTab === "services" ? (
        <ReceptionistServiceHub />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
          {/* Left Panel: Search / Room Selection */}
          <div className="lg:col-span-6 space-y-6">
            {activeTab !== "walkin" ? (
              <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-4">
                <h3 className="text-lg font-bold flex items-center justify-between text-neutral-900 dark:text-white gap-2">
                  <span>
                    {t("checkinStepSearchSelect", {
                      target:
                        activeTab === "checkout"
                          ? t("checkinCheckedInRoom")
                          : t("checkinReservation"),
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSearchQuery(searchKeyword)}
                    className="text-xs text-primary-6000 hover:text-primary-700 flex items-center gap-1 font-semibold shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        isSearching ? "animate-spin" : ""
                      }`}
                    />
                    <span>{t("receptionistRefresh")}</span>
                  </button>
                </h3>

                {/* Status Filter Pills on Check-In Tab */}
                {activeTab === "checkin" && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          value: "CONFIRMED,PENDING",
                          label: t("checkinFilterAllArriving"),
                        },
                        {
                          value: "CONFIRMED",
                          label: t("bookingsStatusConfirmed"),
                        },
                        {
                          value: "PENDING",
                          label: t("bookingsStatusPending"),
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCheckInStatusFilter(opt.value)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          checkInStatusFilter === opt.value
                            ? "bg-primary-6000 text-white shadow-sm"
                            : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSearchSubmit} className="flex gap-2.5">
                  <div className="relative flex-grow">
                    <Input
                      placeholder={t("checkinSearchPlaceholder")}
                      value={searchKeyword}
                      onChange={(e) => setSearchKeyword(e.target.value)}
                      className="w-full pl-10 h-11 rounded-2xl"
                    />
                    <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  </div>
                  <ButtonPrimary
                    type="submit"
                    disabled={isSearching}
                    className="px-4 sm:px-5 h-11 rounded-2xl text-sm font-bold shrink-0"
                  >
                    {t("bookingsSearch")}
                  </ButtonPrimary>
                </form>

                <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
                  {isSearching && (
                    <div className="py-12 text-center text-neutral-500 text-sm">
                      {t("checkinSearching")}
                    </div>
                  )}

                  {!isSearching && searchResults.length === 0 && (
                    <div className="py-12 text-center text-neutral-400 text-sm border border-dashed border-neutral-200 dark:border-neutral-800 rounded-2xl">
                      {t("checkinNoMatchingReservations", {
                        type:
                          activeTab === "checkout"
                            ? t("bookingsStatusCheckedIn")
                            : t("checkinArriving"),
                      })}
                    </div>
                  )}

                  {!isSearching &&
                    searchResults.map((item) => {
                      const isSelected = booking?.id === item.id;
                      const isInvalid =
                        activeTab === "checkin"
                          ? item.status !== "CONFIRMED" &&
                            item.status !== "PENDING"
                          : item.status !== "CHECKED_IN";
                      const isEarly =
                        activeTab === "checkin" &&
                        String(item.check_in_date || "").slice(0, 10) > todayStr;

                      return (
                        <div
                          key={item.id}
                          onClick={() => handleSelectBooking(item)}
                          className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            isSelected
                              ? "border-primary-6000 bg-primary-50/60 dark:bg-primary-950/30 ring-2 ring-primary-500/20 shadow-sm"
                              : isInvalid
                              ? "border-neutral-200 dark:border-neutral-800 opacity-50 bg-neutral-50 dark:bg-neutral-800/40"
                              : "border-neutral-200 dark:border-neutral-700 hover:border-primary-400 dark:hover:border-primary-600 bg-white dark:bg-neutral-800/80"
                          }`}
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-extrabold text-sm text-neutral-900 dark:text-white">
                                {t("bookingsRoomNumber", {
                                  number: item.room?.room_number,
                                })}{" "}
                                ({item.room?.room_type?.name})
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getStatusBadge(
                                  item.status
                                )}`}
                              >
                                {getBookingStatusLabel(item.status)}
                              </span>
                              {isEarly && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                                  {t("checkinEarlyArrivalBadge")}
                                </span>
                              )}
                            </div>

                            <div className="text-xs text-neutral-700 dark:text-neutral-300 flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="flex items-center gap-1 font-semibold truncate">
                                <User className="w-3.5 h-3.5 text-neutral-400 flex-shrink-0" />
                                {item.guest?.full_name ||
                                  item.user?.full_name ||
                                  t("checkinUnknownGuest")}
                              </span>
                              {(item.guest?.phone || item.user?.phone) && (
                                <span className="flex items-center gap-1 text-neutral-500 font-mono">
                                  <Phone className="w-3 h-3 text-neutral-400 flex-shrink-0" />
                                  {item.guest?.phone || item.user?.phone}
                                </span>
                              )}
                            </div>

                            <div className="text-[11px] text-neutral-400 flex flex-wrap items-center gap-1.5">
                              <Calendar className="w-3 h-3 text-neutral-400 flex-shrink-0" />
                              <span>
                                {item.check_in_date} → {item.check_out_date}
                              </span>
                              <span className="font-bold text-neutral-700 dark:text-neutral-300 ml-1">
                                {formatMoney(item.total_amount)}
                              </span>
                            </div>
                          </div>

                          <div className="flex-shrink-0 self-end sm:self-center">
                            {isSelected ? (
                              <span className="px-3 py-1 rounded-xl bg-primary-6000 text-white text-xs font-bold shadow-sm">
                                {t("checkinSelected")}
                              </span>
                            ) : (
                              <span
                                className={`px-3 py-1 rounded-xl text-xs font-bold ${
                                  isInvalid
                                    ? "bg-neutral-200 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-500"
                                    : "bg-neutral-100 hover:bg-neutral-200 text-neutral-800 dark:bg-neutral-700 dark:text-neutral-200"
                                }`}
                              >
                                {isInvalid
                                  ? t("checkinWrongStatus")
                                  : t("checkinSelect")}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ) : (
              /* Walk-In Room Selection */
              <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-sm space-y-5">
                <h3 className="text-lg font-bold flex items-center justify-between text-neutral-900 dark:text-white gap-2">
                  <span>{t("checkinStepPickDatesRoom")}</span>
                  <button
                    type="button"
                    onClick={fetchAvailableRoomsForWalkIn}
                    className="text-xs text-green-600 hover:text-green-700 flex items-center gap-1 font-semibold shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />{" "}
                    {t("checkinRefreshRooms")}
                  </button>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-neutral-50 dark:bg-neutral-800/50 p-4 rounded-2xl border border-neutral-200 dark:border-neutral-700">
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 uppercase mb-1">
                      {t("bookingsCheckIn")}
                    </label>
                    <Input
                      type="date"
                      value={walkInDates.check_in}
                      disabled={walkInShowQR}
                      onChange={(e) => {
                        setSelectedRoom(null);
                        setWalkInDates({
                          ...walkInDates,
                          check_in: e.target.value,
                        });
                      }}
                      className="h-10 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-500 uppercase mb-1">
                      {t("receptionistCheckOut")}
                    </label>
                    <Input
                      type="date"
                      value={walkInDates.check_out}
                      disabled={walkInShowQR}
                      onChange={(e) => {
                        setSelectedRoom(null);
                        setWalkInDates({
                          ...walkInDates,
                          check_out: e.target.value,
                        });
                      }}
                      className="h-10 text-sm"
                    />
                  </div>
                </div>

                {isWalkInDateInvalid && (
                  <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>{t("checkinWalkInInvalidDateRange")}</span>
                  </div>
                )}

                {!isWalkInDateInvalid && isWalkInFutureDate && (
                  <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      {t("checkinWalkInFutureDateBlocked", {
                        date: walkInDates.check_in,
                      })}
                    </span>
                  </div>
                )}

                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {availableRooms.length === 0 ? (
                    <div className="py-10 text-center text-neutral-400 text-sm border border-dashed border-neutral-200 dark:border-neutral-800 rounded-2xl">
                      {t("checkinNoVacantRooms")}
                    </div>
                  ) : (
                    availableRooms.map((room) => {
                      const isSelected = selectedRoom?.id === room.id;
                      const roomPriceVnd = normalizeUnitPriceToVnd(
                        room.room_type?.base_price ||
                          (room.room_type as any)?.base_price_per_night ||
                          0
                      );
                      return (
                        <div
                          key={room.id}
                          onClick={() => {
                            if (!walkInShowQR) setSelectedRoom(room);
                          }}
                          className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-4 ${
                            walkInShowQR
                              ? "opacity-60 cursor-not-allowed"
                              : "cursor-pointer"
                          } ${
                            isSelected
                              ? "border-green-600 bg-green-50/60 dark:bg-green-950/30 ring-2 ring-green-500/20 shadow-sm"
                              : "border-neutral-200 dark:border-neutral-700 hover:border-green-500 bg-white dark:bg-neutral-800/80"
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-base text-neutral-900 dark:text-white">
                                {t("bookingsRoomNumber", {
                                  number: room.room_number,
                                })}
                              </span>
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300">
                                {t("checkinVacant")}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 mt-0.5">
                              {room.room_type?.name} •{" "}
                              {t("adminRoomsFloorValue", { floor: room.floor })}
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-sm font-extrabold text-neutral-900 dark:text-white">
                              {formatCurrencyPrice(roomPriceVnd, "VND")}
                            </div>
                            <div className="text-[10px] text-neutral-400">
                              {t("listingPerNight")}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Summary + Form / Settlement */}
          <div className="lg:col-span-6 space-y-6">
            {/* Summary Card */}
            {activeTab !== "walkin" && booking ? (
              <div className="p-5 sm:p-8 rounded-3xl bg-gradient-to-br from-neutral-900 via-neutral-800 to-neutral-900 text-white shadow-xl border border-neutral-700 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-52 h-52 bg-primary-6000/15 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none" />

                <div className="flex items-start justify-between pb-5 border-b border-neutral-700/80 mb-5 gap-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-primary-400">
                      {activeTab === "checkout"
                        ? t("checkinDepartureRecord")
                        : t("checkinVerificationCard")}
                    </span>
                    <h4 className="text-2xl sm:text-3xl font-extrabold mt-1">
                      {t("bookingsRoomNumber", {
                        number: booking.room?.room_number,
                      })}
                    </h4>
                    <p className="text-sm text-neutral-300 font-medium">
                      {booking.room?.room_type?.name}
                    </p>
                  </div>
                  <span
                    className={`px-3 py-1 rounded-xl text-xs font-bold shrink-0 ${getStatusBadge(
                      booking.status
                    )}`}
                  >
                    {getBookingStatusLabel(booking.status)}
                  </span>
                </div>

                {activeTab === "checkin" && isBookingEarlyCheckIn && (
                  <div className="mb-5 p-3.5 rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                    <span>
                      {t("checkinEarlyCheckInBlocked", {
                        date: String(booking.check_in_date).slice(0, 10),
                      })}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3 sm:gap-4 text-sm mb-5">
                  <div className="bg-neutral-800/60 p-3.5 rounded-2xl border border-neutral-700/60">
                    <span className="text-xs text-neutral-400 block mb-0.5">
                      {t("receptionistCheckInDate")}
                    </span>
                    <span className="font-bold text-white">
                      {booking.check_in_date}
                    </span>
                  </div>
                  <div className="bg-neutral-800/60 p-3.5 rounded-2xl border border-neutral-700/60">
                    <span className="text-xs text-neutral-400 block mb-0.5">
                      {t("receptionistCheckOutDate")}
                    </span>
                    <span className="font-bold text-white">
                      {booking.check_out_date}
                    </span>
                  </div>
                </div>

                <div className="space-y-2.5 text-sm bg-neutral-800/40 p-4 rounded-2xl border border-neutral-700/40">
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">
                      {t("checkinTotalNights")}:
                    </span>
                    <span className="font-bold">
                      {t("bookingDetailNights", {
                        count: calculateNights(
                          booking.check_in_date,
                          booking.check_out_date
                        ),
                      })}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">
                      {t("checkinPrimaryGuest")}:
                    </span>
                    <span className="font-bold text-primary-300 text-right">
                      {booking.guest?.full_name ||
                        booking.user?.full_name ||
                        t("bookingsGuest")}
                    </span>
                  </div>

                  {activeTab === "checkout" ? (
                    loadingCheckout ? (
                      <div className="text-xs text-neutral-400 animate-pulse text-center py-2">
                        {t("checkinCalculatingBilling")}
                      </div>
                    ) : checkoutDetails ? (
                      <>
                        <div className="flex justify-between pt-2 border-t border-neutral-700/40 gap-2">
                          <span className="text-neutral-400">
                            {t("bookingDetailRoomCharge")}:
                          </span>
                          <span className="font-bold">
                            {formatMoney(checkoutDetails.room_charges)}
                          </span>
                        </div>
                        {checkoutDetails.service_charges > 0 && (
                          <div className="flex justify-between gap-2">
                            <span className="text-amber-400 font-semibold">
                              {t("checkinFoodServiceOrders")}:
                            </span>
                            <span className="font-bold text-amber-300">
                              {formatMoney(
                                checkoutDetails.service_charges_detail
                                  .total_service
                              )}
                            </span>
                          </div>
                        )}
                        {checkoutDetails.service_charges_detail?.orders
                          ?.length > 0 && (
                          <div className="pl-3 space-y-1 text-xs border-l border-amber-500/30 my-1">
                            {checkoutDetails.service_charges_detail.orders.map(
                              (ord: any) => {
                                let itemPrice = Number(ord.total_amount || 0);
                                let displayName = t("checkinServiceOrder");
                                try {
                                  if (
                                    ord.notes &&
                                    ord.notes.trim().startsWith("{")
                                  ) {
                                    const notesObj = JSON.parse(ord.notes);
                                    if (notesObj.is_car_rental) {
                                      const pick = notesObj.pickup_date
                                        ? notesObj.pickup_date.split("T")[0]
                                        : "";
                                      const drop = notesObj.dropoff_date
                                        ? notesObj.dropoff_date.split("T")[0]
                                        : "";
                                      displayName = t("checkinCarRentalLine", {
                                        type: notesObj.car_type,
                                        pick,
                                        drop,
                                      });
                                      itemPrice =
                                        normalizeUnitPriceToVnd(itemPrice);
                                    } else {
                                      displayName =
                                        notesObj.notes ||
                                        t("checkinServiceOrder");
                                    }
                                  } else {
                                    displayName =
                                      ord.notes
                                        ?.replace(/\[[^\]]+\]/g, "")
                                        .trim() || t("checkinServiceOrder");
                                  }
                                } catch {
                                  displayName =
                                    ord.notes
                                      ?.replace(/\[[^\]]+\]/g, "")
                                      .trim() || t("checkinServiceOrder");
                                }
                                return (
                                  <div
                                    key={ord.id}
                                    className="flex justify-between text-neutral-400 gap-2"
                                  >
                                    <span>• {displayName}:</span>
                                    <span className="shrink-0">
                                      {formatMoney(itemPrice)}
                                    </span>
                                  </div>
                                );
                              }
                            )}
                          </div>
                        )}
                        {checkoutDetails.experience_charges?.total_experiences >
                          0 && (
                          <div className="flex justify-between gap-2">
                            <span className="text-emerald-400 font-semibold">
                              {t("bookingDetailExperiences", {
                                defaultValue: "Experiences",
                              })}
                              :
                            </span>
                            <span className="font-bold text-emerald-300">
                              {formatMoney(
                                checkoutDetails.experience_charges
                                  .total_experiences
                              )}
                            </span>
                          </div>
                        )}
                        {checkoutDetails.incident_charges?.total_fine > 0 && (
                          <div className="flex justify-between gap-2">
                            <span className="text-red-400 font-semibold">
                              {t("checkinIncidentFines")}:
                            </span>
                            <span className="font-bold text-red-300">
                              {formatMoney(
                                checkoutDetails.incident_charges.total_fine
                              )}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between pt-2 border-t border-neutral-700/40 gap-2">
                          <span className="text-neutral-400">
                            {t("checkinSubtotalAllCharges")}:
                          </span>
                          <span className="font-bold">
                            {formatMoney(checkoutDetails.subtotal)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-neutral-400">
                            {t("checkinVat", {
                              rate: Math.round(
                                (checkoutDetails.vat_rate ?? ROOM_VAT_RATE) *
                                  100
                              ),
                            })}
                            :
                          </span>
                          <span className="font-bold">
                            {formatMoney(checkoutDetails.vat_amount)}
                          </span>
                        </div>
                        <div className="flex justify-between font-semibold gap-2">
                          <span className="text-neutral-400">
                            {t("checkinTotalInvoice")}:
                          </span>
                          <span className="font-bold">
                            {formatMoney(
                              checkoutDetails.subtotal +
                                checkoutDetails.vat_amount
                            )}
                          </span>
                        </div>
                        <div className="flex justify-between pt-2 border-t border-neutral-700/40 gap-2">
                          <span className="text-neutral-400">
                            {t("checkinDepositPaid")}:
                          </span>
                          <span className="font-bold text-green-400">
                            -{formatMoney(checkoutDetails.deposit_paid)}
                          </span>
                        </div>

                        <div className="flex justify-between items-start pt-2 border-t border-neutral-700/60 text-base font-extrabold gap-2">
                          <span
                            className={
                              checkoutIsRefund || checkoutIsSettled
                                ? "text-emerald-400"
                                : "text-primary-300"
                            }
                          >
                            {checkoutIsRefund
                              ? t("checkinRefundDueToGuest")
                              : t("checkinAmountDue")}
                            :
                          </span>
                          {renderAmountWithVndHint(
                            checkoutIsRefund
                              ? Math.abs(checkoutBalanceDue)
                              : checkoutBalanceDue,
                            checkoutIsRefund || checkoutIsSettled
                              ? "text-emerald-300"
                              : "text-white"
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between pt-2 border-t border-neutral-700/40 gap-2">
                        <span className="text-neutral-400">
                          {t("checkinTotalRoomCharge")}:
                        </span>
                        <span className="font-extrabold text-white text-base">
                          {formatMoney(booking.total_amount)}
                        </span>
                      </div>
                    )
                  ) : (
                    <div className="flex justify-between pt-2 border-t border-neutral-700/40 gap-2">
                      <span className="text-neutral-400">
                        {t("checkinTotalRoomCharge")}:
                      </span>
                      <span className="font-extrabold text-white text-base">
                        {formatMoney(booking.total_amount)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : activeTab === "walkin" && selectedRoom ? (
              <div className="p-5 sm:p-8 rounded-3xl bg-gradient-to-br from-green-950 via-neutral-900 to-neutral-900 text-white shadow-xl border border-green-800/60 relative overflow-hidden">
                <div className="flex items-start justify-between pb-5 border-b border-neutral-700/80 mb-5 gap-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-green-400">
                      {t("checkinWalkInCard")}
                    </span>
                    <h4 className="text-2xl sm:text-3xl font-extrabold mt-1">
                      {t("bookingsRoomNumber", {
                        number: selectedRoom.room_number,
                      })}
                    </h4>
                    <p className="text-sm text-neutral-300 font-medium">
                      {selectedRoom.room_type?.name}
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-xl text-xs font-bold bg-green-100 text-green-900 shrink-0">
                    {t("checkinVacant")}
                  </span>
                </div>
                <div className="space-y-2 text-sm bg-neutral-800/60 p-4 rounded-2xl border border-neutral-700/50">
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">
                      {t("checkinStayDuration")}:
                    </span>
                    <span className="font-bold">
                      {walkInDates.check_in} → {walkInDates.check_out}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">
                      {t("checkinRatePerNight")}:
                    </span>
                    <span className="font-bold">
                      {formatCurrencyPrice(walkInBasePriceVnd, "VND")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">
                      {t("bookingDetailRoomCharge")}:
                    </span>
                    <span className="font-bold">
                      {formatCurrencyPrice(walkInTotals.roomCharges, "VND")}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-neutral-400">
                      {t("checkinVat", {
                        rate: Math.round(ROOM_VAT_RATE * 100),
                      })}
                      :
                    </span>
                    <span className="font-bold">
                      {formatCurrencyPrice(walkInTotals.vatAmount, "VND")}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-neutral-700/60 gap-2">
                    <span className="text-neutral-300 font-bold">
                      {t("checkinTotalWithVat")}:
                    </span>
                    {renderAmountWithVndHint(
                      walkInTotals.totalWithVat,
                      "font-extrabold text-white"
                    )}
                  </div>
                  <div className="flex justify-between items-start pt-2 border-t border-neutral-700/60 gap-2">
                    <span className="text-green-400 font-bold">
                      {t("checkinWalkInAmountDueNow")}:
                    </span>
                    {renderAmountWithVndHint(
                      walkInTotals.amountDueNow,
                      "font-extrabold text-green-300 text-base"
                    )}
                  </div>
                  {walkInTotals.remainingAtCheckout > 0 && (
                    <div className="flex justify-between text-xs text-neutral-300 gap-2">
                      <span>{t("checkinWalkInRemainingCheckout")}:</span>
                      <span>
                        {formatCurrencyPrice(
                          walkInTotals.remainingAtCheckout,
                          "VND"
                        )}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="p-10 rounded-3xl bg-neutral-50 dark:bg-neutral-900/50 border border-dashed border-neutral-300 dark:border-neutral-800 text-center text-neutral-500">
                <Home className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-3" />
                <p className="font-bold text-base text-neutral-700 dark:text-neutral-300">
                  {t("checkinNothingSelected")}
                </p>
                <p className="text-xs mt-1">{t("checkinSelectStepOneHelp")}</p>
              </div>
            )}

            {/* Action Console */}
            <div
              className={`p-5 sm:p-8 rounded-3xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-sm transition-opacity ${
                (!booking && activeTab !== "walkin") ||
                (!selectedRoom && activeTab === "walkin")
                  ? "opacity-50 pointer-events-none"
                  : ""
              }`}
            >
              {activeTab === "checkout" ? (
                /* CHECK-OUT & BILLING PANEL */
                <div className="space-y-6">
                  <h3 className="text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-amber-600" />
                    <span>{t("checkinStepSettlement")}</span>
                  </h3>

                  {checkoutIsRefund ? (
                    <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-900 dark:text-emerald-200 space-y-1">
                      <p className="font-bold">
                        {t("checkinRefundDueToGuest")}:{" "}
                        {formatExactVnd(Math.abs(checkoutBalanceDue))}
                      </p>
                      <p className="text-xs opacity-90">
                        {t("checkinRefundNotice")}
                      </p>
                    </div>
                  ) : checkoutIsSettled ? (
                    <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-900 dark:text-emerald-200 space-y-1">
                      <p className="font-bold">{t("checkinFullySettledTitle")}</p>
                      <p className="text-xs opacity-90">
                        {t("checkinFullySettledDesc")}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-2">
                          {t("bookingDetailChoosePaymentMethod")}
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          {(["CASH", "BANK_TRANSFER"] as const).map((method) => (
                            <button
                              key={method}
                              type="button"
                              onClick={() => {
                                setPaymentMethod(method);
                                resetCheckoutQRState();
                              }}
                              className={`py-3 px-3 rounded-2xl border text-xs font-bold transition-all flex flex-col items-center justify-center gap-1 ${
                                paymentMethod === method
                                  ? "border-amber-600 bg-amber-50/60 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 ring-2 ring-amber-500/20"
                                  : "border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                              }`}
                            >
                              <span>
                                {method === "CASH"
                                  ? `💵 ${t("bookingDetailPaymentCash")}`
                                  : `🏦 ${t("bookingDetailPaymentTransfer")}`}
                              </span>
                            </button>
                          ))}
                        </div>

                        {paymentMethod === "BANK_TRANSFER" &&
                          booking &&
                          showQR && (
                            <div className="mt-5 p-5 bg-white dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 flex flex-col items-center space-y-3">
                              <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                                {checkoutQrPaid ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                ) : (
                                  <Loader2 className="w-4 h-4 text-primary-500 animate-spin" />
                                )}
                                {checkoutQrPaid
                                  ? t("checkinQrPaidDetected")
                                  : t("checkinScanVietQR")}
                              </span>
                              <div className="p-3 bg-white rounded-xl shadow-sm border border-neutral-200">
                                <img
                                  src={
                                    payosQRUrl && payosQRUrl.startsWith("http")
                                      ? payosQRUrl
                                      : `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
                                          payosRawQR || payosQRUrl || ""
                                        )}`
                                  }
                                  onError={(e) => {
                                    const imgEl = e.currentTarget;
                                    if (payosRawQR && !imgEl.dataset.fallback) {
                                      imgEl.dataset.fallback = "1";
                                      imgEl.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
                                        payosRawQR
                                      )}`;
                                    }
                                  }}
                                  alt={t("checkinVietQRAlt")}
                                  className="w-48 h-48 object-contain"
                                />
                              </div>
                              <p className="text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200">
                                {formatExactVnd(checkoutBalanceDue)}
                              </p>
                              <p className="text-xs text-neutral-500 text-center px-4 leading-relaxed">
                                {t("checkinQrPollingHint")}
                              </p>
                            </div>
                          )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold uppercase tracking-wider text-neutral-500 mb-1.5">
                          {t("checkinTransactionReference")}
                        </label>
                        <Input
                          value={transactionRef}
                          onChange={(e) => setTransactionRef(e.target.value)}
                          placeholder={t("checkinTransactionPlaceholder")}
                          readOnly={paymentMethod === "BANK_TRANSFER" && showQR}
                          className="h-11 font-mono text-sm"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    <ButtonPrimary
                      className="w-full h-12 text-base font-bold bg-amber-600 hover:bg-amber-700 shadow-lg shadow-amber-600/25"
                      onClick={handleCheckoutButtonClick}
                      loading={actionLoading}
                      disabled={actionLoading || !booking || loadingCheckout}
                    >
                      {checkoutBalanceDue > 0 &&
                      paymentMethod === "BANK_TRANSFER" &&
                      !showQR
                        ? t("checkinCreatePaymentQR")
                        : t("checkinConfirmCheckout")}
                    </ButtonPrimary>
                  </div>
                </div>
              ) : (
                /* CHECK-IN & WALK-IN FORM PANEL */
                <div className="space-y-6">
                  <h3 className="text-xl font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                    <FileText className="w-5 h-5 text-primary-6000" />
                    <span>{t("checkinStepGuestIdentity")}</span>
                  </h3>

                  <div className="space-y-4">
                    <label className="block">
                      <span className="text-neutral-800 dark:text-neutral-200 text-xs font-bold uppercase tracking-wider">
                        {t("accountPageName")}
                      </span>
                      <Input
                        value={guestForm.full_name}
                        disabled={walkInShowQR}
                        onChange={(e) =>
                          setGuestForm({
                            ...guestForm,
                            full_name: e.target.value,
                          })
                        }
                        className="mt-1.5 h-11 font-semibold"
                        placeholder={t("checkinGuestNamePlaceholder")}
                        required
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-neutral-800 dark:text-neutral-200 text-xs font-bold uppercase tracking-wider">
                          {t("checkinIdType")}
                        </span>
                        <select
                          value={guestForm.id_card_type}
                          disabled={walkInShowQR}
                          onChange={(e) => {
                            const nextType = e.target.value as IdCardType;
                            setGuestForm({
                              ...guestForm,
                              id_card_type: nextType,
                              id_card_number: sanitizeIdDocumentInput(
                                nextType,
                                guestForm.id_card_number
                              ),
                            });
                          }}
                          className="block w-full text-sm rounded-2xl border-neutral-200 focus:border-primary-300 bg-white dark:border-neutral-700 dark:bg-neutral-900 mt-1.5 h-11 font-medium px-3"
                        >
                          <option value="CCCD">
                            {t("checkinNationalId")}
                          </option>
                          <option value="PASSPORT">
                            {t("checkinPassport")}
                          </option>
                          <option value="DRIVERS_LICENSE">
                            {t("checkinDriversLicense")}
                          </option>
                        </select>
                      </label>

                      <label className="block">
                        <span className="text-neutral-800 dark:text-neutral-200 text-xs font-bold uppercase tracking-wider">
                          {t("checkinIdCardNumber")}
                        </span>
                        <Input
                          value={guestForm.id_card_number}
                          disabled={walkInShowQR}
                          onChange={(e) => {
                            const sanitized = sanitizeIdDocumentInput(
                              guestForm.id_card_type,
                              e.target.value
                            );
                            setGuestForm({
                              ...guestForm,
                              id_card_number: sanitized,
                            });
                          }}
                          className="mt-1.5 h-11 font-mono"
                          placeholder={t("checkinIdPassportPlaceholder")}
                          required
                        />
                        <span className="text-[11px] text-neutral-400 mt-1 block">
                          {getIdHint(guestForm.id_card_type)}
                        </span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-neutral-800 dark:text-neutral-200 text-xs font-bold uppercase tracking-wider">
                          {t("adminPaymentsDetailPhone")}
                        </span>
                        <Input
                          type="tel"
                          value={guestForm.phone}
                          disabled={walkInShowQR}
                          onChange={(e) =>
                            setGuestForm({ ...guestForm, phone: e.target.value })
                          }
                          className="mt-1.5 h-11 font-mono"
                          placeholder="0901234567"
                        />
                      </label>
                      <label className="block">
                        <span className="text-neutral-800 dark:text-neutral-200 text-xs font-bold uppercase tracking-wider">
                          {t("adminPaymentsDetailEmail")}
                        </span>
                        <Input
                          type="email"
                          value={guestForm.email}
                          disabled={walkInShowQR}
                          onChange={(e) =>
                            setGuestForm({ ...guestForm, email: e.target.value })
                          }
                          className="mt-1.5 h-11"
                          placeholder="guest@example.com"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-neutral-800 dark:text-neutral-200 text-xs font-bold uppercase tracking-wider">
                          {t("bookingDetailNationality")}
                        </span>
                        <Input
                          value={guestForm.nationality}
                          disabled={walkInShowQR}
                          onChange={(e) =>
                            setGuestForm({
                              ...guestForm,
                              nationality: e.target.value,
                            })
                          }
                          className="mt-1.5 h-11 font-medium"
                        />
                      </label>
                      <label className="block">
                        <span className="text-neutral-800 dark:text-neutral-200 text-xs font-bold uppercase tracking-wider">
                          {t("accountPageAddress")}
                        </span>
                        <Input
                          value={guestForm.address}
                          disabled={walkInShowQR}
                          onChange={(e) =>
                            setGuestForm({
                              ...guestForm,
                              address: e.target.value,
                            })
                          }
                          className="mt-1.5 h-11 font-medium"
                          placeholder={t("checkinOptionalAddress")}
                        />
                      </label>
                    </div>

                    {/* Walk-In Payment Options */}
                    {activeTab === "walkin" && (
                      <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                            {t("checkinWalkInPaymentMode")}
                          </span>
                          <span className="text-xs font-semibold text-green-700 dark:text-green-400">
                            {t("checkinWalkInAmountDueNow")}:{" "}
                            {formatExactVnd(walkInTotals.amountDueNow)}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {(
                            [
                              {
                                value: "FULL",
                                label: t("checkinWalkInModeFull"),
                              },
                              {
                                value: "DEPOSIT",
                                label: t("checkinWalkInModeDeposit"),
                              },
                              {
                                value: "PAY_LATER",
                                label: t("checkinWalkInModePayLater"),
                              },
                            ] as const
                          ).map((mode) => (
                            <button
                              key={mode.value}
                              type="button"
                              disabled={walkInShowQR}
                              onClick={() => {
                                setWalkInPaymentMode(mode.value);
                                if (
                                  mode.value === "DEPOSIT" &&
                                  !walkInDepositInput
                                ) {
                                  setWalkInDepositInput(
                                    String(walkInTotals.suggestedDeposit)
                                  );
                                }
                              }}
                              className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all disabled:opacity-60 ${
                                walkInPaymentMode === mode.value
                                  ? mode.value === "PAY_LATER"
                                    ? "border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                                    : "border-green-600 bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-200"
                                  : "border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                              }`}
                            >
                              {mode.label}
                            </button>
                          ))}
                        </div>

                        {walkInPaymentMode === "DEPOSIT" && (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-semibold text-neutral-600 dark:text-neutral-300">
                                {t("checkinWalkInDepositAmountVnd")}
                              </span>
                              <button
                                type="button"
                                disabled={walkInShowQR}
                                onClick={() =>
                                  setWalkInDepositInput(
                                    String(walkInTotals.suggestedDeposit)
                                  )
                                }
                                className="text-primary-6000 hover:underline font-bold"
                              >
                                {t("checkinWalkInUse10Percent", {
                                  amount: formatExactVnd(
                                    walkInTotals.suggestedDeposit
                                  ),
                                })}
                              </button>
                            </div>
                            <Input
                              type="number"
                              min={0}
                              max={walkInTotals.totalWithVat}
                              disabled={walkInShowQR}
                              value={walkInDepositInput}
                              onChange={(e) =>
                                setWalkInDepositInput(e.target.value)
                              }
                              className="h-10 font-mono text-sm"
                              placeholder={String(walkInTotals.suggestedDeposit)}
                            />
                          </div>
                        )}

                        {walkInPaymentMode === "PAY_LATER" ? (
                          <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                            <span>{t("checkinWalkInPayLaterWarning")}</span>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-3">
                              {(["CASH", "BANK_TRANSFER"] as const).map(
                                (method) => (
                                  <button
                                    key={method}
                                    type="button"
                                    disabled={walkInShowQR}
                                    onClick={() =>
                                      setWalkInPaymentMethod(method)
                                    }
                                    className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all disabled:opacity-60 ${
                                      walkInPaymentMethod === method
                                        ? "border-green-600 bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-200"
                                        : "border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                                    }`}
                                  >
                                    {method === "CASH"
                                      ? `💵 ${t("bookingDetailPaymentCash")}`
                                      : `🏦 ${t("bookingDetailPaymentTransfer")}`}
                                  </button>
                                )
                              )}
                            </div>

                            {walkInPaymentMethod === "CASH" && (
                              <Input
                                value={walkInTxRef}
                                onChange={(e) => setWalkInTxRef(e.target.value)}
                                placeholder={t("checkinTransactionPlaceholder")}
                                className="h-10 font-mono text-sm"
                              />
                            )}

                            {walkInPaymentMethod === "BANK_TRANSFER" &&
                              walkInShowQR && (
                                <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-700 flex flex-col items-center space-y-3">
                                  <span className="text-sm font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-2">
                                    {walkInQrPaid ? (
                                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                    ) : (
                                      <Loader2 className="w-4 h-4 text-green-600 animate-spin" />
                                    )}
                                    {walkInQrPaid
                                      ? t("checkinQrPaidDetected")
                                      : t("checkinScanVietQR")}
                                  </span>
                                  <div className="p-3 bg-white rounded-xl shadow-sm border border-neutral-200">
                                    <img
                                      src={
                                        walkInQRUrl &&
                                        walkInQRUrl.startsWith("http")
                                          ? walkInQRUrl
                                          : `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
                                              walkInRawQR || walkInQRUrl || ""
                                            )}`
                                      }
                                      alt={t("checkinVietQRAlt")}
                                      className="w-44 h-44 object-contain"
                                    />
                                  </div>
                                  <p className="text-xs font-mono font-bold text-neutral-800 dark:text-neutral-200">
                                    {formatExactVnd(walkInTotals.amountDueNow)}
                                  </p>
                                  <p className="text-xs text-neutral-500 text-center leading-relaxed">
                                    {t("checkinQrPollingHint")}
                                  </p>
                                  <button
                                    type="button"
                                    disabled={actionLoading || walkInQrPaid}
                                    onClick={handleCancelWalkInQR}
                                    className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
                                  >
                                    {t("checkinWalkInCancelQr")}
                                  </button>
                                </div>
                              )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-800">
                    {activeTab === "walkin" ? (
                      <ButtonPrimary
                        className="w-full h-12 text-base font-bold bg-green-600 hover:bg-green-700 shadow-lg shadow-green-600/25"
                        onClick={handleWalkInButtonClick}
                        loading={actionLoading}
                        disabled={
                          actionLoading ||
                          !selectedRoom ||
                          isWalkInDateInvalid ||
                          isWalkInFutureDate
                        }
                      >
                        {walkInPaymentMode !== "PAY_LATER" &&
                        walkInPaymentMethod === "BANK_TRANSFER" &&
                        !walkInShowQR
                          ? t("checkinCreatePaymentQR")
                          : t("checkinCreateWalkInNow")}
                      </ButtonPrimary>
                    ) : (
                      <ButtonPrimary
                        className="w-full h-12 text-base font-bold shadow-lg shadow-primary-6000/25"
                        onClick={openCheckInConfirm}
                        loading={actionLoading}
                        disabled={
                          actionLoading || !booking || isBookingEarlyCheckIn
                        }
                      >
                        {t("checkinConfirmAssignRoom")}
                      </ButtonPrimary>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmProps && (
        <CheckInConfirmModal
          isOpen={Boolean(confirmKind)}
          kind={confirmKind}
          title={confirmProps.title}
          description={confirmProps.description}
          rows={confirmProps.rows}
          confirmLabel={confirmProps.confirmLabel}
          isSubmitting={actionLoading}
          onClose={() => setConfirmKind(null)}
          onConfirm={confirmProps.onConfirm}
        />
      )}
    </div>
  );
}

export default function CheckInPage() {
  const { t } = useTranslation();

  return (
    <Suspense
      fallback={
        <div className="container py-20 text-center">
          {t("checkinConsoleLoading")}
        </div>
      }
    >
      <DashboardLayout>
        <CheckInContent />
      </DashboardLayout>
    </Suspense>
  );
}
