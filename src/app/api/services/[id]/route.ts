import { NextResponse } from "next/server";
import { db } from "../../../../lib/db";
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";

// PUT: Cập nhật thông tin dịch vụ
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

    const existingService = await db.service.findUnique({
      where: { id },
    });

    if (!existingService) {
      return NextResponse.json(
        { error: "Không tìm thấy dịch vụ" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const title = body.title !== undefined ? body.title : existingService.title;
    const iconName =
      body.iconName !== undefined ? body.iconName : existingService.iconName;
    const shortDesc =
      body.shortDesc !== undefined ? body.shortDesc : existingService.shortDesc;
    const fullDetail =
      body.fullDetail !== undefined
        ? body.fullDetail
        : existingService.fullDetail;

    const titleEn =
      title !== existingService.title || !existingService.titleEn
        ? await translateViToEn(title)
        : existingService.titleEn;

    const shortDescEn =
      shortDesc !== existingService.shortDesc || !existingService.shortDescEn
        ? await translateViToEn(shortDesc)
        : existingService.shortDescEn;

    const fullDetailEn =
      fullDetail !== existingService.fullDetail || !existingService.fullDetailEn
        ? await translateViToEn(fullDetail)
        : existingService.fullDetailEn;

    const updatedService = await db.service.update({
      where: { id },
      data: {
        title,
        titleEn,
        iconName,
        shortDesc,
        shortDescEn,
        fullDetail,
        fullDetailEn,
      },
    });

    return NextResponse.json(updatedService, { status: 200 });
  } catch (error) {
    console.error("Lỗi cập nhật service:", error);
    return NextResponse.json(
      { error: "Không thể cập nhật dịch vụ" },
      { status: 500 },
    );
  }
}

// DELETE: Xóa dịch vụ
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

    await db.service.delete({
      where: { id },
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    console.error("Lỗi xóa service:", error);
    return NextResponse.json(
      { error: "Không thể xóa dịch vụ" },
      { status: 500 },
    );
  }
}
