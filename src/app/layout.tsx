import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/components/LanguageProvider";
import { SITE_URL } from "@/lib/site";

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
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
};
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className="dark">
      <body className={poppins.className}>
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
