import type { Lang } from "@/components/LanguageProvider";

const translationCache = new Map<string, string>();

// Hàng đợi gom request trong cùng 15ms thành 1 batch duy nhất
let pendingQueue: {
  text: string;
  targetLang: Lang;
  resolve: (val: string) => void;
}[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

async function flushQueue() {
  const currentBatch = pendingQueue;
  pendingQueue = [];
  flushTimer = null;

  if (currentBatch.length === 0) return;

  // Nhóm theo targetLang
  const byLang = new Map<Lang, typeof currentBatch>();
  for (const item of currentBatch) {
    const list = byLang.get(item.targetLang) || [];
    list.push(item);
    byLang.set(item.targetLang, list);
  }

  for (const [targetLang, items] of byLang.entries()) {
    const uniqueTexts = Array.from(new Set(items.map((i) => i.text)));

    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: uniqueTexts, targetLang }),
      });

      if (res.ok) {
        const data = await res.json();
        const translations: string[] = Array.isArray(data?.translations)
          ? data.translations
          : [];

        uniqueTexts.forEach((src, idx) => {
          const translated = translations[idx]?.trim() || src;
          const key = `${targetLang}:${src}`;
          // Chỉ lưu cache nếu kết quả khác bản gốc (tránh cache nhầm bản lỗi)
          if (translated !== src) {
            translationCache.set(key, translated);
          }
        });
      }
    } catch {
      // Nếu lỗi mạng thì trả về text gốc ở bước resolve bên dưới
    }

    for (const item of items) {
      const key = `${targetLang}:${item.text}`;
      item.resolve(translationCache.get(key) || item.text);
    }
  }
}

export function translateText(text: string, targetLang: Lang): Promise<string> {
  const original = text ?? "";
  const trimmed = original.trim();
  if (!trimmed) return Promise.resolve(original);

  const cacheKey = `${targetLang}:${trimmed}`;
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return Promise.resolve(cached);
  }

  return new Promise((resolve) => {
    pendingQueue.push({ text: trimmed, targetLang, resolve });
    if (!flushTimer) {
      flushTimer = setTimeout(flushQueue, 20);
    }
  });
}

export async function translateList<T>(
  items: T[],
  targetLang: Lang,
  mapItem: (item: T, translate: (val: string) => Promise<string>) => Promise<T>,
): Promise<T[]> {
  const run = (val: string) => translateText(val, targetLang);
  return Promise.all(items.map((item) => mapItem(item, run)));
}
