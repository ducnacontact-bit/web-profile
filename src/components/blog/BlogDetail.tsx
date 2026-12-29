"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { marked } from "marked";
import { useLanguage } from "@/components/LanguageProvider";
import { BLOG_HTML_PREFIX, getBlogHtml, isHtmlBlogContent } from "@/lib/blog-html";
import { translateText } from "@/lib/translator";
import BlogContent from "./BlogContent";

interface BlogPost {
  id: number;
  title: string;
  titleEn: string | null;
  titleSize: number | null;
  excerpt: string;
  excerptEn: string | null;
  content: string | null;
  contentEn: string | null;
  image: string;
  createdAt: string;
}

async function translateArticleContent(content: string): Promise<string> {
  const html = isHtmlBlogContent(content) ? getBlogHtml(content) : await marked.parse(content);
  const document = new DOMParser().parseFromString(html, "text/html");
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    if (node.textContent?.trim() && !node.parentElement?.closest("pre, code, kbd, samp, script, style")) nodes.push(node);
  }

  const translated = await Promise.all(nodes.map((node) => translateText(node.textContent || "", "EN")));
  if (nodes.some((node) => /[ăâđêôơưà-ỹ]/i.test(node.textContent || ""))
    && nodes.every((node, index) => translated[index] === node.textContent?.trim())) {
    throw new Error("Không thể dịch nội dung lúc này.");
  }
  nodes.forEach((node, index) => {
    const original = node.textContent || "";
    node.textContent = `${original.match(/^\s*/)?.[0] || ""}${translated[index]}${original.match(/\s*$/)?.[0] || ""}`;
  });
  return BLOG_HTML_PREFIX + document.body.innerHTML;
}

export default function BlogDetail({ post }: { post: BlogPost }) {
  const { lang } = useLanguage();
  const [autoTranslation, setAutoTranslation] = useState<{ source: string; content: string | null; error: string } | null>(null);
  const needsTranslation = lang === "EN" && !post.contentEn?.trim() && Boolean(post.content?.trim());

  useEffect(() => {
    if (!needsTranslation || !post.content || autoTranslation?.source === post.content) return;
    let active = true;
    const source = post.content;
    translateArticleContent(source)
      .then((content) => { if (active) setAutoTranslation({ source, content, error: "" }); })
      .catch((caught) => {
        if (active) setAutoTranslation({ source, content: null, error: caught instanceof Error ? caught.message : "Không thể dịch nội dung lúc này." });
      });
    return () => { active = false; };
  }, [needsTranslation, post.content, autoTranslation?.source]);

  const title = lang === "EN" && post.titleEn?.trim() ? post.titleEn : post.title;
  const excerpt = lang === "EN" && post.excerptEn?.trim() ? post.excerptEn : post.excerpt;
  const content = lang === "EN" && post.contentEn?.trim()
    ? post.contentEn
    : needsTranslation && autoTranslation?.source === post.content && autoTranslation.content
      ? autoTranslation.content
      : post.content;
  const translating = needsTranslation && autoTranslation?.source !== post.content;

  return (
    <main className="min-h-screen bg-neutral-100 px-4 pb-20 pt-28 text-neutral-900 dark:bg-[#111] dark:text-white sm:px-6 sm:pt-32">
      <article className="mx-auto max-w-[950px]">
        <Link href="/blog" className="inline-flex items-center gap-2 text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white">
          <ArrowLeft size={15} /> {lang === "VI" ? "Tất cả bài viết" : "All posts"}
        </Link>
        <>
            <time dateTime={post.createdAt} className="mt-10 block text-xs text-neutral-500">
              {new Date(post.createdAt).toLocaleDateString(lang === "VI" ? "vi-VN" : "en-US")}
            </time>
            <h3 className="mt-3 text-3xl font-bold leading-tight sm:text-5xl" style={post.titleSize ? { fontSize: `clamp(24px, 8vw, ${post.titleSize}px)` } : undefined}>{title}</h3>
            <p className="mt-5 text-base leading-7 text-neutral-600 dark:text-neutral-400">{excerpt}</p>
            <div className="mt-9 aspect-[16/9] overflow-hidden rounded-2xl bg-neutral-200 dark:bg-neutral-800">
              <img
                src={`${post.image}?w=960`}
                srcSet={`${post.image}?w=480 480w, ${post.image}?w=640 640w, ${post.image}?w=960 960w, ${post.image}?w=1400 1400w`}
                sizes="(max-width: 980px) 100vw, 950px"
                width={950}
                height={534}
                fetchPriority="high"
                alt={title}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="mt-10">
              {translating ? <p role="status" className="text-sm text-neutral-500">Đang dịch nội dung bài viết...</p> : <BlogContent content={content || excerpt || ""} />}
              {needsTranslation && autoTranslation?.source === post.content && autoTranslation.error && <p role="alert" className="mt-4 text-sm text-amber-600 dark:text-amber-400">{autoTranslation.error} Nội dung tiếng Việt được hiển thị tạm thời. <button type="button" onClick={() => setAutoTranslation(null)} className="font-semibold underline underline-offset-2">Thử lại</button></p>}
            </div>
        </>
      </article>
    </main>
  );
}
