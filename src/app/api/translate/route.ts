import { NextResponse } from "next/server";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchGoogleTranslate(
  text: string,
  sl: "en" | "vi",
  tl: "vi" | "en",
): Promise<{ translatedText: string; ok: boolean }> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(
    text,
  )}`;

  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(2500),
  });

  if (!res.ok) {
    return { translatedText: text, ok: false };
  }

  const data = await res.json();
  const translatedText = Array.isArray(data?.[0])
    ? data[0].map((item: any) => item?.[0] || "").join("")
    : text;

  return {
    translatedText: translatedText || text,
    ok: Boolean(translatedText && translatedText.trim()),
  };
}

export async function POST(request: Request) {
  try {
    const { text, targetLang } = await request.json();
    if (!text || !targetLang) {
      return NextResponse.json(
        { error: "Missing text or targetLang" },
        { status: 400 },
      );
    }

    const rawText = String(text);
    const sl = targetLang === "VI" ? "en" : "vi";
    const tl = targetLang === "VI" ? "vi" : "en";

    for (let attempt = 0; attempt <= 1; attempt++) {
      try {
        const result = await fetchGoogleTranslate(rawText, sl, tl);
        if (result.ok) {
          return NextResponse.json({
            translatedText: result.translatedText,
            fallback: false,
          });
        }
      } catch {
        // Thử lại 1 lần ngắn
      }

      if (attempt < 1) {
        await sleep(150);
      }
    }

    return NextResponse.json({
      translatedText: rawText,
      fallback: true,
    });
  } catch {
    return NextResponse.json(
      { translatedText: "", fallback: true },
      { status: 500 },
    );
  }
}
