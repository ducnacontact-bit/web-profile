export type SiteLanguage = "VI" | "EN";
export type SiteTheme = "dark" | "light";

export const DEFAULT_LANGUAGE_KEY = "site_default_language";
export const DEFAULT_THEME_KEY = "site_default_theme";
export const TESTIMONIALS_ENABLED_KEY = "testimonials_section_enabled";
export const LANGUAGE_COOKIE = "site_language";
export const THEME_COOKIE = "site_theme";

export function parseSiteLanguage(value: string | null | undefined): SiteLanguage {
  return value === "EN" ? "EN" : "VI";
}

export function parseSiteTheme(value: string | null | undefined): SiteTheme {
  return value === "light" ? "light" : "dark";
}

export function testimonialsEnabled(value: string | null | undefined): boolean {
  return value !== "false";
}
