import { NextResponse } from "next/server";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateFieldsViToEn } from "../../../lib/auto-translate";
import { publicImageUrl } from "@/lib/public-image";

export async function GET(request: Request) {
  try {
    let about = await db.aboutSection.findFirst();
    if (!about) {
      about = await db.aboutSection.create({
        data: {
          image: "/shinn.jpg",
          paragraph1:
            "Lorem ipsum dolor sit amet, consectetur adipisicing elit...",
          paragraph1En:
            "Lorem ipsum dolor sit amet, consectetur adipisicing elit...",
          paragraph2: "Excepteur sint occaecat cupidatat non proident...",
          paragraph2En: "Excepteur sint occaecat cupidatat non proident...",
          hireMeUrl: "#contact",
          cvUrl: "/cv.pdf",
        },
      });
    }
    if (new URL(request.url).searchParams.get("view") === "public") {
      const image = publicImageUrl(about.image, "/api/about/image", about.updatedAt);
      return NextResponse.json({
        ...about,
        image: image.startsWith("/api/about/image?") ? `${image}&original=1` : image,
      });
    }
    return NextResponse.json(about);
  } catch {
    return NextResponse.json(
      { error: "Lỗi tải dữ liệu About" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { image, paragraph1, paragraph2, hireMeUrl, cvUrl } = body;

    // Tự động dịch paragraph1 & paragraph2 sang tiếng Anh
    const translated = await translateFieldsViToEn({
      paragraph1En: paragraph1,
      paragraph2En: paragraph2,
    });

    let about = await db.aboutSection.findFirst();
    if (about) {
      about = await db.aboutSection.update({
        where: { id: about.id },
        data: {
          image,
          paragraph1,
          paragraph1En: translated.paragraph1En,
          paragraph2,
          paragraph2En: translated.paragraph2En,
          hireMeUrl,
          cvUrl,
        },
      });
    } else {
      about = await db.aboutSection.create({
        data: {
          image,
          paragraph1,
          paragraph1En: translated.paragraph1En,
          paragraph2,
          paragraph2En: translated.paragraph2En,
          hireMeUrl,
          cvUrl,
        },
      });
    }

    return NextResponse.json(about);
  } catch (error) {
    console.error("LỖI CHI TIẾT TRONG API ABOUT:", error);
    return NextResponse.json(
      { error: "Không thể cập nhật About", details: String(error) },
      { status: 500 },
    );
  }
}
