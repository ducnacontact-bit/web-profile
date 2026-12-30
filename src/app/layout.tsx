import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SITE_URL } from "@/lib/site";
import { db } from "@/lib/db";
import { DEFAULT_LANGUAGE_KEY, DEFAULT_THEME_KEY, LANGUAGE_COOKIE, THEME_COOKIE, parseSiteLanguage, parseSiteTheme } from "@/lib/site-preferences";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Nguyễn Đức | Portfolio",
  description: "Portfolio của Nguyễn Đức: dự án, kỹ năng và các bài viết về công nghệ, lập trình.",
  alternates: { canonical: SITE_URL },
  openGraph: {
    type: "website",
    url: SITE_URL,
    title: "Nguyễn Đức | Portfolio",
    description: "Dự án, kỹ năng và các bài viết về công nghệ, lập trình của Nguyễn Đức.",
    siteName: "Nguyễn Đức",
    locale: "vi_VN",
  },
  twitter: { card: "summary" },
  icons: {
    icon: { url: "/favicon1-192.png?v=2", sizes: "192x192", type: "image/png" },
    apple: { url: "/favicon1-180.png?v=2", sizes: "180x180", type: "image/png" },
  },
};
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  let defaultLanguage = "VI";
  let defaultTheme = "dark";
  try {
    const settings = await db.setting.findMany({
      where: { key: { in: [DEFAULT_LANGUAGE_KEY, DEFAULT_THEME_KEY] } },
      select: { key: true, value: true },
    });
    defaultLanguage = settings.find((setting) => setting.key === DEFAULT_LANGUAGE_KEY)?.value || "VI";
    defaultTheme = settings.find((setting) => setting.key === DEFAULT_THEME_KEY)?.value || "dark";
  } catch (error) {
    console.error("Could not load site appearance defaults:", error);
  }
  const language = parseSiteLanguage(cookieStore.get(LANGUAGE_COOKIE)?.value || defaultLanguage);
  const theme = parseSiteTheme(cookieStore.get(THEME_COOKIE)?.value || defaultTheme);
  return (
    <html lang={language.toLowerCase()} className={theme === "dark" ? "dark" : "light"}>
      <body className={poppins.className}>
        <LanguageProvider initialLang={language} initialTheme={theme} hasLanguageCookie={Boolean(cookieStore.get(LANGUAGE_COOKIE))}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
