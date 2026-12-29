export const HOME_BLOG_PINS_KEY = "home_blog_post_ids";

export function parseHomeBlogPins(value: string | null | undefined): number[] | null {
  if (!value) return null;
  try {
    const ids: unknown = JSON.parse(value);
    if (!Array.isArray(ids) || ids.length !== 4 ||
      !ids.every((id) => Number.isSafeInteger(id) && id > 0) ||
      new Set(ids).size !== 4) return null;
    return ids as number[];
  } catch {
    return null;
  }
}
