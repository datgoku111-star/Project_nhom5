import type { StaticImageData } from "next/image";
import carUtilities1 from "@/images/carUtilities/1.png";
import carUtilities2 from "@/images/carUtilities/2.png";
import carUtilities3 from "@/images/carUtilities/3.png";
import carUtilities4 from "@/images/carUtilities/4.png";
import carUtilities5 from "@/images/carUtilities/5.png";
import carUtilities6 from "@/images/carUtilities/6.png";
import carUtilities7 from "@/images/carUtilities/7.png";
import carUtilities8 from "@/images/carUtilities/8.png";

export type CarFeatureIconKey =
  | "fuel"
  | "safety"
  | "power"
  | "key"
  | "screen"
  | "cruise"
  | "light"
  | "assist";

export interface LocalizedSpecText {
  en: string;
  vn: string;
}

export interface CarFeatureSpec {
  iconKey: CarFeatureIconKey;
  text: LocalizedSpecText;
}

export interface CarModelSpec {
  seats: number;
  transmission: LocalizedSpecText;
  luggage: number;
  luggageUnit: "bag" | "helmet";
  features: CarFeatureSpec[];
}

export const CAR_FEATURE_ICONS: Record<CarFeatureIconKey, StaticImageData> = {
  fuel: carUtilities1,
  safety: carUtilities2,
  power: carUtilities3,
  key: carUtilities4,
  screen: carUtilities5,
  cruise: carUtilities6,
  light: carUtilities7,
  assist: carUtilities8,
};

/**
 * Real-world per-model specifications for every vehicle in src/data/jsons/__carsListing.json.
 * Keyed by canonical JSON id so lookups stay deterministic across reloads and modal routes.
 */
