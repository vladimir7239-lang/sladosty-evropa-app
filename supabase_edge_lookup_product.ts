// Supabase Edge Function: lookup-product
// Деплой в Supabase Dashboard -> Edge Functions -> lookup-product
// Секрет: GEMINI_API_KEY (Project Settings -> Edge Functions -> Secrets)

import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ALLOWED_ORIGINS = [
  "https://vladimir7239-lang.github.io",
  "http://127.0.0.1:8766",
  "http://localhost:8766",
  "http://127.0.0.1:8765",
  "http://localhost:8765",
];

function buildCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : "https://vladimir7239-lang.github.io";
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
  };
}

function sanitizeSuggestion(raw: string): string {
  let s = String(raw || "")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/^[-•*\d.)\s]+/, "")
    .replace(/\b\d{8,14}\b/g, "") // Исключаем любые длинные цифры штрихкодов
    .replace(/\s{2,}/g, " ")
    .trim();
  if (s.length > 90) s = s.slice(0, 90).trim();
  return s;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed", suggestions: [] }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  // Проверяем наличие авторизационного токена Supabase Auth
  const authHeader = req.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return new Response(JSON.stringify({ error: "Unauthorized", suggestions: [] }), {
      status: 401,
      headers: corsHeaders,
    });
  }

  const geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (!geminiKey) {
    return new Response(JSON.stringify({ error: "GEMINI_API_KEY is not configured", suggestions: [] }), {
      status: 500,
      headers: corsHeaders,
    });
  }

  let body: { barcode?: string; query?: string } = {};
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON", suggestions: [] }), {
      status: 400,
      headers: corsHeaders,
    });
  }

  const barcode = String(body.barcode || "").replace(/\s+/g, "").trim();
  const query = String(body.query || "").trim();

  if (!barcode && !query) {
    return new Response(JSON.stringify({ suggestions: [], source: "gemini" }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  const userTask = barcode
    ? `Найди реальный товар по штрихкоду "${barcode}" через Google Search. Если найдёшь — верни 1–3 аккуратных коротких варианта названия этого товара на русском языке в формате «Бренд Название/вкус Вес (гр/г/кг/мл)». Если достоверной информации по штрихкоду нет — верни пустой массив [].`
    : `Пользователь на складе сладостей ввёл черновик названия товара: "${query}". Найди и подбери через Google Search 2–3 точных, аккуратных, нормализованных варианта названия этого товара на русском языке в формате «Бренд Название/вкус Вес (гр/г/кг/мл)».`;

  const systemInstruction =
    "Ты помощник товароведа на складе сладостей и кондитерских изделий (Sladosty Evropa). " +
    "Твоя задача — возвращать ТОЛЬКО чистый JSON вида {\"suggestions\": [\"Вариант 1\", \"Вариант 2\"]} без markdown, без пояснений и без штрихкодов. " +
    "ПРАВИЛА:\n" +
    "1. Максимум 3 коротких, понятных названия на русском языке (бренд можно оставить латиницей или кириллицей, как привычнее в магазине, + вкус/тип + вес, например: «Kinder Дед Мороз шоколадная фигурка 110 гр»).\n" +
    "2. НИКОГДА не включай в ответ цифры штрихкода и НИКОГДА не выдумывай штрихкоды.\n" +
    "3. Если по штрихкоду не найдено реального товара — верни {\"suggestions\": []}.";

  try {
    const geminiUrl =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" +
      encodeURIComponent(geminiKey);

    const geminiResp = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: "user", parts: [{ text: userTask }] }],
        tools: [{ google_search: {} }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 300,
        },
      }),
    });

    if (!geminiResp.ok) {
      const errText = await geminiResp.text();
      return new Response(
        JSON.stringify({ error: "Gemini API error: " + geminiResp.status, detail: errText.slice(0, 300), suggestions: [] }),
        { status: 502, headers: corsHeaders }
      );
    }

    const data = await geminiResp.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const rawText = parts.map((p: { text?: string }) => p.text || "").join("\n").trim();

    let list: string[] = [];
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed.suggestions)) {
          list = parsed.suggestions;
        }
      } catch {
        // fallback below
      }
    }

    if (!list.length && rawText) {
      // Fallback: если модель вернула список строк
      list = rawText
        .split("\n")
        .map((line: string) => line.trim())
        .filter((line: string) => line.length > 2 && !line.startsWith("{") && !line.startsWith("}") && !line.startsWith("```"));
    }

    const seen = new Set<string>();
    const cleanList: string[] = [];
    for (const item of list) {
      const clean = sanitizeSuggestion(item);
      const key = clean.toLowerCase();
      if (clean.length >= 3 && !seen.has(key)) {
        seen.add(key);
        cleanList.push(clean);
        if (cleanList.length >= 3) break;
      }
    }

    return new Response(
      JSON.stringify({ suggestions: cleanList, source: "gemini" }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err), suggestions: [] }),
      { status: 500, headers: corsHeaders }
    );
  }
});
