(function () {
  "use strict";

  var STORAGE_CLOUD_KEY = "ipad_kassa_cloud_v1";
  var DEFAULT_CLOUD = {
    url: "https://gedsyywzqbfuhsppxwkt.supabase.co",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZHN5eXd6cWJmdWhzcHB4d2t0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NDg3OTgsImV4cCI6MjExMTEyNDc5OH0.ormZpTy2xAJh6eXxRGIDTGGBEcx1dKiI5Q41Rn7ZLNA"
  };

  var fabBtn = document.getElementById("aiAssistantFab");
  var panel = document.getElementById("aiAssistantPanel");
  var closeBtn = document.getElementById("aiAssistantCloseBtn");
  var clearBtn = document.getElementById("aiAssistantClearBtn");
  var quickChipsWrap = document.getElementById("aiAssistantQuickChips");
  var messagesEl = document.getElementById("aiAssistantMessages");
  var attachPreviewWrap = document.getElementById("aiAttachPreviewWrap");
  var attachPreviewImg = document.getElementById("aiAttachPreviewImg");
  var attachRemoveBtn = document.getElementById("aiAttachRemoveBtn");
  var fileInput = document.getElementById("aiAssistantFileInput");
  var textInput = document.getElementById("aiAssistantInput");
  var sendBtn = document.getElementById("aiAssistantSendBtn");

  if (!fabBtn || !panel || !messagesEl) return;

  var chatHistory = []; // [{ role: "user"|"model", text: "..." }]
  var pendingAttachment = null; // { base64, mime, dataUrl }
  var isSending = false;
  var planCounter = 0;
  var activePlans = {}; // planId -> { actions, executed, cancelled }

  // ==================== УТИЛИТЫ ====================
  function escapeHtml(str) {
    return String(str === undefined || str === null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatPlain(num) {
    var n = Math.round(Number(num) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function formatMoney(num) {
    return formatPlain(num) + " ₸";
  }

  function toIsoDate(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    if (m.length < 2) m = "0" + m;
    if (day.length < 2) day = "0" + day;
    return y + "-" + m + "-" + day;
  }

  function formatRichText(raw) {
    var safe = escapeHtml(raw || "");
    safe = safe.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    safe = safe.replace(/\n/g, "<br>");
    return safe;
  }

  function loadCloudConfig() {
    try {
      var raw = localStorage.getItem(STORAGE_CLOUD_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.key) {
          return { url: parsed.url.replace(/\/+$/, ""), key: parsed.key };
        }
      }
    } catch (e) {}
    return { url: DEFAULT_CLOUD.url, key: DEFAULT_CLOUD.key };
  }

  // ==================== ЕДИНЫЙ МОСТ KASSA_BRIDGE ====================
  window.KASSA_BRIDGE = window.KASSA_BRIDGE || {};

  window.KASSA_BRIDGE.getContext = function () {
    var b = window.KASSA_BRIDGE || {};
    var todayIso = toIsoDate(new Date());
    var ctx = { today: todayIso };
    try {
      if (b.documents && b.documents.getContext) ctx.documents = b.documents.getContext();
    } catch (e4) {}
    try {
      if (b.orders && b.orders.getContext) ctx.orders = b.orders.getContext();
    } catch (e2) {}
    try {
      if (b.journal && b.journal.getContext) ctx.journal = b.journal.getContext();
    } catch (e1) {}
    try {
      if (b.warehouse && b.warehouse.getContext) ctx.warehouse = b.warehouse.getContext();
    } catch (e3) {}
    return ctx;
  };

  window.KASSA_BRIDGE.checkDuplicates = function (actions) {
    var warnings = [];
    if (!Array.isArray(actions)) return warnings;
    var b = window.KASSA_BRIDGE || {};

    for (var i = 0; i < actions.length; i++) {
      var act = actions[i] || {};
      var items = Array.isArray(act.items) ? act.items : [];

      if (act.type === "add_orders" && b.orders && b.orders.checkDuplicatePhone) {
        var seenPhones = {};
        for (var o = 0; o < items.length; o++) {
          var ph = String(items[o].phone || "").replace(/\D+/g, "");
          if (ph.length >= 7) {
            var tail = ph.slice(-10);
            if (seenPhones[tail]) {
              warnings.push("Заказы: номер " + ph + " повторяется в самом списке.");
            }
            seenPhones[tail] = true;
            var dbMatches = b.orders.checkDuplicatePhone(ph);
            if (dbMatches && dbMatches.length) {
              var m0 = dbMatches[0];
              warnings.push(
                "Заказы: номер " + ph + " уже есть в базе (×" + dbMatches.length +
                ", напр. " + (m0.deliveryDate || "без даты") + ", " + m0.qty + " шт., " + (m0.status || "") + ")."
              );
            }
          }
        }
      } else if (act.type === "add_warehouse_entries" && b.warehouse && b.warehouse.findSimilarProducts) {
        for (var w = 0; w < items.length; w++) {
          var wi = items[w];
          if (String(wi.type || "in").toLowerCase() === "out") continue;
          var wName = String(wi.name || "").trim();
          if (!wName) continue;
          var sims = b.warehouse.findSimilarProducts(wName);
          if (sims && sims.length) {
            var exact = false;
            for (var s = 0; s < sims.length; s++) {
              if (String(sims[s].name || "").toLowerCase() === wName.toLowerCase()) {
                exact = true;
                break;
              }
            }
            if (!exact) {
              warnings.push(
                "Склад: товар «" + wName + "» похож на существующий в базе «" + sims[0].name +
                "» (" + formatMoney(sims[0].price) + ") — проверьте, чтобы не создать дубль."
              );
            }
          }
        }
      } else if (act.type === "add_document_company" && b.documents && b.documents.checkDuplicateBin) {
        for (var d = 0; d < items.length; d++) {
          var bin = String(items[d].buyerBin || "").replace(/\D+/g, "");
          if (bin.length >= 6) {
            var docMatches = b.documents.checkDuplicateBin(bin);
            if (docMatches && docMatches.length) {
              var dm = docMatches[0];
              warnings.push(
                "Документы: компания с БИН/ИИН " + bin + " («" + dm.buyerName + "») уже есть в реестре (№ " +
                dm.docNumber + " от " + (dm.invoiceDate || "") + ", " + formatMoney(dm.totalSum) + ")."
              );
            }
          }
        }
      } else if (act.type === "add_shift" && b.journal && b.journal.checkDuplicateDate) {
        for (var sh = 0; sh < items.length; sh++) {
          var sDate = String(items[sh].date || "").trim();
          if (sDate) {
            var shMatch = b.journal.checkDuplicateDate(sDate);
            if (shMatch) {
              warnings.push(
                "Журнал смен: смена за " + sDate + " уже существует (" +
                (shMatch.cashier || "Кассир") + ", выручка " + formatMoney(shMatch.total) + ")."
              );
            }
          }
        }
      }
    }
    return warnings;
  };

  window.KASSA_BRIDGE.executeActions = function (actions) {
    var b = window.KASSA_BRIDGE || {};
    var results = [];
    if (!Array.isArray(actions)) return results;

    for (var i = 0; i < actions.length; i++) {
      var act = actions[i] || {};
      var items = Array.isArray(act.items) ? act.items : [];
      if (!items.length) continue;

      if (act.type === "add_orders" && b.orders && b.orders.addOrders) {
        var addedOrd = b.orders.addOrders(items);
        results.push("Заказы: добавлено " + addedOrd.length + " шт.");
      } else if (act.type === "add_warehouse_entries" && b.warehouse && b.warehouse.addWarehouseEntries) {
        var addedWh = b.warehouse.addWarehouseEntries(items);
        results.push("Склад: добавлено записей — " + addedWh.length);
      } else if (act.type === "add_document_company" && b.documents && b.documents.addDocumentCompanies) {
        var addedDocs = b.documents.addDocumentCompanies(items);
        results.push("Документы: добавлено — " + addedDocs.length);
      } else if (act.type === "update_document" && b.documents && b.documents.updateDocument) {
        var updCount = 0;
        var updNums = [];
        for (var u = 0; u < items.length; u++) {
          var uItem = items[u] || {};
          var matchObj = {
            docNumber: uItem.docNumber || uItem.num,
            buyerBin: uItem.buyerBin || uItem.bin,
            buyerName: uItem.buyerName || uItem.company
          };
          var patchObj = uItem.patch && typeof uItem.patch === "object" ? uItem.patch : uItem;
          var updatedDoc = b.documents.updateDocument(matchObj, patchObj);
          if (updatedDoc) {
            updCount++;
            updNums.push("№" + updatedDoc.docNumber);
          }
        }
        results.push(
          updCount
            ? "Документы: обновлено " + updCount + " (" + updNums.join(", ") + ")"
            : "Документы: подходящий документ для обновления не найден"
        );
      } else if (act.type === "add_shift" && b.journal && b.journal.addShift) {
        var shCount = 0;
        for (var s = 0; s < items.length; s++) {
          if (b.journal.addShift(items[s])) shCount++;
        }
        results.push("Журнал смен: добавлено смен — " + shCount);
      }
    }
    return results;
  };

  // ==================== СЖАТИЕ ФОТО (ЭКОНОМИЯ RAM / ES5) ====================
  function compressImageViaObjectUrl(file, maxSide) {
    return new Promise(function (resolve, reject) {
      var objUrl = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width || 1;
          var h = img.naturalHeight || img.height || 1;
          var scale = Math.min(1, maxSide / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale));
          var ch = Math.max(1, Math.round(h * scale));
          var canvas = document.createElement("canvas");
          canvas.width = cw;
          canvas.height = ch;
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, cw, ch);
          URL.revokeObjectURL(objUrl);
          var dataUrl = canvas.toDataURL("image/jpeg", 0.8);
          canvas.width = 0;
          canvas.height = 0;
          resolve({
            dataUrl: dataUrl,
            base64: dataUrl.replace(/^data:[^;]+;base64,/, ""),
            mime: "image/jpeg"
          });
        } catch (err) {
          URL.revokeObjectURL(objUrl);
          reject(err);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(objUrl);
        reject(new Error("Не удалось прочитать изображение"));
      };
      img.src = objUrl;
    });
  }

  function compressImageFile(file) {
    var maxSide = 1200;
    if (typeof window.createImageBitmap === "function") {
      return window.createImageBitmap(file, { resizeWidth: maxSide, resizeQuality: "medium" })
        .catch(function () {
          return window.createImageBitmap(file);
        })
        .then(function (bitmap) {
          try {
            var w = bitmap.width || 1;
            var h = bitmap.height || 1;
            var scale = Math.min(1, maxSide / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * scale));
            var ch = Math.max(1, Math.round(h * scale));
            var canvas = document.createElement("canvas");
            canvas.width = cw;
            canvas.height = ch;
            var ctx = canvas.getContext("2d");
            ctx.drawImage(bitmap, 0, 0, cw, ch);
            if (bitmap.close) bitmap.close();
            var dataUrl = canvas.toDataURL("image/jpeg", 0.8);
            canvas.width = 0;
            canvas.height = 0;
            return {
              dataUrl: dataUrl,
              base64: dataUrl.replace(/^data:[^;]+;base64,/, ""),
              mime: "image/jpeg"
            };
          } catch (err) {
            if (bitmap && bitmap.close) bitmap.close();
            return compressImageViaObjectUrl(file, maxSide);
          }
        })
        .catch(function () {
          return compressImageViaObjectUrl(file, maxSide);
        });
    }
    return compressImageViaObjectUrl(file, maxSide);
  }

  function setAttachment(att) {
    pendingAttachment = att || null;
    if (!attachPreviewWrap || !attachPreviewImg) return;
    if (pendingAttachment && pendingAttachment.dataUrl) {
      attachPreviewImg.src = pendingAttachment.dataUrl;
      attachPreviewWrap.classList.remove("hidden");
    } else {
      attachPreviewImg.src = "";
      attachPreviewWrap.classList.add("hidden");
    }
  }

  function handleAttachFile(file) {
    if (!file) return;
    compressImageFile(file)
      .then(function (res) {
        setAttachment(res);
      })
      .catch(function (err) {
        appendAssistantMessage("Не удалось обработать фото: " + (err && err.message ? err.message : "ошибка"));
      });
  }

  // ==================== ОТРИСОВКА СООБЩЕНИЙ И ПЛАНОВ ====================
  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function renderWelcome() {
    messagesEl.innerHTML =
      '<div class="ai-msg ai-msg-bot">' +
        '<div class="ai-bubble">' +
          "Привет! Я ИИ-помощник <strong>Sladosty Evropa</strong>.<br>" +
          "Могу ответить на вопросы и посчитать аналитику по <strong>Заказам, Сменам, Складу и Документам</strong>, " +
          "а также подготовить записи по тексту или фото/скриншоту (с проверкой дублей и подтверждением)." +
        "</div>" +
      "</div>";
  }

  function appendUserMessage(text, imgDataUrl) {
    var div = document.createElement("div");
    div.className = "ai-msg ai-msg-user";
    var imgHtml = imgDataUrl
      ? '<img src="' + imgDataUrl + '" class="ai-msg-thumb" alt="Фото">'
      : "";
    div.innerHTML =
      '<div class="ai-bubble">' +
        imgHtml +
        (text ? "<div>" + formatRichText(text) + "</div>" : "") +
      "</div>";
    messagesEl.appendChild(div);
    scrollToBottom();
  }

  function appendAssistantMessage(text, options) {
    var div = document.createElement("div");
    div.className = "ai-msg ai-msg-bot";
    var optsHtml = "";
    if (Array.isArray(options) && options.length) {
      optsHtml = '<div class="ai-clarify-options">';
      for (var i = 0; i < options.length; i++) {
        optsHtml +=
          '<button type="button" class="ai-opt-btn" data-ai-opt="' + escapeHtml(options[i]) + '">' +
            escapeHtml(options[i]) +
          "</button>";
      }
      optsHtml += "</div>";
    }
    div.innerHTML =
      '<div class="ai-bubble">' +
        formatRichText(text) +
        optsHtml +
      "</div>";
    messagesEl.appendChild(div);
    scrollToBottom();
  }

  function appendLoadingIndicator() {
    var div = document.createElement("div");
    div.className = "ai-msg ai-msg-bot ai-msg-loading";
    div.innerHTML = '<div class="ai-bubble">Думаю и сверяю данные портала…</div>';
    messagesEl.appendChild(div);
    scrollToBottom();
    return div;
  }

  function describeActionItemsHtml(actions) {
    var html = "";
    for (var i = 0; i < actions.length; i++) {
      var act = actions[i] || {};
      var items = Array.isArray(act.items) ? act.items : [];
      if (!items.length) continue;

      var title = "Операции";
      if (act.type === "add_orders") title = "Заказы (" + items.length + ")";
      else if (act.type === "add_warehouse_entries") title = "Склад (" + items.length + ")";
      else if (act.type === "add_document_company") title = "Документы — добавить (" + items.length + ")";
      else if (act.type === "update_document") title = "Документы — обновить существующий (" + items.length + ")";
      else if (act.type === "add_shift") title = "Журнал смен (" + items.length + ")";

      html += '<div class="ai-plan-group"><div class="ai-plan-group-title">' + escapeHtml(title) + "</div><ul class=\"ai-plan-list\">";
      for (var j = 0; j < items.length; j++) {
        var it = items[j] || {};
        var line = "";
        if (act.type === "add_orders") {
          var ordSum = (Number(it.qty) || 1) * (Number(it.price) || 0);
          line =
            (it.phone ? "<strong>" + escapeHtml(it.phone) + "</strong> · " : "") +
            escapeHtml(it.giftName || "Подарок") + " × " + formatPlain(it.qty || 1) + " шт. (" + formatMoney(ordSum) + ")" +
            (it.deliveryDate ? " · выдача " + escapeHtml(it.deliveryDate) : "") +
            (it.warehouse ? " · " + escapeHtml(it.warehouse) : "");
        } else if (act.type === "add_warehouse_entries") {
          var isOut = String(it.type || "in").toLowerCase() === "out";
          if (isOut) {
            line = "Расход: <strong>" + escapeHtml(it.name || "Расход") + "</strong> · " + formatMoney(it.expense || it.total || it.price) +
              (it.supplier ? " (" + escapeHtml(it.supplier) + ")" : "");
          } else {
            var whSum = Math.round((Number(it.boxes) || 1) * (Number(it.perBox) || 1) * (Number(it.price) || 0));
            line = "Приход: <strong>" + escapeHtml(it.name || "") + "</strong> · " +
              formatPlain(it.boxes || 1) + " кор. × " + formatPlain(it.perBox || 1) + " шт. × " + formatMoney(it.price || 0) +
              " = " + formatMoney(whSum) + (it.supplier ? " · " + escapeHtml(it.supplier) : "");
          }
        } else if (act.type === "add_document_company") {
          var dSum = 0;
          var dIts = Array.isArray(it.items) ? it.items : [];
          for (var k = 0; k < dIts.length; k++) {
            dSum += (Number(dIts[k].qty) || 1) * (Number(dIts[k].price) || 0);
          }
          line = "<strong>" + escapeHtml(it.buyerName || "Компания") + "</strong>" +
            (it.buyerBin ? " · БИН " + escapeHtml(it.buyerBin) : "") +
            " · " + dIts.length + " поз. · " + formatMoney(dSum);
        } else if (act.type === "update_document") {
          var pObj = it.patch && typeof it.patch === "object" ? it.patch : it;
          var changes = [];
          if (pObj.proxyNumber || pObj.proxyDate || pObj.proxyHolder || pObj.proxyIssued) {
            var pTxt = "Доверенность";
            if (pObj.proxyNumber) pTxt += " №" + pObj.proxyNumber;
            if (pObj.proxyDate) pTxt += " от " + pObj.proxyDate;
            if (pObj.proxyHolder || pObj.proxyIssued) pTxt += " (" + (pObj.proxyHolder || pObj.proxyIssued) + ")";
            changes.push(pTxt);
          }
          if (pObj.waybillDate) changes.push("Накладная от " + pObj.waybillDate);
          if (pObj.status) changes.push("Статус: " + pObj.status);
          if (pObj.esfStatus) changes.push("ЭСФ: " + pObj.esfStatus);
          if (pObj.comment) changes.push("Прим.: " + pObj.comment);
          line =
            "Обновить документ " +
            (it.docNumber || it.num ? "<strong>№ " + escapeHtml(it.docNumber || it.num) + "</strong> " : "") +
            "<strong>" + escapeHtml(it.buyerName || it.company || "") + "</strong>" +
            (it.buyerBin || it.bin ? " (БИН " + escapeHtml(it.buyerBin || it.bin) + ")" : "") +
            (changes.length ? " → " + escapeHtml(changes.join(" · ")) : "");
        } else if (act.type === "add_shift") {
          var staffStr = Array.isArray(it.staff) ? it.staff.join(" + ") : (it.cashier || "");
          line = "Смена <strong>" + escapeHtml(it.date || "") + "</strong>" +
            (staffStr ? " · " + escapeHtml(staffStr) : "") +
            " · Нал " + formatMoney(it.cash || 0) +
            (it.kaspiQr ? " · QR " + formatMoney(it.kaspiQr) : "") +
            (it.card ? " · Карта " + formatMoney(it.card) : "");
        }
        html += "<li>" + line + "</li>";
      }
      html += "</ul></div>";
    }
    return html;
  }

  function appendReadyPlanCard(summary, actions) {
    planCounter++;
    var planId = "plan_" + planCounter;
    activePlans[planId] = { actions: actions, executed: false, cancelled: false };

    var dupWarnings = window.KASSA_BRIDGE.checkDuplicates(actions);
    var dupHtml = "";
    if (dupWarnings.length) {
      dupHtml =
        '<div class="ai-plan-warnings">' +
          '<div class="ai-plan-warnings-title">⚠️ Обнаружены возможные дубли:</div>' +
          "<ul>" +
            dupWarnings.map(function (w) { return "<li>" + escapeHtml(w) + "</li>"; }).join("") +
          "</ul>" +
        "</div>";
    }

    var div = document.createElement("div");
    div.className = "ai-msg ai-msg-bot";
    div.innerHTML =
      '<div class="ai-plan-card" data-plan-id="' + planId + '">' +
        '<div class="ai-plan-head">📋 План действий (требуется подтверждение)</div>' +
        '<div class="ai-plan-summary">' + formatRichText(summary) + "</div>" +
        dupHtml +
        describeActionItemsHtml(actions) +
        '<div class="ai-plan-actions">' +
          '<button type="button" class="btn btn-primary btn-compact ai-plan-confirm-btn" data-confirm-plan="' + planId + '">✅ Подтвердить и выполнить</button>' +
          '<button type="button" class="btn btn-secondary btn-compact ai-plan-cancel-btn" data-cancel-plan="' + planId + '">Отмена / Исправить</button>' +
        "</div>" +
      "</div>";
    messagesEl.appendChild(div);
    scrollToBottom();
  }

  // ==================== ОТПРАВКА ЗАПРОСА В EDGE FUNCTION ====================
  function sendToAssistant(rawText) {
    if (isSending) return;
    var text = String(rawText !== undefined ? rawText : (textInput ? textInput.value : "")).trim();
    var att = pendingAttachment;
    if (!text && !att) return;

    if (textInput && rawText === undefined) {
      textInput.value = "";
    }
    setAttachment(null);

    appendUserMessage(text || "Фото / скриншот", att ? att.dataUrl : "");

    isSending = true;
    if (sendBtn) sendBtn.disabled = true;
    var loadingEl = appendLoadingIndicator();

    var cfg = loadCloudConfig();
    var getToken = window.KASSA_AUTH && window.KASSA_AUTH.ensureValidToken
      ? window.KASSA_AUTH.ensureValidToken()
      : Promise.resolve(cfg.key);

    var contextSnapshot = window.KASSA_BRIDGE.getContext();
    var historySlice = chatHistory.slice(-10);

    getToken
      .then(function (authToken) {
        return fetch(cfg.url + "/functions/v1/lookup-product", {
          method: "POST",
          headers: {
            apikey: cfg.key,
            Authorization: "Bearer " + authToken,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            mode: "ai_assistant",
            message: text,
            history: historySlice,
            context: contextSnapshot,
            imageBase64: att ? att.base64 : "",
            imageMime: att ? att.mime : "image/jpeg"
          })
        });
      })
      .then(function (res) {
        return res.json().then(function (data) {
          if (!res.ok && (!data || !data.message)) {
            throw new Error("HTTP " + res.status);
          }
          return data;
        });
      })
      .then(function (data) {
        if (loadingEl && loadingEl.parentNode) loadingEl.parentNode.removeChild(loadingEl);
        isSending = false;
        if (sendBtn) sendBtn.disabled = false;

        chatHistory.push({ role: "user", text: text || "[Прикреплено фото]" });

        var st = String((data && data.status) || "answer").toLowerCase();
        if (st === "ready" && data.actions && data.actions.length) {
          var summary = data.summary || "Готов добавить записи:";
          chatHistory.push({ role: "model", text: summary });
          appendReadyPlanCard(summary, data.actions);
        } else if (st === "clarify") {
          var cMsg = data.message || "Уточните, пожалуйста, детали.";
          chatHistory.push({ role: "model", text: cMsg });
          appendAssistantMessage(cMsg, data.options || []);
        } else {
          var aMsg = (data && data.message) || "Готово.";
          chatHistory.push({ role: "model", text: aMsg });
          appendAssistantMessage(aMsg);
        }

        if (chatHistory.length > 20) {
          chatHistory = chatHistory.slice(-20);
        }
      })
      .catch(function (err) {
        if (loadingEl && loadingEl.parentNode) loadingEl.parentNode.removeChild(loadingEl);
        isSending = false;
        if (sendBtn) sendBtn.disabled = false;
        appendAssistantMessage(
          "Не удалось связаться с ИИ (" + (err && err.message ? err.message : "ошибка сети") + "). " +
          "Проверьте интернет и убедитесь, что Edge Function lookup-product обновлена в Supabase."
        );
      });
  }

  // ==================== СОБЫТИЯ ИНТЕРФЕЙСА ====================
  function openPanel() {
    panel.classList.remove("hidden");
    fabBtn.classList.add("is-open");
    if (textInput) {
      setTimeout(function () { textInput.focus(); }, 60);
    }
  }

  function closePanel() {
    panel.classList.add("hidden");
    fabBtn.classList.remove("is-open");
  }

  fabBtn.addEventListener("click", function () {
    if (panel.classList.contains("hidden")) {
      openPanel();
    } else {
      closePanel();
    }
  });

  if (closeBtn) closeBtn.addEventListener("click", closePanel);

  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      chatHistory = [];
      activePlans = {};
      setAttachment(null);
      renderWelcome();
    });
  }

  if (quickChipsWrap) {
    quickChipsWrap.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest("[data-ai-prompt]") : null;
      if (!btn) return;
      var prompt = btn.getAttribute("data-ai-prompt");
      if (prompt) sendToAssistant(prompt);
    });
  }

  if (sendBtn) {
    sendBtn.addEventListener("click", function () {
      sendToAssistant();
    });
  }

  if (textInput) {
    textInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendToAssistant();
      }
    });
  }

  if (fileInput) {
    fileInput.addEventListener("click", function () {
      fileInput.value = "";
    });
    fileInput.addEventListener("change", function () {
      var f = fileInput.files && fileInput.files[0];
      if (f) handleAttachFile(f);
    });
  }

  if (attachRemoveBtn) {
    attachRemoveBtn.addEventListener("click", function () {
      setAttachment(null);
    });
  }

  // Вставка скриншота через Ctrl+V, когда панель ИИ открыта
  document.addEventListener("paste", function (e) {
    if (panel.classList.contains("hidden")) return;
    var clip = e.clipboardData || window.clipboardData;
    if (!clip || !clip.items) return;
    for (var i = 0; i < clip.items.length; i++) {
      var item = clip.items[i];
      if (item && item.type && item.type.indexOf("image/") === 0) {
        var blob = item.getAsFile();
        if (blob) {
          e.preventDefault();
          e.stopPropagation();
          handleAttachFile(blob);
          break;
        }
      }
    }
  }, true);

  // Обработка кликов внутри чата (уточняющие опции и подтверждение/отмена плана)
  messagesEl.addEventListener("click", function (e) {
    var t = e.target;
    if (!t) return;

    var optVal = t.getAttribute("data-ai-opt");
    if (optVal) {
      sendToAssistant(optVal);
      return;
    }

    var confirmId = t.getAttribute("data-confirm-plan");
    if (confirmId && activePlans[confirmId]) {
      var plan = activePlans[confirmId];
      if (plan.executed || plan.cancelled) return;
      plan.executed = true;
      var card = t.closest ? t.closest(".ai-plan-card") : null;
      var actRow = card ? card.querySelector(".ai-plan-actions") : null;
      try {
        var resLines = window.KASSA_BRIDGE.executeActions(plan.actions);
        var doneMsg = resLines.length
          ? "✅ Выполнено: " + resLines.join(" · ")
          : "✅ Операции выполнены.";
        if (actRow) {
          actRow.innerHTML = '<div class="ai-plan-done">' + escapeHtml(doneMsg) + "</div>";
        }
        chatHistory.push({ role: "model", text: doneMsg });
      } catch (err) {
        plan.executed = false;
        appendAssistantMessage("Ошибка при сохранении: " + (err && err.message ? err.message : "неизвестная ошибка"));
      }
      return;
    }

    var cancelId = t.getAttribute("data-cancel-plan");
    if (cancelId && activePlans[cancelId]) {
      var cPlan = activePlans[cancelId];
      if (cPlan.executed || cPlan.cancelled) return;
      cPlan.cancelled = true;
      var cCard = t.closest ? t.closest(".ai-plan-card") : null;
      var cRow = cCard ? cCard.querySelector(".ai-plan-actions") : null;
      if (cRow) {
        cRow.innerHTML = '<div class="ai-plan-cancelled">Отменено. Напишите, что исправить или уточнить.</div>';
      }
      if (textInput) textInput.focus();
    }
  });

  renderWelcome();
})();
