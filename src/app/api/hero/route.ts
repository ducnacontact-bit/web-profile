import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateViToEn } from "../../../lib/auto-translate";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    if (new URL(request.url).searchParams.get("view") === "public") {
      const hero = await db.heroSection.findFirst({
        select: {
          greeting: true,
          greetingEn: true,
          roles: true,
          rolesEn: true,
          description: true,
          descriptionEn: true,
          socials: true,
        },
      });
      return NextResponse.json(hero || {}, {
        headers: { "Cache-Control": "public, max-age=60, must-revalidate" },
      });
    }

    let hero = await db.heroSection.findFirst();
    if (!hero) {
      hero = await db.heroSection.create({
        data: {
          greeting: "Hello,",
          greetingEn: "Hello,",
          roles: "Electrical Engineer,Developer,Creator",
          rolesEn: "Electrical Engineer,Developer,Creator",
          description: "Tôi xây dựng những sản phẩm đơn giản, hữu ích...",
          descriptionEn: "I build simple, useful products...",
          darkBgUrl: "",
          lightBgUrl: "",
          socials: "[]",
        },
      });
    }
    return NextResponse.json(hero);
  } catch {
    return NextResponse.json({ error: "Lỗi tải dữ liệu" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const authError = await requireAdmin();
  if (authError) return authError;

  try {
    const body = await request.json();
    const { greeting, roles, description, socials, darkBgUrl, lightBgUrl } =
      body;

    const existingHero = await db.heroSection.findFirst();

    const greetingEn =
      !existingHero ||
      greeting !== existingHero.greeting ||
      !existingHero.greetingEn
        ? await translateViToEn(greeting)
        : existingHero.greetingEn;

    const rolesEn =
      !existingHero || roles !== existingHero.roles || !existingHero.rolesEn
        ? await translateViToEn(roles)
        : existingHero.rolesEn;

    const descriptionEn =
      !existingHero ||
      description !== existingHero.description ||
      !existingHero.descriptionEn
        ? await translateViToEn(description)
        : existingHero.descriptionEn;

    const dataToSave = {
      greeting,
      greetingEn,
      roles,
      rolesEn,
      description,
      descriptionEn,
      socials:
        typeof socials === "string" ? socials : JSON.stringify(socials || []),
      darkBgUrl,
      lightBgUrl,
    };

    const hero = existingHero
      ? await db.heroSection.update({
          where: { id: existingHero.id },
          data: dataToSave,
        })
      : await db.heroSection.create({
          data: dataToSave,
        });

    revalidatePath("/");
    revalidatePath("/admin");

    return NextResponse.json(hero);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Không thể cập nhật" }, { status: 500 });
  }
}
