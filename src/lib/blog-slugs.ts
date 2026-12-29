export const BLOG_SLUG_KEY_PREFIX = "blog_slug_";
export const BLOG_SLUG_HISTORY_PREFIX = "blog_slug_history_";

export function slugifyBlogTitle(title: string): string {
  const slug = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100).replace(/-$/g, "") || "bai-viet";
  return /^\d+$/.test(slug) ? `bai-viet-${slug}` : slug;
}

export function blogSlugKey(id: number): string {
  return `${BLOG_SLUG_KEY_PREFIX}${id}`;
}

export function blogSlugHistoryKey(slug: string): string {
  return `${BLOG_SLUG_HISTORY_PREFIX}${slug}`;
}

export function buildBlogSlugMap(
  posts: { id: number; title: string }[],
  settings: { key: string; value: string }[],
): Map<number, string> {
  const sorted = [...posts].sort((a, b) => a.id - b.id);
  const saved = new Map<number, string>();
  for (const setting of settings) {
    const id = Number(setting.key.slice(BLOG_SLUG_KEY_PREFIX.length));
    if (setting.key === blogSlugKey(id) && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(setting.value)) {
      saved.set(id, setting.value);
    }
  }

  const result = new Map<number, string>();
  const used = new Set<string>();
  for (const post of sorted) {
    const slug = saved.get(post.id);
    if (slug && !used.has(slug)) {
      result.set(post.id, slug);
      used.add(slug);
    }
  }
  for (const post of sorted) {
    if (result.has(post.id)) continue;
    const base = slugifyBlogTitle(post.title);
    let slug = base;
    if (used.has(slug)) slug = `${base.slice(0, 88)}-${post.id}`;
    while (used.has(slug)) slug = `${base.slice(0, 82)}-${post.id}-${used.size}`;
    result.set(post.id, slug);
    used.add(slug);
  }
  return result;
}
