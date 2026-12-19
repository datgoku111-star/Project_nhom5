export const SUPPORTED_LANGUAGES = ["en", "vn"] as const;

export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: AppLanguage = "vn";

export const isAppLanguage = (language?: string | null): language is AppLanguage =>
  language === "en" || language === "vn";

export const toHtmlLanguage = (language: AppLanguage) =>
  language === "vn" ? "vi" : "en";

export const toFormattingLocale = (language: AppLanguage) =>
  language === "vn" ? "vi-VN" : "en-US";

export const resolveAppLanguage = (language?: string | null): AppLanguage =>
  isAppLanguage(language) ? language : DEFAULT_LANGUAGE;

const VI_WEEKDAYS: Record<string, string> = {
  Sunday: "CN",
  Monday: "T2",
  Tuesday: "T3",
  Wednesday: "T4",
  Thursday: "T5",
  Friday: "T6",
  Saturday: "T7",
};

export const formatDatePickerWeekDay = (
  dayName: string,
  language: AppLanguage
): string => {
  if (language === "vn") {
    return VI_WEEKDAYS[dayName] || dayName.slice(0, 2);
  }
  return dayName.slice(0, 2);
};
