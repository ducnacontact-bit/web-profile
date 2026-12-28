import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.8 },
  ];

  try {
    const posts = await db.blogPost.findMany({
      where: { published: true },
      select: { id: true, updatedAt: true },
    });
    return [
      ...base,
      ...posts.map((post) => ({
        url: `${SITE_URL}/blog/${post.id}`,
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