export const CAR_SPECS_BY_ID: Record<string, CarModelSpec> = {
  "carsListing-1-toyota-vios": {
    seats: 5,
    transmission: { en: "Automatic (CVT)", vn: "Số tự động CVT" },
    luggage: 2,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.5L Dual VVT-i gasoline (~5.9L/100km combined)",
          vn: "Động cơ xăng 1.5L Dual VVT-i (~5,9L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Toyota Safety Sense: PCS pre-collision & LDA lane departure alert",
          vn: "Toyota Safety Sense: cảnh báo tiền va chạm (PCS) & lệch làn (LDA)",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "106 hp output paired with smooth CVT automatic gearbox",
          vn: "Công suất 106 mã lực, kết hợp hộp số tự động CVT mượt mà",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key entry & push-button engine start",
          vn: "Chìa khóa thông minh & khởi động bằng nút bấm",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "9-inch touchscreen (Apple CarPlay & Android Auto)",
          vn: "Màn hình cảm ứng 9 inch (Apple CarPlay & Android Auto)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Cruise control & rear parking sensors with backup camera",
          vn: "Ga tự động (Cruise Control), cảm biến lùi & camera sau",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Bi-LED projector headlights with LED daytime running lights",
          vn: "Đèn pha Bi-LED Projector kèm đèn LED chiếu sáng ban ngày",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "7 airbags, ABS/EBD/BA braking & VSC stability control",
          vn: "7 túi khí, phanh ABS/EBD/BA & cân bằng điện tử VSC",
        },
      },
    ],
  },
  "carsListing-2-honda-city": {
    seats: 5,
    transmission: { en: "Automatic (CVT)", vn: "Số tự động CVT" },
    luggage: 2,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.5L i-VTEC gasoline (~5.6L/100km combined)",
          vn: "Động cơ xăng 1.5L i-VTEC (~5,6L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Honda SENSING: CMBS braking, RDM & LKAS lane keeping",
          vn: "Honda SENSING: phanh giảm thiểu va chạm (CMBS) & giữ làn (LKAS)",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "119 hp naturally aspirated engine with paddle shifters",
          vn: "Công suất 119 mã lực kèm lẫy chuyển số thể thao trên vô-lăng",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key with remote engine start & walk-away auto lock",
          vn: "Chìa khóa thông minh, đề nổ từ xa & tự động khóa cửa",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "8-inch display audio (Apple CarPlay, Android Auto & 8 speakers)",
          vn: "Màn hình giải trí 8 inch (Apple CarPlay, Android Auto & 8 loa)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Adaptive Cruise Control (ACC) & Lead Car Departure Notice",
          vn: "Ga tự động thích ứng (ACC) & báo xe phía trước khởi hành",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Full LED headlights & fog lights with auto high beam",
          vn: "Đèn pha Full LED, đèn sương mù LED & pha/cos tự động",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "6 airbags, multi-angle rear camera & VSA stability assist",
          vn: "6 túi khí, camera lùi đa góc & cân bằng điện tử VSA",
        },
      },
    ],
  },
  "carsListing-3-hyundai-accent": {
    seats: 5,
    transmission: { en: "Automatic (IVT/6AT)", vn: "Số tự động" },
    luggage: 2,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.4L Kappa gasoline (~6.2L/100km combined)",
          vn: "Động cơ xăng 1.4L Kappa (~6,2L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ABS/EBD/BA braking, ESC stability & hill-start assist (HAC)",
          vn: "Phanh ABS/EBD/BA, cân bằng điện tử ESC & hỗ trợ khởi hành ngang dốc",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "100 hp city-tuned engine with smooth automatic shifting",
          vn: "Công suất 100 mã lực, vận hành êm ái trong nội thành",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key with push-button start & remote start",
          vn: "Chìa khóa thông minh, nút bấm khởi động & đề nổ từ xa",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "8-inch touchscreen with Apple CarPlay & Android Auto",
          vn: "Màn hình cảm ứng 8 inch hỗ trợ Apple CarPlay & Android Auto",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Cruise control & rear air conditioning vents",
          vn: "Ga tự động (Cruise Control) & cửa gió điều hòa hàng ghế sau",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Bi-Halogen projector headlights with LED DRLs",
          vn: "Đèn pha Projector kèm dải LED chiếu sáng ban ngày",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Rearview camera, rear parking sensors & 6 airbags",
          vn: "Camera lùi, cảm biến lùi & 6 túi khí an toàn",
        },
      },
    ],
  },
  "carsListing-4-kia-morning": {
    seats: 4,
    transmission: { en: "Automatic (4AT)", vn: "Số tự động 4 cấp" },
    luggage: 1,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.25L Kappa gasoline (~5.5L/100km combined)",
          vn: "Động cơ xăng 1.25L Kappa (~5,5L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ABS/EBD braking, dual front airbags & seatbelt pretensioners",
          vn: "Phanh ABS/EBD, 2 túi khí trước & dây đai an toàn tự căng",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "83 hp compact hatchback built for tight city streets",
          vn: "Công suất 83 mã lực, kích thước nhỏ gọn dễ xoay xở trong phố",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Keyless entry fob & power-folding side mirrors",
          vn: "Khóa cửa điều khiển từ xa & gương chiếu hậu gập điện",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "8-inch infotainment screen with Bluetooth & smartphone mirroring",
          vn: "Màn hình giải trí 8 inch kết nối Bluetooth & Apple CarPlay/Android Auto",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Light electric power steering for effortless urban parking",
          vn: "Vô-lăng trợ lực điện nhẹ nhàng, dễ đỗ xe ở không gian hẹp",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Projector headlights with LED daytime running signature",
          vn: "Đèn pha Projector kèm đèn LED định vị ban ngày",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Backup camera & rear parking sensors",
          vn: "Camera lùi & cảm biến hỗ trợ đỗ xe phía sau",
        },
      },
    ],
  },
  "carsListing-5-mazda-3": {
    seats: 5,
    transmission: { en: "Automatic (6AT)", vn: "Số tự động 6 cấp" },
    luggage: 2,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.5L Skyactiv-G gasoline (~6.0L/100km combined)",
          vn: "Động cơ xăng 1.5L Skyactiv-G (~6,0L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "i-Activsense suite: SBS smart braking & LDWS lane warning",
          vn: "Gói an toàn i-Activsense: phanh thông minh SBS & cảnh báo lệch làn",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "110 hp refined engine with G-Vectoring Control Plus",
          vn: "Công suất 110 mã lực kèm hệ thống kiểm soát gia tốc GVC Plus",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key entry, push start & electronic parking brake",
          vn: "Chìa khóa thông minh, nút bấm khởi động & phanh tay điện tử",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "8.8-inch widescreen Mazda Connect (Apple CarPlay & Android Auto)",
          vn: "Màn hình Mazda Connect 8,8 inch (Apple CarPlay & Android Auto)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Head-up display (HUD) & radar cruise control",
          vn: "Màn hình hiển thị kính lái HUD & ga tự động",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Full LED headlights with automatic leveling",
          vn: "Đèn pha LED tự động cân bằng góc chiếu",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "7 airbags, blind-spot monitoring (BSM) & rear cross-traffic alert",
          vn: "7 túi khí, cảnh báo điểm mù (BSM) & phương tiện cắt ngang sau",
        },
      },
    ],
  },
  "carsListing-6-mitsubishi-xpander": {
    seats: 7,
    transmission: { en: "Automatic (4AT/CVT)", vn: "Số tự động" },
    luggage: 4,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.5L MIVEC gasoline MPV (~6.9L/100km combined)",
          vn: "Động cơ xăng 1.5L MIVEC (~6,9L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ABS/EBD/BA braking, ASC stability control & hill-start assist",
          vn: "Phanh ABS/EBD/BA, cân bằng điện tử ASC & khởi hành ngang dốc",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "103 hp engine with 225mm high ground clearance for family trips",
          vn: "Công suất 103 mã lực, khoảng sáng gầm 225mm đi đường dài ổn định",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Keyless Operation System (KOS) & push-button start",
          vn: "Chìa khóa thông minh KOS & khởi động bằng nút bấm",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "9-inch touchscreen (Apple CarPlay & Android Auto)",
          vn: "Màn hình cảm ứng 9 inch hỗ trợ Apple CarPlay & Android Auto",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Cruise control & dual-zone roof air vents for all 3 rows",
          vn: "Ga tự động (Cruise Control) & cửa gió trần cho cả 3 hàng ghế",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "T-Shape LED headlights with LED daytime running lights",
          vn: "Đèn pha T-Shape LED kèm đèn LED định vị ban ngày",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Electronic parking brake (Auto Hold) & rearview camera",
          vn: "Phanh tay điện tử giữ phanh tự động (Auto Hold) & camera lùi",
        },
      },
    ],
  },
  "carsListing-7-honda-crv": {
    seats: 7,
    transmission: { en: "Automatic (CVT)", vn: "Số tự động CVT" },
    luggage: 4,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.5L VTEC Turbo gasoline SUV (~7.3L/100km combined)",
          vn: "Động cơ xăng 1.5L VTEC Turbo (~7,3L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Honda SENSING: CMBS braking, RDM & LKAS lane keeping assist",
          vn: "Honda SENSING: phanh CMBS, giữ làn LKAS & chống lệch làn RDM",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "188 hp turbocharged engine with smooth CVT delivery",
          vn: "Động cơ tăng áp 188 mã lực mạnh mẽ, vượt dốc thoải mái",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key with remote start & hands-free power tailgate",
          vn: "Chìa khóa thông minh, đề nổ từ xa & cốp điện rảnh tay",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "9-inch touchscreen (Apple CarPlay, Android Auto & 3-row USB ports)",
          vn: "Màn hình 9 inch (Apple CarPlay, Android Auto & cổng sạc 3 hàng ghế)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Adaptive Cruise Control with Low-Speed Follow (LSF)",
          vn: "Ga tự động thích ứng kèm bám đuổi tốc độ thấp (LSF)",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Full LED headlights with active cornering & auto high beam",
          vn: "Đèn pha Full LED tự động thích ứng góc chiếu",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "8 airbags, LaneWatch camera & 360-degree parking assist",
          vn: "8 túi khí, camera quan sát làn LaneWatch & hỗ trợ đỗ xe toàn cảnh",
        },
      },
    ],
  },
  "carsListing-8-toyota-innova": {
    seats: 7,
    transmission: { en: "Automatic (CVT/6AT)", vn: "Số tự động" },
    luggage: 4,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "2.0L Dynamic Force gasoline MPV (~7.9L/100km combined)",
          vn: "Động cơ xăng 2.0L (~7,9L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ABS/EBD/BA braking, VSC stability control & hill-start assist",
          vn: "Phanh ABS/EBD/BA, cân bằng điện tử VSC & hỗ trợ ngang dốc HAC",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "172 hp 2.0L engine built for full-load family touring",
          vn: "Công suất 172 mã lực, chở đủ 7 người và hành lý vẫn êm ái",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key entry, push-button start & power-folding mirrors",
          vn: "Chìa khóa thông minh, nút bấm khởi động & gương gập điện",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "9-inch touchscreen (Apple CarPlay & Android Auto)",
          vn: "Màn hình cảm ứng 9 inch hỗ trợ Apple CarPlay & Android Auto",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Independent front & rear air conditioning for all 3 rows",
          vn: "Điều hòa 2 dàn lạnh độc lập phủ đều cả 3 hàng ghế",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "LED projector headlights with automatic light control",
          vn: "Đèn pha LED Projector bật/tắt tự động",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "6 airbags, rear parking sensors & wide-angle backup camera",
          vn: "6 túi khí, cảm biến đỗ xe & camera lùi góc rộng",
        },
      },
    ],
  },
  "carsListing-9-honda-vision": {
    seats: 2,
    transmission: { en: "Automatic (CVT scooter)", vn: "Tay ga tự động" },
    luggage: 1,
    luggageUnit: "helmet",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "109.5cc eSP air-cooled engine (~1.85L/100km)",
          vn: "Động cơ xăng 109,5cc eSP tiết kiệm (~1,85L/100km)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Combi Brake System (CBS) for balanced front/rear stopping",
          vn: "Hệ thống phanh kết hợp CBS an toàn khi phanh gấp",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "8.8 hp lightweight 96kg scooter easy for city traffic",
          vn: "Công suất 8,8 mã lực, trọng lượng nhẹ 96kg dễ điều khiển",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Honda Smart Key with anti-theft alarm & bike finder",
          vn: "Khóa thông minh Smart Key chống trộm & tìm xe trong bãi",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Under-seat U-Box storage (fits 1 half-face helmet + USB port)",
          vn: "Cốp xe rộng kèm hộc đồ phía trước & cổng sạc tiện lợi",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Idling Stop system automatically saves fuel at red lights",
          vn: "Hệ thống ngắt động cơ tạm thời (Idling Stop) khi dừng đèn đỏ",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Always-on headlight with sharp LED position lights",
          vn: "Đèn chiếu sáng phía trước luôn sáng kèm định vị LED",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Includes 2 certified helmets & rain ponchos upon pickup",
          vn: "Trang bị sẵn 2 mũ bảo hiểm đạt chuẩn & áo mưa khi nhận xe",
        },
      },
    ],
  },
  "carsListing-10-honda-sh-150i": {
    seats: 2,
    transmission: { en: "Automatic (CVT scooter)", vn: "Tay ga tự động" },
    luggage: 1,
    luggageUnit: "helmet",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "156.9cc eSP+ liquid-cooled engine (~2.24L/100km)",
          vn: "Động cơ xăng 156,9cc eSP+ làm mát bằng dung dịch (~2,24L/100km)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "2-channel ABS disc brakes on front & rear wheels",
          vn: "Phanh đĩa ABS 2 kênh chống bó cứng bánh trước & sau",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "16.6 hp smooth 4-valve engine for effortless urban & bridge rides",
          vn: "Công suất 16,6 mã lực, tăng tốc mượt mà và đầm chắc",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Honda Smart Key with front fuel-cap release",
          vn: "Khóa thông minh Smart Key & nắp bình xăng phía trước tiện lợi",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Full LCD digital meter with USB charging port inside 28L trunk",
          vn: "Đồng hồ Full LCD, cốp 28L rộng rãi có cổng sạc USB",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Honda Selectable Torque Control (HSTC) & Idling Stop",
          vn: "Kiểm soát lực kéo HSTC chống trượt & Idling Stop",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Full LED dual headlight, position & tail lighting",
          vn: "Hệ thống đèn Full LED trước/sau sang trọng & bám đường",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Includes 2 certified helmets & rain ponchos upon pickup",
          vn: "Trang bị sẵn 2 mũ bảo hiểm đạt chuẩn & áo mưa khi nhận xe",
        },
      },
    ],
  },
  "carsListing-11-vespa-primavera": {
    seats: 2,
    transmission: { en: "Automatic (CVT scooter)", vn: "Tay ga tự động" },
    luggage: 1,
    luggageUnit: "helmet",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "124.5cc i-Get air-cooled 3-valve engine (~2.6L/100km)",
          vn: "Động cơ xăng 124,5cc i-Get 3 van (~2,6L/100km)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Front wheel ABS disc brake for confident wet-road stopping",
          vn: "Phanh đĩa bánh trước tích hợp chống bó cứng ABS",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "10.6 hp refined engine on classic monocoque steel body",
          vn: "Công suất 10,6 mã lực trên khung thép liền khối đặc trưng Ý",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Immobilizer anti-theft key & electric seat opener",
          vn: "Chìa khóa từ chống trộm Immobilizer & nút mở yên điện",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Analog-LCD cluster & front glove box with USB charging port",
          vn: "Đồng hồ Analog kết hợp LCD & hộc đồ trước có cổng sạc USB",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "12-inch 5-spoke wheels tuned for comfortable city cruising",
          vn: "Mâm xe 12 inch cân bằng êm ái khi dạo phố",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Round LED headlight & signature LED taillight",
          vn: "Đèn pha LED tròn cổ điển & cụm đèn hậu LED nổi bật",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Includes 2 classic helmets & rain ponchos upon pickup",
          vn: "Trang bị sẵn 2 mũ bảo hiểm & áo mưa khi nhận xe",
        },
      },
    ],
  },
  "carsListing-12-yamaha-exciter": {
    seats: 2,
    transmission: { en: "Manual (5-speed clutch)", vn: "Số sàn / Côn tay" },
    luggage: 1,
    luggageUnit: "helmet",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "134.4cc liquid-cooled 4-valve gasoline (~2.0L/100km)",
          vn: "Động cơ xăng 134,4cc làm mát bằng dung dịch (~2,0L/100km)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Hydraulic front & rear disc brakes for crisp control",
          vn: "Hệ thống phanh đĩa thủy lực cả bánh trước & sau",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "12.5 hp agile underbone with responsive 5-speed manual clutch",
          vn: "Công suất 12,5 mã lực, côn tay 5 cấp phản hồi nhanh nhạy",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Mechanical lock with shutter key guard & electric starter",
          vn: "Ổ khóa cơ có nắp từ bảo vệ & nút đề điện",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Sporty analog tachometer with gear-position indicator",
          vn: "Cụm đồng hồ thể thao hiển thị cấp số rõ ràng",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Central monoshock rear suspension built for coastal & hill roads",
          vn: "Giảm xóc sau Monoshock bám đường tốt trên cung đường đèo & ven biển",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Dual-position front lights & compact aerodynamic fairing",
          vn: "Đèn chiếu sáng sắc nét cùng dàn áo khí động học gọn gàng",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Includes 2 certified helmets & basic tool kit under seat",
          vn: "Trang bị sẵn 2 mũ bảo hiểm đạt chuẩn & bộ dụng cụ cơ bản",
        },
      },
    ],
  },
  "carsListing-13-mazda-cx5": {
    seats: 5,
    transmission: { en: "Automatic (6AT)", vn: "Số tự động 6 cấp" },
    luggage: 3,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "2.0L Skyactiv-G gasoline SUV (~7.1L/100km combined)",
          vn: "Động cơ xăng 2.0L Skyactiv-G (~7,1L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "i-Activsense: blind-spot monitor (BSM) & lane-keep assist",
          vn: "Gói an toàn i-Activsense: cảnh báo điểm mù (BSM) & giữ làn",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "154 hp refined crossover with G-Vectoring Control Plus",
          vn: "Công suất 154 mã lực kèm kiểm soát gia tốc GVC Plus",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key entry, push-button start & power tailgate",
          vn: "Chìa khóa thông minh, nút bấm khởi động & cốp điện",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "8-inch Mazda Connect (Apple CarPlay, Android Auto & Bose audio)",
          vn: "Màn hình Mazda Connect 8 inch (Apple CarPlay, Android Auto & loa Bose)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Head-up display (HUD) & radar cruise control",
          vn: "Màn hình kính lái HUD & ga tự động thích ứng",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Adaptive LED projector headlights with auto leveling",
          vn: "Đèn pha LED thích ứng tự động cân bằng góc chiếu",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "6 airbags, 360-degree camera & electronic parking brake",
          vn: "6 túi khí, camera 360 độ & phanh tay điện tử Auto Hold",
        },
      },
    ],
  },
  "carsListing-14-toyota-corolla-cross": {
    seats: 5,
    transmission: { en: "Automatic (CVT)", vn: "Số tự động CVT" },
    luggage: 3,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.8L Dual VVT-i gasoline (~6.8L/100km combined)",
          vn: "Động cơ xăng 1.8L Dual VVT-i (~6,8L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ABS/EBD/BA braking, VSC stability control & hill-start assist",
          vn: "Phanh ABS/EBD/BA, cân bằng điện tử VSC & hỗ trợ ngang dốc HAC",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "138 hp smooth engine paired with CVT transmission",
          vn: "Công suất 138 mã lực kết hợp hộp số tự động CVT êm ái",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key entry, push-button start & auto-folding mirrors",
          vn: "Chìa khóa thông minh, nút bấm khởi động & gương gập tự động",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "9-inch touchscreen (Apple CarPlay & Android Auto)",
          vn: "Màn hình cảm ứng 9 inch (Apple CarPlay & Android Auto)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Cruise control & rear air conditioning vents",
          vn: "Ga tự động (Cruise Control) & cửa gió điều hòa hàng sau",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Bi-Halogen projector headlights with LED daytime lights",
          vn: "Đèn pha Projector kèm dải LED chiếu sáng ban ngày",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "7 airbags, rear parking sensors & backup camera",
          vn: "7 túi khí, cảm biến đỗ xe & camera lùi",
        },
      },
    ],
  },
  "carsListing-15-kia-seltos": {
    seats: 5,
    transmission: { en: "Automatic (CVT/7DCT)", vn: "Số tự động" },
    luggage: 3,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.5L Smartstream gasoline SUV (~6.3L/100km combined)",
          vn: "Động cơ xăng 1.5L Smartstream (~6,3L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ABS/EBD/BA braking, ESC stability & hill-start assist",
          vn: "Phanh ABS/EBD/BA, cân bằng điện tử ESC & hỗ trợ ngang dốc",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "113 hp urban-friendly engine with selectable drive modes",
          vn: "Công suất 113 mã lực kèm các chế độ lái linh hoạt",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key with remote engine start & push-button start",
          vn: "Chìa khóa thông minh, đề nổ từ xa & nút bấm khởi động",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "10.25-inch touchscreen (Apple CarPlay & Android Auto)",
          vn: "Màn hình giải trí 10,25 inch (Apple CarPlay & Android Auto)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Cruise control & ventilated front seats on higher trims",
          vn: "Ga tự động & cửa gió điều hòa sau rộng thoáng",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Full LED headlights & Star Map LED daytime signature",
          vn: "Đèn pha Full LED kèm dải định vị ban ngày LED hiện đại",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "6 airbags, rear camera & tire pressure monitoring (TPMS)",
          vn: "6 túi khí, camera lùi & cảm biến áp suất lốp (TPMS)",
        },
      },
    ],
  },
  "carsListing-16-hyundai-tucson": {
    seats: 5,
    transmission: { en: "Automatic (6AT)", vn: "Số tự động 6 cấp" },
    luggage: 3,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "2.0L Smartstream gasoline (~7.5L/100km combined)",
          vn: "Động cơ xăng 2.0L Smartstream (~7,5L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Hyundai SmartSense: lane keeping & forward collision alert",
          vn: "Hyundai SmartSense: giữ làn đường & cảnh báo tiền va chạm",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "154 hp smooth crossover ideal for highway cruising",
          vn: "Công suất 154 mã lực, đầm chắc và êm ái trên đường trường",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key with remote start & hands-free smart tailgate",
          vn: "Chìa khóa thông minh, đề nổ từ xa & cốp điện thông minh",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "12.3-inch panoramic display (Apple CarPlay & Android Auto)",
          vn: "Màn hình đôi 12,3 inch (Apple CarPlay & Android Auto)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Smart Cruise Control & dual-zone automatic climate control",
          vn: "Ga tự động thông minh & điều hòa tự động 2 vùng",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Parametric hidden LED DRLs & LED projector headlamps",
          vn: "Đèn LED định vị ẩn đặc trưng & đèn pha LED Projector",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "6 airbags, 360-degree camera & blind-spot view monitor",
          vn: "6 túi khí, camera 360 độ & hiển thị điểm mù trên màn hình",
        },
      },
    ],
  },
  "carsListing-17-vinfast-vf6": {
    seats: 5,
    transmission: { en: "Single-speed EV", vn: "Động cơ điện 1 cấp" },
    luggage: 3,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "100% electric SUV (~380–399 km WLTP range per charge)",
          vn: "Xe thuần điện (~380–399 km/lần sạc theo chuẩn WLTP)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ESC stability, ABS/EBD braking & lane departure assist",
          vn: "Cân bằng điện tử ESC, phanh ABS/EBD & hỗ trợ giữ làn",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "174–201 hp quiet electric motor with instant torque",
          vn: "Động cơ điện 174–201 mã lực êm ái, không tiếng ồn máy",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Keyless entry fob, push-button start & app connectivity",
          vn: "Khóa thông minh không chìa & điều khiển qua ứng dụng VinFast",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "12.9-inch central touchscreen with voice assistant",
          vn: "Màn hình trung tâm 12,9 inch kèm trợ lý ảo tiếng Việt",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Adaptive cruise control & regenerative braking modes",
          vn: "Ga tự động thích ứng & chế độ phanh tái sinh năng lượng",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Signature wing-shaped LED daytime running lights",
          vn: "Dải đèn LED định vị hình cánh chim đặc trưng & pha LED",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "8 airbags, 360-degree camera & rear cross-traffic alert",
          vn: "8 túi khí, camera 360 độ & cảnh báo phương tiện cắt ngang",
        },
      },
    ],
  },
  "carsListing-18-ford-everest": {
    seats: 7,
    transmission: { en: "Automatic (10AT/6AT)", vn: "Số tự động" },
    luggage: 4,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "2.0L Turbo Diesel 7-seat SUV (~7.8L/100km combined)",
          vn: "Động cơ dầu 2.0L Turbo mạnh mẽ (~7,8L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Pre-Collision Assist, AEB braking & lane-keeping system",
          vn: "Hỗ trợ tiền va chạm, phanh khẩn cấp AEB & giữ làn đường",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "170–210 hp strong torque tuned for hills & long tours",
          vn: "Công suất 170–210 mã lực, mô-men xoắn lớn leo đèo dễ dàng",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key entry, push start & hands-free power liftgate",
          vn: "Chìa khóa thông minh, nút bấm khởi động & cốp điện rảnh tay",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "12-inch vertical SYNC 4A touchscreen (wireless CarPlay/Android Auto)",
          vn: "Màn hình dọc SYNC 4A 12 inch (CarPlay/Android Auto không dây)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Adaptive Cruise Control with Stop & Go & panoramic sunroof",
          vn: "Ga tự động thích ứng có Stop & Go & cửa sổ trời toàn cảnh",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "C-Clamp LED projector headlights with auto high beam",
          vn: "Đèn pha LED hình chữ C nổi bật kèm pha/cos tự động",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "7 airbags, 360-degree camera & active park assist",
          vn: "7 túi khí, camera 360 độ & hỗ trợ đỗ xe tự động",
        },
      },
    ],
  },
  "carsListing-19-kia-carnival": {
    seats: 7,
    transmission: { en: "Automatic (8AT)", vn: "Số tự động 8 cấp" },
    luggage: 5,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "2.2L Smartstream Diesel MPV (~6.7L/100km combined)",
          vn: "Động cơ dầu 2.2L Smartstream êm ái (~6,7L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Safe Exit Assist, FCA braking & lane-following assist",
          vn: "Hỗ trợ mở cửa an toàn, phanh FCA & giữ làn đường",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "199 hp torque-rich engine built for full 7-adult touring",
          vn: "Công suất 199 mã lực, chở đủ 7 người lớn & hành lý rất nhẹ nhàng",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Dual smart power sliding doors & hands-free tailgate",
          vn: "Cửa lùa điện thông minh 2 bên & cốp sau mở điện tự động",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Dual 12.3-inch curved display (Apple CarPlay & Android Auto)",
          vn: "Màn hình đôi cong 12,3 inch (Apple CarPlay & Android Auto)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Tri-zone climate control & captain chairs in 2nd row",
          vn: "Điều hòa tự động 3 vùng & ghế thương gia hàng thứ 2",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Full LED projector headlights with wide light-bar tail lamp",
          vn: "Cụm đèn Full LED sắc nét & dải đèn hậu LED nối liền",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "7 airbags, 360-degree camera & blind-spot view monitor",
          vn: "7 túi khí, camera 360 độ & cảnh báo điểm mù trên đồng hồ",
        },
      },
    ],
  },
  "carsListing-20-suzuki-xl7": {
    seats: 7,
    transmission: { en: "Automatic (4AT)", vn: "Số tự động 4 cấp" },
    luggage: 4,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.5L K15B gasoline MPV (~6.4L/100km combined)",
          vn: "Động cơ xăng 1.5L K15B tiết kiệm (~6,4L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ABS/EBD braking, ESP stability control & hill-hold control",
          vn: "Phanh ABS/EBD, cân bằng điện tử ESP & hỗ trợ khởi hành ngang dốc",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "103 hp practical engine with 200mm SUV-style clearance",
          vn: "Công suất 103 mã lực, khoảng sáng gầm 200mm linh hoạt",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key entry & push-button engine start",
          vn: "Chìa khóa thông minh & khởi động bằng nút bấm",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "10-inch touchscreen display (Apple CarPlay & Android Auto)",
          vn: "Màn hình cảm ứng 10 inch (Apple CarPlay & Android Auto)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Rear roof-mounted AC vents cooling all 3 rows quickly",
          vn: "Điều hòa cửa gió trần làm mát nhanh cho cả 3 hàng ghế",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "LED reflector headlights with LED daytime running lights",
          vn: "Đèn pha LED kèm dải LED chiếu sáng ban ngày",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Dual front airbags, rear parking sensors & backup camera",
          vn: "2 túi khí trước, cảm biến lùi & camera sau",
        },
      },
    ],
  },
  "carsListing-21-mercedes-c200": {
    seats: 5,
    transmission: { en: "Automatic (9G-TRONIC)", vn: "Số tự động 9 cấp" },
    luggage: 3,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "1.5L Turbo Mild-Hybrid (EQ Boost, ~7.2L/100km combined)",
          vn: "Động cơ 1.5L Turbo Mild-Hybrid (~7,2L/100km hỗn hợp)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Active Brake Assist, Attention Assist & Pre-Safe system",
          vn: "Hỗ trợ phanh chủ động, cảnh báo tập trung & bảo vệ Pre-Safe",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "204 hp smooth executive sedan with 9-speed automatic gearbox",
          vn: "Công suất 204 mã lực kết hợp hộp số tự động 9G-TRONIC mượt mà",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Keyless-Go comfort access & power trunk closing",
          vn: "Khởi động/mở cửa không chìa Keyless-Go & cốp điện",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "11.9-inch portrait MBUX touchscreen (wireless CarPlay/Android Auto)",
          vn: "Màn hình dọc MBUX 11,9 inch (CarPlay/Android Auto không dây)",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Cruise control, 64-color ambient lighting & dual-zone AC",
          vn: "Ga tự động, đèn viền nội thất 64 màu & điều hòa 2 vùng",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "High-Performance LED headlights with adaptive high beam",
          vn: "Đèn pha LED High-Performance tự động thích ứng",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "7 airbags, active parking assist & wide-angle rear camera",
          vn: "7 túi khí, hỗ trợ đỗ xe chủ động & camera lùi góc rộng",
        },
      },
    ],
  },
  "carsListing-22-honda-lead-125": {
    seats: 2,
    transmission: { en: "Automatic (CVT scooter)", vn: "Tay ga tự động" },
    luggage: 2,
    luggageUnit: "helmet",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "124.8cc eSP+ 4-valve engine (~2.16L/100km)",
          vn: "Động cơ xăng 124,8cc eSP+ 4 van (~2,16L/100km)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Combi Brake System (CBS) for smooth urban braking",
          vn: "Hệ thống phanh kết hợp CBS an toàn khi dừng gấp",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "11 hp smooth engine with low seat height for easy stops",
          vn: "Công suất 11 mã lực êm ái, chiều cao yên thấp dễ chống chân",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Honda Smart Key with alarm & front fuel-cap switch",
          vn: "Khóa thông minh Smart Key chống trộm & mở nắp xăng phía trước",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Extra-large 37L under-seat trunk (fits 2 helmets) + USB port",
          vn: "Cốp xe siêu rộng 37L (vừa 2 mũ bảo hiểm) & cổng sạc USB",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Idling Stop auto shut-off saves fuel in city traffic",
          vn: "Ngắt động cơ tạm thời (Idling Stop) tiết kiệm xăng đèn đỏ",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Full LED front headlight with sharp daytime signature",
          vn: "Đèn pha LED sáng rõ kèm dải định vị ban ngày",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Includes 2 certified helmets & rain ponchos upon pickup",
          vn: "Trang bị sẵn 2 mũ bảo hiểm đạt chuẩn & áo mưa khi nhận xe",
        },
      },
    ],
  },
  "carsListing-23-yamaha-grande": {
    seats: 2,
    transmission: { en: "Automatic (CVT hybrid)", vn: "Tay ga Hybrid tự động" },
    luggage: 2,
    luggageUnit: "helmet",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "125cc Blue Core Hybrid engine (~1.66L/100km ultra-saving)",
          vn: "Động cơ 125cc Blue Core Hybrid siêu tiết kiệm (~1,66L/100km)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Front disc brake with ABS on higher trims for city safety",
          vn: "Phanh đĩa trước an toàn (bản ABS chống bó cứng)",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "Hybrid power-assist start on a featherlight 101kg body",
          vn: "Trợ lực điện Hybrid khi đề pa, trọng lượng nhẹ 101kg",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart Key system with front refueling lid convenience",
          vn: "Khóa thông minh Smart Key & nắp bình xăng phía trước tiện lợi",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Digital TFT/LCD gauge & spacious 27L lit under-seat trunk",
          vn: "Đồng hồ kỹ thuật số & cốp 27L rộng có đèn chiếu sáng",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Stop & Start system automatically pauses engine at red lights",
          vn: "Hệ thống ngắt động cơ tạm thời Stop & Start êm ái",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Full LED diamond-style headlight & sleek taillight",
          vn: "Cụm đèn pha Full LED kiểu kim cương sang trọng",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Includes 2 certified helmets & rain ponchos upon pickup",
          vn: "Trang bị sẵn 2 mũ bảo hiểm đạt chuẩn & áo mưa khi nhận xe",
        },
      },
    ],
  },
  "carsListing-24-piaggio-liberty": {
    seats: 2,
    transmission: { en: "Automatic (CVT scooter)", vn: "Tay ga tự động" },
    luggage: 1,
    luggageUnit: "helmet",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: "124.5cc i-Get 3-valve fuel-injected engine (~2.7L/100km)",
          vn: "Động cơ xăng 124,5cc i-Get 3 van phun xăng điện tử (~2,7L/100km)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "Front wheel ABS disc brake for confident wet-road stops",
          vn: "Phanh đĩa bánh trước tích hợp chống bó cứng ABS",
        },
      },
      {
        iconKey: "power",
        text: {
          en: "10.3 hp crisp city scooter with agile Italian chassis",
          vn: "Công suất 10,3 mã lực, khung xe Ý cân bằng và đầm chắc",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Immobilizer anti-theft key & handlebar electric seat latch",
          vn: "Chìa khóa từ chống trộm Immobilizer & nút mở yên trên ghi-đông",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Analog-LCD cluster & front glove compartment with USB option",
          vn: "Đồng hồ Analog kết hợp LCD & hộc đồ trước tiện dụng",
        },
      },
      {
        iconKey: "cruise",
        text: {
          en: "Tall 16-inch front wheel smooths out uneven city streets",
          vn: "Bánh trước lớn 16 inch vượt ổ gà và vỉa hè êm ái",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Signature LED daytime position lights & bright headlamp",
          vn: "Dải định vị LED đặc trưng & đèn pha chiếu sáng rõ nét",
        },
      },
      {
        iconKey: "assist",
        text: {
          en: "Includes 2 certified helmets & rain ponchos upon pickup",
          vn: "Trang bị sẵn 2 mũ bảo hiểm đạt chuẩn & áo mưa khi nhận xe",
        },
      },
    ],
  },
};

