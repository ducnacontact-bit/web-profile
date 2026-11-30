import { NextResponse } from "next/server";
import { db } from "../../../../lib/db"; // Trỏ đúng đường dẫn đến file khởi tạo Prisma/DB của bạn
import { requireAdmin } from "../../../../lib/admin-auth";
import { translateViToEn } from "../../../../lib/auto-translate";

// PUT: Cập nhật mục menu Navbar theo ID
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

    const existingNav = await db.navbarItem.findUnique({
      where: { id },
    });

    if (!existingNav) {
      return NextResponse.json(
        { error: "Không tìm thấy mục menu" },
        { status: 404 },
      );
    }

    const body = await request.json();
    const title = body.title !== undefined ? body.title : existingNav.title;
    const url = body.url !== undefined ? body.url : existingNav.url;

    const titleEn =
      title !== existingNav.title || !existingNav.titleEn
        ? await translateViToEn(title)
        : existingNav.titleEn;

    const updatedNav = await db.navbarItem.update({
      where: { id },
      data: {
        title,
        titleEn,
        url,
      },
    });

    return NextResponse.json(updatedNav, { status: 200 });
  } catch (error) {
    console.error("Lỗi khi cập nhật navbar:", error);
    return NextResponse.json(
      { error: "Không thể cập nhật menu" },
      { status: 500 },
    );
  }
}

// DELETE: Xóa mục menu Navbar theo ID
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const resolvedParams = await params;
    const id = Number(resolvedParams.id);

    // Tiến hành xóa trong Database (nếu có bảng con, Prisma sẽ tự xử lý hoặc bạn cần xóa mục con trước tùy vào cấu hình schema)
    await db.navbarItem.delete({
      where: { id },
    });

    return NextResponse.json(
      { success: true, message: "Đã xóa thành công" },
      { status: 200 },
    );
  } catch (error) {
    console.error("Lỗi khi xóa navbar:", error);
    return NextResponse.json({ error: "Không thể xóa menu" }, { status: 500 });
  }
}
