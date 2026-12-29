const DATA_IMAGE = /^data:(image\/(?:png|jpeg|webp|gif|avif));base64,([A-Za-z0-9+/=]+)$/;

export function publicImageUrl(image: string, path: string, updatedAt: Date) {
  return DATA_IMAGE.test(image.trim())
    ? `${path}?v=${updatedAt.getTime()}`
    : image;
}

export function publicImageWidth(request: Request, allowed: readonly number[], fallback: number) {
  const requested = Number(new URL(request.url).searchParams.get("w"));
  return allowed.includes(requested) ? requested : fallback;
}