const CAR_TITLE_TO_ID: Record<string, string> = {
  "toyota vios 1.5g": "carsListing-1-toyota-vios",
  "honda city rs": "carsListing-2-honda-city",
  "hyundai accent": "carsListing-3-hyundai-accent",
  "kia morning (picanto)": "carsListing-4-kia-morning",
  "mazda 3 sedan": "carsListing-5-mazda-3",
  "mitsubishi xpander": "carsListing-6-mitsubishi-xpander",
  "honda cr-v": "carsListing-7-honda-crv",
  "toyota innova": "carsListing-8-toyota-innova",
  "honda vision 110": "carsListing-9-honda-vision",
  "honda sh 150i": "carsListing-10-honda-sh-150i",
  "vespa primavera 125": "carsListing-11-vespa-primavera",
  "yamaha exciter 135": "carsListing-12-yamaha-exciter",
  "mazda cx-5": "carsListing-13-mazda-cx5",
  "toyota corolla cross 1.8g": "carsListing-14-toyota-corolla-cross",
  "kia seltos": "carsListing-15-kia-seltos",
  "hyundai tucson": "carsListing-16-hyundai-tucson",
  "vinfast vf 6": "carsListing-17-vinfast-vf6",
  "ford everest titanium": "carsListing-18-ford-everest",
  "kia carnival": "carsListing-19-kia-carnival",
  "suzuki xl7": "carsListing-20-suzuki-xl7",
  "mercedes-benz c 200": "carsListing-21-mercedes-c200",
  "honda lead 125": "carsListing-22-honda-lead-125",
  "yamaha grande 125": "carsListing-23-yamaha-grande",
  "piaggio liberty 125": "carsListing-24-piaggio-liberty",
};

