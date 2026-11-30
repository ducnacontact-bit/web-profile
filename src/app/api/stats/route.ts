import { NextResponse } from "next/server";
import { db } from "../../../lib/db"; // Hoặc "@/lib/db" tùy theo vị trí file của bạn
import { requireAdmin } from "../../../lib/admin-auth";
import { translateViToEn } from "../../../lib/auto-translate";

export async function GET() {
  try {
    const stats = await db.stat.findMany({ orderBy: { id: "asc" } });
    return NextResponse.json(stats, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: "Lỗi lấy thống kê" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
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
  } catch (error) {
    return NextResponse.json(
      { error: "Lỗi cập nhật thống kê" },
      { status: 500 },
    );
  }
}
