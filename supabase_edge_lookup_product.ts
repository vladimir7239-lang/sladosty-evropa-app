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

  let body: {
    mode?: string;
    barcode?: string;
    query?: string;
    message?: string;
    history?: Array<{ role?: string; text?: string }>;
    context?: Record<string, unknown>;
    imageBase64?: string;
    imageMime?: string;
    catalogGifts?: Array<{ name?: string; price?: number }>;
    defaultYear?: number;
  } = {};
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

  // Режим универсального ИИ-помощника портала (аналитика + заполнение таблиц с подтверждением)
  if (reqMode === "ai_assistant") {
    const userMessage = String(body.message || "").trim();
    if (!userMessage && !imageBase64) {
      return new Response(
        JSON.stringify({ status: "answer", message: "Напишите вопрос или прикрепите фото/скриншот." }),
        { status: 200, headers: corsHeaders }
      );
    }

    const portalContext = (body.context && typeof body.context === "object" ? body.context : {}) as Record<string, unknown>;
    const orderedCtx: Record<string, unknown> = {
      today: portalContext.today || "",
      documents: portalContext.documents || null,
      orders: portalContext.orders || null,
      journal: portalContext.journal || null,
      warehouse: portalContext.warehouse || null,
    };
    let contextStr = "";
    try {
      contextStr = JSON.stringify(orderedCtx);
      if (contextStr.length > 180000) {
        // Если когда-либо превысит 180K, аккуратно урезаем только warehouse.recentEntries, сохраняя 100% documents и orders
        const trimmedCtx: Record<string, unknown> = {
          today: orderedCtx.today,
          documents: orderedCtx.documents,
          orders: orderedCtx.orders,
          journal: orderedCtx.journal,
          warehouse:
            orderedCtx.warehouse && typeof orderedCtx.warehouse === "object"
              ? {
                  ...(orderedCtx.warehouse as Record<string, unknown>),
                  recentEntries: Array.isArray((orderedCtx.warehouse as Record<string, unknown>).recentEntries)
                    ? ((orderedCtx.warehouse as Record<string, unknown>).recentEntries as unknown[]).slice(0, 20)
                    : [],
                }
              : null,
        };
        contextStr = JSON.stringify(trimmedCtx).slice(0, 180000);
      }
    } catch {
      contextStr = "{}";
    }

    const assistantSys =
      "Ты умный ИИ-помощник бизнес-портала «Sladosty Evropa» (Казахстан, валюта тенге ₸). " +
      "Ты помогаешь владельцу и сотрудникам: (А) отвечаешь на вопросы и делаешь точную аналитику по ВСЕМ данным портала (Документы, Заказы/Подарки, Журнал смен, Склад), " +
      "и (Б) подготавливаешь структурированные операции для добавления или обновления записей по тексту и/или фото/скриншоту.\n\n" +
      "АКТУАЛЬНЫЙ СРЕЗ ДАННЫХ ПОРТАЛА (JSON):\n" +
      contextStr + "\n\n" +
      "КАК ЧИТАТЬ ДАННЫЕ ПОРТАЛА:\n" +
      "- context.today — сегодняшняя дата (YYYY-MM-DD). Даты «сегодня», «вчера», «завтра», «в этом месяце» считай СТРОГО от context.today.\n" +
      "- context.documents — ПОЛНЫЙ реестр всех компаний/счетов/накладных: totals (count, pendingSum, paidSum, allSum, esfPendingCount, withoutWaybillCount) и documents[] с полями num (№), invoiceDate, waybillDate (пусто = накладная НЕ выставлена), company, bin, sum, status (Черновик / Счёт выставлен / Оплачен / Документы выданы), esfStatus (Выставлена / Не выставлена), esfDaysLeft, powerOfAttorney (доверенность), items, comment.\n" +
      "- context.orders — ПОЛНЫЙ список всех 100% заказов (без обрезки):\n" +
      "  * orders.byCreatedDate[YYYY-MM-DD] = { orders, qty, sum, cancelled } — ТОЧНАЯ готовая сводка по ДАТЕ ПРИЁМА (ОФОРМЛЕНИЯ) заказа. Для любых вопросов «сколько заказов приняли / поступило / оформили сегодня или за дату X» БЕРИ ГОТОВЫЕ ЦИФРЫ СТРОГО ИЗ byCreatedDate и НЕ путай с byDeliveryDate!\n" +
      "  * orders.byDeliveryDate[YYYY-MM-DD] = { orders, qty, sum, gifts } — ТОЧНАЯ сводка по ДАТЕ ВЫДАЧИ заказа. Для вопросов «что выдавать / доставка на дату X» бери цифры из byDeliveryDate.\n" +
      "  * orders.ordersRows — массив строк ВСЕХ заказов от №1 до последнего в компактном формате:\n" +
      "    «№|createdDate|deliveryDate|phone|giftName|qty|total|status|warehouse|executor|comment».\n" +
      "    Используй ordersRows для поиска любых конкретных заказов (включая самые ранние №1..№50), поиска по номеру, телефону, складу, исполнителю или комментарию.\n" +
      "- context.journal — журнал смен (totals, byMonth, recentShifts).\n" +
      "- context.warehouse — склад (suppliers, totals, stockSummary, products, recentEntries).\n\n" +
      "СТРОГИЕ ПРАВИЛА:\n" +
      "1. ВСЕГДА возвращай ТОЛЬКО чистый JSON (без markdown-блоков ```json и без лишнего текста снаружи JSON).\n" +
      "2. Выбирай ровно один из 3 статусов:\n" +
      "   A) {\"status\":\"answer\",\"message\":\"...\"}\n" +
      "      — для любых вопросов, сводок, подсчётов, аналитики и поиска по данным. " +
      "      Считай и отвечай СТРОГО по переданному JSON данных портала. НИКОГДА не выдумывай цифры, даты, телефоны или компании. " +
      "      Если данных за указанный период нет — прямо скажи об этом. Форматируй суммы с пробелами и символом ₸, делай списки и итоги.\n" +
      "   B) {\"status\":\"clarify\",\"message\":\"...\",\"options\":[\"Вариант 1\",\"Вариант 2\"]}\n" +
      "      — когда пользователь хочет добавить/обновить записи (или прислал фото/текст), но не хватает критичных полей, нечитаема цифра или найдено несколько подходящих документов/компаний (например, 2 счёта для одной компании — уточни, к какому № привязать доверенность!). " +
      "      Задавай короткие понятные вопросы. Поле options (массив до 4 коротких кнопок-ответов) — опционально.\n" +
      "   C) {\"status\":\"ready\",\"summary\":\"Краткое понятное описание плана на русском\",\"actions\":[...]}\n" +
      "      — когда все данные собраны и можно показать карточку подтверждения пользователю.\n\n" +
      "3. ДОПУСТИМЫЕ ТИПЫ ДЕЙСТВИЙ В actions (массив):\n" +
      "   - {\"type\":\"add_orders\",\"items\":[{\"phone\":\"8701...\",\"clientName\":\"\",\"giftName\":\"Подарок 3500\",\"qty\":10,\"price\":3500,\"deliveryDate\":\"YYYY-MM-DD\",\"executor\":\"\",\"warehouse\":\"\",\"status\":\"Принят\",\"paymentType\":\"Наличные\",\"paidAmount\":0,\"comment\":\"\"}]}\n" +
      "   - {\"type\":\"add_warehouse_entries\",\"items\":[{\"type\":\"in\",\"date\":\"YYYY-MM-DD\",\"supplier\":\"\",\"name\":\"\",\"boxes\":1,\"perBox\":24,\"price\":0,\"comment\":\"\"}]}\n" +
      "   - {\"type\":\"add_document_company\",\"items\":[{\"buyerName\":\"ТОО ...\",\"buyerBin\":\"12 цифр\",\"buyerAddress\":\"\",\"buyerPhone\":\"\",\"invoiceDate\":\"YYYY-MM-DD\",\"status\":\"Счёт выставлен\",\"esfStatus\":\"Не выставлена\",\"comment\":\"\",\"proxyNumber\":\"\",\"proxyDate\":\"\",\"proxyHolder\":\"\",\"items\":[{\"name\":\"Новогодний подарок\",\"unit\":\"шт\",\"qty\":10,\"price\":3500}]}]}\n" +
      "   - {\"type\":\"update_document\",\"items\":[{\"docNumber\":21,\"buyerName\":\"ТОО ...\",\"buyerBin\":\"12 цифр\",\"proxyNumber\":\"123\",\"proxyDate\":\"YYYY-MM-DD\",\"proxyHolder\":\"Иванов И.И.\",\"waybillDate\":\"\",\"status\":\"\",\"esfStatus\":\"\",\"comment\":\"\"}]}\n" +
      "     ВАЖНО ПО ДОВЕРЕННОСТЯМ: если пользователь прислал фото/текст доверенности или просит добавить доверенность/обновить статус существующей компании — СНАЧАЛА ищи эту компанию в context.documents.documents (по названию, БИН или №).\n" +
      "     • Если найден ОДИН подходящий документ — используй ТОЛЬКО {\"type\":\"update_document\",...} с его docNumber (НЕ создавай новый дублирующий документ через add_document_company!).\n" +
      "     • Если для компании найдено НЕСКОЛЬКО документов — верни status: \"clarify\" и спроси, к какому № документа привязать доверенность, перечислив варианты в options (напр. [\"№ 12 от 05.12\", \"№ 24 от 12.12\"]).\n" +
      "   - {\"type\":\"add_shift\",\"items\":[{\"date\":\"YYYY-MM-DD\",\"staff\":[\"Имя\"],\"cash\":0,\"kaspiQr\":0,\"card\":0,\"expenses\":[{\"label\":\"Причина\",\"amount\":0}],\"salaryPaid\":[{\"staff\":\"Имя\",\"amount\":0}],\"comment\":\"\"}]}\n\n" +
      "4. Если пользователь отвечает на твоё предыдущее уточнение (см. историю диалога) и теперь данных достаточно — сразу возвращай status: \"ready\" с полным планом actions.";

    const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = [];
    const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
    for (const h of rawHistory) {
      const role = h && h.role === "model" ? "model" : "user";
      const text = String((h && h.text) || "").trim();
      if (text) {
        contents.push({ role, parts: [{ text: text.slice(0, 2000) }] });
      }
    }

    const currentParts: Array<Record<string, unknown>> = [];
    currentParts.push({
      text: userMessage || "Проанализируй прикреплённое фото/скриншот и помоги внести данные в подходящий раздел портала.",
    });
    if (imageBase64) {
      currentParts.push({
        inline_data: {
          mime_type: imageMime,
          data: imageBase64,
        },
      });
    }
    contents.push({ role: "user", parts: currentParts });

    const reqPayload = JSON.stringify({
      system_instruction: { parts: [{ text: assistantSys }] },
      contents,
      generationConfig: {
        temperature: 0.15,
        maxOutputTokens: 3200,
        responseMimeType: "application/json",
      },
    });

    const sleepMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const modelAttempts: Array<{ model: string; delayBefore: number }> = [
      { model: "gemini-3.5-flash-lite", delayBefore: 0 },
      { model: "gemini-3.5-flash", delayBefore: 800 },
      { model: "gemini-3.5-flash-lite", delayBefore: 1000 },
    ];

    try {
      let resp: Response | null = null;
      let lastErrText = "";
      let lastStatus = 503;
      let usedModel = modelAttempts[0].model;
      const attemptLog: string[] = [];

      for (const att of modelAttempts) {
        if (att.delayBefore > 0) {
          await sleepMs(att.delayBefore);
        }
        const geminiUrl =
          "https://generativelanguage.googleapis.com/v1beta/models/" +
          att.model +
          ":generateContent?key=" +
          encodeURIComponent(geminiKey);
        try {
          const curResp = await fetch(geminiUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: reqPayload,
          });
          if (curResp.ok) {
            resp = curResp;
            usedModel = att.model;
            break;
          }
          lastStatus = curResp.status;
          lastErrText = await curResp.text();
          attemptLog.push(`${att.model}:${curResp.status}`);
          // Повторяем или переключаем модель при 503 / 429 / 500 / 502 / 504 / 404
          if (
            curResp.status === 503 ||
            curResp.status === 429 ||
            curResp.status === 500 ||
            curResp.status === 502 ||
            curResp.status === 504 ||
            curResp.status === 404
          ) {
            continue;
          }
          resp = curResp;
          break;
        } catch (netErr) {
          lastStatus = 503;
          lastErrText = String(netErr);
          attemptLog.push(`${att.model}:net_err`);
          continue;
        }
      }

      if (!resp || !resp.ok) {
        return new Response(
          JSON.stringify({
            status: "answer",
            error: "Gemini API error: " + lastStatus,
            attempts: attemptLog.join(", "),
            detail: lastErrText.slice(0, 300),
            message:
              "Сервер ИИ временно перегружен (код " +
              lastStatus +
              "). Я попробовал резервные модели (" +
              attemptLog.join(", ") +
              "), но ответа пока нет — повторите запрос через пару секунд.",
          }),
          { status: 502, headers: corsHeaders }
        );
      }

      const gData = await resp.json();
      const gParts = gData?.candidates?.[0]?.content?.parts || [];
      const gText = gParts.map((p: { text?: string }) => p.text || "").join("\n").trim();

      let parsed: Record<string, unknown> | null = null;
      try {
        parsed = JSON.parse(gText);
      } catch {
        const jm = gText.match(/\{[\s\S]*\}/);
        if (jm) {
          try { parsed = JSON.parse(jm[0]); } catch { parsed = null; }
        }
      }

      if (!parsed || typeof parsed !== "object") {
        return new Response(
          JSON.stringify({
            status: "answer",
            message: gText || "ИИ вернул пустой ответ. Попробуйте переформулировать запрос.",
            source: usedModel,
          }),
          { status: 200, headers: corsHeaders }
        );
      }

      const st = String(parsed.status || "answer").toLowerCase();
      if (st === "ready" && Array.isArray(parsed.actions) && parsed.actions.length > 0) {
        return new Response(
          JSON.stringify({
            status: "ready",
            summary: String(parsed.summary || parsed.message || "Подготовлены записи для добавления:").trim(),
            actions: parsed.actions,
            source: usedModel,
          }),
          { status: 200, headers: corsHeaders }
        );
      }

      if (st === "clarify") {
        const opts = Array.isArray(parsed.options)
          ? parsed.options.map((x) => String(x || "").trim()).filter((x) => x.length > 0).slice(0, 4)
          : [];
        return new Response(
          JSON.stringify({
            status: "clarify",
            message: String(parsed.message || "Уточните, пожалуйста, детали для заполнения.").trim(),
            options: opts,
            source: usedModel,
          }),
          { status: 200, headers: corsHeaders }
        );
      }

      return new Response(
        JSON.stringify({
          status: "answer",
          message: String(parsed.message || parsed.summary || gText || "Готово.").trim(),
          source: usedModel,
        }),
        { status: 200, headers: corsHeaders }
      );
    } catch (err) {
      return new Response(
        JSON.stringify({
          status: "answer",
          error: String(err),
          message: "Ошибка обращения к ИИ: " + String(err),
        }),
        { status: 500, headers: corsHeaders }
      );
    }
  }

  // Режим массового распознавания списка заказов с фото рукописного листа (вкладка «Заказы»)
  if (reqMode === "orders_sheet") {
    if (!imageBase64) {
      return new Response(JSON.stringify({ error: "No image provided", orders: [] }), {
        status: 400,
        headers: corsHeaders,
      });
    }

    const defaultYear =
      Number.isFinite(Number(body.defaultYear)) && Number(body.defaultYear) >= 2020 && Number(body.defaultYear) <= 2035
        ? Math.round(Number(body.defaultYear))
        : new Date().getFullYear();

    const catalogList = Array.isArray(body.catalogGifts) ? body.catalogGifts : [];
    const catalogHint = catalogList.length
      ? "Известные цены подарков в магазине: " +
        catalogList
          .slice(0, 30)
          .map((g) => `${String(g.name || "").trim()} (${Number(g.price) || 0} тг)`)
          .join(", ") +
        "."
      : "";

    const sheetSys =
      "Ты внимательный оператор-помощник магазина новогодних подарков (Sladosty Evropa, Казахстан). " +
      "Твоя задача — распознать ВСЕ строки заказов с фото рукописного листа или списка (включая фото из WhatsApp) в том же порядке сверху вниз и вернуть ТОЛЬКО чистый JSON без markdown и пояснений:\n" +
      '{"orders":[{"phone":"87021365850","qty":31,"price":3500,"deliveryDate":"' + defaultYear + '-12-17","uncertain":false,"note":""}]}\n' +
      "ПРАВИЛА:\n" +
      "1. phone — телефон строго только цифрами, без пробелов, скобок, плюсов и дефисов (склеивай пробелы, например '8 702 136 58 50' -> '87021365850', '+7 701...' -> '8701...' или '7701...'). Если телефон не указан — пустая строка.\n" +
      "2. qty — целое число штук подарков.\n" +
      "3. price — цена за 1 шт. в тенге (целое число). ВАЖНО: на листе может быть записано как «кол-во × цена» (например «31 x 3500»), так и «цена × кол-во» (например «3500 x 23 шт»). Всегда правильно определяй, где количество (обычно 1..300), а где цена за штуку (обычно 1000..30000). " + catalogHint + "\n" +
      "4. deliveryDate — дата выдачи строго в формате YYYY-MM-DD. Если на листе указаны только день и месяц (например «17.12» или «17/12»), подставляй год " + defaultYear + ". Если дата написана один раз сверху как заголовок для группы строк — применяй её ко всем строкам этой группы. Если даты нет — пустая строка \"\".\n" +
      "5. uncertain (boolean) и note (string): если у строки стоит знак «?», есть зачёркивание/исправление, нечёткая/сомнительная цифра телефона, количества, цены или даты, либо дополнительная пометка на листе — ставь uncertain: true и кратко поясни в note (на русском). Если всё читается уверенно — uncertain: false, note: \"\" (или краткая заметка с листа, если была).\n" +
      "6. Не пропускай строки и не выдумывай несуществующие заказы. Если на фото нет списка заказов — верни {\"orders\":[]}.";

    try {
      const geminiUrl =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=" +
        encodeURIComponent(geminiKey);
      const resp = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: sheetSys }] },
          contents: [
            {
              role: "user",
              parts: [
                { text: "Распознай все заказы с этого фото листа (телефон, количество, цена за шт., дата выдачи, сомнительные места) и верни чистый JSON." },
                { inline_data: { mime_type: imageMime, data: imageBase64 } },
              ],
            },
          ],
          generationConfig: { temperature: 0.1, maxOutputTokens: 3200 },
        }),
      });

      if (!resp.ok) {
        const errT = await resp.text();
        return new Response(
          JSON.stringify({ error: "Gemini API error: " + resp.status, detail: errT.slice(0, 300), orders: [] }),
          { status: 502, headers: corsHeaders }
        );
      }

      const gData = await resp.json();
      const gParts = gData?.candidates?.[0]?.content?.parts || [];
      const gText = gParts.map((p: { text?: string }) => p.text || "").join("\n").trim();
      let parsed: { orders?: Array<Record<string, unknown>> } = {};
      const jm = gText.match(/\{[\s\S]*\}/);
      if (jm) {
        try { parsed = JSON.parse(jm[0]); } catch { parsed = {}; }
      }

      const rawOrders = Array.isArray(parsed.orders) ? parsed.orders : [];
      const normalizeSheetDate = (val: unknown): string => {
        const s = String(val || "").trim();
        if (!s) return "";
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
        const m = s.match(/^(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?$/);
        if (m) {
          const dd = m[1].padStart(2, "0");
          const mm = m[2].padStart(2, "0");
          let yy = defaultYear;
          if (m[3]) {
            yy = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
          }
          return `${yy}-${mm}-${dd}`;
        }
        return "";
      };

      const cleanOrders = rawOrders
        .map((o) => {
          const phoneDigits = String(o.phone || "").replace(/\D+/g, "");
          const qtyNum = Math.max(1, Math.round(Number(o.qty) || 1));
          const priceNum = Math.max(0, Math.round(Number(o.price) || 0));
          const dateIso = normalizeSheetDate(o.deliveryDate);
          const noteStr = String(o.note || "").trim();
          const isUncertain = Boolean(o.uncertain);
          return {
            phone: phoneDigits,
            qty: qtyNum,
            price: priceNum,
            deliveryDate: dateIso,
            uncertain: isUncertain,
            note: noteStr,
          };
        })
        .filter((o) => o.phone.length > 0 || o.qty > 0 || o.price > 0);

      return new Response(
        JSON.stringify({ orders: cleanOrders, source: "gemini" }),
        { status: 200, headers: corsHeaders }
      );
    } catch (err) {
      return new Response(JSON.stringify({ error: String(err), orders: [] }), {
        status: 500,
        headers: corsHeaders,
      });
    }
  }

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
    return new Response(JSON.stringify({ suggestions: [], perBox: null, source: "gemini" }), {
      status: 200,
      headers: corsHeaders,
    });
  }

  const userTask = imageBase64
    ? `Посмотри на фото упаковки или транспортной коробки товара (сладости/кондитерские изделия).
1) Прочитай бренд, название, вкус и вес (если виден на упаковке) и верни 2–3 аккуратных коротких варианта названия на русском языке в формате «Бренд Название/вкус Вес (гр/г/кг/мл)». Если на фото не видно товара — верни [].
2) Также проверь этикетку/коробку на наличие количества штук (единиц) товара в коробке (например: «24 шт», «12х85г», «12 x 85 g», «30 pcs», «в коробе 18», «уп. 20 шт», «24/кор» и т.п.) и верни это целое число в поле "perBox". Не путай количество штук в коробке с весом одной штуки в граммах! Если количество штук в коробке не указано или не читается — верни "perBox": null.`
    : barcode
    ? `Найди реальный товар по штрихкоду "${barcode}" через Google Search. Если найдёшь — верни 1–3 аккуратных коротких варианта названия этого товара на русском языке в формате «Бренд Название/вкус Вес (гр/г/кг/мл)». Если достоверной информации по штрихкоду нет — верни пустой массив [].`
    : `Пользователь на складе сладостей ввёл черновик названия товара: "${query}". Найди и подбери через Google Search 2–3 точных, аккуратных, нормализованных варианта названия этого товара на русском языке в формате «Бренд Название/вкус Вес (гр/г/кг/мл)».`;

  const systemInstruction = imageBase64
    ? "Ты помощник товароведа на складе сладостей и кондитерских изделий (Sladosty Evropa). " +
      "Твоя задача — возвращать ТОЛЬКО чистый JSON вида {\"suggestions\": [\"Вариант 1\", \"Вариант 2\"], \"perBox\": 24} (или \"perBox\": null) без markdown, без пояснений и без штрихкодов. " +
      "ПРАВИЛА:\n" +
      "1. Максимум 3 коротких, понятных названия на русском языке (бренд можно оставить латиницей или кириллицей, как привычнее в магазине, + вкус/тип + вес, например: «Kinder Дед Мороз шоколадная фигурка 110 гр»).\n" +
      "2. perBox — целое число штук/единиц в транспортной коробке (если явно указано на этикетке/коробке: «24 шт», «12х85г», «30 pcs», «в коробе 18» и т.п.). Если не указано или не читается — строго null. Не указывай вес в граммах в поле perBox.\n" +
      "3. НИКОГДА не включай в ответ цифры штрихкода и НИКОГДА не выдумывай штрихкоды.\n" +
      "4. Если товар не удалось достоверно определить — верни {\"suggestions\": [], \"perBox\": null}."
    : "Ты помощник товароведа на складе сладостей и кондитерских изделий (Sladosty Evropa). " +
      "Твоя задача — возвращать ТОЛЬКО чистый JSON вида {\"suggestions\": [\"Вариант 1\", \"Вариант 2\"]} без markdown, без пояснений и без штрихкодов. " +
      "ПРАВИЛА:\n" +
      "1. Максимум 3 коротких, понятных названия на русском языке (бренд можно оставить латиницей или кириллицей, как привычнее в магазине, + вкус/тип + вес, например: «Kinder Дед Мороз шоколадная фигурка 110 гр»).\n" +
      "2. НИКОГДА не включай в ответ цифры штрихкода и НИКОГДА не выдумывай штрихкоды.\n" +
      "3. Если товар не удалось достоверно определить — верни {\"suggestions\": []}.";

  try {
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
        maxOutputTokens: 320,
      },
    };

    const sleepMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
    const lookupAttempts: Array<{ model: string; delayBefore: number }> = [
      { model: "gemini-3.5-flash-lite", delayBefore: 0 },
      { model: "gemini-3.5-flash", delayBefore: 800 },
      { model: "gemini-3.5-flash-lite", delayBefore: 1000 },
    ];

    let geminiResp: Response | null = null;
    let lastStatus = 503;
    let lastErrText = "";
    let usedModel = lookupAttempts[0].model;
    const attemptLog: string[] = [];

    for (let ai = 0; ai < lookupAttempts.length; ai++) {
      const att = lookupAttempts[ai];
      if (att.delayBefore > 0) {
        await sleepMs(att.delayBefore);
      }
      const curUrl =
        "https://generativelanguage.googleapis.com/v1beta/models/" +
        att.model +
        ":generateContent?key=" +
        encodeURIComponent(geminiKey);

      try {
        let curResp: Response;
        if (imageBase64) {
          // Распознавание по фото работает напрямую через мультимодальную модель (без google_search)
          curResp = await fetch(curUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(basePayload),
          });
        } else if (barcode) {
          // Для штрихкода используем Google Search Grounding (без поиска не гадаем)
          curResp = await fetch(curUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...basePayload,
              tools: [{ google_search: {} }],
            }),
          });
          if (!curResp.ok && curResp.status === 429) {
            return new Response(
              JSON.stringify({ suggestions: [], perBox: null, source: att.model, note: "search_quota_exceeded" }),
              { status: 200, headers: corsHeaders }
            );
          }
        } else {
          // Для черновика названия (query): на первой попытке пробуем с Google Search,
          // при 429 сразу делаем фоллбэк без google_search (нормализация бренда/веса)
          const useSearch = ai === 0;
          curResp = await fetch(curUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(useSearch ? { ...basePayload, tools: [{ google_search: {} }] } : basePayload),
          });
          if (!curResp.ok && curResp.status === 429 && useSearch) {
            curResp = await fetch(curUrl, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(basePayload),
            });
          }
        }

        if (curResp.ok) {
          geminiResp = curResp;
          usedModel = att.model;
          break;
        }

        lastStatus = curResp.status;
        lastErrText = await curResp.text();
        attemptLog.push(`${att.model}:${curResp.status}`);

        if (
          curResp.status === 503 ||
          curResp.status === 429 ||
          curResp.status === 500 ||
          curResp.status === 502 ||
          curResp.status === 504 ||
          curResp.status === 404
        ) {
          continue;
        }
        geminiResp = curResp;
        break;
      } catch (netErr) {
        lastStatus = 503;
        lastErrText = String(netErr);
        attemptLog.push(`${att.model}:net_err`);
        continue;
      }
    }

    if (!geminiResp || !geminiResp.ok) {
      const httpStatus = lastStatus === 429 ? 429 : 503;
      return new Response(
        JSON.stringify({
          error: "Gemini API error: " + lastStatus,
          status: lastStatus,
          attempts: attemptLog.join(", "),
          detail: lastErrText.slice(0, 300),
          suggestions: [],
          perBox: null,
        }),
        { status: httpStatus, headers: corsHeaders }
      );
    }

    const data = await geminiResp.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const rawText = parts.map((p: { text?: string }) => p.text || "").join("\n").trim();

    let list: string[] = [];
    let perBox: number | null = null;
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed.suggestions)) {
          list = parsed.suggestions;
        }
        if (imageBase64 && parsed && parsed.perBox !== undefined && parsed.perBox !== null && parsed.perBox !== "") {
          const parsedPerBox = Number(parsed.perBox);
          if (Number.isFinite(parsedPerBox) && parsedPerBox >= 1 && parsedPerBox <= 10000) {
            perBox = Math.round(parsedPerBox);
          }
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
      JSON.stringify({ suggestions: cleanList, perBox: imageBase64 ? perBox : null, source: usedModel }),
      { status: 200, headers: corsHeaders }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: String(err), suggestions: [], perBox: null }),
      { status: 500, headers: corsHeaders }
    );
  }
});
