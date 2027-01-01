import { NextResponse } from "next/server";
import sharp from "sharp";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

const cacheControl = "public, max-age=60, s-maxage=60, must-revalidate";

export async function GET(request: Request) {
  const theme = new URL(request.url).searchParams.get("theme");
  if (theme !== "dark" && theme !== "light") {
    return new Response(null, { status: 400 });
  }

  try {
    const version = await db.heroSection.findFirst({
      select: { id: true, updatedAt: true },
    });
    if (!version) return new Response(null, { status: 404 });

    const etag = `W/"hero-${theme}-${version.updatedAt.getTime()}"`;
    const cacheHeaders = { "Cache-Control": cacheControl, ETag: etag };

    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: cacheHeaders });
    }

    const image = theme === "dark"
      ? (await db.heroSection.findUnique({
          where: { id: version.id },
          select: { darkBgUrl: true },
        }))?.darkBgUrl
      : (await db.heroSection.findUnique({
          where: { id: version.id },
          select: { lightBgUrl: true },
        }))?.lightBgUrl;
    if (!image?.trim()) return new Response(null, { status: 404 });
    const source = image.trim();

    const dataUrl = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/.exec(source);
    if (dataUrl) {
      const original = Buffer.from(dataUrl[2], "base64");
      let output = original;
      let contentType = dataUrl[1];

      try {
        output = await sharp(original)
          .resize({ width: 1920, withoutEnlargement: true })
          .webp({ quality: 75 })
          .toBuffer();
        contentType = "image/webp";
      } catch (error) {
        console.error("Hero background optimization failed:", error);
      }

      return new Response(output, {
        headers: {
          "Content-Type": contentType,
          ...cacheHeaders,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const url = new URL(source, request.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return new Response(null, { status: 400 });
    }
    const response = NextResponse.redirect(url);
    response.headers.set("Cache-Control", cacheControl);
    response.headers.set("ETag", etag);
    return response;
  } catch (error) {
    console.error("GET /api/hero/background error:", error);
    return new Response(null, { status: 500 });
  }
}
