"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface BlogPost {
  id: number;
  title: string;
  titleEn: string | null;
  excerpt: string;
  excerptEn: string | null;
  content: string | null;
  contentEn: string | null;
  image: string;
  createdAt: string;
}

export default function BlogDetail({ id }: { id: string }) {
  const { lang } = useLanguage();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/blog/${encodeURIComponent(id)}`, { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Blog request failed");
        return response.json();
      })
      .then((result) => setPost(result))
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  const title = post && (lang === "EN" && post.titleEn?.trim() ? post.titleEn : post.title);
  const excerpt = post && (lang === "EN" && post.excerptEn?.trim() ? post.excerptEn : post.excerpt);
  const content = post && (lang === "EN" && post.contentEn?.trim() ? post.contentEn : post.content);

  return (
    <main className="min-h-screen bg-neutral-100 px-4 pb-20 pt-28 text-neutral-900 dark:bg-[#111] dark:text-white sm:px-6 sm:pt-32">
      <article className="mx-auto max-w-3xl">
        <Link href="/blog" className="inline-flex items-center gap-2 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white">
          <ArrowLeft size={15} /> {lang === "VI" ? "Tất cả bài viết" : "All posts"}
        </Link>
        {loading ? (
          <p className="mt-10 text-sm text-neutral-500">{lang === "VI" ? "Đang tải bài viết..." : "Loading article..."}</p>
        ) : error || !post ? (
          <p role="alert" className="mt-10 text-sm text-red-500">{lang === "VI" ? "Không tìm thấy bài viết." : "Article not found."}</p>
        ) : (
          <>
            <time dateTime={post.createdAt} className="mt-10 block text-xs text-neutral-500">
              {new Date(post.createdAt).toLocaleDateString(lang === "VI" ? "vi-VN" : "en-US")}
            </time>
            <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">{title}</h1>
            <p className="mt-5 text-base leading-7 text-neutral-600 dark:text-neutral-400">{excerpt}</p>
            <div className="mt-9 aspect-[16/9] overflow-hidden rounded-2xl bg-neutral-200 dark:bg-neutral-800">
              <img src={post.image} alt="" className="h-full w-full object-cover" />
            </div>
            <div className="mt-10 whitespace-pre-wrap break-words text-sm leading-8 text-neutral-800 dark:text-neutral-200 sm:text-base">
              {content || excerpt}
            </div>
          </>
        )}
      </article>
    </main>
  );
}
