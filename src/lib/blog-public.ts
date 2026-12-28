import { cache } from "react";
import { db } from "@/lib/db";

export const getPublishedPosts = cache(async () => {
  const posts = await db.blogPost.findMany({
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
  });

  return posts.map((post) => ({
    ...post,
    image: `/api/blog/image/${post.id}`,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  }));
});

export const getPublishedPost = cache(async (id: number) => {
  const post = await db.blogPost.findFirst({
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
  });

  return post && {
    ...post,
    image: `/api/blog/image/${post.id}`,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
});
