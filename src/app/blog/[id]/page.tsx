import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import BlogDetail from "@/components/blog/BlogDetail";
import { getPublishedPost } from "@/lib/blog-public";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

async function findPost(params: Props["params"]) {
  const { id } = await params;
  const postId = Number(id);
  if (!Number.isSafeInteger(postId) || postId < 1) return null;
  return getPublishedPost(postId);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await findPost(params);
  if (!post) return { title: "Không tìm thấy bài viết", robots: { index: false } };

  const url = `${SITE_URL}/blog/${post.id}`;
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
  const post = await findPost(params);
  if (!post) notFound();

  const url = `${SITE_URL}/blog/${post.id}`;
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
