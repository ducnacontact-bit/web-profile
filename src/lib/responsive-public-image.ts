export function publicImageSrc(image: string, width: number) {
  return image.startsWith("/api/about/image?") || image.startsWith("/api/projects/image/")
    ? `${image}&w=${width}`
    : image;
}

export function publicImageSrcSet(image: string, widths: readonly number[]) {
  if (!image.startsWith("/api/about/image?") && !image.startsWith("/api/projects/image/")) {
    return undefined;
  }
  return widths.map((width) => `${image}&w=${width} ${width}w`).join(", ");
}
