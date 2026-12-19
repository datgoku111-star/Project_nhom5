export const PRESIDENTIAL_SUITE_UNICORN_GALLERY: string[] = [
  "/images/rooms/presidential-suite-unicorn/1.png",
  "/images/rooms/presidential-suite-unicorn/2.png",
  "/images/rooms/presidential-suite-unicorn/3.png",
  "/images/rooms/presidential-suite-unicorn/4.png",
];

export const PREMIUM_DELUXE_HOLIDAY_INN_GALLERY: string[] = [
  "/images/rooms/premium-deluxe-holiday-inn/1.jpg",
  "/images/rooms/premium-deluxe-holiday-inn/2.jpg",
  "/images/rooms/premium-deluxe-holiday-inn/3.jpg",
  "/images/rooms/premium-deluxe-holiday-inn/4.jpg",
];

export const STANDARD_CEDARS_GALLERY: string[] = [
  "/images/rooms/standard-cedars/1.jpg",
  "/images/rooms/standard-cedars/2.jpg",
  "/images/rooms/standard-cedars/3.jpg",
  "/images/rooms/standard-cedars/4.jpg",
];

export const EXECUTIVE_SUITE_HALF_MOON_GALLERY: string[] = [
  "/images/rooms/executive-suite-half-moon/1.jpg",
  "/images/rooms/executive-suite-half-moon/2.jpg",
  "/images/rooms/executive-suite-half-moon/3.jpg",
  "/images/rooms/executive-suite-half-moon/4.jpg",
];

export const FAMILY_SUITE_WHITE_HORSE_GALLERY: string[] = [
  "/images/rooms/family-suite-white-horse/1.jpg",
  "/images/rooms/family-suite-white-horse/2.jpg",
  "/images/rooms/family-suite-white-horse/3.jpg",
  "/images/rooms/family-suite-white-horse/4.jpg",
];

export const DELUXE_BELL_GALLERY: string[] = [
  "/images/rooms/deluxe-bell/1.jpg",
  "/images/rooms/deluxe-bell/2.jpg",
  "/images/rooms/deluxe-bell/3.jpg",
  "/images/rooms/deluxe-bell/4.jpg",
];

export const STANDARD_SHIP_AND_CASTLE_GALLERY: string[] = [
  "/images/rooms/standard-ship-and-castle/1.jpg",
  "/images/rooms/standard-ship-and-castle/2.jpg",
  "/images/rooms/standard-ship-and-castle/3.jpg",
  "/images/rooms/standard-ship-and-castle/4.jpg",
];

export const FAMILY_ROOM_WINDMILL_GALLERY: string[] = [
  "/images/rooms/family-room-windmill/1.jpg",
  "/images/rooms/family-room-windmill/2.jpg",
  "/images/rooms/family-room-windmill/3.jpg",
  "/images/rooms/family-room-windmill/4.jpg",
];

export function isPresidentialSuiteUnicorn(title?: string | null): boolean {
  if (!title) return false;
  const normalized = title.toLowerCase();
  return normalized.includes("unicorn");
}

export function isPremiumDeluxeHolidayInn(title?: string | null): boolean {
  if (!title) return false;
  const normalized = title.toLowerCase();
  return normalized.includes("holiday inn");
}

export function isStandardCedars(title?: string | null): boolean {
  if (!title) return false;
  return title.toLowerCase().includes("cedars");
}

export function isExecutiveSuiteHalfMoon(title?: string | null): boolean {
  if (!title) return false;
  const normalized = title.toLowerCase();
  return normalized.includes("half moon");
}

export function isFamilySuiteWhiteHorse(title?: string | null): boolean {
  if (!title) return false;
  const normalized = title.toLowerCase();
  return normalized.includes("white horse");
}

export function isDeluxeBell(title?: string | null): boolean {
  if (!title) return false;
  return /\bbell\b/i.test(title);
}

export function isStandardShipAndCastle(title?: string | null): boolean {
  if (!title) return false;
  const normalized = title.toLowerCase();
  return (
    normalized.includes("ship & castle") ||
    normalized.includes("ship and castle")
  );
}

export function isFamilyRoomWindmill(title?: string | null): boolean {
  if (!title) return false;
  const normalized = title.toLowerCase();
  return normalized.includes("windmill");
}

export function getRoomDisplayTitle(title?: string | null): string {
  if (!title) return "";
  if (isPresidentialSuiteUnicorn(title)) {
    return "Phòng Presidential Suite - Unicorn (Fis Hotel)";
  }
  if (isStandardCedars(title)) {
    return "Phòng Premium Deluxe - Cedars (Fis Hotel)";
  }
  if (isFamilySuiteWhiteHorse(title)) {
    return "Phòng Executive Ocean Suite - White Horse (Fis Hotel)";
  }
  if (isFamilyRoomWindmill(title)) {
    return "Phòng Deluxe Sea View - Windmill (Fis Hotel)";
  }
  if (isDeluxeBell(title)) {
    return "Phòng Family Room - Bell (Fis Hotel)";
  }
  if (isStandardShipAndCastle(title)) {
    return "Phòng Superior Twin - Ship & Castle (Fis Hotel)";
  }
  if (isExecutiveSuiteHalfMoon(title)) {
    return "Phòng Standard Twin - Half Moon (Fis Hotel)";
  }
  if (isPremiumDeluxeHolidayInn(title)) {
    return "Phòng Standard - Holiday Inn (Fis Hotel)";
  }
  return title;
}

function getCustomGalleryForTitle(title?: string | null): string[] | null {
  if (isPresidentialSuiteUnicorn(title)) {
    return PRESIDENTIAL_SUITE_UNICORN_GALLERY;
  }
  if (isPremiumDeluxeHolidayInn(title)) {
    return PREMIUM_DELUXE_HOLIDAY_INN_GALLERY;
  }
  if (isStandardCedars(title)) {
    return STANDARD_CEDARS_GALLERY;
  }
  if (isExecutiveSuiteHalfMoon(title)) {
    return EXECUTIVE_SUITE_HALF_MOON_GALLERY;
  }
  if (isFamilySuiteWhiteHorse(title)) {
    return FAMILY_SUITE_WHITE_HORSE_GALLERY;
  }
  if (isDeluxeBell(title)) {
    return DELUXE_BELL_GALLERY;
  }
  if (isStandardShipAndCastle(title)) {
    return STANDARD_SHIP_AND_CASTLE_GALLERY;
  }
  if (isFamilyRoomWindmill(title)) {
    return FAMILY_ROOM_WINDMILL_GALLERY;
  }
  return null;
}

export function hasCustomRoomGallery(title?: string | null): boolean {
  return getCustomGalleryForTitle(title) !== null;
}

export function getRoomFeaturedImage(
  title?: string | null,
  fallbackImage?: string
): string {
  const custom = getCustomGalleryForTitle(title);
  if (custom) {
    return custom[0];
  }
  return fallbackImage || "";
}

export function getRoomGalleryImages(
  title?: string | null,
  fallbackGallery: string[] = []
): string[] {
  const custom = getCustomGalleryForTitle(title);
  if (custom) {
    return custom;
  }
  return fallbackGallery;
}
