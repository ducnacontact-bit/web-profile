import { NextResponse } from "next/server";

// Cache ngay trên server để không gọi lại Google với các câu đã dịch
const serverTranslationCache = new Map<string, string>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function translateSingleOnServer(
  text: string,
  targetLang: "EN" | "VI",
): Promise<{ translatedText: string; ok: boolean }> {
  const trimmed = text.trim();
  if (!trimmed) return { translatedText: text, ok: true };

  const cacheKey = `${targetLang}:${trimmed}`;
  const cached = serverTranslationCache.get(cacheKey);
  if (cached) {
    return { translatedText: cached, ok: true };
  }

  const sl = targetLang === "VI" ? "en" : "vi";
  const tl = targetLang === "VI" ? "vi" : "en";

  for (let attempt = 0; attempt <= 2; attempt++) {
    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(
        trimmed,
      )}`;

      const res = await fetch(url, {
        cache: "no-store",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        },
        signal: AbortSignal.timeout(3500),
      });

      if (res.ok) {
        const data: unknown = await res.json();
        const segments = Array.isArray(data) ? data[0] : null;
        const translatedText = Array.isArray(segments)
          ? segments.map((item: unknown) => Array.isArray(item) && typeof item[0] === "string" ? item[0] : "").join("")
          : "";

        if (translatedText && translatedText.trim()) {
          const clean = translatedText.trim();
          serverTranslationCache.set(cacheKey, clean);
          return { translatedText: clean, ok: true };
        }
      }
    } catch {
      // Thử lại nếu gặp lỗi mạng hoặc rate limit tạm thời
    }

    if (attempt < 2) {
      await sleep(300 * (attempt + 1));
    }
  }

  return { translatedText: text, ok: false };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const targetLang = body?.targetLang as "EN" | "VI";

    if (!targetLang || (targetLang !== "EN" && targetLang !== "VI")) {
      return NextResponse.json(
        { error: "Invalid targetLang" },
        { status: 400 },
      );
    }

    if (Array.isArray(body?.texts) && (body.texts.length > 150 || body.texts.some((item: unknown) => String(item ?? "").length > 4000))) {
      return NextResponse.json({ error: "Translation request too large" }, { status: 413 });
    }
    if (typeof body?.text === "string" && body.text.length > 4000) {
      return NextResponse.json({ error: "Translation request too large" }, { status: 413 });
    }

    // Hỗ trợ dịch cả mảng texts[] trong 1 request duy nhất
    if (Array.isArray(body?.texts)) {
      const texts = body.texts.map((item: unknown) => String(item ?? ""));
      const results = new Array<string>(texts.length);
      let next = 0;
      await Promise.all(Array.from({ length: Math.min(4, texts.length) }, async () => {
        while (next < texts.length) {
          const index = next++;
          const res = await translateSingleOnServer(texts[index], targetLang);
          results[index] = res.translatedText;
        }
      }));
      return NextResponse.json({ translations: results });
    }

    // Hỗ trợ tương thích ngược với { text, targetLang }
    if (typeof body?.text === "string") {
      const res = await translateSingleOnServer(body.text, targetLang);
      return NextResponse.json({
        translatedText: res.translatedText,
        fallback: !res.ok,
      });
    }

    return NextResponse.json(
      { error: "Missing text or texts" },
      { status: 400 },
    );
  } catch {
    return NextResponse.json(
      { translatedText: "", translations: [], fallback: true },
      { status: 500 },
    );
  }
}
