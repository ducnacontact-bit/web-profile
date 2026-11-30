import { NextResponse } from "next/server";
import { db } from "../../../../lib/db";
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    // Phải await params trước khi lấy id trên Next.js 15+
    const resolvedParams = await params;
    const id = parseInt(resolvedParams.id, 10);

    if (isNaN(id)) {
      return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
    }

    await db.resume.delete({
      where: { id },
    });

    return NextResponse.json(
      { message: "Đã xóa mục Resume thành công" },
      { status: 200 },
    );
  } catch (error) {
    console.error("Lỗi xóa Resume:", error);
    return NextResponse.json(
      { error: "Lỗi khi xóa mục Resume trong Database" },
      { status: 500 },
    );
  }
}

// PUT: Cập nhật mục Resume theo ID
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

    const existingResume = await db.resume.findUnique({
      where: { id },
    });

    if (!existingResume) {
      return NextResponse.json(
        { error: "Không tìm thấy mục Resume" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const { type, time, title, desc, institution, role } = body;

    if (!type || !title || !time) {
      return NextResponse.json(
        { error: "Thiếu thông tin bắt buộc (type, title, time)" },
        { status: 400 },
      );
    }

    const descText = desc || "";
    const institutionValue =
      type === "education" ? (institution ?? null) : null;
    const roleValue = type === "experience" ? (role ?? null) : null;

    const typeEn =
      type !== existingResume.type || !existingResume.typeEn
        ? await translateViToEn(type)
        : existingResume.typeEn;

    const titleEn =
      title !== existingResume.title || !existingResume.titleEn
        ? await translateViToEn(title)
        : existingResume.titleEn;

    const descEn =
      descText !== (existingResume.desc ?? "") || !existingResume.descEn
        ? await translateViToEn(descText)
        : existingResume.descEn;

    const institutionEn = institutionValue
      ? institutionValue !== existingResume.institution ||
        !existingResume.institutionEn
        ? await translateViToEn(institutionValue)
        : existingResume.institutionEn
      : null;

    const roleEn = roleValue
      ? roleValue !== existingResume.role || !existingResume.roleEn
        ? await translateViToEn(roleValue)
        : existingResume.roleEn
      : null;

    const updatedResume = await db.resume.update({
      where: { id },
      data: {
        type,
        typeEn,
        time,
        title,
        titleEn,
        desc: descText,
        descEn,
        institution: institutionValue,
        institutionEn,
        role: roleValue,
        roleEn,
      },
    });

    return NextResponse.json(updatedResume, { status: 200 });
  } catch (error) {
    console.error("Lỗi cập nhật Resume:", error);
    return NextResponse.json(
      { error: "Lỗi khi cập nhật mục Resume trong Database" },
      { status: 500 },
    );
  }
}
