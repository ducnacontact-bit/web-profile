"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { LANGUAGE_COOKIE, THEME_COOKIE, type SiteTheme } from "@/lib/site-preferences";

export type Lang = "EN" | "VI";

interface LanguageContextType {
  lang: Lang;
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  theme: SiteTheme;
  toggleTheme: () => void;
}

const LanguageContext = createContext<LanguageContextType>({
  lang: "VI",
  setLang: () => {},
  toggleLang: () => {},
  theme: "dark",
  toggleTheme: () => {},
});

function savePreferenceCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; Path=/; Max-Age=31536000; SameSite=Lax`;
}

export function LanguageProvider({ children, initialLang, initialTheme, hasLanguageCookie }: {
  children: React.ReactNode;
  initialLang: Lang;
  initialTheme: SiteTheme;
  hasLanguageCookie: boolean;
}) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [theme, setThemeState] = useState<SiteTheme>(initialTheme);

  useEffect(() => {
    if (hasLanguageCookie) return;
    const saved = localStorage.getItem("lang");
    if (saved === "EN" || saved === "VI") {
      const timer = window.setTimeout(() => setLangState(saved), 0);
      document.documentElement.lang = saved.toLowerCase();
      savePreferenceCookie(LANGUAGE_COOKIE, saved);
      return () => window.clearTimeout(timer);
    }
  }, [hasLanguageCookie]);

  const setLang = (next: Lang) => {
    setLangState(next);
    localStorage.setItem("lang", next);
    document.documentElement.lang = next.toLowerCase();
    savePreferenceCookie(LANGUAGE_COOKIE, next);
  };

  const toggleLang = () => {
    setLang(lang === "EN" ? "VI" : "EN");
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setThemeState(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.classList.toggle("light", next === "light");
    savePreferenceCookie(THEME_COOKIE, next);
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, theme, toggleTheme }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
