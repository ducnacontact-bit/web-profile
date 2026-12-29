import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "../../../lib/db";
import { requireAdmin } from "../../../lib/admin-auth";
import { translateViToEn } from "../../../lib/auto-translate";
import type { HeroSection } from "@prisma/client";

export const dynamic = "force-dynamic";

function adminHeroResponse(hero: HeroSection) {
  const { darkBgUrl, lightBgUrl, ...details } = hero;
  const version = hero.updatedAt.getTime();
  const darkEmbedded = darkBgUrl?.trim().startsWith("data:image/") ?? false;
  const lightEmbedded = lightBgUrl?.trim().startsWith("data:image/") ?? false;

  return {
    ...details,
    darkBgUrl: darkEmbedded ? "" : darkBgUrl || "",
    lightBgUrl: lightEmbedded ? "" : lightBgUrl || "",
    darkBgPreview: darkEmbedded
      ? `/api/hero/background?theme=dark&v=${version}`
      : darkBgUrl || "",
    lightBgPreview: lightEmbedded
      ? `/api/hero/background?theme=light&v=${version}`
      : lightBgUrl || "",
  };
}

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
    return NextResponse.json(adminHeroResponse(hero));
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

    if (typeof greeting !== "string" || typeof roles !== "string" ||
      typeof description !== "string" ||
      (darkBgUrl !== undefined && typeof darkBgUrl !== "string") ||
      (lightBgUrl !== undefined && typeof lightBgUrl !== "string")) {
      return NextResponse.json({ error: "Dữ liệu Hero không hợp lệ." }, { status: 400 });
    }

    const existingHero = await db.heroSection.findFirst({
      select: {
        id: true,
        greeting: true,
        greetingEn: true,
        roles: true,
        rolesEn: true,
        description: true,
        descriptionEn: true,
      },
    });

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
      ...(darkBgUrl !== undefined ? { darkBgUrl } : {}),
      ...(lightBgUrl !== undefined ? { lightBgUrl } : {}),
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

    return NextResponse.json(adminHeroResponse(hero));
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Không thể cập nhật" }, { status: 500 });
  }
}
