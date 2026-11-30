const serverCache = new Map<string, string>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function autoTranslateViToEn(
  text?: string | null,
): Promise<string | null> {
  if (text === undefined || text === null) return null;
  const trimmed = text.trim();
  if (!trimmed) return text;

  if (serverCache.has(trimmed)) {
    return serverCache.get(trimmed)!;
  }

  for (let attempt = 0; attempt <= 2; attempt++) {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=vi&tl=en&dt=t&q=${encodeURIComponent(
        trimmed,
      )}`;

      const res = await fetch(url, {
        cache: "no-store",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        signal: AbortSignal.timeout(4000),
      });

      if (res.ok) {
        const data = await res.json();
        const translated = Array.isArray(data?.[0])
          ? data[0]
              .map((item: any) => item?.[0] || "")
              .join("")
              .trim()
          : "";

        if (translated) {
          serverCache.set(trimmed, translated);
          return translated;
        }
      }
    } catch {
      // Thử lại khi gặp lỗi mạng tạm thời
    }

    if (attempt < 2) {
      await sleep(250 * (attempt + 1));
    }
  }

  return trimmed;
}

export async function translateViToEn(text: string): Promise<string> {
  const result = await autoTranslateViToEn(text);
  return result ?? text;
}

export async function translateFieldsViToEn<
  T extends Record<string, string | null | undefined>,
>(fields: T, concurrency = 3): Promise<Record<keyof T, string | null>> {
  const entries = Object.entries(fields) as Array<
    [keyof T, string | null | undefined]
  >;
  const result = {} as Record<keyof T, string | null>;

  let index = 0;
  const workerCount = Math.max(1, Math.min(concurrency, entries.length));

  async function worker() {
    while (index < entries.length) {
      const currentIndex = index++;
      const [key, value] = entries[currentIndex];
      result[key] = await autoTranslateViToEn(value);
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => worker()));
  return result;
}
