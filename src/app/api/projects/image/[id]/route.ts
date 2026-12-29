import { db } from "@/lib/db";
import { publicImageWidth } from "@/lib/public-image";
import { servePublicImage } from "@/lib/public-image-server";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id < 1) return new Response(null, { status: 400 });

  try {
    const project = await db.project.findUnique({ where: { id }, select: { image: true, updatedAt: true } });
    if (!project) return new Response(null, { status: 404 });
    if (new URL(request.url).searchParams.get("v") !== String(project.updatedAt.getTime())) {
      return new Response(null, { status: 404 });
    }
    return await servePublicImage(project.image, publicImageWidth(request, [320, 480, 640, 960, 1280], 640));
  } catch (error) {
    console.error("GET /api/projects/image/[id] error:", error);
    return new Response(null, { status: 500 });
  }
}
