import { NextResponse } from "next/server";
import { db } from "../../../../lib/db";
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";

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
        image: true,
        createdAt: true,
      },
    });
    if (!post) {
      return NextResponse.json({ error: "Không tìm thấy bài viết" }, { status: 404 });
    }
    return NextResponse.json(post);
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
    const title = body.title !== undefined ? body.title : existingPost.title;
    const excerpt =
      body.excerpt !== undefined ? body.excerpt : existingPost.excerpt;
    const image = body.image !== undefined ? body.image : existingPost.image;
    const content =
      body.content !== undefined
        ? (body.content ?? "")
        : (existingPost.content ?? "");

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
    const contentEn = await resolveTranslation(
      content,
      existingPost.content,
      existingPost.contentEn,
    );

    const updatedPost = await db.blogPost.update({
      where: { id },
      data: {
        title,
        titleEn,
        excerpt,
        excerptEn,
        image,
        content,
        contentEn,
      },
    });

    return NextResponse.json(updatedPost, { status: 200 });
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
