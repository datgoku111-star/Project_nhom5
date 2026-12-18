"use client";

import React, { FC, useState, useEffect, Suspense } from "react";
import { ArrowRightIcon, Squares2X2Icon } from "@heroicons/react/24/outline";
import { useAuth } from "@/lib/auth-context";
import { useCurrency } from "@/hooks/useCurrency";
import CommentListing from "@/components/CommentListing";
import FiveStartIconForRate from "@/components/FiveStartIconForRate";
import Avatar from "@/shared/Avatar";
import Badge from "@/shared/Badge";
import ButtonCircle from "@/shared/ButtonCircle";
import ButtonPrimary from "@/shared/ButtonPrimary";
import ButtonSecondary from "@/shared/ButtonSecondary";
import Input from "@/shared/Input";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import LikeSaveBtns from "@/components/LikeSaveBtns";
import StartRating from "@/components/StartRating";
import { includes_demo, PHOTOS } from "./constant";
import Image from "next/image";
import StayDatesRangeInput from "./StayDatesRangeInput";
import GuestsInput from "./GuestsInput";
import SectionDateRange from "../SectionDateRange";
import { Route } from "next";

import { GuestsObject } from "../../(client-components)/type";

export interface ListingExperiencesDetailPageProps {}

const ListingExperiencesDetailPage: FC<
  ListingExperiencesDetailPageProps
