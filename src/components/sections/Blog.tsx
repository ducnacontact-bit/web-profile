"use client";

import { Share2, Globe, MessageCircle, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useLanguage, type Lang } from "@/components/LanguageProvider";

interface BlogPostItem {
  id: number;
  slug: string;
  title: string;
  titleEn?: string | null;
  excerpt: string;
  excerptEn?: string | null;
  image: string;
}

const uiText = {
  VI: {
    sectionTitle: "Bài Viết Blog",
    emptyPosts: "Đang cập nhật bài viết blog...",
    noSubPosts: "Chưa có thêm bài viết phụ nào.",
    readMore: "Đọc thêm",
    share: "Chia sẻ",
    website: "Website",
    comment: "Bình luận",
  },
  EN: {
    sectionTitle: "Blog Post",
    emptyPosts: "Updating blog posts...",
    noSubPosts: "No additional sub-posts yet.",
    readMore: "Read More",
    share: "Share",
    website: "Website",
    comment: "Comment",
  },
};

function getLocalizedText(
  viText: string | undefined | null,
  enText: string | undefined | null,
  lang: Lang,
): string {
  if (lang === "EN" && enText?.trim()) {
    return enText;
  }
  return viText ?? "";
}

export default function Blog({ posts }: { posts: BlogPostItem[] }) {
  const { lang } = useLanguage();
  const t = uiText[lang];

  if (posts.length === 0) {
    return (
      <section
        id="blog"
        className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-neutral-100 text-neutral-900 dark:bg-[#111] dark:text-white px-4 sm:px-6 py-16 sm:py-24 lg:px-24 transition-colors duration-300"
      >
        <div className="mx-auto w-full max-w-6xl text-center">
          <div className="flex justify-center mb-10 sm:mb-14">
            <div className="relative inline-block text-center">
              <div
                className="absolute -left-4 sm:-left-6 -top-2 sm:-top-3 h-12 sm:h-14 w-32 sm:w-40 z-0 text-neutral-900 dark:text-white opacity-20 dark:opacity-40 pointer-events-none"
                style={{
                  backgroundImage:
                    "radial-gradient(currentColor 1.2px, transparent 1.2px)",
                  backgroundSize: "6px 6px",
                }}
              />
              <Link href="/blog" className="relative z-10 block text-xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white bg-neutral-200 dark:bg-[#1a1a1a] px-6 sm:px-8 py-2 border border-neutral-300 dark:border-white/5 shadow-md transition-colors duration-300 rounded-xl">
                {t.sectionTitle}
              </Link>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500">{t.emptyPosts}</p>
        </div>
      </section>
    );
  }

  const mainPost = posts[0];
  const mainPostTitle = getLocalizedText(
    mainPost.title,
    mainPost.titleEn,
    lang,
  );
  const mainPostExcerpt = getLocalizedText(
    mainPost.excerpt,
    mainPost.excerptEn,
    lang,
  );
  const subPosts = posts.slice(1, 4);

  return (
    <section
      id="blog"
      className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-neutral-100 text-neutral-900 dark:bg-[#111] dark:text-white px-4 sm:px-6 py-16 sm:py-24 lg:px-24 transition-colors duration-300"
    >
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex justify-center mb-10 sm:mb-14">
          <div className="relative inline-block text-center">
            <div
              className="absolute -left-4 sm:-left-6 -top-2 sm:-top-3 h-12 sm:h-14 w-32 sm:w-40 z-0 text-neutral-900 dark:text-white opacity-20 dark:opacity-40 pointer-events-none"
              style={{
                backgroundImage:
                  "radial-gradient(currentColor 1.2px, transparent 1.2px)",
                backgroundSize: "6px 6px",
              }}
            />
            <Link href="/blog" className="relative z-10 block text-xl sm:text-3xl font-bold tracking-tight text-neutral-900 dark:text-white bg-neutral-200 dark:bg-[#1a1a1a] px-6 sm:px-8 py-2 border border-neutral-300 dark:border-white/5 shadow-md transition-colors duration-300 rounded-xl">
              {t.sectionTitle}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
          <Link href={`/blog/${mainPost.slug}`} className="lg:col-span-5 bg-neutral-200/60 dark:bg-[#161616] border border-neutral-300 dark:border-white/5 flex flex-col justify-between group hover:border-neutral-400 dark:hover:border-white/20 transition-colors duration-300 cursor-pointer shadow-sm rounded-xl overflow-hidden">
            <div>
              <div className="w-full h-48 sm:h-64 overflow-hidden relative">
                <img
                  src={`${mainPost.image}?w=640`}
                  srcSet={`${mainPost.image}?w=320 320w, ${mainPost.image}?w=480 480w, ${mainPost.image}?w=640 640w, ${mainPost.image}?w=960 960w`}
                  sizes="(max-width: 1024px) 100vw, 42vw"
                  alt={mainPostTitle}
                  width={980}
                  height={556}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-4 sm:p-6">
                <h3 className="text-base sm:text-lg font-bold text-neutral-900 dark:text-white mb-2 sm:mb-3 leading-snug">
                  {mainPostTitle}
                </h3>
                <p className="text-xs sm:text-sm text-neutral-600 dark:text-gray-400 leading-relaxed">
                  {mainPostExcerpt}
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-6 pt-0">
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 sm:pt-4 border-t border-neutral-300 dark:border-white/5">
                <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-neutral-900 dark:text-white hover:text-neutral-600 dark:hover:text-gray-300 transition-colors flex items-center gap-1.5 cursor-pointer">
                  {t.readMore} <ExternalLink className="w-3 h-3" />
                </span>
                <div className="flex items-center gap-3 text-neutral-500 dark:text-gray-400">
                  <span
                    className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                    title={t.share}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                    title={t.website}
                  >
                    <Globe className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                    title={t.comment}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          </Link>

          <div className="lg:col-span-7 flex flex-col justify-between gap-4 sm:gap-6">
            {subPosts.length === 0 ? (
              <div className="bg-neutral-200/60 dark:bg-[#161616] border border-neutral-300 dark:border-white/5 p-6 flex items-center justify-center text-xs text-neutral-500 rounded-xl">
                {t.noSubPosts}
              </div>
            ) : (
              subPosts.map((post) => {
                const postTitle = getLocalizedText(
                  post.title,
                  post.titleEn,
                  lang,
                );
                const postExcerpt = getLocalizedText(
                  post.excerpt,
                  post.excerptEn,
                  lang,
                );

                return (
                  <Link
                    key={post.id}
                    href={`/blog/${post.slug}`}
                    className="bg-neutral-200/60 dark:bg-[#161616] border border-neutral-300 dark:border-white/5 flex flex-col sm:flex-row group hover:border-neutral-400 dark:hover:border-white/20 transition-colors duration-300 overflow-hidden cursor-pointer flex-1 shadow-sm rounded-xl"
                  >
                    <div className="sm:w-2/5 h-44 sm:h-auto overflow-hidden relative flex-shrink-0">
                      <img
                        src={`${post.image}?w=480`}
                        srcSet={`${post.image}?w=320 320w, ${post.image}?w=480 480w, ${post.image}?w=640 640w, ${post.image}?w=960 960w`}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 40vw, 24vw"
                        alt={postTitle}
                        width={640}
                        height={360}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                    <div className="p-4 sm:p-6 flex flex-col justify-between flex-grow min-w-0">
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-neutral-900 dark:text-white mb-1.5 sm:mb-2 leading-snug">
                          {postTitle}
                        </h3>
                        <p className="text-xs text-neutral-600 dark:text-gray-400 leading-relaxed mb-3 sm:mb-4 line-clamp-2">
                          {postExcerpt}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-neutral-300 dark:border-white/5">
                        <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-neutral-900 dark:text-white hover:text-neutral-600 dark:hover:text-gray-300 transition-colors flex items-center gap-1.5 cursor-pointer">
                          {t.readMore} <ExternalLink className="w-3 h-3" />
                        </span>
                        <div className="flex items-center gap-2.5 text-neutral-500 dark:text-gray-400">
                          <span
                            className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                            title={t.share}
                          >
                            <Share2 className="w-3 h-3" />
                          </span>
                          <span
                            className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                            title={t.website}
                          >
                            <Globe className="w-3 h-3" />
                          </span>
                          <span
                            className="hover:text-neutral-900 dark:hover:text-white transition-colors cursor-pointer"
                            title={t.comment}
                          >
                            <MessageCircle className="w-3 h-3" />
                          </span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