// Matches the array order of src/data/jsons/__carsListing.json when listings.ts replaces id with carsListing_${index}_
const CAR_INDEX_TO_ID: string[] = [
  "carsListing-1-toyota-vios",
  "carsListing-2-honda-city",
  "carsListing-3-hyundai-accent",
  "carsListing-4-kia-morning",
  "carsListing-5-mazda-3",
  "carsListing-6-mitsubishi-xpander",
  "carsListing-7-honda-crv",
  "carsListing-8-toyota-innova",
  "carsListing-9-honda-vision",
  "carsListing-10-honda-sh-150i",
  "carsListing-11-vespa-primavera",
  "carsListing-12-yamaha-exciter",
  "carsListing-13-mazda-cx5",
  "carsListing-14-toyota-corolla-cross",
  "carsListing-15-kia-seltos",
  "carsListing-16-hyundai-tucson",
  "carsListing-17-vinfast-vf6",
  "carsListing-18-ford-everest",
  "carsListing-19-kia-carnival",
  "carsListing-20-suzuki-xl7",
  "carsListing-21-mercedes-c200",
  "carsListing-22-honda-lead-125",
  "carsListing-23-yamaha-grande",
  "carsListing-24-piaggio-liberty",
];

function buildCategoryFallback(
  type?: string | null,
  seats?: number,
  gearshift?: string | null
): CarModelSpec {
  const normalizedType = (type || "").trim().toLowerCase();
  const isManual = (gearshift || "").toLowerCase().includes("manual");

  if (normalizedType === "motorbike") {
    return {
      seats: seats || 2,
      transmission: isManual
        ? { en: "Manual gearbox", vn: "Số sàn / Côn tay" }
        : { en: "Automatic (CVT scooter)", vn: "Tay ga tự động" },
      luggage: 1,
      luggageUnit: "helmet",
      features: [
        {
          iconKey: "fuel",
          text: {
            en: "Fuel-efficient gasoline engine (~2.0L/100km)",
            vn: "Động cơ xăng tiết kiệm nhiên liệu (~2,0L/100km)",
          },
        },
        {
          iconKey: "safety",
          text: {
            en: "Front disc brake & dependable rear brake",
            vn: "Phanh đĩa trước & phanh sau an toàn",
          },
        },
        {
          iconKey: "power",
          text: {
            en: "Agile urban handling & comfortable seat height",
            vn: "Vận hành linh hoạt trong phố, tư thế ngồi thoải mái",
          },
        },
        {
          iconKey: "key",
          text: {
            en: "Anti-theft steering lock & electric starter",
            vn: "Khóa chống trộm & khởi động điện tiện lợi",
          },
        },
        {
          iconKey: "screen",
          text: {
            en: "Clear instrument cluster & practical under-seat storage",
            vn: "Đồng hồ hiển thị rõ nét & cốp đựng đồ tiện dụng",
          },
        },
        {
          iconKey: "assist",
          text: {
            en: "Includes 2 certified helmets & rain ponchos",
            vn: "Trang bị sẵn 2 mũ bảo hiểm & áo mưa khi nhận xe",
          },
        },
      ],
    };
  }

  const isLarge =
    normalizedType === "suv" ||
    normalizedType === "van" ||
    normalizedType === "large" ||
    (seats || 0) >= 7;
  const isSmall = normalizedType === "small" || (seats || 0) <= 4;

  return {
    seats: seats || (isLarge ? 7 : isSmall ? 4 : 5),
    transmission: isManual
      ? { en: "Manual gearbox", vn: "Số sàn" }
      : { en: "Automatic gearbox", vn: "Số tự động" },
    luggage: isLarge ? 4 : isSmall ? 1 : 2,
    luggageUnit: "bag",
    features: [
      {
        iconKey: "fuel",
        text: {
          en: isLarge
            ? "Gasoline family powertrain (~7.0–8.0L/100km)"
            : "Fuel-efficient gasoline engine (~5.5–6.5L/100km)",
          vn: isLarge
            ? "Động cơ xăng mạnh mẽ cho gia đình (~7,0–8,0L/100km)"
            : "Động cơ xăng tiết kiệm nhiên liệu (~5,5–6,5L/100km)",
        },
      },
      {
        iconKey: "safety",
        text: {
          en: "ABS/EBD braking & electronic stability control",
          vn: "Phanh ABS/EBD & hệ thống cân bằng điện tử",
        },
      },
      {
        iconKey: "power",
        text: {
          en: isLarge
            ? "Spacious 7-seat cabin with strong highway comfort"
            : "Smooth everyday ride tuned for city & weekend trips",
          vn: isLarge
            ? "Khoang 7 chỗ rộng rãi, đầm chắc trên đường trường"
            : "Vận hành êm ái cho phố thị & chuyến đi cuối tuần",
        },
      },
      {
        iconKey: "key",
        text: {
          en: "Smart key entry & push-button start",
          vn: "Chìa khóa thông minh & khởi động bằng nút bấm",
        },
      },
      {
        iconKey: "screen",
        text: {
          en: "Touchscreen display (Apple CarPlay & Android Auto)",
          vn: "Màn hình cảm ứng giải trí (Apple CarPlay & Android Auto)",
        },
      },
      {
        iconKey: "light",
        text: {
          en: "Modern LED daytime running lights & rear camera",
          vn: "Đèn định vị LED ban ngày & camera hỗ trợ lùi xe",
        },
      },
    ],
  };
}

