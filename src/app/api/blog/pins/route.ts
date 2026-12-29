import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin-auth";
import { HOME_BLOG_PINS_KEY, parseHomeBlogPins } from "@/lib/blog-pins";

export async function GET() {
  const authError = await requireAdmin();
  if (authError) return authError;
  try {
    const setting = await db.setting.findUnique({ where: { key: HOME_BLOG_PINS_KEY }, select: { value: true } });
    const ids = parseHomeBlogPins(setting?.value);
    return NextResponse.json({ ids: ids || [], configured: Boolean(ids) });
  } catch (error) {
    console.error("GET blog pins failed:", error);
    return NextResponse.json({ error: "Không thể tải bài ghim." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;
  try {
    const body = await request.json();
    const ids = body?.ids;
    if (!Array.isArray(ids) || ids.length !== 4 || !ids.every((id: unknown) => Number.isSafeInteger(id) && Number(id) > 0) || new Set(ids).size !== 4) {
      return NextResponse.json({ error: "Hãy chọn đúng 4 bài viết khác nhau." }, { status: 400 });
    }
    const publishedCount = await db.blogPost.count({ where: { id: { in: ids }, published: true } });
    if (publishedCount !== 4) {
      return NextResponse.json({ error: "Chỉ có thể ghim bài đã xuất bản." }, { status: 400 });
    }
    await db.setting.upsert({
      where: { key: HOME_BLOG_PINS_KEY },
      update: { value: JSON.stringify(ids) },
      create: { key: HOME_BLOG_PINS_KEY, value: JSON.stringify(ids) },
    });
    return NextResponse.json({ ids, configured: true });
  } catch (error) {
    console.error("PUT blog pins failed:", error);
    return NextResponse.json({ error: "Không thể lưu bài ghim." }, { status: 500 });
  }
}
