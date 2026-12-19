"use client";

import { Dialog, Transition, Tab } from "@headlessui/react";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import React, { FC, Fragment, useState, useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase";
import Input from "@/shared/Input";
import Label from "@/components/Label";
import Textarea from "@/shared/Textarea";
import ButtonPrimary from "@/shared/ButtonPrimary";
import StartRating from "@/components/StartRating";
import NcModal from "@/shared/NcModal";
import ModalSelectDate from "@/components/ModalSelectDate";
import converSelectedDateToString from "@/utils/converSelectedDateToString";
import ModalSelectGuests from "@/components/ModalSelectGuests";
import Image from "next/image";
import visaPng from "@/images/vis.png";
import mastercardPng from "@/images/mastercard.png";
import { GuestsObject } from "../(client-components)/type";

import { useCurrency } from "@/hooks/useCurrency";
import { useAuth } from "@/lib/auth-context";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import {
  calculateExperiencePricing,
  formatDateParam,
  getStartOfToday,
  isExperienceType,
  localizeExperienceCategory,
  localizeStayCategory,
  normalizeImageUrl,
  parseDateParam,
  resolveExperienceCategory,
} from "@/lib/listing-utils";
import { DEFAULT_LANGUAGE, isAppLanguage, toFormattingLocale } from "@/lib/locale";

export interface CheckOutPagePageMainProps {
  className?: string;
}

const CheckOutPagePageMain: FC<CheckOutPagePageMainProps> = ({
  className = "",
}) => {
  const { t, i18n } = useTranslation();
  const activeLanguage = isAppLanguage(i18n.resolvedLanguage)
    ? i18n.resolvedLanguage
    : DEFAULT_LANGUAGE;
  const dateLocale = toFormattingLocale(activeLanguage);
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type"); // "service" hoặc null/room
  const bookingIdParam = searchParams.get("bookingId");
  const itemsParam = searchParams.get("items");
  const roomIdParam = searchParams.get("roomId");
  const titleParam = searchParams.get("title") || "The Lounge & Bar";
  const priceParam = searchParams.get("price") || "19";
  const imgParam =
    normalizeImageUrl(searchParams.get("img")) ||
    "https://images.pexels.com/photos/6373478/pexels-photo-6373478.jpeg?auto=compress&cs=tinysrgb&dpr=2&h=650&w=940";
  const rawCategoryParam = searchParams.get("category") || "Hotel room";
  const addressParam = searchParams.get("address") || "Tokyo, Jappan";
  const bedsParam = searchParams.get("beds") || "2";
  const isExperience = isExperienceType(typeParam, rawCategoryParam);
  const categoryParam = isExperience
    ? resolveExperienceCategory(rawCategoryParam, "Experience")
    : rawCategoryParam;
  const displayCategory = isExperience
    ? localizeExperienceCategory(rawCategoryParam, t)
    : localizeStayCategory(rawCategoryParam, t);
  const isRoomBooking =
    typeParam !== "service" &&
    typeParam !== "experience" &&
    typeParam !== "car" &&
    !isExperience &&
    !rawCategoryParam.toLowerCase().includes("car");

  const dateParam = searchParams.get("date");
  const checkInParam = searchParams.get("checkIn");
  const checkOutParam = searchParams.get("checkOut");

  const [startDate, setStartDate] = useState<Date | null>(() =>
    isExperience
      ? parseDateParam(dateParam || checkInParam) || getStartOfToday()
      : parseDateParam(checkInParam) || new Date()
  );
  // Set default checkout date to tomorrow for stays, same single date for experiences
  const [endDate, setEndDate] = useState<Date | null>(() =>
    isExperience
      ? parseDateParam(dateParam || checkInParam) || getStartOfToday()
      : parseDateParam(checkOutParam) ||
        new Date(new Date().getTime() + 24 * 60 * 60 * 1000)
  );

  const adultsParam = searchParams.get("adults");
  const childrenParam = searchParams.get("children");
  const infantsParam = searchParams.get("infants");

  const [guests, setGuests] = useState<GuestsObject>({
    guestAdults: Math.max(1, adultsParam ? Number(adultsParam) : 1),
    guestChildren: Math.max(0, childrenParam ? Number(childrenParam) : 0),
    guestInfants: Math.max(0, infantsParam ? Number(infantsParam) : 0),
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { user } = useAuth();

  const [activeStayBooking, setActiveStayBooking] = useState<any>(null);

  useEffect(() => {
    if (user && isExperience) {
      fetch("/api/bookings")
        .then((res) => res.json())
        .then((data) => {
          if (Array.isArray(data)) {
            const active = data.find(
              (b: any) =>
                b.status === "CHECKED_IN" &&
                (!b.special_requests || !b.special_requests.includes("isExperience"))
            ) || data.find(
              (b: any) =>
                b.status === "CONFIRMED" &&
                (!b.special_requests || !b.special_requests.includes("isExperience"))
            );
            if (active) {
              setActiveStayBooking(active);
            }
          }
        })
        .catch((err) => console.error("Error fetching bookings:", err));
    }
  }, [user, isExperience]);

  const parsePriceValue = (raw: string | number | null | undefined, fallback = 19) => {
    const cleaned = Number(String(raw ?? "").replace(/[^0-9.-]/g, ""));
    return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : fallback;
  };

  const experiencePricing = calculateExperiencePricing({
    adultPrice: parsePriceValue(priceParam, 19),
    adults: guests.guestAdults ?? 1,
    children: guests.guestChildren ?? 0,
    infants: guests.guestInfants ?? 0,
  });

  const specialRequestsValue = isExperience
    ? JSON.stringify({
        isExperience: true,
        title: titleParam,
        category: categoryParam,
        experienceDate: formatDateParam(startDate),
        adults: experiencePricing.adults,
        children: experiencePricing.children,
        infants: experiencePricing.infants,
        adultPrice: experiencePricing.adultPrice,
        childPrice: experiencePricing.childPrice,
        serviceFee: experiencePricing.serviceFee,
        room_stay_booking_id: activeStayBooking?.id || null,
        room_number: activeStayBooking?.room?.room_number || null,
      })
    : "";

  const router = useRouter();
  const { formatPrice, convertPrice, currency } = useCurrency();
  const [lockedRoom, setLockedRoom] = useState<any>(null);
  const [checkedInRooms, setCheckedInRooms] = useState<any[]>([]);
  const [selectedCheckedInRoom, setSelectedCheckedInRoom] = useState<string>("");
  const [timeLeft, setTimeLeft] = useState<number>(600); // 10 minutes (600s)
  const [activeTab, setActiveTab] = useState(0); // 0: paypal, 1: card, 2: payos
  const [showPayOSModal, setShowPayOSModal] = useState(false);
  const [paymentInfo, setPaymentInfo] = useState<{
    qrCode: string;
    qrImageUrl?: string;
    bin?: string;
    accountNumber?: string;
    accountName?: string;
    amount: number;
    description: string;
    checkoutUrl: string;
    bookingId: string;
    orderCode: number;
    serviceOrderId?: string;
  } | null>(null);
  const [useQrFallback, setUseQrFallback] = useState(false);
  const [pendingBookingId, setPendingBookingId] = useState<string>("");
  const [pendingServiceOrderId, setPendingServiceOrderId] = useState<string>("");

  // Poll PayOS payment status while QR modal is open (works reliably even without public webhook / Realtime RLS)
  useEffect(() => {
    if (!showPayOSModal || !paymentInfo?.orderCode) return;

    let cancelled = false;
    const pollInterval = setInterval(async () => {
      try {
        const checkRes = await fetch(`/api/payment/check/${paymentInfo.orderCode}`);
        if (!checkRes.ok) return;
        const checkData = await checkRes.json();
        if (cancelled) return;

        if (checkData.status === "PAID") {
          clearInterval(pollInterval);
          await fetch("/api/mock-payos-webhook", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              bookingId: paymentInfo.bookingId,
              serviceOrderId: paymentInfo.serviceOrderId,
              orderCode: paymentInfo.orderCode,
            }),
          }).catch(console.error);

          setShowPayOSModal(false);
          if (typeParam === "service") {
            router.push(
              `/pay-done?bookingId=${paymentInfo.bookingId}&serviceOrderId=${paymentInfo.serviceOrderId}&type=service&title=${encodeURIComponent(titleParam)}&img=${encodeURIComponent(imgParam)}&category=${encodeURIComponent(categoryParam)}&address=${encodeURIComponent(addressParam)}`
            );
          } else {
            router.push(
              `/pay-done?bookingId=${paymentInfo.bookingId}&title=${encodeURIComponent(titleParam)}&img=${encodeURIComponent(imgParam)}&category=${encodeURIComponent(categoryParam)}&address=${encodeURIComponent(addressParam)}`
            );
          }
        }
      } catch (err) {
        console.error("Polling PayOS payment status failed:", err);
      }
    }, 4000);

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
    };
  }, [showPayOSModal, paymentInfo, router, typeParam, titleParam, imgParam, categoryParam, addressParam]);

  // Subscribe to real-time status updates on Supabase
  useEffect(() => {
    if (!showPayOSModal || !paymentInfo?.bookingId) return;

    const supabase = supabaseBrowser;
    const isService = typeParam === "service";
    const channel = supabase
      .channel(`payment-status-${paymentInfo.bookingId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: isService ? "service_orders" : "payments",
          filter: `booking_id=eq.${paymentInfo.bookingId}`,
        },
        (payload) => {
          console.log("Real-time status update:", payload);
          const newRecord = payload.new as any;
          if (isService) {
            if (newRecord.status === "IN_PROGRESS" || newRecord.status === "COMPLETED") {
              setShowPayOSModal(false);
              const sOrderId = newRecord.id;
              router.push(`/pay-done?bookingId=${paymentInfo.bookingId}&serviceOrderId=${sOrderId}&type=service&title=${encodeURIComponent(titleParam)}&img=${encodeURIComponent(imgParam)}&category=${encodeURIComponent(categoryParam)}&address=${encodeURIComponent(addressParam)}`);
            }
          } else {
            if (newRecord.status === "COMPLETED") {
              setShowPayOSModal(false);
              router.push(`/pay-done?bookingId=${paymentInfo.bookingId}&title=${encodeURIComponent(titleParam)}&img=${encodeURIComponent(imgParam)}&category=${encodeURIComponent(categoryParam)}&address=${encodeURIComponent(addressParam)}`);
            }
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [showPayOSModal, paymentInfo?.bookingId, router, typeParam]);

  // Lock room on checkout mount
  useEffect(() => {
    setPaymentInfo(null);
    if (typeParam === "service" || !user) return;

    let activeRoomId: string | null = null;

    const lockTargetRoom = async () => {
      try {
        const checkInStr = startDate ? startDate.toISOString().split("T")[0] : new Date().toISOString().split("T")[0];
        const checkOutStr = endDate ? endDate.toISOString().split("T")[0] : new Date(Date.now() + 24*60*60*1000).toISOString().split("T")[0];
        
        if (!isRoomBooking) {
          // For non-room bookings (experiences/cars), we bypass availability checks and locks.
          // We just fetch any room to satisfy the DB bookings schema foreign key constraint.
          const roomsRes = await fetch("/api/rooms?all=true");
          if (!roomsRes.ok) throw new Error(t("checkoutLoadRoomDetailsError"));
          const rooms = await roomsRes.json();
          if (rooms && rooms.length > 0) {
            setLockedRoom({ room_id: rooms[0].id, dummy: true });
          } else {
            throw new Error(t("checkoutNoRoomsInDb"));
          }
          return;
        }

        // 1. Fetch available rooms
        const roomsRes = await fetch(`/api/rooms?checkIn=${checkInStr}&checkOut=${checkOutStr}`);
        if (!roomsRes.ok) throw new Error(t("checkoutCheckAvailabilityError"));
        const rooms = await roomsRes.json();
        
        if (!rooms || rooms.length === 0) {
          alert(t("checkoutNoRoomsAvailable"));
          router.back();
          return;
        }

        // Prefer the room ID passed from the detail page (roomIdParam) if still available
        let targetRoom = (rooms || []).find((r: any) => r.id === roomIdParam);
        if (!targetRoom) {
          // Otherwise, find the room that matches the listing category in titleParam
          const targetCategoryName = titleParam.toLowerCase().includes("suite") ? "Suite" :
                                     titleParam.toLowerCase().includes("deluxe") ? "Deluxe" :
                                     titleParam.toLowerCase().includes("family") ? "Family" : "Standard";
          
          const categoryRooms = (rooms || []).filter((r: any) => 
            r.room_type?.name?.toLowerCase() === targetCategoryName.toLowerCase()
          );
          
          targetRoom = categoryRooms.length > 0 ? categoryRooms[0] : rooms[0];
        }

        // 2. Lock room
        let lockRes = await fetch("/api/rooms/lock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            room_id: targetRoom.id,
            checkIn: checkInStr,
            checkOut: checkOutStr,
          }),
        });

        if (lockRes.status === 401) {
          console.warn("Lock room returned 401. Trying to sync session...");
          const { data: { session } } = await supabaseBrowser.auth.getSession();
          if (session) {
            const syncRes = await fetch("/api/auth/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ session }),
            });
            if (syncRes.ok) {
              // Retry lock
              lockRes = await fetch("/api/rooms/lock", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  room_id: targetRoom.id,
                  checkIn: checkInStr,
                  checkOut: checkOutStr,
                }),
              });
            }
          }
        }

        if (!lockRes.ok) {
          const errData = await lockRes.json();
          if (lockRes.status === 401 || errData.error === "Unauthorized") {
            alert(t("checkoutSessionExpired"));
            router.push(`/login?callbackUrl=${encodeURIComponent(window.location.href)}`);
            return;
          }
          throw new Error(errData.error || t("checkoutRoomLockFailed"));
        }

        const lockData = await lockRes.json();
        setLockedRoom(lockData.lock);
        activeRoomId = targetRoom.id;
      } catch (err: any) {
        console.error("Locking failed on checkout load:", err);
        setError(err.message || t("checkoutRoomLockError"));
        alert(err.message || t("checkoutRoomLockError"));
        router.back();
      }
    };

    lockTargetRoom();

    // Clean up: Release lock on unmount
    return () => {
      if (activeRoomId) {
        fetch("/api/rooms/unlock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ room_id: activeRoomId }),
          keepalive: true,
        }).catch(console.error);
      }
    };
  }, [roomIdParam, titleParam, startDate, endDate, user, router, typeParam, isRoomBooking]);

  // Tab Close / Page Refresh Event Listener to unlock room
  useEffect(() => {
    if (!lockedRoom || lockedRoom.dummy) return;

    const handleBeforeUnload = () => {
      fetch("/api/rooms/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room_id: lockedRoom.room_id || lockedRoom.id }),
        keepalive: true,
      }).catch(console.error);
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [lockedRoom]);

  // Countdown timer effect
  useEffect(() => {
    if (!lockedRoom) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // Lock expired: Unlock room and redirect
          fetch("/api/rooms/unlock", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ room_id: lockedRoom.room_id || lockedRoom.id }),
            keepalive: true,
          })
            .then(() => {
              alert(t("checkoutRoomLockExpired"));
              router.back();
            })
            .catch(console.error);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [lockedRoom, router]);

  const handlePayOSPayment = async (
    targetRoom: any,
    checkInStr: string,
    checkOutStr: string,
    totalAmount: number,
    depositAmount?: number
  ) => {
    const amountToPay = depositAmount ?? totalAmount;
    try {
      let bookingId = paymentInfo?.bookingId || pendingBookingId || "";
      let serviceOrderId = paymentInfo?.serviceOrderId || pendingServiceOrderId || "";
      if (typeParam === "service") {
        bookingId = bookingIdParam || "";
        if (!serviceOrderId) {
          // 1. Tạo đơn hàng dịch vụ dạng PENDING trước
          const orderRes = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              booking_id: bookingIdParam,
              items: JSON.parse(itemsParam || "[]"),
              notes: "Paid via VietQR"
            }),
          });
          const orderData = await orderRes.json();
          if (!orderRes.ok) throw new Error(orderData.error || t("checkoutOrderCreateFailed"));
          serviceOrderId = orderData.id;
          setPendingServiceOrderId(serviceOrderId);
        }
      } else if (!bookingId) {
        // Luồng đặt phòng (chỉ tạo mới nếu chưa có bookingId chờ thanh toán)
        const bookingRes = await fetch("/api/bookings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            room_id: targetRoom.room_id || targetRoom.id,
            check_in_date: checkInStr,
            check_out_date: checkOutStr,
            num_guests: (guests.guestAdults || 1) + (guests.guestChildren || 0),
            total_amount: totalAmount,
            special_requests: specialRequestsValue,
          }),
        });
        const bookingData = await bookingRes.json();
        if (!bookingRes.ok) throw new Error(bookingData.error || t("checkoutBookingFailed"));
        bookingId = bookingData.id;
        setPendingBookingId(bookingId);
      }
      // 2. Gọi API Next.js nội bộ tạo mã thanh toán VietQR động qua PayOS (không cần server port 5000 rời)
      const payOSRes = await fetch("/api/payment/create-embedded-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bookingId,
          serviceOrderId,
          type: typeParam || "room",
          roomName: titleParam,
          totalPrice: amountToPay,
        }),
      });
      const payOSData = await payOSRes.json();
      if (!payOSRes.ok) throw new Error(payOSData.error || t("checkoutVietQRError"));
      setUseQrFallback(false);
      setPaymentInfo({
        qrCode: payOSData.qrCode || "",
        qrImageUrl: payOSData.qrImageUrl || "",
        bin: payOSData.bin,
        accountNumber: payOSData.accountNumber,
        accountName: payOSData.accountName,
        amount: payOSData.amount,
        description: payOSData.description,
        checkoutUrl: payOSData.checkoutUrl,
        bookingId,
        orderCode: payOSData.orderCode,
        serviceOrderId,
      });
      setShowPayOSModal(true);
    } catch (err: any) {
      console.error("PayOS failed:", err);
      setError(err.message || t("checkoutVietQRCreationError"));
    }
  };   

  const handleConfirmAndPay = async () => {
    if (!user) {
      setError(t("checkoutLoginRequiredError"));
      return;
    }

    if (paymentInfo) {
      setShowPayOSModal(true);
      return;
    }

    setLoading(true);
    setError("");
    try {
      // XỬ LÝ CHO ĐƠN DỊCH VỤ ĐỒ ĂN
      if (typeParam === "service") {
        const totalAmount = parsePriceValue(priceParam, 0);
        await handlePayOSPayment(null, "", "", totalAmount);
        return;
      }
      // XỬ LÝ CHO ĐƠN TRẢI NGHIỆM (1 NGÀY, TÍNH THEO NGƯỜI LỚN & TRẺ EM)
      if (isExperience) {
        if (!startDate) {
          throw new Error(t("checkoutSelectExperienceDateError"));
        }
        if (!lockedRoom) {
          throw new Error(t("checkoutNoRoomRef"));
        }
        const dateStr = formatDateParam(startDate);
        await handlePayOSPayment(
          lockedRoom,
          dateStr,
          dateStr,
          experiencePricing.total,
          experiencePricing.depositAmount
        );
        return;
      }
      // LUỒNG ĐẶT PHÒNG MỚI (Sử dụng phòng đã khóa trước đó)
      if (!startDate || !endDate) {
        throw new Error(t("checkoutSelectDatesError"));
      }
      if (!lockedRoom) {
        throw new Error(t("checkoutNoRoomLock"));
      }
      const targetRoom = lockedRoom;
      const checkInStr = formatDateParam(startDate);
      const checkOutStr = formatDateParam(endDate);
      const nights = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)));
      const pricePerNight = parsePriceValue(priceParam, targetRoom.room_type?.base_price || 100);
      const totalAmount = pricePerNight * nights;
      const depositAmount = totalAmount * 0.1;
      
      await handlePayOSPayment(targetRoom, checkInStr, checkOutStr, totalAmount, depositAmount);
      return;
    } catch (err: any) {
      console.error("Payment failed:", err);
      setError(err.message || t("checkoutGeneralError"));
    } finally {
      setLoading(false);
    }
  };

  {/* tay them */}

  const formatExperienceDate = (date: Date | null) => {
    if (!date) return t("listingDetailAddDate");
    return date.toLocaleDateString(dateLocale, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getExperienceGuestsSummary = () => {
    const parts = [
      t("listingDetailAdultsCount", { count: experiencePricing.adults }),
    ];
    if (experiencePricing.children > 0) {
      parts.push(
        t("listingDetailChildrenCount", { count: experiencePricing.children })
      );
    }
    if (experiencePricing.infants > 0) {
      parts.push(
        t("listingDetailInfantsCount", { count: experiencePricing.infants })
      );
    }
    return parts.join(", ");
  };

  const renderSidebar = () => {
    const nights =
      startDate && endDate
        ? Math.max(
            1,
            Math.ceil(
              (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24),
            ),
          )
        : 1;
    const priceVal = parsePriceValue(priceParam, 19);
    const subtotal = isExperience ? experiencePricing.subtotal : priceVal * nights;
    const total = isExperience ? experiencePricing.total : subtotal;
    const depositAmount =
      typeParam === "service"
        ? total
        : isExperience
          ? experiencePricing.depositAmount
          : total * 0.1;

    return (
      <div className="w-full flex flex-col sm:rounded-2xl lg:border border-neutral-200 dark:border-neutral-700 space-y-6 sm:space-y-8 px-0 sm:p-6 xl:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center">
          <div className="flex-shrink-0 w-full sm:w-40">
            <div className=" aspect-w-4 aspect-h-3 sm:aspect-h-4 rounded-2xl overflow-hidden">
              <Image alt={titleParam} fill sizes="200px" src={imgParam} className="object-cover" />
            </div>
          </div>
          <div className="py-5 sm:px-5 space-y-3">
            <div>
              <span className="text-sm text-neutral-500 dark:text-neutral-400 line-clamp-1">
                {displayCategory} · {addressParam}
              </span>
              <span className="text-base font-medium mt-1 block">
                {titleParam}
              </span>
            </div>
            {isExperience ? (
              <div className="text-sm text-neutral-500 dark:text-neutral-400 space-y-1">
                <span className="block">
                  {t("checkoutExperienceDateLabel")}:{" "}
                  <strong className="text-neutral-800 dark:text-neutral-200">
                    {formatExperienceDate(startDate)}
                  </strong>
                </span>
                <span className="block">{getExperienceGuestsSummary()}</span>
              </div>
            ) : (
              <span className="block  text-sm text-neutral-500 dark:text-neutral-400">
                {t("checkoutBedsBaths", { beds: bedsParam, baths: 2 })}
              </span>
            )}
            <div className="w-10 border-b border-neutral-200  dark:border-neutral-700"></div>
            <StartRating />
          </div>
        </div>
        <div className="flex flex-col space-y-4">
          <h3 className="text-2xl font-semibold">
            {t("checkoutPaymentDetails")}
          </h3>
          {isExperience ? (
            <>
              <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
                <span>
                  {formatPrice(experiencePricing.adultPrice, "USD")} x{" "}
                  {t("listingDetailAdultsCount", {
                    count: experiencePricing.adults,
                  })}
                </span>
                <span>{formatPrice(experiencePricing.adultSubtotal, "USD")}</span>
              </div>
              {experiencePricing.children > 0 && (
                <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
                  <span>
                    {formatPrice(experiencePricing.childPrice, "USD")} x{" "}
                    {t("listingDetailChildrenCount", {
                      count: experiencePricing.children,
                    })}
                  </span>
                  <span>
                    {formatPrice(experiencePricing.childSubtotal, "USD")}
                  </span>
                </div>
              )}
              {experiencePricing.infants > 0 && (
                <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
                  <span>
                    {t("listingDetailInfantsCount", {
                      count: experiencePricing.infants,
                    })}
                  </span>
                  <span>{t("listingDetailInfantsFree")}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
                <span>{t("checkoutServiceCharge")}</span>
                <span>{formatPrice(experiencePricing.serviceFee, "USD")}</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
                <span>
                  {typeParam === "service"
                    ? formatPrice(priceVal, "VND")
                    : formatPrice(priceVal, "USD")}{" "}
                  x {nights} {nights > 1 ? t("checkoutDaysPlural") : t("checkoutDays")}
                </span>
                <span>
                  {typeParam === "service"
                    ? formatPrice(subtotal, "VND")
                    : formatPrice(subtotal, "USD")}
                </span>
              </div>
              <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
                <span>{t("checkoutServiceCharge")}</span>
                <span>
                  {typeParam === "service"
                    ? formatPrice(0, "VND")
                    : formatPrice(0, "USD")}
                </span>
              </div>
            </>
          )}

          <div className="border-b border-neutral-200 dark:border-neutral-700"></div>
          <div className="flex justify-between font-semibold">
            <span>{t("checkoutTotal")}</span>
            <span>
              {typeParam === "service"
                ? formatPrice(total, "VND")
                : formatPrice(total, "USD")}
            </span>
          </div>
          {typeParam !== "service" && (
            <div className="flex justify-between font-bold text-primary-6000 mt-2">
              <span>
                {isExperience
                  ? t("checkoutExperienceDeposit")
                  : t("checkoutDeposit")}
              </span>
              <span>
                {formatPrice(depositAmount, "USD")}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderMain = () => {
    return (
      <div className="w-full flex flex-col sm:rounded-2xl sm:border border-neutral-200 dark:border-neutral-700 space-y-8 px-0 sm:p-6 xl:p-8">
        <h2 className="text-3xl lg:text-4xl font-semibold">
          {t("checkoutConfirmAndPay")}
        </h2>
        {isRoomBooking && lockedRoom && !lockedRoom.dummy && (
          <div className="p-4 bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900 rounded-2xl text-orange-800 dark:text-orange-300 text-sm flex justify-between items-center animate-pulse">
            <span className="font-semibold flex items-center">
              <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              {t("checkoutRoomHoldMessage")}
            </span>
            <span className="font-mono text-base font-bold bg-orange-200 dark:bg-orange-900/60 px-3 py-1 rounded-lg">
              {Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}
            </span>
          </div>
        )}
        <div className="border-b border-neutral-200 dark:border-neutral-700"></div>
        <div>
          <div>
            <h3 className="text-2xl font-semibold">{t("checkoutYourTrip")}</h3>
            <NcModal
              renderTrigger={(openModal) => (
                <span
                  onClick={() => openModal()}
                  className="block lg:hidden underline  mt-1 cursor-pointer"
                >
                  {t("checkoutViewBookingDetails")}
                </span>
              )}
              renderContent={renderSidebar}
              modalTitle={t("checkoutBookingDetailsTitle")}
            />
          </div>
          <div className="mt-6 border border-neutral-200 dark:border-neutral-700 rounded-3xl flex flex-col sm:flex-row divide-y sm:divide-x sm:divide-y-0 divide-neutral-200 dark:divide-neutral-700 overflow-hidden z-10">
            <ModalSelectDate
              mode={isExperience ? "single" : "range"}
              selectedDate={startDate}
              selectedEndDate={isExperience ? startDate : endDate}
              onChangeDate={
                isExperience
                  ? (date) => {
                      setStartDate(date);
                      setEndDate(date);
                    }
                  : undefined
              }
              onChangeDateRange={
                !isExperience
                  ? ([start, end]) => {
                      setStartDate(start);
                      setEndDate(end);
                    }
                  : undefined
              }
              title={
                isExperience ? t("listingDetailExpAvailabilitySub") : undefined
              }
              renderChildren={({ openModal }) => (
                <button
                  onClick={openModal}
                  className="text-left flex-1 p-5 flex justify-between space-x-5 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                  type="button"
                >
                  <div className="flex flex-col">
                    <span className="text-sm text-neutral-400">
                      {isExperience
                        ? t("checkoutExperienceDateLabel")
                        : t("checkoutDateLabel")}
                    </span>
                    <span className="mt-1.5 text-lg font-semibold">
                      {isExperience
                        ? formatExperienceDate(startDate)
                        : converSelectedDateToString([startDate, endDate], dateLocale)}
                    </span>
                  </div>
                  <PencilSquareIcon className="w-6 h-6 text-neutral-6000 dark:text-neutral-400" />
                </button>
              )}
            />

            <ModalSelectGuests
              defaultValue={guests}
              onChange={(next) => setGuests(next)}
              minAdults={isExperience ? 1 : 0}
              infantsDesc={
                isExperience ? t("listingDetailInfantsFreeDesc") : undefined
              }
              renderChildren={({ openModal }) => (
                <button
                  type="button"
                  onClick={openModal}
                  className="text-left flex-1 p-5 flex justify-between space-x-5 hover:bg-neutral-50 dark:hover:bg-neutral-800"
                >
                  <div className="flex flex-col">
                    <span className="text-sm text-neutral-400">
                      {t("checkoutGuestsLabel")}
                    </span>
                    <span className="mt-1.5 text-lg font-semibold">
                      <span className="line-clamp-1">
                        {isExperience
                          ? getExperienceGuestsSummary()
                          : t("checkoutGuestsAndInfants", {
                              guests:
                                (guests.guestAdults || 0) +
                                (guests.guestChildren || 0),
                              infants: guests.guestInfants || 0,
                            })}
                      </span>
                    </span>
                  </div>
                  <PencilSquareIcon className="w-6 h-6 text-neutral-6000 dark:text-neutral-400" />
                </button>
              )}
            />
          </div>
        </div>

        <div>
          <h3 className="text-2xl font-semibold">{t("checkoutPayWith")}</h3>
          <div className="w-14 border-b border-neutral-200 dark:border-neutral-700 my-5"></div>

          <div className="mt-6">
            <div className="flex my-5 gap-1">
              <button
                type="button"
                className="px-6 py-2.5 rounded-full bg-neutral-800 dark:bg-neutral-200 text-white dark:text-neutral-900 focus:outline-none whitespace-nowrap font-semibold"
              >
                {t("checkoutVietQRPayOS")}
              </button>
            </div>

            <div className="space-y-5">
              <div className="p-5 bg-blue-50/50 dark:bg-neutral-800 rounded-2xl border border-blue-100/30 dark:border-neutral-700 space-y-3">
                <div className="flex items-center space-x-3 text-neutral-800 dark:text-neutral-200">
                  <span className="text-2xl">🇻🇳</span>
                  <h4 className="font-semibold text-base">
                    {t("checkoutPayWithVietQRDescription")}
                  </h4>
                </div>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  {t("checkoutPayWithVietQRIntro")}
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-100 text-red-800 rounded-lg text-sm mt-4">
                {error}
              </div>
            )}
            <div className="pt-8">
              <ButtonPrimary
                onClick={handleConfirmAndPay}
                loading={loading}
                disabled={loading}
              >
                {t("checkoutConfirmAndPay")}
              </ButtonPrimary>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderPayOSModal = () => {
    if (!paymentInfo) return null;

    return (
      <Transition appear show={showPayOSModal} as={Fragment}>
        <Dialog
          as="div"
          className="fixed inset-0 z-50 overflow-y-auto"
          onClose={() => setShowPayOSModal(false)}
        >
          <div className="min-h-screen px-4 text-center">
            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0"
              enterTo="opacity-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100"
              leaveTo="opacity-0"
            >
              <Dialog.Overlay className="fixed inset-0 bg-black bg-opacity-40 dark:bg-opacity-65 transition-opacity" />
            </Transition.Child>

            {/* Trick browser to center modal */}
            <span
              className="inline-block h-screen align-middle"
              aria-hidden="true"
            >
              &#8203;
            </span>

            <Transition.Child
              as={Fragment}
              enter="ease-out duration-300"
              enterFrom="opacity-0 scale-95"
              enterTo="opacity-100 scale-100"
              leave="ease-in duration-200"
              leaveFrom="opacity-100 scale-100"
              leaveTo="opacity-0 scale-95"
            >
              <div className="inline-block w-full max-w-md p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl rounded-3xl">
                <Dialog.Title
                  as="h3"
                  className="text-lg font-bold text-center text-neutral-950 dark:text-neutral-100 flex items-center justify-center gap-2"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
                  {t("checkoutScanVietQR")}
                </Dialog.Title>

                 <div className="mt-4 flex flex-col items-center space-y-4">
                   {/* QR Code Container */}
                   <div className="relative p-4 bg-white rounded-2xl border border-neutral-100 shadow-inner flex items-center justify-center w-64 h-64 overflow-hidden group">
                     {/* QR Image with VietQR primary and qrserver fallback */}
                     <img
                       src={
                         !useQrFallback && paymentInfo.qrImageUrl
                           ? paymentInfo.qrImageUrl
                           : paymentInfo.qrCode.startsWith("http")
                           ? paymentInfo.qrCode
                           : `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(paymentInfo.qrCode)}`
                       }
                       onError={() => {
                         if (!useQrFallback && paymentInfo.qrCode) {
                           setUseQrFallback(true);
                         }
                       }}
                       alt={t("checkoutQrAlt")}
                       className="w-full h-full object-contain"
                     />
                     {/* Scanning Animation line */}
                     <div className="absolute left-0 right-0 h-0.5 bg-primary-500 opacity-60 animate-bounce top-0 group-hover:block"></div>
                   </div>

                  {/* Price and info */}
                  <div className="w-full bg-neutral-50 dark:bg-neutral-800/50 p-4 rounded-2xl space-y-2.5 border border-neutral-100 dark:border-neutral-800">
                    <div className="flex justify-between text-sm">
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {t("checkoutAmount")}
                      </span>
                      <span className="font-bold text-secondary-6000 text-base">
                        {paymentInfo.amount.toLocaleString(dateLocale)} VND
                      </span>
                    </div>
                    <div className="flex justify-between text-sm items-start">
                      <span className="text-neutral-500 dark:text-neutral-400">
                        {t("checkoutTransferContent")}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-neutral-900 dark:text-neutral-100 select-all">
                          {paymentInfo.description}
                        </span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(
                              paymentInfo.description,
                            );
                            alert(t("checkoutCopied"));
                          }}
                          className="text-xs text-primary-500 underline hover:text-primary-600"
                        >
                          {t("checkoutCopy")}
                        </button>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-center text-neutral-500 leading-relaxed px-2">
                    {t("checkoutPaymentInstruction")}
                  </p>

                   {/* Actions */}
                   <div className="w-full flex flex-col space-y-2 pt-2">
                     <a
                       href={paymentInfo.checkoutUrl}
                       target="_blank"
                       rel="noopener noreferrer"
                       className="w-full py-3 bg-primary-600 hover:bg-primary-700 text-white font-medium text-center rounded-xl transition-all shadow-md text-sm"
                     >
                       {t("checkoutPayViaPayOS")} →
                     </a>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const checkRes = await fetch(`/api/payment/check/${paymentInfo.orderCode}`);
                            const checkData = await checkRes.json();
                            if (!checkRes.ok || checkData.status !== "PAID") {
                              alert(t("checkoutNotPaidYet"));
                              return;
                            }
                          } catch (e) {
                            console.error("Payment check failed:", e);
                            alert(t("checkoutPaymentCheckError"));
                            return;
                          }

                          setShowPayOSModal(false);
                          
                          // Mock Webhook for local testing to auto-confirm payment without admin
                          try {
                            await fetch("/api/mock-payos-webhook", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ 
                                bookingId: paymentInfo.bookingId, 
                                serviceOrderId: paymentInfo.serviceOrderId,
                                orderCode: paymentInfo.orderCode
                              })
                            });
                          } catch (e) {
                            console.error("Mock webhook failed:", e);
                          }
                          if (typeParam === "service") {
                            router.push(`/pay-done?bookingId=${paymentInfo.bookingId}&serviceOrderId=${paymentInfo.serviceOrderId}&type=service&title=${encodeURIComponent(titleParam)}&img=${encodeURIComponent(imgParam)}&category=${encodeURIComponent(categoryParam)}&address=${encodeURIComponent(addressParam)}`);
                          } else {
                            router.push(`/pay-done?bookingId=${paymentInfo.bookingId}&title=${encodeURIComponent(titleParam)}&img=${encodeURIComponent(imgParam)}&category=${encodeURIComponent(categoryParam)}&address=${encodeURIComponent(addressParam)}`);
                          }
                        }}
                        className="w-full py-3 bg-green-600 hover:bg-green-700 text-white font-medium text-center rounded-xl transition-all shadow-md text-sm"
                      >
                        {t("checkoutAlreadyPaid")}
                      </button>
                     <button
                       type="button"
                       onClick={() => setShowPayOSModal(false)}
                       className="w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 dark:bg-neutral-800 dark:hover:bg-neutral-700 text-neutral-800 dark:text-neutral-200 text-center rounded-xl font-medium text-sm transition-all"
                     >
                       {t("checkoutCancelPayment")}
                     </button>
                   </div>
                 </div>
               </div>
             </Transition.Child>
           </div>
         </Dialog>
       </Transition>
     );
   };

  return (
    <div className={`nc-CheckOutPagePageMain ${className}`}>
      <main className="container mt-11 mb-24 lg:mb-32 flex flex-col-reverse lg:flex-row">
        <div className="w-full lg:w-3/5 xl:w-2/3 lg:pr-10 ">{renderMain()}</div>
        <div className="hidden lg:block flex-grow">{renderSidebar()}</div>
      </main>
      {renderPayOSModal()}
    </div>
  );
};

export default CheckOutPagePageMain;
