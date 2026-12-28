import type { Metadata } from "next";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BlogIndex from "@/components/blog/BlogIndex";
import { getPublishedPosts } from "@/lib/blog-public";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog | Nguyễn Đức",
  description: "Các bài viết về công nghệ, lập trình và dự án của Nguyễn Đức.",
  alternates: { canonical: `${SITE_URL}/blog` },
  openGraph: {
    type: "website",
    url: `${SITE_URL}/blog`,
    title: "Blog | Nguyễn Đức",
    description: "Các bài viết về công nghệ, lập trình và dự án của Nguyễn Đức.",
    siteName: "Nguyễn Đức",
    locale: "vi_VN",
  },
  twitter: { card: "summary" },
};

export default async function BlogPage() {
  const posts = await getPublishedPosts();
  return (
    <>
      <Header />
      <BlogIndex posts={posts} />
      <Footer />
    </>
  );
}
