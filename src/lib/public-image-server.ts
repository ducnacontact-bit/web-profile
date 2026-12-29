import sharp from "sharp";

const DATA_IMAGE = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/;

export async function servePublicImage(image: string, width: number) {
  const match = DATA_IMAGE.exec(image.trim());
  if (!match) return new Response(null, { status: 404 });

  const source = Buffer.from(match[2], "base64");
  const output = await sharp(source)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();

  return new Response(new Uint8Array(output), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
