import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateFieldsViToEn } from "../../../lib/auto-translate";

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
          image: true,
          createdAt: true,
        },
      });
      return NextResponse.json(posts);
    }

    const posts = await db.blogPost.findMany({
      orderBy: { createdAt: "desc" },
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
    const { title, excerpt, image, content } = body;

    if (!title || !excerpt || !image) {
      return NextResponse.json(
        { error: "Vui lòng nhập đầy đủ thông tin bắt buộc" },
        { status: 400 },
      );
    }

    const contentText = content || "";

    const translated = await translateFieldsViToEn({
      titleEn: title,
      excerptEn: excerpt,
      contentEn: contentText,
    });

    const newPost = await db.blogPost.create({
      data: {
        title,
        titleEn: translated.titleEn,
        excerpt,
        excerptEn: translated.excerptEn,
        image,
        content: contentText,
        contentEn: translated.contentEn,
      },
    });

    return NextResponse.json(newPost, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo blog:", error);
    return NextResponse.json(
      { error: "Lỗi khi tạo bài viết" },
      { status: 500 },
    );
  }
}
