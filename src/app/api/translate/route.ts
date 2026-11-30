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
        const data = await res.json();
        const translatedText = Array.isArray(data?.[0])
          ? data[0].map((item: any) => item?.[0] || "").join("")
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

    // Hỗ trợ dịch cả mảng texts[] trong 1 request duy nhất
    if (Array.isArray(body?.texts)) {
      const results: string[] = [];
      for (const item of body.texts) {
        const raw = String(item ?? "");
        const res = await translateSingleOnServer(raw, targetLang);
        results.push(res.translatedText);
        // Giãn nhịp nhẹ giữa các câu chưa có trong cache để tránh bị Google chặn 429
        if (!res.ok) await sleep(250);
      }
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
