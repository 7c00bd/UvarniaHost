import React, { createContext, useContext, useState, useEffect } from "react";
import { LanguageCode, LanguageInfo, Translations, SUPPORTED_LANGUAGES, translations } from "../i18n";

interface LanguageContextType {
  language: LanguageCode;
  setLanguage: (code: LanguageCode) => void;
  t: Translations;
  langInfo: LanguageInfo;
  isRtl: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<LanguageCode>(() => {
    const saved = localStorage.getItem("app-language");
    if (saved && ["fr", "en", "es", "it", "de", "ru", "ar"].includes(saved)) {
      return saved as LanguageCode;
    }
    // Auto-detect browser language if available
    const browserLang = navigator.language.slice(0, 2).toLowerCase();
    if (["fr", "en", "es", "it", "de", "ru", "ar"].includes(browserLang)) {
      return browserLang as LanguageCode;
    }
    return "fr";
  });

  const langInfo = SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];
  const isRtl = langInfo.dir === "rtl";
  const t = translations[language] || translations.fr;

  const setLanguage = (code: LanguageCode) => {
    setLanguageState(code);
    localStorage.setItem("app-language", code);
  };

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("lang", language);
    root.setAttribute("dir", isRtl ? "rtl" : "ltr");
    localStorage.setItem("app-language", language);
  }, [language, isRtl]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, langInfo, isRtl }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
};

