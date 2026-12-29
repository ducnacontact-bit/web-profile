import type { MetadataRoute } from "next";
import { getPublishedPosts, getPublishedPostsPage } from "@/lib/blog-public";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.8 },
  ];

  try {
    const [posts, { totalPages }] = await Promise.all([getPublishedPosts(), getPublishedPostsPage(1)]);
    return [
      ...base,
      ...Array.from({ length: totalPages - 1 }, (_, index) => ({
        url: `${SITE_URL}/blog?page=${index + 2}`,
        changeFrequency: "weekly" as const,
        priority: 0.6,
      })),
      ...posts.map((post) => ({
        url: `${SITE_URL}/blog/${post.slug}`,
        lastModified: post.updatedAt,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
    ];
  } catch (error) {
    console.error("Sitemap blog query failed:", error);
    return base;
  }
}
