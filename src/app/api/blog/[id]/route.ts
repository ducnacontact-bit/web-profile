import { NextResponse } from "next/server";
import { db } from "../../../../lib/db";
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";
import { hasBlogContent, rewriteInlineBlogImages, sanitizeBlogContent } from "../../../../lib/blog-html";
import { isHomePinnedBlogPost } from "@/lib/blog-pins-server";

async function resolveTranslation(
  currentValue: string,
  previousValue: string | null | undefined,
  previousEn: string | null | undefined,
): Promise<string> {
  if (!currentValue.trim()) {
    return "";
  }

  const prevVi = previousValue ?? "";
  if (currentValue !== prevVi || !previousEn) {
    return await translateViToEn(currentValue);
  }

  return previousEn;
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const postId = Number(id);
  if (!Number.isSafeInteger(postId) || postId < 1) {
    return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
  }

  try {
    if (new URL(request.url).searchParams.get("view") === "admin") {
      const authError = await requireAdmin();
      if (authError) return authError;
      const post = await db.blogPost.findUnique({ where: { id: postId } });
      return post ? NextResponse.json(post) : NextResponse.json({ error: "Không tìm thấy bài viết" }, { status: 404 });
    }

    const post = await db.blogPost.findFirst({
      where: { id: postId, published: true },
      select: {
        id: true,
        title: true,
        titleEn: true,
        excerpt: true,
        excerptEn: true,
        content: true,
        contentEn: true,
        createdAt: true,
      },
    });
    if (!post) {
      return NextResponse.json({ error: "Không tìm thấy bài viết" }, { status: 404 });
    }
    return NextResponse.json({
      ...post,
      content: rewriteInlineBlogImages(post.content, post.id, "vi"),
      contentEn: rewriteInlineBlogImages(post.contentEn, post.id, "en"),
      image: `/api/blog/image/${post.id}`,
    });
  } catch (error) {
    console.error("GET /api/blog/[id] error:", error);
    return NextResponse.json({ error: "Không thể tải bài viết" }, { status: 500 });
  }
}

// PUT: Cập nhật bài viết blog theo ID
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const resolvedParams = await params;
    const id = Number(resolvedParams.id);

    if (isNaN(id)) {
      return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
    }

    const existingPost = await db.blogPost.findUnique({
      where: { id },
    });

    if (!existingPost) {
      return NextResponse.json(
        { error: "Không tìm thấy bài viết" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const title = String(body.title ?? existingPost.title).trim();
    const excerpt = String(body.excerpt ?? existingPost.excerpt).trim();
    const image = String(body.image ?? existingPost.image).trim();
    const content = sanitizeBlogContent(
      body.content !== undefined
        ? String(body.content ?? "").trim()
        : (existingPost.content ?? ""),
    );
    const published = typeof body.published === "boolean"
      ? body.published
      : existingPost.published;

    if (!published && await isHomePinnedBlogPost(id)) {
      return NextResponse.json({ error: "Bài đang ghim trên trang chủ. Hãy thay bài ghim trước khi chuyển về nháp." }, { status: 409 });
    }

    if (!title || (published && (!excerpt || !image || !hasBlogContent(content)))) {
      return NextResponse.json(
        { error: "Cần có tiêu đề; để đăng bài, hãy thêm mô tả, ảnh bìa và nội dung." },
        { status: 400 },
      );
    }

    const titleEn = await resolveTranslation(
      title,
      existingPost.title,
      existingPost.titleEn,
    );
    const excerptEn = await resolveTranslation(
      excerpt,
      existingPost.excerpt,
      existingPost.excerptEn,
    );
    const contentEn = sanitizeBlogContent(body.contentEn !== undefined
      ? String(body.contentEn ?? "").trim()
      : existingPost.contentEn || "") || null;

    const updatedPost = await db.blogPost.update({
      where: { id },
      data: {
        title,
        titleEn: String(body.titleEn ?? "").trim() || titleEn,
        excerpt,
        excerptEn: String(body.excerptEn ?? "").trim() || excerptEn,
        image,
        content,
        contentEn,
        published,
      },
    });

    return NextResponse.json({
      id: updatedPost.id,
      titleEn: updatedPost.titleEn,
      excerptEn: updatedPost.excerptEn,
      published: updatedPost.published,
    });
  } catch (error) {
    console.error("Lỗi cập nhật blog:", error);
    return NextResponse.json(
      { error: "Lỗi server khi cập nhật bài viết" },
      { status: 500 },
    );
  }
}

// DELETE: Xóa bài viết blog theo ID
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const resolvedParams = await params;
    const id = Number(resolvedParams.id);

    if (isNaN(id)) {
      return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
    }

    if (await isHomePinnedBlogPost(id)) {
      return NextResponse.json({ error: "Bài đang ghim trên trang chủ. Hãy thay bài ghim trước khi xóa." }, { status: 409 });
    }

    await db.blogPost.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "Đã xóa bài viết thành công",
    });
  } catch (error) {
    console.error("Lỗi khi xóa blog:", error);
    return NextResponse.json(
      { error: "Lỗi server khi xóa bài viết" },
      { status: 500 },
    );
  }
}
