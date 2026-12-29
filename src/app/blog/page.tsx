import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BlogIndex from "@/components/blog/BlogIndex";
import { getPublishedPostsPage } from "@/lib/blog-public";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ page?: string | string[] }> };

function requestedPage(value: string | string[] | undefined) {
  const number = Number(value);
  return typeof value === "string" && Number.isSafeInteger(number) && number > 0 ? number : 1;
}

function pageUrl(page: number) {
  return page === 1 ? `${SITE_URL}/blog` : `${SITE_URL}/blog?page=${page}`;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { page: value } = await searchParams;
  const { page } = await getPublishedPostsPage(requestedPage(value));
  const title = page === 1 ? "Blog | Nguyễn Đức" : `Blog - Trang ${page} | Nguyễn Đức`;
  const description = "Các bài viết về công nghệ, lập trình và dự án của Nguyễn Đức.";
  const url = pageUrl(page);
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, title, description, siteName: "Nguyễn Đức", locale: "vi_VN" },
    twitter: { card: "summary" },
  };
}

export default async function BlogPage({ searchParams }: Props) {
  const { page: value } = await searchParams;
  const requested = requestedPage(value);
  const result = await getPublishedPostsPage(requested);
  if ((value !== undefined && (Array.isArray(value) || requested === 1)) || requested !== result.page) {
    redirect(result.page === 1 ? "/blog" : `/blog?page=${result.page}`);
  }
  return (
    <>
      <Header />
      <BlogIndex posts={result.posts} page={result.page} totalPages={result.totalPages} />
      <Footer />
    </>
  );
}
