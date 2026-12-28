import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const [projects, blogs, messages, services, recentMessages] =
      await Promise.all([
        db.project.count(),
        db.blogPost.count({ where: { published: true } }),
        db.message.count(),
        db.service.count(),
        db.message.findMany({
          orderBy: { createdAt: "desc" },
          take: 5,
          select: {
            id: true,
            name: true,
            email: true,
            message: true,
            createdAt: true,
          },
        }),
      ]);

    return NextResponse.json(
      { projects, blogs, messages, services, recentMessages },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("GET /api/admin/overview error:", error);
    return NextResponse.json(
      { error: "Không thể tải dữ liệu tổng quan." },
      { status: 500 },
    );
  }
}
