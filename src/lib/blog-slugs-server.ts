import { db } from "@/lib/db";
import { BLOG_SLUG_KEY_PREFIX, buildBlogSlugMap } from "@/lib/blog-slugs";

export async function getBlogSlugMap(): Promise<Map<number, string>> {
  const [posts, settings] = await Promise.all([
    db.blogPost.findMany({ select: { id: true, title: true } }),
    db.setting.findMany({ where: { key: { startsWith: BLOG_SLUG_KEY_PREFIX } }, select: { key: true, value: true } }),
  ]);
  return buildBlogSlugMap(posts, settings);
}
