import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BlogDetail from "@/components/blog/BlogDetail";
import { getPublishedPost, getPublishedPosts } from "@/lib/blog-public";
import { SITE_URL } from "@/lib/site";
import { db } from "@/lib/db";
import { blogSlugHistoryKey } from "@/lib/blog-slugs";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

async function findPost(params: Props["params"]) {
  const { id: path } = await params;
  const posts = await getPublishedPosts();
  let summary = posts.find((post) => post.slug === path);
  if (!summary && /^\d+$/.test(path)) summary = posts.find((post) => post.id === Number(path));
  if (!summary) {
    const oldSlug = await db.setting.findUnique({ where: { key: blogSlugHistoryKey(path) }, select: { value: true } });
    if (oldSlug) summary = posts.find((post) => post.id === Number(oldSlug.value));
  }
  if (!summary) return null;
  const post = await getPublishedPost(summary.id);
  return post ? { post, redirect: path !== post.slug } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await findPost(params);
  if (!result) return { title: "Không tìm thấy bài viết", robots: { index: false } };
  const { post } = result;

  const url = `${SITE_URL}/blog/${post.slug}`;
  const image = `${SITE_URL}${post.image}`;
  return {
    title: `${post.title} | Nguyễn Đức`,
    description: post.excerpt,
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: post.title,
      description: post.excerpt,
      images: [{ url: image, alt: post.title }],
      publishedTime: post.createdAt,
      modifiedTime: post.updatedAt,
      locale: "vi_VN",
      siteName: "Nguyễn Đức",
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: [image],
    },
  };
}

export default async function BlogDetailPage({ params }: Props) {
  const result = await findPost(params);
  if (!result) notFound();
  const { post } = result;
  if (result.redirect) permanentRedirect(`/blog/${post.slug}`);

  const url = `${SITE_URL}/blog/${post.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    image: `${SITE_URL}${post.image}`,
    datePublished: post.createdAt,
    dateModified: post.updatedAt,
    inLanguage: "vi-VN",
    author: { "@type": "Person", name: "Nguyễn Đức", url: SITE_URL },
    mainEntityOfPage: url,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Header />
      <BlogDetail post={post} />
      <Footer />
    </>
  );
}
