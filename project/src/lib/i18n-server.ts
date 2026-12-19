import enCommon from "@/locales/en/common.json";
import vnCommon from "@/locales/vn/common.json";
import { AppLanguage } from "@/lib/locale";

const DICTIONARIES: Record<AppLanguage, Record<string, unknown>> = {
  en: enCommon as Record<string, unknown>,
  vn: vnCommon as Record<string, unknown>,
};

function lookup(obj: Record<string, unknown>, key: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(obj, key)) {
    const val = obj[key];
    return typeof val === "string" ? val : undefined;
  }
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (
      current &&
      typeof current === "object" &&
      Object.prototype.hasOwnProperty.call(current, part)
    ) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return typeof current === "string" ? current : undefined;
}

export function getServerTranslator(language: AppLanguage) {
  const primary = DICTIONARIES[language];
  const fallback = DICTIONARIES.vn;
  return (key: string, params?: Record<string, string | number>) => {
    let text = lookup(primary, key) ?? lookup(fallback, key) ?? key;
    if (params) {
      for (const [paramKey, paramValue] of Object.entries(params)) {
        text = text.replace(
          new RegExp(`\\{\\{\\s*${paramKey}\\s*\\}\\}`, "g"),
          String(paramValue)
        );
      }
    }
    return text;
  };
}
