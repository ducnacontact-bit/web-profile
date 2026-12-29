import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const about = await db.aboutSection.findFirst({ select: { image: true, updatedAt: true } });
    if (!about) return new Response(null, { status: 404 });
    if (new URL(request.url).searchParams.get("v") !== String(about.updatedAt.getTime())) {
      return new Response(null, { status: 404 });
    }
    const match = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/.exec(about.image.trim());
    if (!match) return new Response(null, { status: 404 });

    // Keep the uploaded portrait bytes unchanged so fine details remain sharp.
    return new Response(new Uint8Array(Buffer.from(match[2], "base64")), {
      headers: {
        "Content-Type": match[1],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("GET /api/about/image error:", error);
    return new Response(null, { status: 500 });
  }
}
