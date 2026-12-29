import { cache } from "react";
import { db } from "@/lib/db";
import { rewriteInlineBlogImages } from "@/lib/blog-html";
import { HOME_BLOG_PINS_KEY, parseHomeBlogPins } from "@/lib/blog-pins";
import { getBlogSlugMap } from "@/lib/blog-slugs-server";
import { blogTitleSizeKey, parseBlogTitleSize } from "@/lib/blog-title-size";

export const getPublishedPosts = cache(async () => {
  const [posts, slugMap] = await Promise.all([db.blogPost.findMany({
    where: { published: true },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      title: true,
      titleEn: true,
      excerpt: true,
      excerptEn: true,
      createdAt: true,
      updatedAt: true,
    },
  }), getBlogSlugMap()]);

  return posts.map((post) => ({
    ...post,
    slug: slugMap.get(post.id) || "",
    image: `/api/blog/image/${post.id}`,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  }));
});

export const getPublishedPostsPage = cache(async (requestedPage: number) => {
  const pageSize = 6;
  const total = await db.blogPost.count({ where: { published: true } });
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  const [posts, slugMap] = await Promise.all([db.blogPost.findMany({
    where: { published: true },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      id: true,
      title: true,
      titleEn: true,
      excerpt: true,
      excerptEn: true,
      createdAt: true,
    },
  }), getBlogSlugMap()]);

  return {
    posts: posts.map((post) => ({
      ...post,
      slug: slugMap.get(post.id) || "",
      image: `/api/blog/image/${post.id}`,
      createdAt: post.createdAt.toISOString(),
    })),
    page,
    pageSize,
    total,
    totalPages,
  };
});

export const getHomeBlogPosts = cache(async () => {
  const [posts, setting] = await Promise.all([
    getPublishedPosts(),
    db.setting.findUnique({ where: { key: HOME_BLOG_PINS_KEY }, select: { value: true } }),
  ]);
  let pinnedIds = parseHomeBlogPins(setting?.value);
  if (!setting && posts.length >= 4) {
    try {
      const initialIds = posts.slice(0, 4).map((post) => post.id);
      const saved = await db.setting.upsert({
        where: { key: HOME_BLOG_PINS_KEY },
        create: { key: HOME_BLOG_PINS_KEY, value: JSON.stringify(initialIds) },
        update: {},
        select: { value: true },
      });
      pinnedIds = parseHomeBlogPins(saved.value);
    } catch (error) {
      console.error("Could not initialize home blog pins:", error);
    }
  }
  if (!pinnedIds) return posts.slice(0, 4);
  const byId = new Map(posts.map((post) => [post.id, post]));
  return pinnedIds.map((id) => byId.get(id)).filter((post): post is (typeof posts)[number] => Boolean(post));
});

export const getPublishedPost = cache(async (id: number) => {
  const [post, publishedPosts, titleSizeSetting] = await Promise.all([db.blogPost.findFirst({
    where: { id, published: true },
    select: {
      id: true,
      title: true,
      titleEn: true,
      excerpt: true,
      excerptEn: true,
      content: true,
      contentEn: true,
      createdAt: true,
      updatedAt: true,
    },
  }), getPublishedPosts(), db.setting.findUnique({ where: { key: blogTitleSizeKey(id) }, select: { value: true } })]);

  return post && {
    ...post,
    slug: publishedPosts.find((summary) => summary.id === post.id)?.slug || "",
    titleSize: parseBlogTitleSize(titleSizeSetting?.value),
    content: rewriteInlineBlogImages(post.content, post.id, "vi"),
    contentEn: rewriteInlineBlogImages(post.contentEn, post.id, "en"),
    image: `/api/blog/image/${post.id}`,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
});
