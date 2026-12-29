import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateFieldsViToEn } from "../../../lib/auto-translate";
import { hasBlogContent, sanitizeBlogContent } from "../../../lib/blog-html";
import { getBlogSlugMap } from "@/lib/blog-slugs-server";
import { BLOG_SLUG_KEY_PREFIX, blogSlugHistoryKey, blogSlugKey, slugifyBlogTitle } from "@/lib/blog-slugs";

// GET: Lấy toàn bộ danh sách bài viết blog
export async function GET(request: Request) {
  try {
    if (new URL(request.url).searchParams.get("view") === "public") {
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
        },
      }), getBlogSlugMap()]);
      return NextResponse.json(posts.map((post) => ({
        ...post,
        slug: slugMap.get(post.id) || "",
        image: `/api/blog/image/${post.id}`,
      })));
    }

    const authError = await requireAdmin();
    if (authError) return authError;

    const [posts, slugMap] = await Promise.all([db.blogPost.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        titleEn: true,
        excerpt: true,
        excerptEn: true,
        image: true,
        published: true,
        createdAt: true,
      },
    }), getBlogSlugMap()]);
    return NextResponse.json(posts.map((post) => ({ ...post, slug: slugMap.get(post.id) || "" })), { status: 200 });
  } catch (error) {
    console.error("Lỗi lấy danh sách blog:", error);
    return NextResponse.json(
      { error: "Lỗi khi lấy danh sách bài viết" },
      { status: 500 },
    );
  }
}

// POST: Tạo bài viết blog mới
export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const title = String(body.title ?? "").trim();
    const excerpt = String(body.excerpt ?? "").trim();
    const image = String(body.image ?? "").trim();
    const content = sanitizeBlogContent(String(body.content ?? "").trim());
    const published = body.published !== false;

    if (!title || (published && (!excerpt || !image || !hasBlogContent(content)))) {
      return NextResponse.json(
        { error: "Cần có tiêu đề; để đăng bài, hãy thêm mô tả, ảnh bìa và nội dung." },
        { status: 400 },
      );
    }

    const enteredSlug = String(body.slug ?? "").trim();
    const requestedSlug = slugifyBlogTitle(enteredSlug || title);
    const [slugMap, oldSlug, reservedSlug] = await Promise.all([
      getBlogSlugMap(),
      db.setting.findUnique({ where: { key: blogSlugHistoryKey(requestedSlug) }, select: { value: true } }),
      db.setting.findFirst({ where: { key: { startsWith: BLOG_SLUG_KEY_PREFIX }, value: requestedSlug }, select: { id: true } }),
    ]);
    const usedSlugs = new Set(slugMap.values());
    if (enteredSlug && (usedSlugs.has(requestedSlug) || oldSlug || reservedSlug)) {
      return NextResponse.json({ error: "Đường dẫn SEO đã được sử dụng. Hãy chọn tên khác." }, { status: 409 });
    }

    const translated = await translateFieldsViToEn({
      titleEn: title,
      excerptEn: excerpt,
    });

    const { newPost, slug } = await db.$transaction(async (tx) => {
      const newPost = await tx.blogPost.create({
        data: {
          title,
          titleEn: String(body.titleEn ?? "").trim() || translated.titleEn,
          excerpt,
          excerptEn: String(body.excerptEn ?? "").trim() || translated.excerptEn,
          image,
          content,
          contentEn: sanitizeBlogContent(String(body.contentEn ?? "").trim()) || null,
          published,
        },
      });
      const slug = usedSlugs.has(requestedSlug) || oldSlug || reservedSlug
        ? `${requestedSlug.slice(0, 88)}-${newPost.id}`
        : requestedSlug;
      await tx.setting.create({ data: { key: blogSlugKey(newPost.id), value: slug } });
      return { newPost, slug };
    });

    return NextResponse.json(
      {
        id: newPost.id,
        slug,
        titleEn: newPost.titleEn,
        excerptEn: newPost.excerptEn,
        published: newPost.published,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Lỗi tạo blog:", error);
    return NextResponse.json(
      { error: "Lỗi khi tạo bài viết" },
      { status: 500 },
    );
  }
}
