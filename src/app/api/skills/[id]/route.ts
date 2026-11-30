import { NextResponse } from "next/server";
import { db } from "../../../../lib/db"; // Điều chỉnh lại đường dẫn tương đối cho khớp với thư mục của bạn
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";

// 1. Cập nhật kỹ năng (PUT)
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

    const existingSkill = await db.skill.findUnique({
      where: { id },
    });

    if (!existingSkill) {
      return NextResponse.json(
        { error: "Không tìm thấy kỹ năng" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const name = body.name !== undefined ? body.name : existingSkill.name;
    const percentage =
      body.percentage !== undefined
        ? Number(body.percentage)
        : existingSkill.percentage;
    const category =
      body.category !== undefined ? body.category : existingSkill.category;

    const nameEn =
      name !== existingSkill.name || !existingSkill.nameEn
        ? await translateViToEn(name)
        : existingSkill.nameEn;

    const categoryEn =
      category !== existingSkill.category || !existingSkill.categoryEn
        ? await translateViToEn(category)
        : existingSkill.categoryEn;

    const updatedSkill = await db.skill.update({
      where: { id },
      data: {
        name,
        nameEn,
        percentage, // Ép kiểu số nguyên
        category,
        categoryEn,
      },
    });

    return NextResponse.json(updatedSkill, { status: 200 });
  } catch (error) {
    console.error("Lỗi cập nhật kỹ năng:", error);
    return NextResponse.json(
      { error: "Lỗi khi cập nhật kỹ năng" },
      { status: 500 },
    );
  }
}

// 2. Xóa kỹ năng (DELETE)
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

    await db.skill.delete({
      where: { id },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Lỗi xóa kỹ năng:", error);
    return NextResponse.json({ error: "Lỗi khi xóa kỹ năng" }, { status: 500 });
  }
}
