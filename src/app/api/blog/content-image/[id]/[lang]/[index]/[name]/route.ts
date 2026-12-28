import sharp from "sharp";
import { db } from "@/lib/db";
import { getInlineBlogImages } from "@/lib/blog-html";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; lang: string; index: string; name: string }> },
) {
  const { id, lang, index, name } = await params;
  const postId = Number(id);
  const imageIndex = Number(index);
  if (!Number.isSafeInteger(postId) || postId < 1 || !Number.isSafeInteger(imageIndex) || imageIndex < 0 || (lang !== "vi" && lang !== "en")) {
    return new Response(null, { status: 400 });
  }

  try {
    const post = await db.blogPost.findFirst({
      where: { id: postId, published: true },
      select: { content: true, contentEn: true, updatedAt: true },
    });
    if (!post) return new Response(null, { status: 404 });

    const images = getInlineBlogImages((lang === "en" ? post.contentEn : post.content) || "");
    const image = images[imageIndex];
    if (!image || name !== `${image.slug}.webp`) return new Response(null, { status: 404 });

    const etag = `W/"blog-inline-${postId}-${lang}-${imageIndex}-${post.updatedAt.getTime()}"`;
    const headers = {
      "Cache-Control": "public, max-age=60, must-revalidate",
      "Content-Type": "image/webp",
      "Content-Disposition": `inline; filename="${image.slug}.webp"`,
      "X-Content-Type-Options": "nosniff",
      ETag: etag,
    };
    if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });

    const data = Buffer.from(image.dataUrl.slice(image.dataUrl.indexOf(",") + 1), "base64");
    if (data.length > 3 * 1024 * 1024) return new Response(null, { status: 413 });
    const output = image.dataUrl.startsWith("data:image/webp;base64,")
      ? data
      : await sharp(data).resize({ width: 1400, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    return new Response(new Uint8Array(output), { headers });
  } catch (error) {
    console.error("GET blog content image failed:", error);
    return new Response(null, { status: 500 });
  }
}
