import { NextResponse } from "next/server";
import { db } from "../../../../lib/db";
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";
import { isHomePinnedBlogPost } from "@/lib/blog-pins-server";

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

    // Chỉ dịch lại trường nào thay đổi nội dung VI hoặc đang thiếu bản dịch En
    const titleEn =
      title !== existingPost.title || !existingPost.titleEn
        ? await translateViToEn(title)
        : existingPost.titleEn;

    const excerptEn =
      excerpt !== existingPost.excerpt || !existingPost.excerptEn
        ? await translateViToEn(excerpt)
        : existingPost.excerptEn;

    const contentEn =
      content !== (existingPost.content ?? "") || !existingPost.contentEn
        ? await translateViToEn(content)
        : existingPost.contentEn;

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
