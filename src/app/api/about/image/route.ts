import { db } from "@/lib/db";
import { publicImageWidth } from "@/lib/public-image";
import { servePublicImage } from "@/lib/public-image-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const about = await db.aboutSection.findFirst({ select: { image: true, updatedAt: true } });
    if (!about) return new Response(null, { status: 404 });
    if (new URL(request.url).searchParams.get("v") !== String(about.updatedAt.getTime())) {
      return new Response(null, { status: 404 });
    }
    return await servePublicImage(about.image, publicImageWidth(request, [320, 480, 640], 480));
  } catch (error) {
    console.error("GET /api/about/image error:", error);
    return new Response(null, { status: 500 });
  }
}
