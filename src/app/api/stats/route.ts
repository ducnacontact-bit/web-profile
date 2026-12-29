import { NextResponse } from "next/server";
import { db } from "../../../lib/db"; // Hoặc "@/lib/db" tùy theo vị trí file của bạn
import { requireAdmin } from "../../../lib/admin-auth";
import { translateViToEn } from "../../../lib/auto-translate";
import { DEFAULT_STATS, STAT_ICON_NAMES } from "@/lib/site-stats";

export async function GET() {
  try {
    const stats = await db.stat.findMany({ orderBy: { id: "asc" } });
    return NextResponse.json(stats, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Lỗi lấy thống kê" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    if (Array.isArray(body.items)) {
      if (body.items.length !== DEFAULT_STATS.length) {
        return NextResponse.json({ error: "Cần đúng 4 chỉ số." }, { status: 400 });
      }

      const items: Array<{ label: string; labelEn: string; value: string; iconName: string }> = [];
      for (const item of body.items) {
        if (!item || typeof item !== "object" ||
          typeof item.label !== "string" || typeof item.labelEn !== "string" ||
          typeof item.value !== "string" || typeof item.iconName !== "string") {
          return NextResponse.json({ error: "Dữ liệu chỉ số không hợp lệ." }, { status: 400 });
        }
        const label = item.label.trim();
        const labelEn = item.labelEn.trim();
        const value = item.value.trim();
        if (!label || !value || label.length > 100 || labelEn.length > 100 || value.length > 30 ||
          !STAT_ICON_NAMES.some((name) => name === item.iconName)) {
          return NextResponse.json({ error: "Vui lòng kiểm tra tên, giá trị và biểu tượng của 4 chỉ số." }, { status: 400 });
        }
        items.push({ label, labelEn, value, iconName: item.iconName });
      }

      const existing = await db.stat.findMany({ orderBy: { id: "asc" }, take: DEFAULT_STATS.length });
      const translated = await Promise.all(items.map(async (item) => ({
        ...item,
        labelEn: item.labelEn || await translateViToEn(item.label),
      })));
      const saved = await db.$transaction(translated.map((item, index) => existing[index]
        ? db.stat.update({ where: { id: existing[index].id }, data: item })
        : db.stat.create({ data: item })));
      return NextResponse.json(saved);
    }

    const { id, value, label } = body;
    const statId = Number(id);

    if (!id || Number.isNaN(statId)) {
      return NextResponse.json({ error: "ID không hợp lệ" }, { status: 400 });
    }

    const existingStat = await db.stat.findUnique({
      where: { id: statId },
    });

    if (!existingStat) {
      return NextResponse.json(
        { error: "Không tìm thấy thống kê" },
        { status: 404 },
      );
    }

    const nextValue = value !== undefined ? value : existingStat.value;
    const nextLabel = label !== undefined ? label : existingStat.label;

    const labelEn =
      nextLabel !== existingStat.label || !existingStat.labelEn
        ? await translateViToEn(nextLabel)
        : existingStat.labelEn;

    const updatedStat = await db.stat.update({
      where: { id: statId },
      data: {
        value: nextValue,
        label: nextLabel,
        labelEn,
      },
    });

    return NextResponse.json(updatedStat, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Lỗi cập nhật thống kê" },
      { status: 500 },
    );
  }
}
