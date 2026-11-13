import { LanguageCode, LanguageInfo, Translations } from "./types";
import { fr } from "./locales/fr";
import { en } from "./locales/en";
import { es } from "./locales/es";
import { it } from "./locales/it";
import { de } from "./locales/de";
import { ru } from "./locales/ru";
import { ar } from "./locales/ar";

export * from "./types";

export const translations: Record<LanguageCode, Translations> = {
  fr,
  en,
  es,
  it,
  de,
  ru,
  ar,
};

export const SUPPORTED_LANGUAGES: LanguageInfo[] = [
  { code: "fr", name: "French", nativeName: "Français", dir: "ltr" },
  { code: "en", name: "English", nativeName: "English", dir: "ltr" },
  { code: "es", name: "Spanish", nativeName: "Español", dir: "ltr" },
  { code: "it", name: "Italian", nativeName: "Italiano", dir: "ltr" },
  { code: "de", name: "German", nativeName: "Deutsch", dir: "ltr" },
  { code: "ru", name: "Russian", nativeName: "Русский", dir: "ltr" },
  { code: "ar", name: "Arabic", nativeName: "العربية", dir: "rtl" },
];

