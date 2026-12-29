"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface BlogSummary {
  id: number;
  slug: string;
  title: string;
  titleEn: string | null;
  excerpt: string;
  excerptEn: string | null;
  image: string;
  createdAt: string;
}

export default function BlogIndex({ posts, page, totalPages }: { posts: BlogSummary[]; page: number; totalPages: number }) {
  const { lang } = useLanguage();
  const pageHref = (number: number) => number === 1 ? "/blog" : `/blog?page=${number}`;
  const pageNumbers = [...new Set([1, page - 1, page, page + 1, totalPages])]
    .filter((number) => number >= 1 && number <= totalPages)
    .sort((a, b) => a - b);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [page]);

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

        {posts.length === 0 ? (
          <p className="text-sm text-neutral-500">{lang === "VI" ? "Chưa có bài viết nào." : "No posts yet."}</p>
        ) : (
          <div className={posts.length < 3 ? "flex flex-wrap justify-center gap-5" : "grid gap-5 sm:grid-cols-2 lg:grid-cols-3"}>
            {posts.map((post, index) => {
              const title = lang === "EN" && post.titleEn?.trim() ? post.titleEn : post.title;
              const excerpt = lang === "EN" && post.excerptEn?.trim() ? post.excerptEn : post.excerpt;
              return (
                <Link key={post.id} href={`/blog/${post.slug}`} className={`group overflow-hidden rounded-2xl border border-neutral-300 bg-white shadow-sm transition-colors hover:border-neutral-500 dark:border-white/10 dark:bg-[#191919] dark:hover:border-white/30 ${posts.length < 3 ? "w-full max-w-sm sm:w-[calc(50%-0.625rem)] lg:w-[calc((100%-2.5rem)/3)]" : ""}`}>
                  <div className="aspect-[16/10] overflow-hidden bg-neutral-200 dark:bg-neutral-800">
                    <img
                      src={`${post.image}?w=640`}
                      srcSet={`${post.image}?w=320 320w, ${post.image}?w=480 480w, ${post.image}?w=640 640w, ${post.image}?w=960 960w`}
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      width={640}
                      height={400}
                      loading={index === 0 ? "eager" : "lazy"}
                      decoding="async"
                      alt={title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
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
        {totalPages > 1 && <nav aria-label={lang === "VI" ? "Phân trang blog" : "Blog pagination"} className="mt-10 flex flex-wrap items-center justify-center gap-2">
          {page > 1 && <Link href={pageHref(page - 1)} rel="prev" aria-label={lang === "VI" ? "Trang trước" : "Previous page"} className="flex h-10 items-center gap-1 rounded-lg border border-neutral-300 px-3 text-sm hover:border-amber-500 dark:border-white/20 dark:hover:border-amber-500"><ChevronLeft size={16} /> <span className="hidden sm:inline">{lang === "VI" ? "Trước" : "Previous"}</span></Link>}
          {pageNumbers.map((number, index) => (
            <span key={number} className="contents">
              {index > 0 && number - pageNumbers[index - 1] > 1 && <span aria-hidden="true" className="px-1 text-neutral-500">…</span>}
              <Link href={pageHref(number)} aria-label={`${lang === "VI" ? "Trang" : "Page"} ${number}`} aria-current={number === page ? "page" : undefined} className={`flex h-10 min-w-10 items-center justify-center rounded-lg border px-3 text-sm font-semibold transition-colors ${number === page ? "border-amber-500 bg-amber-500 text-black" : "border-neutral-300 hover:border-amber-500 dark:border-white/20 dark:hover:border-amber-500"}`}>{number}</Link>
            </span>
          ))}
          {page < totalPages && <Link href={pageHref(page + 1)} rel="next" aria-label={lang === "VI" ? "Trang sau" : "Next page"} className="flex h-10 items-center gap-1 rounded-lg border border-neutral-300 px-3 text-sm hover:border-amber-500 dark:border-white/20 dark:hover:border-amber-500"><span className="hidden sm:inline">{lang === "VI" ? "Sau" : "Next"}</span> <ChevronRight size={16} /></Link>}
        </nav>}
      </div>
    </main>
  );
}
