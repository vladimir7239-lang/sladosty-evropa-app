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

  let body: { mode?: string; barcode?: string; query?: string; imageBase64?: string; imageMime?: string } = {};
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON", suggestions: [] }), {
      status: 400,
      headers: corsHeaders,
    });
  }

  const reqMode = String(body.mode || "").trim().toLowerCase();
  const barcode = String(body.barcode || "").replace(/\s+/g, "").trim();
  const query = String(body.query || "").trim();
  const imageBase64 = String(body.imageBase64 || "").replace(/^data:[^;]+;base64,/, "").trim();
  const imageMime = String(body.imageMime || "image/jpeg").trim() || "image/jpeg";

  // Режим распознавания реквизитов компании со скриншота (вкладка «Документы»)
  if (reqMode === "requisites") {
    if (!imageBase64) {
      return new Response(JSON.stringify({ error: "No image provided", requisites: null }), {
        status: 400,
        headers: corsHeaders,
      });
    }
    const reqSys =
      "Ты бухгалтер-помощник в Казахстане. Извлеки реквизиты компании-покупателя с изображения/скриншота и верни ТОЛЬКО чистый JSON без markdown и пояснений:\n" +
      '{"buyerName":"","buyerBin":"","buyerAddress":"","buyerPhone":""}\n' +
      "ПРАВИЛА:\n" +
      "1. buyerName — полное краткое название организации (например: ТОО «Юнифарм Казахстан» или ИП Иванов И.И.).\n" +
      "2. buyerBin — строго 12 цифр БИН или ИИН (только цифры, без пробелов). Если на скрине нет БИН/ИИН — пустая строка.\n" +
      "3. buyerAddress — юридический адрес одной аккуратной строкой (если есть).\n" +
      "4. buyerPhone — контактный телефон (если указан на скрине).\n" +
      "5. Ничего не выдумывай — если какого-то поля нет на скриншоте, верни пустую строку.";

    try {
      const geminiUrl =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" +
        encodeURIComponent(geminiKey);
      const resp = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: reqSys }] },
          contents: [
            {
              role: "user",
              parts: [
                { text: "Распознай реквизиты компании (название, БИН/ИИН, адрес, телефон) с этого скриншота и верни JSON." },
                { inline_data: { mime_type: imageMime, data: imageBase64 } },
              ],
            },
          ],
          generationConfig: { temperature: 0.1, maxOutputTokens: 400 },
        }),
      });

      if (!resp.ok) {
        const errT = await resp.text();
        return new Response(
          JSON.stringify({ error: "Gemini API error: " + resp.status, detail: errT.slice(0, 300), requisites: null }),
          { status: 502, headers: corsHeaders }
        );
      }

      const gData = await resp.json();
      const gParts = gData?.candidates?.[0]?.content?.parts || [];
      const gText = gParts.map((p: { text?: string }) => p.text || "").join("\n").trim();
      let parsed: Record<string, string> = {};
      const jm = gText.match(/\{[\s\S]*\}/);
      if (jm) {
        try { parsed = JSON.parse(jm[0]); } catch { parsed = {}; }
      }
      const binDigits = String(parsed.buyerBin || "").replace(/\D+/g, "").slice(0, 12);
      return new Response(
        JSON.stringify({
          requisites: {
            buyerName: String(parsed.buyerName || "").trim(),
            buyerBin: binDigits,
            buyerAddress: String(parsed.buyerAddress || "").trim(),
            buyerPhone: String(parsed.buyerPhone || "").trim(),
          },
          source: "gemini",
        }),
        { status: 200, headers: corsHeaders }
      );
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err), requisites: null }), {
        status: 500,
        headers: corsHeaders,
      });
    }
  }

  if (!barcode && !query && !imageBase64) {
    return new Response(JSON.stringify({ suggestions: [], source: "gemini" }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  const userTask = imageBase64
    ? `Посмотри на фото упаковки или коробки товара (сладости/кондитерские изделия). Прочитай бренд, название, вкус и вес (если виден на упаковке) и верни 2–3 аккуратных коротких варианта названия на русском языке в формате «Бренд Название/вкус Вес (гр/г/кг/мл)». Если на фото не видно товара — верни [].`
    : barcode
    ? `Найди реальный товар по штрихкоду "${barcode}" через Google Search. Если найдёшь — верни 1–3 аккуратных коротких варианта названия этого товара на русском языке в формате «Бренд Название/вкус Вес (гр/г/кг/мл)». Если достоверной информации по штрихкоду нет — верни пустой массив [].`
    : `Пользователь на складе сладостей ввёл черновик названия товара: "${query}". Найди и подбери через Google Search 2–3 точных, аккуратных, нормализованных варианта названия этого товара на русском языке в формате «Бренд Название/вкус Вес (гр/г/кг/мл)».`;

  const systemInstruction =
    "Ты помощник товароведа на складе сладостей и кондитерских изделий (Sladosty Evropa). " +
    "Твоя задача — возвращать ТОЛЬКО чистый JSON вида {\"suggestions\": [\"Вариант 1\", \"Вариант 2\"]} без markdown, без пояснений и без штрихкодов. " +
    "ПРАВИЛА:\n" +
    "1. Максимум 3 коротких, понятных названия на русском языке (бренд можно оставить латиницей или кириллицей, как привычнее в магазине, + вкус/тип + вес, например: «Kinder Дед Мороз шоколадная фигурка 110 гр»).\n" +
    "2. НИКОГДА не включай в ответ цифры штрихкода и НИКОГДА не выдумывай штрихкоды.\n" +
    "3. Если товар не удалось достоверно определить — верни {\"suggestions\": []}.";

  try {
    const geminiUrl =
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" +
      encodeURIComponent(geminiKey);

    const userParts: Array<Record<string, unknown>> = [{ text: userTask }];
    if (imageBase64) {
      userParts.push({
        inline_data: {
          mime_type: imageMime,
          data: imageBase64,
        },
      });
    }

    const basePayload = {
      system_instruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: userParts }],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 300,
      },
    };

    let geminiResp: Response;
    if (imageBase64) {
      // Распознавание по фото работает напрямую через мультимодальную gemini-3.5-flash-lite (без google_search)
      geminiResp = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(basePayload),
      });
    } else {
      // 1. Сначала пробуем с Google Search Grounding (работает при наличии квоты/биллинга)
      geminiResp = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...basePayload,
          tools: [{ google_search: {} }],
        }),
      });

      // 2. Если на бесплатном тарифе квота Google Search Grounding = 0 (429):
      //    - для черновика названия (query) делаем фоллбэк на gemini-3.5-flash-lite без google_search (нормализация бренда/веса)
      //    - для штрихкода без поиска НЕ гадаем (возвращаем пустой список, чтобы не придумывать товар)
      if (!geminiResp.ok && geminiResp.status === 429) {
        if (query && !barcode) {
          geminiResp = await fetch(geminiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(basePayload),
          });
        } else {
          return new Response(
            JSON.stringify({ suggestions: [], source: "gemini", note: "search_quota_exceeded" }),
            { status: 200, headers: corsHeaders }
          );
        }
      }
    }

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
