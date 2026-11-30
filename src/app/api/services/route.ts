import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateFieldsViToEn } from "../../../lib/auto-translate";

// GET: Lấy tất cả dịch vụ cho Admin hoặc ngoài Client
export async function GET() {
  try {
    const services = await db.service.findMany({
      orderBy: { id: "asc" },
    });
    return NextResponse.json(services, { status: 200 });
  } catch (error) {
    console.error("Lỗi lấy danh sách services:", error);
    return NextResponse.json({ error: "Lỗi tải dịch vụ" }, { status: 500 });
  }
}

// POST: Thêm mới một dịch vụ từ trang Admin
export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { title, iconName, shortDesc, fullDetail } = body;

    const translated = await translateFieldsViToEn({
      titleEn: title,
      shortDescEn: shortDesc,
      fullDetailEn: fullDetail,
    });

    const newService = await db.service.create({
      data: {
        title,
        titleEn: translated.titleEn,
        iconName: iconName || "Monitor", // Giá trị mặc định nếu không chọn icon
        shortDesc,
        shortDescEn: translated.shortDescEn,
        fullDetail,
        fullDetailEn: translated.fullDetailEn,
      },
    });

    return NextResponse.json(newService, { status: 201 });
  } catch (error) {
    console.error("Lỗi thêm service:", error);
    return NextResponse.json(
      { error: "Không thể thêm dịch vụ" },
      { status: 500 },
    );
  }
}
