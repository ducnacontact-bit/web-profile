import { NextResponse } from "next/server";
import sharp from "sharp";
import { db } from "@/lib/db";
import { publicImageWidth } from "@/lib/public-image";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const postId = Number(id);
  if (!Number.isSafeInteger(postId) || postId < 1) {
    return new Response(null, { status: 400 });
  }
  const width = publicImageWidth(request, [320, 480, 640, 960, 1400], 1400);

  try {
    const version = await db.blogPost.findFirst({
      where: { id: postId, published: true },
      select: { id: true, updatedAt: true },
    });
    if (!version) return new Response(null, { status: 404 });

    const etag = `W/"blog-image-${postId}-${width}-${version.updatedAt.getTime()}"`;
    const cacheHeaders = { "Cache-Control": "public, max-age=60, must-revalidate", ETag: etag };
    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers: cacheHeaders });
    }

    const post = await db.blogPost.findUnique({
      where: { id: postId },
      select: { image: true },
    });
    const image = post?.image.trim();
    if (!image) return new Response(null, { status: 404 });

    const dataUrl = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/.exec(image);
    if (dataUrl) {
      const original = Buffer.from(dataUrl[2], "base64");
      let output = original;
      let contentType = dataUrl[1];
      try {
        output = await sharp(original)
          .resize({ width, withoutEnlargement: true })
          .webp({ quality: 75 })
          .toBuffer();
        contentType = "image/webp";
      } catch (error) {
        console.error("Blog image optimization failed:", error);
      }
      return new Response(output, {
        headers: {
          ...cacheHeaders,
          "Content-Type": contentType,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const url = new URL(image, request.url);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return new Response(null, { status: 400 });
    }
    const response = NextResponse.redirect(url);
    response.headers.set("Cache-Control", cacheHeaders["Cache-Control"]);
    response.headers.set("ETag", etag);
    return response;
  } catch (error) {
    console.error("GET /api/blog/image/[id] error:", error);
    return new Response(null, { status: 500 });
  }
}
