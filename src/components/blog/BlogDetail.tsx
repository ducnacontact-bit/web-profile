"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import BlogContent from "./BlogContent";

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

export default function BlogDetail({ post }: { post: BlogPost }) {
  const { lang } = useLanguage();
  const title = lang === "EN" && post.titleEn?.trim() ? post.titleEn : post.title;
  const excerpt = lang === "EN" && post.excerptEn?.trim() ? post.excerptEn : post.excerpt;
  const content = lang === "EN" && post.contentEn?.trim() ? post.contentEn : post.content;

  return (
    <main className="min-h-screen bg-neutral-100 px-4 pb-20 pt-28 text-neutral-900 dark:bg-[#111] dark:text-white sm:px-6 sm:pt-32">
      <article className="mx-auto max-w-[1200px]">
        <Link href="/blog" className="inline-flex items-center gap-2 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white">
          <ArrowLeft size={15} /> {lang === "VI" ? "Tất cả bài viết" : "All posts"}
        </Link>
        <>
            <time dateTime={post.createdAt} className="mt-10 block text-xs text-neutral-500">
              {new Date(post.createdAt).toLocaleDateString(lang === "VI" ? "vi-VN" : "en-US")}
            </time>
            <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl">{title}</h1>
            <p className="mt-5 text-base leading-7 text-neutral-600 dark:text-neutral-400">{excerpt}</p>
            <div className="mt-9 aspect-[16/9] overflow-hidden rounded-2xl bg-neutral-200 dark:bg-neutral-800">
              <img src={post.image} alt={title} className="h-full w-full object-cover" />
            </div>
            <div className="mt-10"><BlogContent content={content || excerpt || ""} /></div>
        </>
      </article>
    </main>
  );
}
