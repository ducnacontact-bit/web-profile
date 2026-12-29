import { NextResponse } from "next/server";
import { db } from "../../../lib/db"; // Hoặc "@/lib/db" tùy theo vị trí file của bạn
import { requireAdmin } from "../../../lib/admin-auth";
import { translateFieldsViToEn } from "../../../lib/auto-translate";
import { publicImageUrl } from "@/lib/public-image";

// GET: Lấy tất cả dự án cho Admin hoặc Client
export async function GET(request: Request) {
  try {
    const projects = await db.project.findMany({
      orderBy: { id: "asc" },
    });
    if (new URL(request.url).searchParams.get("view") === "public") {
      return NextResponse.json(projects.map((project) => ({
        ...project,
        image: publicImageUrl(project.image, `/api/projects/image/${project.id}`, project.updatedAt),
      })));
    }
    return NextResponse.json(projects, { status: 200 });
  } catch (error) {
    console.error("Lỗi lấy danh sách projects:", error);
    return NextResponse.json({ error: "Lỗi tải dự án" }, { status: 500 });
  }
}

// POST: Thêm mới một dự án từ trang Admin
export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { title, category, image, span, desc } = body;

    const translated = await translateFieldsViToEn({
      titleEn: title,
      categoryEn: category,
      descEn: desc,
    });

    const newProject = await db.project.create({
      data: {
        title,
        titleEn: translated.titleEn,
        category,
        categoryEn: translated.categoryEn,
        image,
        span: span || "col-span-1 row-span-1",
        desc,
        descEn: translated.descEn,
      },
    });

    return NextResponse.json(newProject, { status: 201 });
  } catch (error) {
    console.error("Lỗi thêm project:", error);
    return NextResponse.json(
      { error: "Không thể thêm dự án" },
      { status: 500 },
    );
  }
}
