export const BLOG_TITLE_SIZE_MIN = 24;
export const BLOG_TITLE_SIZE_MAX = 80;
export const BLOG_TITLE_SIZE_PREFIX = "blog_title_size_";

export function blogTitleSizeKey(id: number): string {
  return `${BLOG_TITLE_SIZE_PREFIX}${id}`;
}

export function parseBlogTitleSize(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const size = Number(value);
  return Number.isInteger(size) && size >= BLOG_TITLE_SIZE_MIN && size <= BLOG_TITLE_SIZE_MAX ? size : null;
}
