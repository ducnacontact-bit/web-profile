import type { Lang } from "@/components/LanguageProvider";

const translationCache = new Map<string, string>();
const inflightMap = new Map<string, Promise<string>>();

function readPersistentCache(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(`tr_cache:${key}`);
  } catch {
    return null;
  }
}

function writePersistentCache(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`tr_cache:${key}`, value);
  } catch {
    // Bỏ qua nếu đầy bộ nhớ hoặc chế độ ẩn danh chặn
  }
}

export async function translateText(
  text: string,
  targetLang: Lang,
  retries = 1,
): Promise<string> {
  const original = text ?? "";
  const trimmed = original.trim();
  if (!trimmed) return original;

  const cacheKey = `${targetLang}:${trimmed}`;

  if (translationCache.has(cacheKey)) {
    return translationCache.get(cacheKey)!;
  }

  const saved = readPersistentCache(cacheKey);
  if (saved && saved.trim()) {
    translationCache.set(cacheKey, saved);
    return saved;
  }

  if (inflightMap.has(cacheKey)) {
    return inflightMap.get(cacheKey)!;
  }

  const task = (async () => {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: trimmed, targetLang }),
        });

        if (res.ok) {
          const data = await res.json();
          const translated =
            data?.translatedText ??
            data?.translated ??
            data?.text ??
            data?.result ??
            data?.data?.translatedText;

          if (typeof translated === "string" && translated.trim()) {
            const clean = translated.trim();
            translationCache.set(cacheKey, clean);
            writePersistentCache(cacheKey, clean);
            return clean;
          }
        }
      } catch {
        // Thử lại nếu còn lượt
      }

      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }

    return original;
  })();

  inflightMap.set(cacheKey, task);
  try {
    return await task;
  } finally {
    inflightMap.delete(cacheKey);
  }
}

export async function translateList<T>(
  items: T[],
  targetLang: Lang,
  mapItem: (item: T, translate: (val: string) => Promise<string>) => Promise<T>,
  batchSize = 4,
): Promise<T[]> {
  const result: T[] = [];
  const run = (val: string) => translateText(val, targetLang);

  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    const translatedBatch = await Promise.all(
      batch.map((item) => mapItem(item, run)),
    );
    result.push(...translatedBatch);
  }

  return result;
}
