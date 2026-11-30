import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateFieldsViToEn } from "../../../lib/auto-translate";

// GET: Lấy toàn bộ danh sách Resume từ Database
export async function GET() {
  try {
    const resumes = await db.resume.findMany({
      orderBy: { id: "asc" },
    });
    return NextResponse.json(resumes, { status: 200 });
  } catch (error) {
    console.error("Lỗi lấy dữ liệu Resume:", error);
    return NextResponse.json(
      { error: "Lỗi tải dữ liệu Resume từ Database" },
      { status: 500 },
    );
  }
}

// POST: Thêm mới một mục Resume vào Database
export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { type, time, title, desc, institution, role } = body;

    // Validate dữ liệu bắt buộc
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

    const translated = await translateFieldsViToEn({
      timeEn: time,
      titleEn: title,
      descEn: descText,
      institutionEn: institutionValue,
      roleEn: roleValue,
    });

    const newResume = await db.resume.create({
      data: {
        type,
        time,
        timeEn: translated.timeEn,
        title,
        titleEn: translated.titleEn,
        desc: descText,
        descEn: translated.descEn,
        institution: institutionValue,
        institutionEn: translated.institutionEn,
        role: roleValue,
        roleEn: translated.roleEn,
      },
    });

    return NextResponse.json(newResume, { status: 201 });
  } catch (error) {
    console.error("Lỗi tạo Resume:", error);
    return NextResponse.json(
      { error: "Lỗi server khi thêm Resume" },
      { status: 500 },
    );
  }
}
