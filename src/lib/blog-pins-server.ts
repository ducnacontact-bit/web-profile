import { db } from "@/lib/db";
import { HOME_BLOG_PINS_KEY, parseHomeBlogPins } from "@/lib/blog-pins";

export async function isHomePinnedBlogPost(id: number): Promise<boolean> {
  const setting = await db.setting.findUnique({ where: { key: HOME_BLOG_PINS_KEY }, select: { value: true } });
  return Boolean(parseHomeBlogPins(setting?.value)?.includes(id));
}