export function getCarSpecs({
  id,
  title,
  type,
  seats,
  gearshift,
}: {
  id?: string | number | null;
  title?: string | null;
  type?: string | null;
  seats?: number | null;
  gearshift?: string | null;
}): CarModelSpec {
  const idStr = id ? String(id).trim() : "";
  if (idStr && CAR_SPECS_BY_ID[idStr]) {
    return CAR_SPECS_BY_ID[idStr];
  }

  const indexMatch = /^carsListing_(\d+)_$/.exec(idStr);
  if (indexMatch) {
    const mappedId = CAR_INDEX_TO_ID[Number(indexMatch[1])];
    if (mappedId && CAR_SPECS_BY_ID[mappedId]) {
      return CAR_SPECS_BY_ID[mappedId];
    }
  }

  const normalizedTitle = (title || "").trim().toLowerCase();
  if (normalizedTitle && CAR_TITLE_TO_ID[normalizedTitle]) {
    return CAR_SPECS_BY_ID[CAR_TITLE_TO_ID[normalizedTitle]];
  }

  // Fuzzy match by model substring for URLs carrying shortened titles
  for (const [modelTitle, modelId] of Object.entries(CAR_TITLE_TO_ID)) {
    if (
      normalizedTitle &&
      (modelTitle.includes(normalizedTitle) || normalizedTitle.includes(modelTitle))
    ) {
      return CAR_SPECS_BY_ID[modelId];
    }
  }

  return buildCategoryFallback(type, seats ?? undefined, gearshift);
}