> = ({}) => {
  const { formatPrice } = useCurrency();
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.resolvedLanguage === "en" ? "en-US" : "vi-VN";
  const searchParams = useSearchParams();
  const titleParam = searchParams.get("title") || "Trang An Boat Tour & Mua Cave";
  const priceParam = searchParams.get("price") || "199";
  const imgParam = searchParams.get("img") || "";
  const categoryParam = searchParams.get("category") || "Specific Tour";
  const addressParam = searchParams.get("address") || "Tokyo, Jappan";

  const [startDate, setStartDate] = useState<Date | null>(new Date());
  const [endDate, setEndDate] = useState<Date | null>(new Date(Date.now() + 5 * 24 * 60 * 60 * 1000));
  const [guests, setGuests] = useState<GuestsObject>({
    guestAdults: 2,
    guestChildren: 1,
    guestInfants: 1,
  });

  const thisPathname = usePathname();
  const router = useRouter();

  const { user } = useAuth();
  const [feedbacks, setFeedbacks] = useState<any[]>([]);
  const [commentInput, setCommentInput] = useState("");
  const [ratingInput, setRatingInput] = useState(5);
  const [submitLoading, setSubmitLoading] = useState(false);

  useEffect(() => {
    const fetchFeedbacks = async () => {
      try {
        const res = await fetch(`/api/feedbacks?title=${encodeURIComponent(titleParam)}`);
        if (res.ok) {
          const data = await res.json();
          setFeedbacks(data);
        }
      } catch (err) {
        console.error("Failed to fetch feedbacks:", err);
      }
    };
    fetchFeedbacks();
  }, [titleParam]);

  const handleSubmitFeedback = async () => {
    if (!user) {
      alert(t("listingDetailLoginToComment"));
      return;
    }
    if (!commentInput.trim()) {
      alert(t("listingDetailCommentRequired"));
      return;
    }

    setSubmitLoading(true);
    try {
      const res = await fetch("/api/feedbacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          comment: commentInput,
          rating: ratingInput,
          listing_title: titleParam,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || t("listingDetailCommentSubmitError"));
      }

      const newFeedback = await res.json();
      setFeedbacks((prev) => [newFeedback, ...prev]);
      setCommentInput("");
    } catch (err: any) {
      alert(err.message || t("listingDetailCommentGeneralError"));
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleOpenModalImageGallery = () => {
    router.push(`${thisPathname}/?modal=PHOTO_TOUR_SCROLLABLE` as Route);
  };

  const renderSection1 = () => {
    return (
      <div className="listingSection__wrap !space-y-6">
        {/* 1 */}
        <div className="flex justify-between items-center">
          <Badge color="pink" name={categoryParam} />
          <LikeSaveBtns />
        </div>

        {/* 2 */}
        <h2 className="text-2xl sm:text-3xl lg:text-4xl font-semibold">
          {titleParam}
        </h2>

        {/* 3 */}
        <div className="flex items-center space-x-4">
          <StartRating />
          <span>·</span>
          <span>
            <i className="las la-map-marker-alt"></i>
            <span className="ml-1"> {addressParam}</span>
          </span>
        </div>

        {/* 5 */}
        <div className="w-full border-b border-neutral-100 dark:border-neutral-700" />

        {/* 6 */}
        <div className="flex items-center justify-between xl:justify-start space-x-8 xl:space-x-12 text-sm text-neutral-700 dark:text-neutral-300">
          <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 text-center sm:text-left sm:space-x-3 ">
            <i className="las la-clock text-2xl"></i>
            <span className="">{t("listingDetailExpDuration")}</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 text-center sm:text-left sm:space-x-3 ">
            <i className="las la-user-friends text-2xl"></i>
            <span className="">{t("listingDetailExpMaxPeople")}</span>
          </div>
          <div className="flex flex-col sm:flex-row items-center space-y-3 sm:space-y-0 text-center sm:text-left sm:space-x-3 ">
            <i className="las la-language text-2xl"></i>
            <span className="">{t("listingDetailExpLanguages")}</span>
          </div>
        </div>
      </div>
    );
  };

  const getExperienceDescription = () => {
    const titleLower = titleParam.toLowerCase();
    const formattedPrice = formatPrice(Number(priceParam) || 199, "USD");
    const params = {
      title: titleParam,
      address: addressParam,
      price: formattedPrice,
      category: categoryParam.toLowerCase(),
    };

    // 1. Water & Boat Adventure
    if (
      titleLower.includes("market") ||
      titleLower.includes("interactive") ||
      titleLower.includes("boat") ||
      titleLower.includes("water") ||
      titleLower.includes("river") ||
      titleLower.includes("sea") ||
      titleLower.includes("lake") ||
      titleLower.includes("grotto") ||
      titleLower.includes("trang an")
    ) {
      return {
        p1: t("expDescWaterP1", params),
        p2: t("expDescWaterP2"),
        p3: t("expDescWaterP3"),
      };
    }

    // 2. Mountain & Hiking Adventure
    if (
      titleLower.includes("hiking") ||
      titleLower.includes("climbing") ||
      titleLower.includes("rock") ||
      titleLower.includes("mountain") ||
      titleLower.includes("backpacking") ||
      titleLower.includes("trek") ||
      titleLower.includes("outdoor") ||
      titleLower.includes("cave") ||
      titleLower.includes("forest") ||
      titleLower.includes("rope") ||
      titleLower.includes("deploy") ||
      titleLower.includes("integrated") ||
      titleLower.includes("solutions")
    ) {
      return {
        p1: t("expDescHikingP1", params),
        p2: t("expDescHikingP2"),
        p3: t("expDescHikingP3"),
      };
    }

    // 3. Surfing & Watersports Lesson
    if (
      titleLower.includes("surf") ||
      titleLower.includes("holistic") ||
      titleLower.includes("deliverables") ||
      titleLower.includes("productize")
    ) {
      return {
        p1: t("expDescSurfP1", params),
        p2: t("expDescSurfP2"),
        p3: t("expDescSurfP3"),
      };
    }

    // 4. Health & Fitness Workshop
    if (
      titleLower.includes("e-services") ||
      titleLower.includes("deliver") ||
      titleLower.includes("dynamic") ||
      titleLower.includes("fitness") ||
      titleLower.includes("yoga") ||
      titleLower.includes("stretch") ||
      titleLower.includes("run") ||
      titleLower.includes("workout")
    ) {
      return {
        p1: t("expDescFitnessP1", params),
        p2: t("expDescFitnessP2"),
        p3: t("expDescFitnessP3"),
      };
    }

    // 5. Culinary & Local Food Tasting
    if (
      titleLower.includes("cook") ||
      titleLower.includes("chef") ||
      titleLower.includes("food") ||
      titleLower.includes("dining") ||
      titleLower.includes("culinary") ||
      titleLower.includes("eat") ||
      titleLower.includes("coffee") ||
      titleLower.includes("restaurant")
    ) {
      return {
        p1: t("expDescCulinaryP1", params),
        p2: t("expDescCulinaryP2"),
        p3: t("expDescCulinaryP3"),
      };
    }

    // 6. Default
    return {
      p1: t("expDescDefaultP1", params),
      p2: t("expDescDefaultP2"),
      p3: t("expDescDefaultP3"),
    };
  };

  const getCustomExperienceDescription = (
    title: string,
    address: string,
    price: string
  ) => {
    const isEn = i18n.language?.startsWith("en");
    const mapVi: Record<string, { p1: string; p2: string; p3: string }> = {
      "Ẩm thực Phố Cổ Hà Nội về đêm": {
        p1: `Khám phá thiên đường ẩm thực đường phố tại khu vực ${address} với hành trình thưởng thức các món đặc sản trứ danh như phở, bún chả, bánh cuốn nóng và chè truyền thống. Trải nghiệm có mức giá chỉ từ $${price}/người.`,
        p2: "Hướng dẫn viên bản địa sẽ đưa bạn len lỏi qua từng con ngõ nhỏ, chia sẻ câu chuyện văn hóa ẩm thực lâu đời và những quán ăn gia truyền nổi tiếng nhất Hà Nội.",
        p3: "Bạn nên mang giày đi bộ thoải mái và chuẩn bị bụng đói để thưởng thức trọn vẹn các món ngon đặc sắc.",
      },
      "Tour xích lô dạo quanh Hồ Hoàn Kiếm": {
        p1: `Thư thái ngồi trên chiếc xích lô truyền thống dạo quanh Hồ Hoàn Kiếm và các tuyến phố cổ tại ${address}, tận hưởng nhịp sống chậm rãi của thủ đô với mức giá từ $${price}/người.`,
        p2: "Bác tài xế thân thiện sẽ đưa bạn đi qua Nhà Hát Lớn, cầu Thê Húc, đền Ngọc Sơn và nhiều công trình kiến trúc Pháp cổ kính.",
        p3: "Đừng quên mang theo máy ảnh để lưu lại những khoảnh khắc tuyệt đẹp của Hà Nội.",
      },
      "Trải nghiệm pha cà phê trứng truyền thống": {
        p1: `Tự tay học cách đánh bông lớp kem trứng béo mịn và pha chế ly cà phê trứng chuẩn vị Hà Nội ngay tại ${address}, chỉ từ $${price}/người.`,
        p2: "Nghệ nhân pha chế sẽ hướng dẫn từng bước từ chọn hạt cà phê rang xay đến bí quyết khử tanh và cân bằng độ ngọt.",
        p3: "Sau buổi học, bạn sẽ được thưởng thức thành quả của mình cùng bánh ngọt trong không gian ấm cúng.",
      },
      "Lớp học nấu phở bò & bún chả Hà Nội": {
        p1: `Tham gia lớp học nấu ăn thực hành tại ${address} để tự tay chế biến hai món ăn biểu tượng của Hà Nội: phở bò nước dùng thanh ngọt và bún chả nướng than hoa, giá từ $${price}/người.`,
        p2: "Đầu bếp giàu kinh nghiệm sẽ hướng dẫn bạn cách chọn nguyên liệu tươi ngon, nêm nếm gia vị chuẩn vị Bắc và trang trí món ăn đẹp mắt.",
        p3: "Toàn bộ nguyên liệu, tạp dề và dụng cụ bếp đều được chuẩn bị sẵn; bạn chỉ cần đến và thưởng thức bữa ăn do chính mình nấu.",
      },
      "Thư giãn Spa & xông hơi thảo dược": {
        p1: `Tái tạo năng lượng sau ngày dài khám phá tại ${address} với liệu trình xông hơi thảo dược tự nhiên và massage thư giãn toàn thân, giá từ $${price}/người.`,
        p2: "Các kỹ thuật viên chuyên nghiệp sử dụng tinh dầu sả chanh, gừng và thảo mộc truyền thống giúp giảm căng cơ và cải thiện giấc ngủ.",
        p3: "Không gian yên tĩnh, trà thảo mộc ấm và khăn nóng luôn sẵn sàng phục vụ quý khách.",
      },
      "Ngắm hoàng hôn Hồ Tây bằng thuyền": {
        p1: `Tận hưởng khung cảnh hoàng hôn lãng mạn trên mặt nước mênh mông tại ${address} với chuyến du ngoạn bằng thuyền nhẹ nhàng, giá từ $${price}/người.`,
        p2: "Bạn sẽ được ngắm nhìn chùa Trấn Quốc từ góc nhìn mặt hồ, lắng nghe câu chuyện lịch sử và thưởng thức đồ uống nhẹ trên thuyền.",
        p3: "Nên mang theo áo khoác mỏng vào buổi chiều tối để tận hưởng trọn vẹn làn gió mát Hồ Tây.",
      },
      "Khám phá Văn Miếu & Hoàng Thành Thăng Long": {
        p1: `Hành trình tìm hiểu lịch sử ngàn năm văn hiến qua hai di sản nổi bật tại ${address} với mức giá từ $${price}/người.`,
        p2: "Hướng dẫn viên am hiểu lịch sử sẽ thuyết minh chi tiết về trường đại học đầu tiên của Việt Nam và dấu ấn hoàng cung xưa.",
        p3: "Trang phục lịch sự, giày đế bệt và mũ nón nhẹ sẽ giúp chuyến tham quan của bạn thoải mái hơn.",
      },
      "Thưởng thức múa rối nước Thăng Long": {
        p1: `Trải nghiệm loại hình nghệ thuật dân gian độc đáo có từ thế kỷ XI tại ${address} với suất diễn múa rối nước đặc sắc, giá từ $${price}/người.`,
        p2: "Các nghệ nhân điều khiển con rối gỗ trên mặt nước kết hợp cùng dàn nhạc dân tộc sống động kể lại những tích trò dân gian Việt Nam.",
        p3: "Vé đã bao gồm chỗ ngồi đẹp và hướng dẫn ngắn giới thiệu nội dung các tiết mục.",
      },
    };
    const mapEn: Record<string, { p1: string; p2: string; p3: string }> = {
      "Ẩm thực Phố Cổ Hà Nội về đêm": {
        p1: `Explore the street food paradise in ${address} with an evening tasting tour featuring iconic dishes such as pho, bun cha, steamed rice rolls, and traditional desserts. Starting from $${price} per person.`,
        p2: "A local guide will lead you through hidden alleys, sharing stories about Hanoi's culinary heritage and its most famous family-run eateries.",
        p3: "Wear comfortable walking shoes and come hungry to enjoy every specialty along the way.",
      },
      "Tour xích lô dạo quanh Hồ Hoàn Kiếm": {
        p1: `Relax aboard a traditional cyclo around Hoan Kiem Lake and the Old Quarter in ${address}, soaking in the unhurried rhythm of Hanoi from $${price} per person.`,
        p2: "Your friendly driver will take you past the Opera House, The Huc Bridge, Ngoc Son Temple, and classic French-colonial architecture.",
        p3: "Don't forget your camera to capture memorable views of the capital.",
      },
      "Trải nghiệm pha cà phê trứng truyền thống": {
        p1: `Learn how to whip silky egg cream and brew authentic Hanoi egg coffee in ${address}, starting from $${price} per person.`,
        p2: "A skilled barista will guide you step by step, from selecting roasted coffee beans to balancing richness and sweetness.",
        p3: "Enjoy your handmade cup alongside light pastries in a cozy setting.",
      },
      "Lớp học nấu phở bò & bún chả Hà Nội": {
        p1: `Join a hands-on cooking class in ${address} to prepare two signature Hanoi dishes: aromatic beef pho and charcoal-grilled bun cha, from $${price} per person.`,
        p2: "An experienced chef will teach you how to select fresh ingredients, season northern-style broths, and plate your dishes.",
        p3: "All ingredients, aprons, and kitchenware are provided—just bring your appetite.",
      },
      "Thư giãn Spa & xông hơi thảo dược": {
        p1: `Recharge after a day of sightseeing in ${address} with a natural herbal steam bath and full-body relaxing massage, from $${price} per person.`,
        p2: "Professional therapists use lemongrass, ginger, and traditional botanical oils to relieve tension and improve sleep.",
        p3: "A quiet lounge, warm herbal tea, and hot towels are ready for your comfort.",
      },
      "Ngắm hoàng hôn Hồ Tây bằng thuyền": {
        p1: `Take in a romantic sunset over the wide waters of ${address} on a gentle boat cruise, starting from $${price} per person.`,
        p2: "Admire Tran Quoc Pagoda from the lake, hear local historical tales, and enjoy light refreshments on board.",
        p3: "Bring a light jacket in the late afternoon to enjoy the cool West Lake breeze.",
      },
      "Khám phá Văn Miếu & Hoàng Thành Thăng Long": {
        p1: `Journey through a thousand years of heritage across two landmark sites in ${address}, starting from $${price} per person.`,
        p2: "A knowledgeable historian guide will walk you through Vietnam's first university and the remains of the ancient imperial citadel.",
        p3: "Modest attire, flat shoes, and a light hat are recommended for a comfortable visit.",
      },
      "Thưởng thức múa rối nước Thăng Long": {
        p1: `Experience an 11th-century Vietnamese folk art form in ${address} with a captivating water puppetry performance, from $${price} per person.`,
        p2: "Skilled puppeteers animate wooden puppets on water accompanied by live traditional music, retelling classic Vietnamese legends.",
        p3: "Tickets include reserved seating and a brief program guide to the stories.",
      },
    };
    const activeMap = isEn ? mapEn : mapVi;
    return activeMap[title] || getExperienceDescription();
  };

  const renderSection2 = () => {
    const { p1, p2, p3 } = getCustomExperienceDescription(
      titleParam,
      addressParam,
      priceParam
    );
    return (
      <div className="listingSection__wrap">
        <h2 className="text-2xl font-semibold">{t("listingDetailExpDescriptionTitle")}</h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
        <div className="text-neutral-6000 dark:text-neutral-300 space-y-4">
          <p>{p1}</p>
          <p>{p2}</p>
          <p>{p3}</p>
        </div>
      </div>
    );
  };

  const getCustomIncludes = (title: string): string[] | null => {
    const isEn = i18n.language?.startsWith("en");
    const viMap: Record<string, string[]> = {
      "Ẩm thực Phố Cổ Hà Nội về đêm": [
        "Hướng dẫn viên ẩm thực bản địa",
        "4–5 món đặc sản Phố Cổ & đồ uống",
        "Nước suối đóng chai miễn phí",
        "Đón/trả khách tại khách sạn khu vực Hoàn Kiếm",
      ],
      "Tour xích lô dạo quanh Hồ Hoàn Kiếm": [
        "Xe xích lô truyền thống & bác tài kinh nghiệm",
        "Nước suối mát trên xe",
        "Áo mưa/nón lá (khi cần)",
        "Đón/trả tại sảnh khách sạn",
      ],
      "Trải nghiệm pha cà phê trứng truyền thống": [
        "Toàn bộ nguyên liệu & dụng cụ pha chế",
        "Hướng dẫn trực tiếp từ barista",
        "1 ly cà phê trứng tự pha + bánh ngọt",
        "Công thức mang về",
      ],
      "Lớp học nấu phở bò & bún chả Hà Nội": [
        "Nguyên liệu tươi ngon & gia vị chuẩn Bắc",
        "Tạp dề và dụng cụ bếp đầy đủ",
        "Đầu bếp hướng dẫn thực hành trực tiếp",
        "Thưởng thức bữa ăn do chính bạn nấu",
      ],
      "Thư giãn Spa & xông hơi thảo dược": [
        "Xông hơi thảo dược tự nhiên 30 phút",
        "Massage thư giãn toàn thân 60 phút",
        "Trà gừng ấm & khăn nóng",
        "Phòng thay đồ và đồ dùng cá nhân",
      ],
      "Ngắm hoàng hôn Hồ Tây bằng thuyền": [
        "Vé thuyền dạo Hồ Tây lúc hoàng hôn",
        "Nước uống & trái cây nhẹ trên thuyền",
        "Áo phao an toàn đầy đủ",
        "Hướng dẫn viên giới thiệu địa danh",
      ],
      "Khám phá Văn Miếu & Hoàng Thành Thăng Long": [
        "Vé tham quan Văn Miếu & Hoàng Thành",
        "Hướng dẫn viên thuyết minh lịch sử",
        "Nước suối đóng chai",
        "Xe đưa đón khứ hồi từ khách sạn",
      ],
      "Thưởng thức múa rối nước Thăng Long": [
        "Vé xem múa rối nước hạng ghế đẹp",
        "Tài liệu giới thiệu tích trò",
        "Nước suối miễn phí",
        "Hỗ trợ đặt chỗ trước",
      ],
    };
    const enMap: Record<string, string[]> = {
      "Ẩm thực Phố Cổ Hà Nội về đêm": [
        "Local street-food guide",
        "4–5 Old Quarter specialties & local drink",
        "Complimentary bottled water",
        "Hotel pick-up/drop-off in Hoan Kiem",
      ],
      "Tour xích lô dạo quanh Hồ Hoàn Kiếm": [
        "Traditional cyclo & experienced driver",
        "Complimentary bottled water",
        "Rain poncho / conical hat (if needed)",
        "Hotel lobby pick-up & drop-off",
      ],
      "Trải nghiệm pha cà phê trứng truyền thống": [
        "All coffee ingredients & brewing tools",
        "Hands-on guidance from a barista",
        "1 handmade egg coffee + light pastry",
        "Take-home recipe card",
      ],
      "Lớp học nấu phở bò & bún chả Hà Nội": [
        "Fresh local ingredients & northern spices",
        "Apron and full kitchenware",
        "Hands-on instruction from a local chef",
        "Enjoy the meal you cooked",
      ],
      "Thư giãn Spa & xông hơi thảo dược": [
        "30-minute natural herbal steam bath",
        "60-minute full-body relaxing massage",
        "Warm ginger tea & hot towels",
        "Private locker & bath amenities",
      ],
      "Ngắm hoàng hôn Hồ Tây bằng thuyền": [
        "Sunset boat cruise ticket on West Lake",
        "Light refreshments & seasonal fruit",
        "Safety life jackets provided",
        "Local guide commentary",
      ],
      "Khám phá Văn Miếu & Hoàng Thành Thăng Long": [
        "Entrance tickets to both heritage sites",
        "English/Vietnamese-speaking historian guide",
        "Complimentary bottled water",
        "Round-trip hotel transfer",
      ],
      "Thưởng thức múa rối nước Thăng Long": [
        "Reserved seating water puppetry ticket",
        "Program guide to the folk stories",
        "Complimentary bottled water",
        "Priority booking support",
      ],
    };
    const active = isEn ? enMap : viMap;
    return active[title] || null;
  };

  const renderSection3 = () => {
    const customItems = getCustomIncludes(titleParam);
    const items =
      customItems ||
      includes_demo.filter((_, i) => i < 12).map((item) => t(item.nameKey));

    return (
      <div className="listingSection__wrap">
        <div>
          <h2 className="text-2xl font-semibold">{t("listingDetailIncludeTitle")}</h2>
          <span className="block mt-2 text-neutral-500 dark:text-neutral-400">
            {t("listingDetailIncludedInPrice")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
        {/* 6 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-sm text-neutral-700 dark:text-neutral-300 ">
          {items.map((label, idx) => (
            <div key={idx} className="flex items-center space-x-3">
              <i className="las la-check-circle text-2xl"></i>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderSection5 = () => {
    return (
      <div className="listingSection__wrap">
        {/* HEADING */}
        <h2 className="text-2xl font-semibold">{t("listingDetailHostInfo")}</h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>

        {/* host */}
        <div className="flex items-center space-x-4">
          <Avatar
            hasChecked
            hasCheckedClass="w-4 h-4 -top-0.5 right-0.5"
            sizeClass="h-14 w-14"
            radius="rounded-full"
          />
          <div>
            <a className="block text-xl font-medium" href="##">
              Kevin Francis
            </a>
            <div className="mt-1.5 flex items-center text-sm text-neutral-500 dark:text-neutral-400">
              <StartRating />
              <span className="mx-2">·</span>
              <span> {t("listingDetailPlacesCount", { count: 12 })}</span>
            </div>
          </div>
        </div>

        {/* desc */}
        <span className="block text-neutral-6000 dark:text-neutral-300">
          {t("listingDetailHostDesc")}
        </span>

        {/* info */}
        <div className="block text-neutral-500 dark:text-neutral-400 space-y-2.5">
          <div className="flex items-center space-x-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
            <span>{t("listingDetailJoinedDate")}</span>
          </div>
          <div className="flex items-center space-x-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z"
              />
            </svg>
            <span>{t("listingDetailResponseRate")}</span>
          </div>
          <div className="flex items-center space-x-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>

            <span>{t("listingDetailFastResponse")}</span>
          </div>
        </div>

        {/* == */}
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>
        <div>
          <ButtonSecondary href="/author">{t("listingDetailSeeHostProfile")}</ButtonSecondary>
        </div>
      </div>
    );
  };

  const renderSection6 = () => {
    return (
      <div className="listingSection__wrap">
        {/* HEADING */}
        <h2 className="text-2xl font-semibold">{t("listingDetailReviewsTitle", { count: feedbacks.length })}</h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700"></div>

        {/* Content */}
        <div className="space-y-5">
          <FiveStartIconForRate
            iconClass="w-6 h-6"
            className="space-x-0.5"
            defaultPoint={ratingInput}
            onChange={(p) => setRatingInput(p)}
          />
          <div className="relative">
            <Input
              fontClass=""
              sizeClass="h-16 px-4 py-3"
              rounded="rounded-3xl"
              placeholder={user ? t("listingDetailShareThoughts") : t("listingDetailLoginToReview")}
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              disabled={!user || submitLoading}
            />
            <ButtonCircle
              className="absolute right-2 top-1/2 transform -translate-y-1/2"
              size=" w-12 h-12 "
              onClick={handleSubmitFeedback}
              disabled={!user || submitLoading}
            >
              <ArrowRightIcon className="w-5 h-5" />
            </ButtonCircle>
          </div>
        </div>

        {/* comment */}
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800">
          {feedbacks.length > 0 ? (
            feedbacks.map((item) => (
              <CommentListing
                key={item.id}
                className="py-8"
                data={{
                  name: item.user?.full_name || item.user?.email?.split("@")[0] || t("accountMenuUser"),
                  avatar: "",
                  date: new Date(item.created_at).toLocaleDateString(dateLocale, {
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                  }),
                  comment: item.comment,
                  starPoint: item.rating,
                }}
              />
            ))
          ) : (
            <p className="text-neutral-500 dark:text-neutral-400 py-8 text-sm">{t("listingDetailNoReviewsYet")}</p>
          )}
        </div>
      </div>
    );
  };

  const renderSection7 = () => {
    return (
      <div className="listingSection__wrap">
        {/* HEADING */}
        <div>
          <h2 className="text-2xl font-semibold">{t("listingDetailLocation")}</h2>
          <span className="block mt-2 text-neutral-500 dark:text-neutral-400">
            {addressParam}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* MAP */}
        <div className="aspect-w-5 aspect-h-5 sm:aspect-h-3 ring-1 ring-black/10 rounded-xl z-0">
          <div className="rounded-xl overflow-hidden z-0">
            <iframe
              width="100%"
              height="100%"
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(addressParam)}&output=embed`}
            ></iframe>
          </div>
        </div>
      </div>
    );
  };

  const renderSection8 = () => {
    return (
      <div className="listingSection__wrap">
        {/* HEADING */}
        <h2 className="text-2xl font-semibold">{t("listingDetailThingsToKnow")}</h2>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* CONTENT */}
        <div>
          <h4 className="text-lg font-semibold">{t("listingDetailCancellationPolicy")}</h4>
          <span className="block mt-3 text-neutral-500 dark:text-neutral-400">
            {t("listingDetailExpCancelText")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* CONTENT */}
        <div>
          <h4 className="text-lg font-semibold">{t("listingDetailGuestRequirements")}</h4>
          <span className="block mt-3 text-neutral-500 dark:text-neutral-400">
            {t("listingDetailExpGuestReqText")}
          </span>
        </div>
        <div className="w-14 border-b border-neutral-200 dark:border-neutral-700" />

        {/* CONTENT */}
        <div>
          <h4 className="text-lg font-semibold">{t("listingDetailWhatToBring")}</h4>
          <div className="prose sm:prose">
            <ul className="mt-3 text-neutral-500 dark:text-neutral-400 space-y-2">
              <li>{t("listingDetailExpBring1")}</li>
              <li>{t("listingDetailExpBring2")}</li>
            </ul>
          </div>
        </div>
      </div>
    );
  };

  const renderSidebar = () => {
    const priceVal = Number(priceParam) || 199;
    const nights = startDate && endDate ? Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24))) : 1;
    const subtotal = priceVal * nights;
    const total = subtotal;

    return (
      <div className="listingSectionSidebar__wrap shadow-xl">
        {/* PRICE */}
        <div className="flex justify-between">
          <span className="text-3xl font-semibold">
            {formatPrice(priceVal, "USD")}
            <span className="ml-1 text-base font-normal text-neutral-500 dark:text-neutral-400">
              {t("listingDetailPerPerson")}
            </span>
          </span>
          <StartRating />
        </div>

        {/* FORM */}
        <form className="flex flex-col border border-neutral-200 dark:border-neutral-700 rounded-3xl ">
          <StayDatesRangeInput
            className="flex-1 z-[11]"
            startDate={startDate}
            endDate={endDate}
            onChangeDate={(dates) => {
              setStartDate(dates[0]);
              setEndDate(dates[1]);
            }}
          />
          <GuestsInput className="flex-1" defaultValue={guests} onChange={(val) => setGuests(val)} />
        </form>

        {/* SUM */}
        <div className="flex flex-col space-y-4">
          <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
            <span>{formatPrice(priceVal, "USD")} x {t("listingDetailDaysCount", { count: nights })}</span>
            <span>{formatPrice(subtotal, "USD")}</span>
          </div>
          <div className="flex justify-between text-neutral-6000 dark:text-neutral-300">
            <span>{t("listingDetailServiceCharge")}</span>
            <span>{formatPrice(0, "USD")}</span>
          </div>
          <div className="border-b border-neutral-200 dark:border-neutral-700"></div>
          <div className="flex justify-between font-semibold">
            <span>{t("listingDetailTotal")}</span>
            <span>{formatPrice(total, "USD")}</span>
          </div>
        </div>

        {/* SUBMIT */}
        <ButtonPrimary href={`/checkout?type=experience&title=${encodeURIComponent(titleParam)}&price=${encodeURIComponent(priceParam)}&img=${encodeURIComponent(imgParam)}&category=${encodeURIComponent(categoryParam)}&address=${encodeURIComponent(addressParam)}&checkIn=${startDate ? startDate.toISOString().split('T')[0] : ''}&checkOut=${endDate ? endDate.toISOString().split('T')[0] : ''}&adults=${guests.guestAdults}&children=${guests.guestChildren}&infants=${guests.guestInfants}` as any}>{t("listingDetailReserve")}</ButtonPrimary>
      </div>
    );
  };

  return (
    <div className={` nc-ListingExperiencesDetailPage `}>
      {/* SINGLE HEADER */}
      <header className="rounded-md sm:rounded-xl">
        <div className="relative grid grid-cols-4 gap-1 sm:gap-2">
          <div
            className="col-span-3 row-span-3 relative rounded-md sm:rounded-xl overflow-hidden cursor-pointer"
            onClick={handleOpenModalImageGallery}
          >
            <Image
              alt="photo 1"
              fill
              className="object-cover  rounded-md sm:rounded-xl"
              src={imgParam || PHOTOS[0]}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 50vw"
            />
            <div className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity"></div>
          </div>
          {PHOTOS.filter((_, i) => i >= 1 && i < 4).map((item, index) => (
            <div
              key={index}
              className={`relative rounded-md sm:rounded-xl overflow-hidden ${
                index >= 2 ? "block" : ""
              }`}
            >
              <div className="aspect-w-4 aspect-h-3">
                <Image
                  alt="photos"
                  fill
                  className="object-cover w-full h-full rounded-md sm:rounded-xl "
                  src={item || ""}
                  sizes="400px"
                />
              </div>

              {/* OVERLAY */}
              <div
                className="absolute inset-0 bg-neutral-900 bg-opacity-20 opacity-0 hover:opacity-100 transition-opacity cursor-pointer"
                onClick={handleOpenModalImageGallery}
              />
            </div>
          ))}

          <div
            className="absolute hidden md:flex md:items-center md:justify-center left-3 bottom-3 px-4 py-2 rounded-xl bg-neutral-100 text-neutral-500 cursor-pointer hover:bg-neutral-200 z-10"
            onClick={handleOpenModalImageGallery}
          >
            <Squares2X2Icon className="h-5 w-5" />
            <span className="ml-2 text-neutral-800 text-sm font-medium">
              {t("listingDetailShowAllPhotos")}
            </span>
          </div>
        </div>
      </header>

      {/* MAIn */}
      <main className="relative z-10 mt-11 flex flex-col lg:flex-row ">
        {/* CONTENT */}
        <div className="w-full lg:w-3/5 xl:w-2/3 space-y-8 lg:pr-10 lg:space-y-10">
          {renderSection1()}
          {renderSection2()}
          {renderSection3()}
          <SectionDateRange />

          {renderSection6()}
          {renderSection7()}
          {renderSection8()}
        </div>

        {/* SIDEBAR */}
        <div className="hidden lg:block flex-grow mt-14 lg:mt-0">
          <div className="sticky top-28">{renderSidebar()}</div>
        </div>
      </main>
    </div>
  );
};

const ListingExperiencesDetailPageWrapper = () => {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <ListingExperiencesDetailPage />
    </Suspense>
  );
};

export default ListingExperiencesDetailPageWrapper;
