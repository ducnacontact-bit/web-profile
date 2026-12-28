import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateFieldsViToEn } from "../../../lib/auto-translate";
import { hasBlogContent, sanitizeBlogContent } from "../../../lib/blog-html";

// GET: Lấy toàn bộ danh sách bài viết blog
export async function GET(request: Request) {
  try {
    if (new URL(request.url).searchParams.get("view") === "public") {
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
        },
      });
      return NextResponse.json(posts.map((post) => ({
        ...post,
        image: `/api/blog/image/${post.id}`,
      })));
    }

    const authError = await requireAdmin();
    if (authError) return authError;

    const posts = await db.blogPost.findMany({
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
    });
    return NextResponse.json(posts, { status: 200 });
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

    const translated = await translateFieldsViToEn({
      titleEn: title,
      excerptEn: excerpt,
    });

    const newPost = await db.blogPost.create({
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

    return NextResponse.json(
      {
        id: newPost.id,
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
