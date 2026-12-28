"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface BlogSummary {
  id: number;
  title: string;
  titleEn: string | null;
  excerpt: string;
  excerptEn: string | null;
  image: string;
  createdAt: string;
}

export default function BlogIndex() {
  const { lang } = useLanguage();
  const [posts, setPosts] = useState<BlogSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/blog?view=public", { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Blog request failed");
        return response.json();
      })
      .then((result) => {
        if (Array.isArray(result)) setPosts(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  return (
    <main className="min-h-screen bg-neutral-100 px-4 pb-20 pt-28 text-neutral-900 dark:bg-[#111] dark:text-white sm:px-6 sm:pt-32">
      <div className="mx-auto max-w-6xl">
        <Link href="/" className="inline-flex items-center gap-2 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white">
          <ArrowLeft size={15} /> {lang === "VI" ? "Về trang chủ" : "Back to home"}
        </Link>
        <div className="mb-10 mt-8">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.25em] text-amber-600 dark:text-[#ffb400]">ducngx.online</p>
          <h1 className="text-3xl font-bold sm:text-5xl">Blog</h1>
          <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">
            {lang === "VI" ? "Bài viết và những điều mình muốn chia sẻ." : "Articles and ideas I want to share."}
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-neutral-500">{lang === "VI" ? "Đang tải bài viết..." : "Loading posts..."}</p>
        ) : error ? (
          <p role="alert" className="text-sm text-red-500">{lang === "VI" ? "Không thể tải bài viết. Vui lòng thử lại sau." : "Could not load posts. Please try again later."}</p>
        ) : posts.length === 0 ? (
          <p className="text-sm text-neutral-500">{lang === "VI" ? "Chưa có bài viết nào." : "No posts yet."}</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => {
              const title = lang === "EN" && post.titleEn?.trim() ? post.titleEn : post.title;
              const excerpt = lang === "EN" && post.excerptEn?.trim() ? post.excerptEn : post.excerpt;
              return (
                <Link key={post.id} href={`/blog/${post.id}`} className="group overflow-hidden rounded-2xl border border-neutral-300 bg-white shadow-sm transition-colors hover:border-neutral-500 dark:border-white/10 dark:bg-[#191919] dark:hover:border-white/30">
                  <div className="aspect-[16/10] overflow-hidden bg-neutral-200 dark:bg-neutral-800">
                    <img src={post.image} alt="" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  </div>
                  <div className="p-5">
                    <time dateTime={post.createdAt} className="text-xs text-neutral-500">
                      {new Date(post.createdAt).toLocaleDateString(lang === "VI" ? "vi-VN" : "en-US")}
                    </time>
                    <h2 className="mt-2 line-clamp-2 text-lg font-semibold">{title}</h2>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-neutral-600 dark:text-neutral-400">{excerpt}</p>
                    <span className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-[#ffb400]">
                      {lang === "VI" ? "Đọc bài viết" : "Read article"} <ArrowUpRight size={15} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
