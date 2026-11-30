import { NextResponse } from "next/server";
import { db } from "../../../../lib/db"; // Điều chỉnh lại đường dẫn relative cho khớp với thư mục của bạn
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";

// 1. API Cập nhật dự án (PUT)
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const resolvedParams = await params;
    const id = parseInt(resolvedParams.id, 10);

    if (isNaN(id)) {
      return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
    }

    const existingProject = await db.project.findUnique({
      where: { id },
    });

    if (!existingProject) {
      return NextResponse.json(
        { error: "Không tìm thấy dự án" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const title = body.title !== undefined ? body.title : existingProject.title;
    const category =
      body.category !== undefined ? body.category : existingProject.category;
    const image = body.image !== undefined ? body.image : existingProject.image;
    const span = body.span !== undefined ? body.span : existingProject.span;
    const desc = body.desc !== undefined ? body.desc : existingProject.desc;

    const titleEn =
      title !== existingProject.title || !existingProject.titleEn
        ? await translateViToEn(title)
        : existingProject.titleEn;

    const categoryEn =
      category !== existingProject.category || !existingProject.categoryEn
        ? await translateViToEn(category)
        : existingProject.categoryEn;

    const descEn =
      desc !== existingProject.desc || !existingProject.descEn
        ? await translateViToEn(desc)
        : existingProject.descEn;

    const updatedProject = await db.project.update({
      where: { id },
      data: {
        title,
        titleEn,
        category,
        categoryEn,
        image,
        span,
        desc,
        descEn,
      },
    });

    return NextResponse.json(updatedProject, { status: 200 });
  } catch (error) {
    console.error("Lỗi khi cập nhật dự án:", error);
    return NextResponse.json(
      { error: "Lỗi Server khi cập nhật dự án" },
      { status: 500 },
    );
  }
}

// 2. API Xóa dự án (DELETE)
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const resolvedParams = await params;
    const id = parseInt(resolvedParams.id, 10);

    if (isNaN(id)) {
      return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
    }

    await db.project.delete({
      where: { id },
    });

    return NextResponse.json(
      { message: "Xóa dự án thành công" },
      { status: 200 },
    );
  } catch (error) {
    console.error("Lỗi khi xóa dự án:", error);
    return NextResponse.json(
      { error: "Lỗi Server khi xóa dự án" },
      { status: 500 },
    );
  }
}
