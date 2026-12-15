(function () {
  "use strict";

  var STORAGE_DOCS_KEY = "ipad_kassa_company_docs_v1";
  var STORAGE_SELLER_KEY = "ipad_kassa_doc_seller_v1";
  var STORAGE_CLOUD_KEY = "ipad_kassa_cloud_v1";

  var DEFAULT_CLOUD = {
    url: "https://gedsyywzqbfuhsppxwkt.supabase.co",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZHN5eXd6cWJmdWhzcHB4d2t0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NDg3OTgsImV4cCI6MjExMTEyNDc5OH0.ormZpTy2xAJh6eXxRGIDTGGBEcx1dKiI5Q41Rn7ZLNA"
  };

  var DEFAULT_SELLER = {
    shortName: "ИП Гишларкаева",
    fullName: "Индивидуальный предприниматель ИП Гишларкаева",
    bin: "940314400108",
    address: "Республика Казахстан, г.Алматы, Бостандыкский район, ул. Розыбакиева 214",
    iik: "KZ11722S000019418074",
    bank: 'АО "KASPI BANK"',
    bik: "CASPKZKA",
    kbe: "19",
    knp: "710",
    director: "Гишларкаева М.Е.",
    accountant: "Не предусмотрен"
  };

  var docForm = document.getElementById("docForm");
  if (!docForm) return;

  // DOM-элементы
  var docKpiTotalCount = document.getElementById("docKpiTotalCount");
  var docKpiPendingSum = document.getElementById("docKpiPendingSum");
  var docKpiPaidSum = document.getElementById("docKpiPaidSum");
  var docKpiAllSum = document.getElementById("docKpiAllSum");

  var openDocSellerBtn = document.getElementById("openDocSellerBtn");
  var docSellerModal = document.getElementById("docSellerModal");
  var docSellerCloseBtn = document.getElementById("docSellerCloseBtn");
  var docSellerCancelBtn = document.getElementById("docSellerCancelBtn");
  var docSellerSaveBtn = document.getElementById("docSellerSaveBtn");

  var docFormHeading = document.getElementById("docFormHeading");
  var docNumberInput = document.getElementById("docNumberInput");
  var docInvoiceDateInput = document.getElementById("docInvoiceDateInput");
  var docWaybillDateInput = document.getElementById("docWaybillDateInput");
  var docWaybillDateClearBtn = document.getElementById("docWaybillDateClearBtn");
  var docStatusSelect = document.getElementById("docStatusSelect");
  var docEsfSelect = document.getElementById("docEsfSelect");
  var docOcrFileInput = document.getElementById("docOcrFileInput");
  var docOcrStatus = document.getElementById("docOcrStatus");

  var docBuyerNameInput = document.getElementById("docBuyerNameInput");
  var docBuyerSuggestList = document.getElementById("docBuyerSuggestList");
  var docBuyerBinInput = document.getElementById("docBuyerBinInput");
  var docBuyerPhoneInput = document.getElementById("docBuyerPhoneInput");
  var docBuyerAddressInput = document.getElementById("docBuyerAddressInput");
  var docCommentInput = document.getElementById("docCommentInput");
  var docProxyNumberInput = document.getElementById("docProxyNumberInput");
  var docProxyDateInput = document.getElementById("docProxyDateInput");
  var docProxyIssuedInput = document.getElementById("docProxyIssuedInput");

  var docAddItemBtn = document.getElementById("docAddItemBtn");
  var docItemsContainer = document.getElementById("docItemsContainer");
  var docWordsPreview = document.getElementById("docWordsPreview");
  var docLiveQtyText = document.getElementById("docLiveQtyText");
  var docLiveSumText = document.getElementById("docLiveSumText");
  var docCancelEditBtn = document.getElementById("docCancelEditBtn");
  var docSubmitBtn = document.getElementById("docSubmitBtn");

  var docSearchInput = document.getElementById("docSearchInput");
  var docFilterStatusSelect = document.getElementById("docFilterStatusSelect");
  var docFilterEsfSelect = document.getElementById("docFilterEsfSelect");
  var docSyncSheetBtn = document.getElementById("docSyncSheetBtn");
  var docExportExcelBtn = document.getElementById("docExportExcelBtn");
  var docExportBatchPdfBtn = document.getElementById("docExportBatchPdfBtn");
  var docResetFiltersBtn = document.getElementById("docResetFiltersBtn");
  var docTableBody = document.getElementById("docTableBody");
  var docTableFoot = document.getElementById("docTableFoot");
  var refreshPageBtn = document.getElementById("refreshPageBtn");

  // Состояние
  var seller = loadSeller();
  var docs = loadDocs();
  var editingDocId = null;
  var cachedStampDataUrl = "";
  var cachedSignDataUrl = "";

  // ==================== УТИЛИТЫ ====================
  function toIsoDate(d) {
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1);
    var day = String(d.getDate());
    if (m.length < 2) m = "0" + m;
    if (day.length < 2) day = "0" + day;
    return y + "-" + m + "-" + day;
  }

  function formatDisplayDate(iso) {
    if (!iso) return "";
    var p = String(iso).split("-");
    if (p.length !== 3) return iso;
    return p[2] + "." + p[1] + "." + p[0];
  }

  function parseNum(val) {
    var cleaned = String(val === undefined || val === null ? "" : val)
      .replace(",", ".")
      .replace(/[^\d.-]/g, "");
    var n = parseFloat(cleaned);
    return isNaN(n) ? 0 : n;
  }

  function formatPlain(num) {
    var n = Math.round(Number(num) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function formatMoney(num) {
    return formatPlain(num) + " ₸";
  }

  function format1cDec(num, decimals) {
    var n = Number(num) || 0;
    var fixed = n.toFixed(decimals || 2);
    var parts = fixed.split(".");
    var intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return intPart + "," + parts[1];
  }

  function padDocNumber(num, width) {
    var s = String(Math.max(1, parseInt(num, 10) || 1));
    while (s.length < (width || 11)) s = "0" + s;
    return s;
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==================== ЧИСЛО И СУММА ПРОПИСЬЮ НА РУССКОМ (ES5) ====================
  function morphRu(n, f1, f2, f5) {
    var n100 = Math.abs(n) % 100;
    var n10 = n100 % 10;
    if (n100 > 10 && n100 < 20) return f5;
    if (n10 > 1 && n10 < 5) return f2;
    if (n10 === 1) return f1;
    return f5;
  }

  function tripletToWords(num, feminine) {
    var hundreds = ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"];
    var tens = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"];
    var teens = ["десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"];
    var onesM = ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];
    var onesF = ["", "одна", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"];

    var h = Math.floor(num / 100);
    var rem = num % 100;
    var t = Math.floor(rem / 10);
    var o = rem % 10;
    var parts = [];
    if (h) parts.push(hundreds[h]);
    if (rem >= 10 && rem < 20) {
      parts.push(teens[rem - 10]);
    } else {
      if (t) parts.push(tens[t]);
      if (o) parts.push(feminine ? onesF[o] : onesM[o]);
    }
    return parts.join(" ");
  }

  function numberToWordsRu(num) {
    var n = Math.floor(Math.abs(Number(num) || 0));
    if (n === 0) return "Ноль";
    var parts = [];
    var billions = Math.floor(n / 1000000000);
    var millions = Math.floor((n % 1000000000) / 1000000);
    var thousands = Math.floor((n % 1000000) / 1000);
    var rest = n % 1000;

    if (billions) {
      parts.push(tripletToWords(billions, false));
      parts.push(morphRu(billions, "миллиард", "миллиарда", "миллиардов"));
    }
    if (millions) {
      parts.push(tripletToWords(millions, false));
      parts.push(morphRu(millions, "миллион", "миллиона", "миллионов"));
    }
    if (thousands) {
      parts.push(tripletToWords(thousands, true));
      parts.push(morphRu(thousands, "тысяча", "тысячи", "тысяч"));
    }
    if (rest) {
      parts.push(tripletToWords(rest, false));
    }
    var res = parts.join(" ").replace(/\s+/g, " ").trim();
    return res.charAt(0).toUpperCase() + res.slice(1);
  }

  function amountToWordsKzt(amount) {
    var totalTiyin = Math.round(Math.abs(Number(amount) || 0) * 100);
    var tenge = Math.floor(totalTiyin / 100);
    var tiyin = totalTiyin % 100;
    var tiyinStr = tiyin < 10 ? "0" + tiyin : String(tiyin);
    return numberToWordsRu(tenge) + " тенге " + tiyinStr + " тиын";
  }

  // ==================== ХРАНЕНИЕ И ОБЛАКО SUPABASE ====================
  function loadSeller() {
    try {
      var raw = localStorage.getItem(STORAGE_SELLER_KEY);
      if (!raw) return JSON.parse(JSON.stringify(DEFAULT_SELLER));
      var parsed = JSON.parse(raw);
      var out = JSON.parse(JSON.stringify(DEFAULT_SELLER));
      if (parsed && typeof parsed === "object") {
        for (var k in out) {
          if (Object.prototype.hasOwnProperty.call(parsed, k) && parsed[k] !== undefined) {
            out[k] = String(parsed[k]);
          }
        }
      }
      return out;
    } catch (e) {
      return JSON.parse(JSON.stringify(DEFAULT_SELLER));
    }
  }

  function saveSeller(skipCloud) {
    localStorage.setItem(STORAGE_SELLER_KEY, JSON.stringify(seller));
    if (!skipCloud) syncDocsToCloud();
  }

  function loadDocs() {
    try {
      var raw = localStorage.getItem(STORAGE_DOCS_KEY);
      if (!raw) return [];
      var p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch (e) {
      return [];
    }
  }

  function saveDocs(skipCloud) {
    try { localStorage.setItem(STORAGE_DOCS_KEY, JSON.stringify(docs)); } catch (e) {}
    if (!skipCloud) {
      syncDocsToCloud();
      syncDocsToGoogleSheets(false);
    }
  }

  function loadCloudConfig() {
    try {
      var raw = localStorage.getItem(STORAGE_CLOUD_KEY);
      if (!raw) return { url: DEFAULT_CLOUD.url, key: DEFAULT_CLOUD.key };
      var parsed = JSON.parse(raw);
      return {
        url: (parsed && parsed.url) || DEFAULT_CLOUD.url,
        key: (parsed && parsed.key) || DEFAULT_CLOUD.key
      };
    } catch (e) {
      return { url: DEFAULT_CLOUD.url, key: DEFAULT_CLOUD.key };
    }
  }

  function docCloudFetch(path, method, body) {
    var cfg = loadCloudConfig();
    if (!cfg.url || !cfg.key) return Promise.reject(new Error("no-cloud-config"));
    var getToken =
      window.KASSA_AUTH && window.KASSA_AUTH.ensureValidToken
        ? window.KASSA_AUTH.ensureValidToken()
        : Promise.resolve(cfg.key);

    return getToken.then(function (authToken) {
      var url = cfg.url.replace(/\/+$/, "") + "/rest/v1/" + path;
      var headers = {
        apikey: cfg.key,
        Authorization: "Bearer " + authToken,
        "Content-Type": "application/json"
      };
      if (method === "POST") {
        headers.Prefer = "resolution=merge-duplicates,return=representation";
      }
      return fetch(url, {
        method: method || "GET",
        headers: headers,
        body: body ? JSON.stringify(body) : undefined
      }).then(function (res) {
        if (!res.ok) {
          return res.text().then(function (txt) {
            throw new Error("HTTP " + res.status + ": " + txt);
          });
        }
        if (res.status === 204) return null;
        return res.json();
      });
    });
  }

  function syncDocsToCloud() {
    docCloudFetch("company_documents", "POST", {
      id: "main",
      data: {
        docs: docs,
        seller: seller
      },
      updated_at: Date.now()
    }).catch(function () {});
  }

  function syncDocsFromCloud() {
    return docCloudFetch("company_documents?id=eq.main", "GET")
      .then(function (rows) {
        if (rows && rows.length > 0 && rows[0].data) {
          var d = rows[0].data;
          if (Array.isArray(d.docs)) {
            docs = d.docs;
            saveDocs(true);
          }
          if (d.seller && typeof d.seller === "object") {
            for (var k in DEFAULT_SELLER) {
              if (d.seller[k] !== undefined) seller[k] = String(d.seller[k]);
            }
            saveSeller(true);
          }
          renderDocsTable();
          if (!editingDocId && docNumberInput) {
            docNumberInput.value = String(getNextDocNumber());
          }
        } else if (docs.length > 0) {
          syncDocsToCloud();
        }
      })
      .catch(function () {});
  }

  // ==================== ПОЗИЦИИ ФОРМЫ ====================
  function getNextDocNumber() {
    var maxNum = 21;
    for (var i = 0; i < docs.length; i++) {
      var n = parseInt(docs[i].docNumber, 10) || 0;
      if (n > maxNum) maxNum = n;
    }
    return maxNum + 1;
  }

  function createDocItemRow(itemData) {
    var it = itemData || {};
    var row = document.createElement("div");
    row.className = "doc-item-row";
    row.innerHTML =
      '<input type="text" class="ui-input doc-it-name" placeholder="Наименование (напр. Новогодний подарок)" value="' + escapeHtml(it.name || "") + '" required>' +
      '<input type="text" class="ui-input doc-it-code" placeholder="Код" value="' + escapeHtml(it.code || "") + '">' +
      '<input type="text" class="ui-input doc-it-unit" placeholder="Ед." value="' + escapeHtml(it.unit || "шт.") + '" style="text-align:center;">' +
      '<input type="number" class="ui-input doc-it-qty" min="0.001" step="any" inputmode="decimal" placeholder="Кол-во" value="' + (it.qty !== undefined ? it.qty : 1) + '" style="text-align:center;font-weight:700;">' +
      '<input type="number" class="ui-input doc-it-price" min="0" step="any" inputmode="decimal" placeholder="Цена (₸)" value="' + (it.price !== undefined ? it.price : "") + '" style="text-align:right;">' +
      '<div class="doc-item-sum">0 ₸</div>' +
      '<button type="button" class="row-delete-btn wh-icon-btn doc-it-remove" title="Удалить позицию">✕</button>';
    docItemsContainer.appendChild(row);
    updateFormTotals();
  }

  function readItemsFromForm() {
    var rows = docItemsContainer.querySelectorAll(".doc-item-row");
    var list = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var name = String(r.querySelector(".doc-it-name").value || "").trim();
      var code = String(r.querySelector(".doc-it-code").value || "").trim();
      var unit = String(r.querySelector(".doc-it-unit").value || "шт.").trim() || "шт.";
      var qty = Math.max(0, parseNum(r.querySelector(".doc-it-qty").value));
      var price = Math.max(0, parseNum(r.querySelector(".doc-it-price").value));
      var total = Math.round(qty * price * 100) / 100;
      if (name) {
        list.push({ name: name, code: code, unit: unit, qty: qty, price: price, total: total });
      }
    }
    return list;
  }

  function updateFormTotals() {
    var rows = docItemsContainer.querySelectorAll(".doc-item-row");
    var totalQty = 0;
    var totalSum = 0;
    var namedCount = 0;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var nm = String(r.querySelector(".doc-it-name").value || "").trim();
      var q = Math.max(0, parseNum(r.querySelector(".doc-it-qty").value));
      var p = Math.max(0, parseNum(r.querySelector(".doc-it-price").value));
      var s = Math.round(q * p * 100) / 100;
      var sumEl = r.querySelector(".doc-item-sum");
      if (sumEl) sumEl.textContent = formatMoney(s);
      if (nm) namedCount++;
      totalQty += q;
      totalSum += s;
    }
    if (docLiveQtyText) docLiveQtyText.textContent = formatPlain(totalQty) + " шт.";
    if (docLiveSumText) docLiveSumText.textContent = formatMoney(totalSum);
    if (docWordsPreview) {
      docWordsPreview.textContent =
        "Всего наименований: " + namedCount + " · " + amountToWordsKzt(totalSum);
    }
  }

  docItemsContainer.addEventListener("input", updateFormTotals);
  docItemsContainer.addEventListener("click", function (e) {
    var remBtn = e.target && e.target.closest ? e.target.closest(".doc-it-remove") : null;
    if (!remBtn) return;
    var rows = docItemsContainer.querySelectorAll(".doc-item-row");
    if (rows.length <= 1) {
      rows[0].querySelector(".doc-it-name").value = "";
      rows[0].querySelector(".doc-it-code").value = "";
      rows[0].querySelector(".doc-it-qty").value = "1";
      rows[0].querySelector(".doc-it-price").value = "";
    } else {
      remBtn.closest(".doc-item-row").remove();
    }
    updateFormTotals();
  });

  if (docAddItemBtn) {
    docAddItemBtn.addEventListener("click", function () {
      createDocItemRow({ unit: "шт.", qty: 1 });
    });
  }

  // ==================== АВТОПОДСКАЗКА РАНЕЕ ДОБАВЛЕННЫХ КОМПАНИЙ ====================
  function getUniqueBuyerCompanies() {
    var seen = {};
    var out = [];
    for (var i = docs.length - 1; i >= 0; i--) {
      var d = docs[i];
      var key = String(d.buyerName || "").trim().toLowerCase();
      if (!key || seen[key]) continue;
      seen[key] = true;
      out.push({
        name: d.buyerName || "",
        bin: d.buyerBin || "",
        address: d.buyerAddress || "",
        phone: d.buyerPhone || ""
      });
    }
    return out;
  }

  function renderBuyerSuggestions() {
    if (!docBuyerSuggestList) return;
    var q = String(docBuyerNameInput.value || "").trim().toLowerCase();
    var all = getUniqueBuyerCompanies();
    var matches = [];
    for (var i = 0; i < all.length; i++) {
      var c = all[i];
      if (!q || c.name.toLowerCase().indexOf(q) !== -1 || c.bin.indexOf(q) !== -1) {
        matches.push(c);
      }
      if (matches.length >= 8) break;
    }
    if (!matches.length) {
      docBuyerSuggestList.classList.add("hidden");
      docBuyerSuggestList.innerHTML = "";
      return;
    }
    var html = "";
    for (var j = 0; j < matches.length; j++) {
      var m = matches[j];
      html +=
        '<button type="button" class="wh-suggest-item" data-doc-buyer-idx="' + j + '">' +
          "<span><strong>" + escapeHtml(m.name) + "</strong></span>" +
          '<span class="wh-suggest-meta">' +
            (m.bin ? "БИН: " + escapeHtml(m.bin) : "") +
            (m.address ? " · " + escapeHtml(m.address.slice(0, 42)) : "") +
          "</span>" +
        "</button>";
    }
    docBuyerSuggestList._matches = matches;
    docBuyerSuggestList.innerHTML = html;
    docBuyerSuggestList.classList.remove("hidden");
  }

  if (docBuyerNameInput) {
    docBuyerNameInput.addEventListener("focus", renderBuyerSuggestions);
    docBuyerNameInput.addEventListener("input", renderBuyerSuggestions);
  }
  if (docBuyerSuggestList) {
    docBuyerSuggestList.addEventListener("mousedown", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest("[data-doc-buyer-idx]") : null;
      if (!btn) return;
      e.preventDefault();
      var idx = parseInt(btn.getAttribute("data-doc-buyer-idx"), 10);
      var m = docBuyerSuggestList._matches && docBuyerSuggestList._matches[idx];
      if (m) {
        docBuyerNameInput.value = m.name || "";
        if (m.bin) docBuyerBinInput.value = m.bin;
        if (m.address) docBuyerAddressInput.value = m.address;
        if (m.phone) docBuyerPhoneInput.value = m.phone;
      }
      docBuyerSuggestList.classList.add("hidden");
    });
  }
  document.addEventListener("click", function (e) {
    if (docBuyerSuggestList && !docBuyerSuggestList.classList.contains("hidden")) {
      if (e.target !== docBuyerNameInput && !docBuyerSuggestList.contains(e.target)) {
        docBuyerSuggestList.classList.add("hidden");
      }
    }
  });

  // ==================== СБРОС И СОХРАНЕНИЕ ФОРМЫ ====================
  function resetDocForm() {
    editingDocId = null;
    var today = toIsoDate(new Date());
    if (docFormHeading) docFormHeading.textContent = "Новый счёт / накладная для компании";
    if (docNumberInput) docNumberInput.value = String(getNextDocNumber());
    if (docInvoiceDateInput) docInvoiceDateInput.value = today;
    // Дата накладной по умолчанию пустая — проставляется автоматически при нажатии «Накл. PDF»
    if (docWaybillDateInput) docWaybillDateInput.value = "";
    if (docStatusSelect) docStatusSelect.value = "Счёт выставлен";
    if (docEsfSelect) docEsfSelect.value = "Не выставлена";
    if (docBuyerNameInput) docBuyerNameInput.value = "";
    if (docBuyerBinInput) docBuyerBinInput.value = "";
    if (docBuyerPhoneInput) docBuyerPhoneInput.value = "";
    if (docBuyerAddressInput) docBuyerAddressInput.value = "";
    if (docCommentInput) docCommentInput.value = "";
    if (docProxyNumberInput) docProxyNumberInput.value = "";
    if (docProxyDateInput) docProxyDateInput.value = "";
    if (docProxyIssuedInput) docProxyIssuedInput.value = "";
    if (docOcrStatus) {
      docOcrStatus.className = "doc-ocr-status";
      docOcrStatus.textContent = "Можно также вставить скрин через Ctrl+V";
    }
    if (docCancelEditBtn) docCancelEditBtn.classList.add("hidden");
    if (docSubmitBtn) docSubmitBtn.textContent = "+ Сохранить документ";

    docItemsContainer.innerHTML = "";
    createDocItemRow({ name: "Новогодний подарок", unit: "шт.", qty: 1, price: "" });
  }

  if (docCancelEditBtn) {
    docCancelEditBtn.addEventListener("click", resetDocForm);
  }
  if (docWaybillDateClearBtn) {
    docWaybillDateClearBtn.addEventListener("click", function () {
      if (docWaybillDateInput) docWaybillDateInput.value = "";
    });
  }

  docForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var buyerName = String(docBuyerNameInput.value || "").trim();
    if (!buyerName) {
      alert("Введите наименование компании-покупателя.");
      docBuyerNameInput.focus();
      return;
    }
    var items = readItemsFromForm();
    if (!items.length) {
      alert("Добавьте хотя бы одну позицию товара/услуги.");
      return;
    }
    var totalSum = 0;
    var totalQty = 0;
    for (var i = 0; i < items.length; i++) {
      totalSum += items[i].total;
      totalQty += items[i].qty;
    }

    var docNum = Math.max(1, parseInt(docNumberInput.value, 10) || getNextDocNumber());
    var invDate = docInvoiceDateInput.value || toIsoDate(new Date());
    var wbDate = docWaybillDateInput.value || "";

    var existing = null;
    if (editingDocId) {
      for (var k = 0; k < docs.length; k++) {
        if (docs[k].id === editingDocId) { existing = docs[k]; break; }
      }
    }

    var payload = {
      id: editingDocId || ("doc_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6)),
      docNumber: docNum,
      invoiceDate: invDate,
      waybillDate: wbDate,
      status: docStatusSelect.value || "Счёт выставлен",
      esfStatus: docEsfSelect ? (docEsfSelect.value || "Не выставлена") : (existing ? (existing.esfStatus || "Не выставлена") : "Не выставлена"),
      buyerName: buyerName,
      buyerBin: String(docBuyerBinInput.value || "").replace(/\s+/g, "").trim(),
      buyerAddress: String(docBuyerAddressInput.value || "").trim(),
      buyerPhone: String(docBuyerPhoneInput.value || "").trim(),
      comment: String(docCommentInput.value || "").trim(),
      proxyNumber: docProxyNumberInput ? String(docProxyNumberInput.value || "").trim() : "",
      proxyDate: docProxyDateInput ? String(docProxyDateInput.value || "").trim() : "",
      proxyIssued: docProxyIssuedInput ? String(docProxyIssuedInput.value || "").trim() : "",
      items: items,
      totalQty: totalQty,
      totalSum: Math.round(totalSum * 100) / 100,
      createdAt: existing ? existing.createdAt : Date.now()
    };

    if (editingDocId) {
      for (var j = 0; j < docs.length; j++) {
        if (docs[j].id === editingDocId) { docs[j] = payload; break; }
      }
    } else {
      docs.push(payload);
    }

    saveDocs();
    resetDocForm();
    renderDocsTable();
  });

  // ==================== РЕЕСТР КОМПАНИЙ, ЭСФ (15 ДНЕЙ) И ДОКУМЕНТОВ ====================
  function renderEsfCountdownBadge(doc) {
    var esfSt = doc.esfStatus || "Не выставлена";
    if (esfSt === "Выставлена") {
      return '<span class="doc-esf-badge is-done">✓ Выставлена</span>';
    }
    if (!doc.waybillDate) {
      return '<span class="doc-esf-badge is-wait">Ждёт накладную</span>';
    }
    var p = String(doc.waybillDate).split("-");
    if (p.length !== 3) {
      return '<span class="doc-esf-badge is-wait">Ждёт накладную</span>';
    }
    var wbDt = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    var deadlineDt = new Date(wbDt.getTime() + 15 * 86400000);
    var now = new Date();
    var todayMid = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var daysLeft = Math.round((deadlineDt.getTime() - todayMid.getTime()) / 86400000);

    var dd = String(deadlineDt.getDate());
    var mm = String(deadlineDt.getMonth() + 1);
    if (dd.length < 2) dd = "0" + dd;
    if (mm.length < 2) mm = "0" + mm;
    var shortDead = dd + "." + mm;

    if (daysLeft < 0) {
      return '<span class="doc-esf-badge is-danger">❗ Просрочено ' + Math.abs(daysLeft) + " дн.</span>";
    }
    if (daysLeft === 0) {
      return '<span class="doc-esf-badge is-danger">🔥 Сегодня крайний день!</span>';
    }
    if (daysLeft <= 5) {
      return '<span class="doc-esf-badge is-warn">⚠ Осталось ' + daysLeft + " дн. (до " + shortDead + ")</span>";
    }
    return '<span class="doc-esf-badge is-ok">Осталось ' + daysLeft + " дн. (до " + shortDead + ")</span>";
  }

  function getStatusRowClass(st) {
    if (st === "Черновик") return "doc-row-draft";
    if (st === "Оплачен") return "doc-row-paid";
    if (st === "Документы выданы") return "doc-row-done";
    return "doc-row-sent";
  }

  function formatProxyText(doc) {
    if (!doc) return "";
    var parts = [];
    if (doc.proxyNumber) parts.push("№ " + doc.proxyNumber);
    if (doc.proxyDate) parts.push("от " + formatDisplayDate(doc.proxyDate));
    var head = parts.join(" ");
    if (doc.proxyIssued) {
      return head ? (head + " (" + doc.proxyIssued + ")") : doc.proxyIssued;
    }
    return head;
  }

  var docColFilterNumDate = document.getElementById("docColFilterNumDate");
  var docColFilterBuyer = document.getElementById("docColFilterBuyer");
  var docColFilterItems = document.getElementById("docColFilterItems");
  var docColFilterSumMin = document.getElementById("docColFilterSumMin");
  var docColFilterStatus = document.getElementById("docColFilterStatus");
  var docColFilterEsf = document.getElementById("docColFilterEsf");
  var docColFiltersClearBtn = document.getElementById("docColFiltersClearBtn");
  var docSortHeaders = document.querySelectorAll("#docTable th.sortable-th[data-doc-sort]");
  var docSortKey = "number";
  var docSortDir = "desc";

  var DOC_STATUS_ORDER = {
    "Черновик": 1,
    "Счёт выставлен": 2,
    "Оплачен": 3,
    "Документы выданы": 4
  };

  function getDocEsfDaysLeft(doc) {
    if (!doc || (doc.esfStatus || "Не выставлена") === "Выставлена") return 9999;
    if (!doc.waybillDate) return 5000;
    var p = String(doc.waybillDate).split("-");
    if (p.length !== 3) return 5000;
    var wb = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
    var dead = new Date(wb.getTime() + 15 * 86400000);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((dead.getTime() - today.getTime()) / 86400000);
  }

  function updateDocSortArrows() {
    for (var i = 0; i < docSortHeaders.length; i++) {
      var th = docSortHeaders[i];
      var arrow = th.querySelector(".sort-arrow");
      if (!arrow) continue;
      if (th.getAttribute("data-doc-sort") === docSortKey) {
        arrow.textContent = docSortDir === "asc" ? "▲" : "▼";
      } else {
        arrow.textContent = "";
      }
    }
  }

  function getDocMultiVals(sel) {
    if (!sel) return [];
    if (window.KASSA_MULTISELECT) return window.KASSA_MULTISELECT.getValues(sel);
    return sel.value && sel.value !== "ALL" ? [sel.value] : [];
  }

  function getFilteredDocs() {
    var q = String(docSearchInput ? docSearchInput.value : "").trim().toLowerCase();
    var fStList = getDocMultiVals(docFilterStatusSelect);
    var fEsfList = getDocMultiVals(docFilterEsfSelect);

    var colNumDate = String(docColFilterNumDate ? docColFilterNumDate.value : "").trim().toLowerCase();
    var colBuyer = String(docColFilterBuyer ? docColFilterBuyer.value : "").trim().toLowerCase();
    var colItems = String(docColFilterItems ? docColFilterItems.value : "").trim().toLowerCase();
    var colSumMinRaw = String(docColFilterSumMin ? docColFilterSumMin.value : "").trim();
    var colSumMin = colSumMinRaw !== "" ? parseNum(colSumMinRaw) : null;
    var colStatusList = getDocMultiVals(docColFilterStatus);
    var colEsfList = getDocMultiVals(docColFilterEsf);

    var filtered = docs.filter(function (d) {
      var stVal = d.status || "Счёт выставлен";
      var curEsf = d.esfStatus || "Не выставлена";
      if (fStList.length > 0 && fStList.indexOf(stVal) === -1) return false;
      if (colStatusList.length > 0 && colStatusList.indexOf(stVal) === -1) return false;
      if (fEsfList.length > 0 && fEsfList.indexOf(curEsf) === -1) return false;

      if (colEsfList.length > 0) {
        var esfOk = false;
        for (var ei = 0; ei < colEsfList.length; ei++) {
          var ce = colEsfList[ei];
          if (ce === "Выставлена" && curEsf === "Выставлена") { esfOk = true; break; }
          if (ce === "Не выставлена" && curEsf === "Не выставлена") { esfOk = true; break; }
          if (ce === "Ждёт накладную" && curEsf !== "Выставлена" && !d.waybillDate) { esfOk = true; break; }
          if (ce === "Просрочена" && curEsf !== "Выставлена" && !!d.waybillDate && getDocEsfDaysLeft(d) < 0) { esfOk = true; break; }
        }
        if (!esfOk) return false;
      }

      if (colNumDate) {
        var ndHay = [
          String(d.docNumber || ""),
          formatDisplayDate(d.invoiceDate),
          d.waybillDate ? formatDisplayDate(d.waybillDate) : ""
        ].join(" ").toLowerCase();
        if (ndHay.indexOf(colNumDate) === -1) return false;
      }

      if (colBuyer) {
        var bHay = [d.buyerName, d.buyerBin, d.buyerAddress, d.buyerPhone].join(" ").toLowerCase();
        if (bHay.indexOf(colBuyer) === -1) return false;
      }

      if (colItems) {
        var itStr = (d.items || []).map(function (x) { return x.name; }).join(" ");
        var iHay = [itStr, d.comment, formatProxyText(d)].join(" ").toLowerCase();
        if (iHay.indexOf(colItems) === -1) return false;
      }

      if (colSumMin !== null && parseNum(d.totalSum) < colSumMin) return false;

      if (q) {
        var itemsStr = (d.items || []).map(function (x) { return x.name; }).join(" ");
        var hay = [d.docNumber, d.buyerName, d.buyerBin, d.buyerAddress, d.buyerPhone, d.comment, formatProxyText(d), itemsStr].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (x, y) {
      var cmp = 0;
      if (docSortKey === "number") {
        cmp = (Number(x.docNumber) || 0) - (Number(y.docNumber) || 0);
      } else if (docSortKey === "buyer") {
        cmp = String(x.buyerName || "").localeCompare(String(y.buyerName || ""), "ru");
      } else if (docSortKey === "items") {
        var xi = (x.items && x.items[0] ? x.items[0].name : "") + "";
        var yi = (y.items && y.items[0] ? y.items[0].name : "") + "";
        cmp = xi.localeCompare(yi, "ru");
      } else if (docSortKey === "sum") {
        cmp = parseNum(x.totalSum) - parseNum(y.totalSum);
      } else if (docSortKey === "status") {
        cmp = (DOC_STATUS_ORDER[x.status] || 9) - (DOC_STATUS_ORDER[y.status] || 9);
      } else if (docSortKey === "esf") {
        cmp = getDocEsfDaysLeft(x) - getDocEsfDaysLeft(y);
      }
      if (cmp === 0) {
        cmp = (Number(x.docNumber) || 0) - (Number(y.docNumber) || 0);
      }
      return docSortDir === "asc" ? cmp : -cmp;
    });
    updateDocSortArrows();
    return filtered;
  }

  function renderDocsTable() {
    var pendingSum = 0;
    var paidSum = 0;
    var allSum = 0;
    for (var a = 0; a < docs.length; a++) {
      var s = parseNum(docs[a].totalSum);
      allSum += s;
      if (docs[a].status === "Оплачен" || docs[a].status === "Документы выданы") {
        paidSum += s;
      } else {
        pendingSum += s;
      }
    }
    if (docKpiTotalCount) docKpiTotalCount.textContent = String(docs.length);
    if (docKpiPendingSum) docKpiPendingSum.textContent = formatMoney(pendingSum);
    if (docKpiPaidSum) docKpiPaidSum.textContent = formatMoney(paidSum);
    if (docKpiAllSum) docKpiAllSum.textContent = formatMoney(allSum);

    var filtered = getFilteredDocs();

    if (!filtered.length) {
      docTableBody.innerHTML =
        '<tr><td colspan="7" class="empty-state">Реестр пока пуст. Заполните компанию и позиции выше, чтобы сформировать Счёт на оплату и Накладную З-2.</td></tr>';
      docTableFoot.innerHTML = "";
      return;
    }

    var fSum = 0;
    var html = "";
    var statuses = ["Черновик", "Счёт выставлен", "Оплачен", "Документы выданы"];

    for (var i = 0; i < filtered.length; i++) {
      var d = filtered[i];
      fSum += parseNum(d.totalSum);
      var itemsSummary = (d.items || [])
        .map(function (it) { return escapeHtml(it.name) + " × " + formatPlain(it.qty) + " " + escapeHtml(it.unit || "шт."); })
        .join("<br>");
      var stOpts = "";
      for (var si = 0; si < statuses.length; si++) {
        stOpts += '<option value="' + statuses[si] + '"' + (d.status === statuses[si] ? " selected" : "") + ">" + statuses[si] + "</option>";
      }
      var curEsf = d.esfStatus || "Не выставлена";
      var esfOpts =
        '<option value="Не выставлена"' + (curEsf !== "Выставлена" ? " selected" : "") + ">Не выставлена</option>" +
        '<option value="Выставлена"' + (curEsf === "Выставлена" ? " selected" : "") + ">Выставлена</option>";

      html +=
        '<tr class="' + getStatusRowClass(d.status) + '">' +
          '<td style="white-space:nowrap;">' +
            "<strong>№ " + escapeHtml(d.docNumber) + "</strong>" +
            '<span class="cell-sub">Сч: ' + escapeHtml(formatDisplayDate(d.invoiceDate)) + "</span>" +
            '<span class="cell-sub">Накл: ' +
              (d.waybillDate
                ? escapeHtml(formatDisplayDate(d.waybillDate)) +
                  ' <button type="button" class="doc-wb-inline-clear" data-doc-clear-wb="' + escapeHtml(d.id) + '" title="Убрать дату накладной">✕</button>'
                : "—") +
            "</span>" +
          "</td>" +
          "<td>" +
            "<strong>" + escapeHtml(d.buyerName) + "</strong>" +
            (d.buyerBin ? '<span class="cell-sub">БИН/ИИН: ' + escapeHtml(d.buyerBin) + "</span>" : "") +
            (d.buyerAddress ? '<span class="cell-sub">' + escapeHtml(d.buyerAddress) + "</span>" : "") +
            (d.buyerPhone ? '<span class="cell-sub">Тел: ' + escapeHtml(d.buyerPhone) + "</span>" : "") +
          "</td>" +
          "<td>" + itemsSummary + (d.comment ? '<span class="cell-sub">' + escapeHtml(d.comment) + "</span>" : "") + "</td>" +
          '<td class="num"><strong>' + formatMoney(d.totalSum) + "</strong></td>" +
          '<td><select class="ui-select doc-status-select" data-doc-status="' + escapeHtml(d.id) + '">' + stOpts + "</select></td>" +
          "<td>" +
            '<select class="ui-select doc-status-select" data-doc-esf="' + escapeHtml(d.id) + '">' + esfOpts + "</select>" +
            "<div>" + renderEsfCountdownBadge(d) + "</div>" +
          "</td>" +
          '<td style="text-align:right;white-space:nowrap;">' +
            '<div class="doc-pdf-btns">' +
              '<button type="button" class="doc-pdf-btn doc-pdf-btn-all" data-doc-pdf-all="' + escapeHtml(d.id) + '" title="Скачать / отправить все документы компании (Счёт PDF + Накладная З-2 PDF)">Все док.</button>' +
              '<button type="button" class="doc-pdf-btn doc-pdf-btn-inv" data-doc-pdf-inv="' + escapeHtml(d.id) + '" title="Скачать / отправить Счёт на оплату (PDF с печатью и подписью)">Счёт PDF</button>' +
              '<button type="button" class="doc-pdf-btn doc-pdf-btn-wb" data-doc-pdf-wb="' + escapeHtml(d.id) + '" title="Скачать / отправить Накладную Форма З-2 (PDF, автоматически проставит дату накладной)">Накл. PDF</button>' +
              '<button type="button" class="row-edit-btn wh-icon-btn" data-doc-copy="' + escapeHtml(d.id) + '" title="Копировать и изменить (новый документ для повторного обращения фирмы)">❐</button>' +
              '<button type="button" class="row-edit-btn wh-icon-btn" data-doc-edit="' + escapeHtml(d.id) + '" title="Редактировать">✎</button>' +
              '<button type="button" class="row-delete-btn wh-icon-btn" data-doc-del="' + escapeHtml(d.id) + '" title="Удалить">✕</button>' +
            "</div>" +
          "</td>" +
        "</tr>";
    }

    docTableBody.innerHTML = html;
    docTableFoot.innerHTML =
      '<tr class="orders-tfoot-row">' +
        '<td colspan="3">ИТОГО (' + filtered.length + " док.)</td>" +
        '<td class="num">' + formatMoney(fSum) + "</td>" +
        '<td colspan="3"></td>' +
      "</tr>";
  }

  function resetAllDocFilters() {
    if (docSearchInput) docSearchInput.value = "";
    if (window.KASSA_MULTISELECT) {
      window.KASSA_MULTISELECT.reset(docFilterStatusSelect, true);
      window.KASSA_MULTISELECT.reset(docFilterEsfSelect, true);
      window.KASSA_MULTISELECT.reset(docColFilterStatus, true);
      window.KASSA_MULTISELECT.reset(docColFilterEsf, true);
    } else {
      if (docFilterStatusSelect) docFilterStatusSelect.value = "ALL";
      if (docFilterEsfSelect) docFilterEsfSelect.value = "ALL";
      if (docColFilterStatus) docColFilterStatus.value = "ALL";
      if (docColFilterEsf) docColFilterEsf.value = "ALL";
    }
    if (docColFilterNumDate) docColFilterNumDate.value = "";
    if (docColFilterBuyer) docColFilterBuyer.value = "";
    if (docColFilterItems) docColFilterItems.value = "";
    if (docColFilterSumMin) docColFilterSumMin.value = "";
    renderDocsTable();
  }

  if (docSearchInput) docSearchInput.addEventListener("input", renderDocsTable);
  if (docFilterStatusSelect) {
    docFilterStatusSelect.addEventListener("change", function () {
      if (docColFilterStatus) {
        if (window.KASSA_MULTISELECT) window.KASSA_MULTISELECT.setValues(docColFilterStatus, getDocMultiVals(docFilterStatusSelect), true);
        else docColFilterStatus.value = docFilterStatusSelect.value;
      }
      renderDocsTable();
    });
  }
  if (docFilterEsfSelect) {
    docFilterEsfSelect.addEventListener("change", function () {
      if (docColFilterEsf) {
        if (window.KASSA_MULTISELECT) window.KASSA_MULTISELECT.setValues(docColFilterEsf, getDocMultiVals(docFilterEsfSelect), true);
        else docColFilterEsf.value = docFilterEsfSelect.value;
      }
      renderDocsTable();
    });
  }
  if (docColFilterNumDate) docColFilterNumDate.addEventListener("input", renderDocsTable);
  if (docColFilterBuyer) docColFilterBuyer.addEventListener("input", renderDocsTable);
  if (docColFilterItems) docColFilterItems.addEventListener("input", renderDocsTable);
  if (docColFilterSumMin) docColFilterSumMin.addEventListener("input", renderDocsTable);
  if (docColFilterStatus) {
    docColFilterStatus.addEventListener("change", function () {
      if (docFilterStatusSelect) {
        if (window.KASSA_MULTISELECT) window.KASSA_MULTISELECT.setValues(docFilterStatusSelect, getDocMultiVals(docColFilterStatus), true);
        else docFilterStatusSelect.value = docColFilterStatus.value;
      }
      renderDocsTable();
    });
  }
  if (docColFilterEsf) {
    docColFilterEsf.addEventListener("change", function () {
      if (docFilterEsfSelect) {
        var colVals = getDocMultiVals(docColFilterEsf);
        var mapped = [];
        for (var i = 0; i < colVals.length; i++) {
          if (colVals[i] === "Выставлена" || colVals[i] === "Не выставлена") mapped.push(colVals[i]);
        }
        if (window.KASSA_MULTISELECT) window.KASSA_MULTISELECT.setValues(docFilterEsfSelect, mapped, true);
        else docFilterEsfSelect.value = mapped.length === 1 ? mapped[0] : "ALL";
      }
      renderDocsTable();
    });
  }
  if (docResetFiltersBtn) docResetFiltersBtn.addEventListener("click", resetAllDocFilters);
  if (docColFiltersClearBtn) docColFiltersClearBtn.addEventListener("click", resetAllDocFilters);

  for (var sh = 0; sh < docSortHeaders.length; sh++) {
    docSortHeaders[sh].addEventListener("click", function () {
      var key = this.getAttribute("data-doc-sort");
      if (!key) return;
      if (docSortKey === key) {
        docSortDir = docSortDir === "asc" ? "desc" : "asc";
      } else {
        docSortKey = key;
        docSortDir = key === "number" || key === "sum" ? "desc" : "asc";
      }
      renderDocsTable();
    });
  }

  docTableBody.addEventListener("change", function (e) {
    var stId = e.target && e.target.getAttribute("data-doc-status");
    if (stId) {
      for (var i = 0; i < docs.length; i++) {
        if (docs[i].id === stId) {
          docs[i].status = e.target.value;
          saveDocs();
          renderDocsTable();
          break;
        }
      }
      return;
    }
    var esfId = e.target && e.target.getAttribute("data-doc-esf");
    if (esfId) {
      for (var j = 0; j < docs.length; j++) {
        if (docs[j].id === esfId) {
          docs[j].esfStatus = e.target.value;
          saveDocs();
          renderDocsTable();
          break;
        }
      }
    }
  });

  function findDocById(id) {
    for (var i = 0; i < docs.length; i++) {
      if (docs[i].id === id) return docs[i];
    }
    return null;
  }

  docTableBody.addEventListener("click", function (e) {
    var t = e.target;
    if (!t) return;

    var clearWbId = t.getAttribute("data-doc-clear-wb");
    if (clearWbId) {
      var dClearWb = findDocById(clearWbId);
      if (dClearWb) {
        dClearWb.waybillDate = "";
        if (editingDocId === dClearWb.id && docWaybillDateInput) {
          docWaybillDateInput.value = "";
        }
        saveDocs();
        renderDocsTable();
      }
      return;
    }

    var allId = t.getAttribute("data-doc-pdf-all");
    if (allId) {
      var dAll = findDocById(allId);
      if (dAll) generateAllDocsForCompany(dAll, t);
      return;
    }

    var invId = t.getAttribute("data-doc-pdf-inv");
    if (invId) {
      var dInv = findDocById(invId);
      if (dInv) generateInvoicePdf(dInv, t);
      return;
    }

    var wbId = t.getAttribute("data-doc-pdf-wb");
    if (wbId) {
      var dWb = findDocById(wbId);
      if (dWb) generateWaybillPdf(dWb, t);
      return;
    }

    var copyId = t.getAttribute("data-doc-copy");
    if (copyId) {
      var dCp = findDocById(copyId);
      if (!dCp) return;
      editingDocId = null;
      var nextNum = getNextDocNumber();
      if (docFormHeading) {
        docFormHeading.textContent = "Копия для «" + (dCp.buyerName || "компании") + "» (новый № " + nextNum + ")";
      }
      docNumberInput.value = String(nextNum);
      docInvoiceDateInput.value = toIsoDate(new Date());
      docWaybillDateInput.value = "";
      docStatusSelect.value = "Счёт выставлен";
      if (docEsfSelect) docEsfSelect.value = "Не выставлена";
      docBuyerNameInput.value = dCp.buyerName || "";
      docBuyerBinInput.value = dCp.buyerBin || "";
      docBuyerPhoneInput.value = dCp.buyerPhone || "";
      docBuyerAddressInput.value = dCp.buyerAddress || "";
      docCommentInput.value = dCp.comment || "";
      if (docProxyNumberInput) docProxyNumberInput.value = "";
      if (docProxyDateInput) docProxyDateInput.value = "";
      if (docProxyIssuedInput) docProxyIssuedInput.value = dCp.proxyIssued || "";
      docItemsContainer.innerHTML = "";
      var cpIts = dCp.items && dCp.items.length ? dCp.items : [{ name: "", unit: "шт.", qty: 1, price: 0 }];
      for (var c = 0; c < cpIts.length; c++) createDocItemRow(cpIts[c]);
      docCancelEditBtn.classList.remove("hidden");
      docSubmitBtn.textContent = "+ Сохранить документ";
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    var editId = t.getAttribute("data-doc-edit");
    if (editId) {
      var dEd = findDocById(editId);
      if (!dEd) return;
      editingDocId = dEd.id;
      if (docFormHeading) docFormHeading.textContent = "Редактирование документа № " + dEd.docNumber;
      docNumberInput.value = String(dEd.docNumber || 1);
      docInvoiceDateInput.value = dEd.invoiceDate || toIsoDate(new Date());
      docWaybillDateInput.value = dEd.waybillDate || "";
      docStatusSelect.value = dEd.status || "Счёт выставлен";
      if (docEsfSelect) docEsfSelect.value = dEd.esfStatus || "Не выставлена";
      docBuyerNameInput.value = dEd.buyerName || "";
      docBuyerBinInput.value = dEd.buyerBin || "";
      docBuyerPhoneInput.value = dEd.buyerPhone || "";
      docBuyerAddressInput.value = dEd.buyerAddress || "";
      docCommentInput.value = dEd.comment || "";
      if (docProxyNumberInput) docProxyNumberInput.value = dEd.proxyNumber || "";
      if (docProxyDateInput) docProxyDateInput.value = dEd.proxyDate || "";
      if (docProxyIssuedInput) docProxyIssuedInput.value = dEd.proxyIssued || "";
      docItemsContainer.innerHTML = "";
      var its = dEd.items && dEd.items.length ? dEd.items : [{ name: "", unit: "шт.", qty: 1, price: 0 }];
      for (var k = 0; k < its.length; k++) createDocItemRow(its[k]);
      docCancelEditBtn.classList.remove("hidden");
      docSubmitBtn.textContent = "Обновить документ";
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    var delId = t.getAttribute("data-doc-del");
    if (delId) {
      var dDel = findDocById(delId);
      if (!dDel) return;
      if (docsTrashStore) {
        docsTrashStore.push(dDel);
      }
      docs = docs.filter(function (x) { return x.id !== delId; });
      saveDocs();
      renderDocsTable();
    }
  });

  // ==================== КОРЗИНА ДОКУМЕНТОВ + UNDO ====================
  var docsTrashStore =
    window.KASSA_TRASH && window.KASSA_TRASH.createStore
      ? window.KASSA_TRASH.createStore({
          storageKey: "ipad_kassa_docs_trash_v1",
          maxItems: 25,
          title: "🗑 Корзина удалённых документов",
          countElId: "docsTrashCount",
          openBtnId: "docsOpenTrashBtn",
          getLabel: function (d) {
            return "№ " + (d.docNumber || "—") + " · " + (d.buyerName || "Компания");
          },
          getMetaHtml: function (d) {
            return (
              "Счёт от " + escapeHtml(formatDisplayDate(d.invoiceDate)) +
              " · <strong>" + escapeHtml(formatMoney(d.totalSum)) + "</strong>" +
              " · " + escapeHtml(d.status || "")
            );
          },
          onRestore: function (restored) {
            if (!restored || !restored.id) return;
            var exists = false;
            for (var i = 0; i < docs.length; i++) {
              if (docs[i].id === restored.id) { exists = true; break; }
            }
            if (!exists) {
              docs.push(restored);
            }
            saveDocs();
            renderDocsTable();
          }
        })
      : null;

  // ==================== СИНХРОНИЗАЦИЯ С GOOGLE ТАБЛИЦЕЙ (ЛИСТ «ДОКУМЕНТЫ») ====================
  var DEFAULT_GSHEETS_URL_DOCS =
    "https://script.google.com/macros/s/AKfycbyNrvnSbqLyyq_i68fckBCd7zeJtfiAcSGoL5zcAh9AKUS9XKIFiM212iSfeuMpe0ya/exec";

  function getDocsGoogleSheetsUrl() {
    var inp = document.getElementById("googleSheetsUrlInput");
    if (inp && String(inp.value || "").trim()) {
      return String(inp.value || "").trim();
    }
    try {
      var raw = localStorage.getItem("ipad_kassa_settings_v2");
      if (raw) {
        var st = JSON.parse(raw);
        if (st && st.googleSheetsUrl) return String(st.googleSheetsUrl).trim();
      }
    } catch (e) {}
    return DEFAULT_GSHEETS_URL_DOCS;
  }

  function syncDocsToGoogleSheets(manualTrigger) {
    var url = getDocsGoogleSheetsUrl();
    if (!url) return;
    var origText = docSyncSheetBtn ? docSyncSheetBtn.textContent : "";
    if (manualTrigger && docSyncSheetBtn) {
      docSyncSheetBtn.disabled = true;
      docSyncSheetBtn.textContent = "Отправка...";
    }

    var totalSum = 0;
    var totalQty = 0;
    var sorted = docs.slice().sort(function (x, y) {
      return (Number(x.docNumber) || 0) - (Number(y.docNumber) || 0);
    });
    var rows = [];
    for (var i = 0; i < sorted.length; i++) {
      var d = sorted[i];
      totalSum += parseNum(d.totalSum);
      totalQty += parseNum(d.totalQty);
      var itemsTxt = (d.items || [])
        .map(function (it) { return it.name + " (" + it.qty + " " + (it.unit || "шт.") + " × " + it.price + " ₸)"; })
        .join("; ");
      rows.push({
        docNumber: d.docNumber,
        invoiceDate: formatDisplayDate(d.invoiceDate),
        waybillDate: d.waybillDate ? formatDisplayDate(d.waybillDate) : "",
        buyerName: d.buyerName || "",
        buyerBin: d.buyerBin || "",
        buyerPhone: d.buyerPhone || "",
        buyerAddress: d.buyerAddress || "",
        itemsText: itemsTxt,
        totalQty: parseNum(d.totalQty),
        totalSum: parseNum(d.totalSum),
        status: d.status || "",
        esfStatus: d.esfStatus || "Не выставлена",
        proxyText: formatProxyText(d),
        comment: d.comment || ""
      });
    }

    fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        type: "documents",
        documents: rows,
        summary: { totalQty: totalQty, totalSum: Math.round(totalSum * 100) / 100 }
      })
    })
      .then(function () {
        if (manualTrigger && docSyncSheetBtn) {
          docSyncSheetBtn.textContent = "Отправлено ✓";
          setTimeout(function () {
            docSyncSheetBtn.disabled = false;
            docSyncSheetBtn.textContent = origText;
          }, 1800);
        }
      })
      .catch(function () {
        if (manualTrigger && docSyncSheetBtn) {
          docSyncSheetBtn.disabled = false;
          docSyncSheetBtn.textContent = origText;
        }
      });
  }

  if (docSyncSheetBtn) {
    docSyncSheetBtn.addEventListener("click", function () {
      syncDocsToGoogleSheets(true);
    });
  }

  // ==================== ВЫГРУЗКА РЕЕСТРА ДОКУМЕНТОВ (EXCEL + ПАКЕТНЫЙ PDF) ====================
  function exportDocsToExcel() {
    if (typeof window.XLSX === "undefined") {
      alert("Библиотека Excel (SheetJS) ещё загружается. Попробуйте через пару секунд.");
      return;
    }
    var list = getFilteredDocs();
    if (!list.length) {
      alert("Нет документов для выгрузки по текущему фильтру.");
      return;
    }

    var aoa = [[
      "№",
      "Дата счёта",
      "Дата накладной",
      "Компания (Покупатель)",
      "БИН / ИИН",
      "Телефон",
      "Адрес",
      "Позиции",
      "Кол-во",
      "Сумма (₸)",
      "Статус",
      "ЭСФ",
      "Доверенность",
      "Примечание"
    ]];

    var sumQty = 0;
    var sumMoney = 0;
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      var q = parseNum(d.totalQty);
      var s = parseNum(d.totalSum);
      sumQty += q;
      sumMoney += s;
      var itemsTxt = (d.items || [])
        .map(function (it) { return it.name + " (" + it.qty + " " + (it.unit || "шт.") + " × " + it.price + " ₸)"; })
        .join("; ");
      aoa.push([
        Number(d.docNumber) || (i + 1),
        formatDisplayDate(d.invoiceDate),
        d.waybillDate ? formatDisplayDate(d.waybillDate) : "—",
        d.buyerName || "",
        String(d.buyerBin || ""),
        String(d.buyerPhone || ""),
        d.buyerAddress || "",
        itemsTxt,
        q,
        s,
        d.status || "",
        d.esfStatus || "Не выставлена",
        formatProxyText(d),
        d.comment || ""
      ]);
    }
    aoa.push(["", "ИТОГО (" + list.length + " док.)", "", "", "", "", "", "", sumQty, Math.round(sumMoney * 100) / 100, "", "", "", ""]);

    var ws = window.XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = [
      { wch: 6 }, { wch: 12 }, { wch: 14 }, { wch: 28 }, { wch: 15 }, { wch: 16 },
      { wch: 30 }, { wch: 34 }, { wch: 9 }, { wch: 14 }, { wch: 18 }, { wch: 16 }, { wch: 24 }, { wch: 22 }
    ];
    var wb = window.XLSX.utils.book_new();
    window.XLSX.utils.book_append_sheet(wb, ws, "Документы");
    var todayStr = formatDisplayDate(toIsoDate(new Date()));
    window.XLSX.writeFile(wb, "Документы_реестр_" + todayStr + ".xlsx");
  }

  function exportDocsBatchPdf() {
    if (typeof window.html2pdf !== "function") {
      alert("Модуль PDF ещё загружается. Попробуйте через пару секунд.");
      return;
    }
    var list = getFilteredDocs();
    if (!list.length) {
      alert("Нет документов для пакетной выгрузки по текущему фильтру.");
      return;
    }
    if (list.length > 25 && !confirm("В выборке " + list.length + " документов. Сформировать единый PDF?")) {
      return;
    }

    var origText = docExportBatchPdfBtn ? docExportBatchPdfBtn.textContent : "";
    if (docExportBatchPdfBtn) {
      docExportBatchPdfBtn.disabled = true;
      docExportBatchPdfBtn.textContent = "PDF (" + list.length + ")...";
    }

    var todayStr = formatDisplayDate(toIsoDate(new Date()));
    var fileName = "Счета_пакет_" + todayStr + ".pdf";

    preloadStampAndSign()
      .then(function (assets) {
        var container = document.createElement("div");
        container.style.cssText = "width:100%;background:#ffffff;";
        for (var i = 0; i < list.length; i++) {
          var pageWrap = document.createElement("div");
          if (i < list.length - 1) {
            pageWrap.style.cssText = "page-break-after:always;break-after:page;";
          }
          pageWrap.appendChild(buildInvoiceNode(list[i], assets));
          container.appendChild(pageWrap);
        }
        var opts = {
          margin: [8, 10, 8, 10],
          filename: fileName,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, scrollX: 0, scrollY: 0, backgroundColor: "#ffffff" },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
          pagebreak: { mode: ["css", "legacy"] }
        };
        return window.html2pdf().set(opts).from(container).save();
      })
      .catch(function (err) {
        alert("Не удалось сформировать пакетный PDF: " + (err && err.message ? err.message : "ошибка"));
      })
      .then(function () {
        if (docExportBatchPdfBtn) {
          docExportBatchPdfBtn.disabled = false;
          docExportBatchPdfBtn.textContent = origText;
        }
      });
  }

  if (docExportExcelBtn) {
    docExportExcelBtn.addEventListener("click", exportDocsToExcel);
  }
  if (docExportBatchPdfBtn) {
    docExportBatchPdfBtn.addEventListener("click", exportDocsBatchPdf);
  }

  // ==================== МОДАЛКА РЕКВИЗИТОВ ИП ====================
  function openSellerModal() {
    document.getElementById("docSelShortName").value = seller.shortName || "";
    document.getElementById("docSelFullName").value = seller.fullName || "";
    document.getElementById("docSelBin").value = seller.bin || "";
    document.getElementById("docSelAddress").value = seller.address || "";
    document.getElementById("docSelIik").value = seller.iik || "";
    document.getElementById("docSelBank").value = seller.bank || "";
    document.getElementById("docSelBik").value = seller.bik || "";
    document.getElementById("docSelKbe").value = seller.kbe || "";
    document.getElementById("docSelKnp").value = seller.knp || "";
    document.getElementById("docSelDirector").value = seller.director || "";
    document.getElementById("docSelAccountant").value = seller.accountant || "";
    docSellerModal.classList.remove("hidden");
  }

  function closeSellerModal() {
    if (docSellerModal) docSellerModal.classList.add("hidden");
  }

  if (openDocSellerBtn) openDocSellerBtn.addEventListener("click", openSellerModal);
  if (docSellerCloseBtn) docSellerCloseBtn.addEventListener("click", closeSellerModal);
  if (docSellerCancelBtn) docSellerCancelBtn.addEventListener("click", closeSellerModal);
  if (docSellerModal) {
    docSellerModal.addEventListener("click", function (e) {
      if (e.target === docSellerModal) closeSellerModal();
    });
  }
  if (docSellerSaveBtn) {
    docSellerSaveBtn.addEventListener("click", function () {
      seller.shortName = String(document.getElementById("docSelShortName").value || "").trim() || DEFAULT_SELLER.shortName;
      seller.fullName = String(document.getElementById("docSelFullName").value || "").trim() || DEFAULT_SELLER.fullName;
      seller.bin = String(document.getElementById("docSelBin").value || "").trim();
      seller.address = String(document.getElementById("docSelAddress").value || "").trim();
      seller.iik = String(document.getElementById("docSelIik").value || "").trim();
      seller.bank = String(document.getElementById("docSelBank").value || "").trim();
      seller.bik = String(document.getElementById("docSelBik").value || "").trim();
      seller.kbe = String(document.getElementById("docSelKbe").value || "").trim();
      seller.knp = String(document.getElementById("docSelKnp").value || "").trim();
      seller.director = String(document.getElementById("docSelDirector").value || "").trim();
      seller.accountant = String(document.getElementById("docSelAccountant").value || "").trim() || "Не предусмотрен";
      saveSeller();
      closeSellerModal();
    });
  }

  // ==================== ГЕНЕРАЦИЯ PDF: СЧЁТ НА ОПЛАТУ И НАКЛАДНАЯ З-2 ====================
  function loadAssetAsDataUrl(url) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () {
        try {
          var canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL("image/png"));
        } catch (e) {
          resolve(url);
        }
      };
      img.onerror = function () { resolve(""); };
      img.src = url;
    });
  }

  function preloadStampAndSign() {
    var p1 = cachedStampDataUrl
      ? Promise.resolve(cachedStampDataUrl)
      : loadAssetAsDataUrl("doc_stamp.png").then(function (u) { cachedStampDataUrl = u; return u; });
    var p2 = cachedSignDataUrl
      ? Promise.resolve(cachedSignDataUrl)
      : loadAssetAsDataUrl("doc_signature.png").then(function (u) { cachedSignDataUrl = u; return u; });
    return Promise.all([p1, p2]).then(function (res) {
      return { stamp: res[0], sign: res[1] };
    });
  }

  function safeFilenamePart(str) {
    return String(str || "")
      .replace(/товарищество\s+с\s+ограниченной\s+ответственностью/gi, "ТОО")
      .replace(/индивидуальный\s+предприниматель/gi, "ИП")
      .replace(/[«»"'\\/:*?<>|]+/g, "")
      .replace(/\s+/g, "_")
      .slice(0, 64)
      .replace(/^_+|_+$/g, "");
  }

  function buildDocPdfFileName(prefix, doc) {
    var firmPart = safeFilenamePart(doc && doc.buyerName ? doc.buyerName : "");
    var numPart = doc && doc.docNumber !== undefined && doc.docNumber !== null ? String(doc.docNumber) : "";
    return prefix + "_№" + numPart + (firmPart ? "_" + firmPart : "") + ".pdf";
  }

  function saveOrSharePdfBlob(blob, fileName, shareTitle) {
    var pdfFile = null;
    try {
      pdfFile = new File([blob], fileName, { type: "application/pdf" });
    } catch (e) {
      pdfFile = null;
    }

    var canShare = !!(
      pdfFile &&
      navigator.share &&
      navigator.canShare &&
      navigator.canShare({ files: [pdfFile] })
    );

    if (canShare) {
      return navigator
        .share({ files: [pdfFile], title: shareTitle || fileName, text: shareTitle || fileName })
        .catch(function (err) {
          if (err && err.name === "AbortError") return;
          triggerBlobDownload(blob, fileName);
        });
    }
    triggerBlobDownload(blob, fileName);
    return Promise.resolve();
  }

  function triggerBlobDownload(blob, fileName) {
    var URLApi = window.URL || window.webkitURL;
    var url = URLApi.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      try { URLApi.revokeObjectURL(url); } catch (e) {}
    }, 1500);
  }

  function buildInvoiceNode(doc, assets) {
    var items = doc.items || [];
    var totalSum = 0;
    var rowsHtml = "";
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var s = Math.round(parseNum(it.qty) * parseNum(it.price) * 100) / 100;
      totalSum += s;
      rowsHtml +=
        '<tr style="page-break-inside:avoid;break-inside:avoid;">' +
          '<td style="border:1px solid #000;padding:4px 6px;text-align:center;">' + (i + 1) + "</td>" +
          '<td style="border:1px solid #000;padding:4px 6px;text-align:center;">' + escapeHtml(it.code || "") + "</td>" +
          '<td style="border:1px solid #000;padding:4px 6px;">' + escapeHtml(it.name || "") + "</td>" +
          '<td style="border:1px solid #000;padding:4px 6px;text-align:right;white-space:nowrap;">' + format1cDec(it.qty, 3) + "</td>" +
          '<td style="border:1px solid #000;padding:4px 6px;text-align:center;white-space:nowrap;">' + escapeHtml(it.unit || "шт.") + "</td>" +
          '<td style="border:1px solid #000;padding:4px 6px;text-align:right;white-space:nowrap;">' + format1cDec(it.price, 2) + "</td>" +
          '<td style="border:1px solid #000;padding:4px 6px;text-align:right;white-space:nowrap;">' + format1cDec(s, 2) + "</td>" +
        "</tr>";
    }

    var supplierLine =
      "БИН / ИИН " + escapeHtml(seller.bin) + ", " +
      escapeHtml(seller.shortName) +
      (seller.address ? ", " + escapeHtml(seller.address) : "");

    var buyerParts = [];
    if (doc.buyerBin) buyerParts.push("БИН/ИИН " + escapeHtml(doc.buyerBin));
    if (doc.buyerName) buyerParts.push(escapeHtml(doc.buyerName));
    if (doc.buyerAddress) buyerParts.push(escapeHtml(doc.buyerAddress));
    var buyerLine = buyerParts.join(", ");

    var stampHtml = assets && assets.stamp
      ? '<img src="' + assets.stamp + '" style="position:absolute;left:225px;top:-22px;width:155px;height:146px;pointer-events:none;z-index:2;" alt="">'
      : "";
    var signHtml = assets && assets.sign
      ? '<img src="' + assets.sign + '" style="position:absolute;left:190px;top:-20px;width:82px;height:88px;pointer-events:none;z-index:3;" alt="">'
      : "";

    var root = document.createElement("div");
    root.style.cssText =
      "width:100%;box-sizing:border-box;padding:12px 18px 40px 18px;background:#ffffff;color:#000000;" +
      "font-family:Arial,'Helvetica Neue',Helvetica,sans-serif;font-size:11px;line-height:1.35;";

    root.innerHTML =
      '<div style="width:72%;margin-left:auto;text-align:center;font-size:9.5px;line-height:1.3;margin-bottom:18px;">' +
        "Внимание! Оплата данного счета означает согласие с условиями поставки товара. Уведомление об оплате обязательно, в противном случае не гарантируется наличие товара на складе. Товар отпускается по факту прихода денег на р/с Поставщика, самовывозом, при наличии доверенности и документов удостоверяющих личность." +
      "</div>" +

      '<table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:10.5px;">' +
        "<tr>" +
          '<td style="border:1px solid #000;padding:4px 7px;width:54%;vertical-align:top;">' +
            "<strong>Бенефициар:</strong><br><strong>" + escapeHtml(seller.shortName) + "</strong>" +
          "</td>" +
          '<td style="border:1px solid #000;padding:4px 7px;width:27%;text-align:center;vertical-align:top;">' +
            "<strong>ИИК</strong><br><strong>" + escapeHtml(seller.iik) + "</strong>" +
          "</td>" +
          '<td style="border:1px solid #000;padding:4px 7px;width:19%;text-align:center;vertical-align:top;">' +
            "<strong>КБЕ</strong><br><strong>" + escapeHtml(seller.kbe) + "</strong>" +
          "</td>" +
        "</tr>" +
        "<tr>" +
          '<td style="border:1px solid #000;padding:4px 7px;vertical-align:top;">' +
            "Банк бенефициара:<br>" + escapeHtml(seller.bank) +
          "</td>" +
          '<td style="border:1px solid #000;padding:4px 7px;text-align:center;vertical-align:top;">' +
            "<strong>БИК</strong><br><strong>" + escapeHtml(seller.bik) + "</strong>" +
          "</td>" +
          '<td style="border:1px solid #000;padding:4px 7px;text-align:center;vertical-align:top;">' +
            "<strong>Код назначения платежа</strong><br><strong>" + escapeHtml(seller.knp) + "</strong>" +
          "</td>" +
        "</tr>" +
      "</table>" +

      '<div style="font-size:16px;font-weight:700;padding-bottom:6px;border-bottom:2px solid #000;margin-bottom:12px;">' +
        "Счет на оплату № " + escapeHtml(doc.docNumber) + ", от " + escapeHtml(formatDisplayDate(doc.invoiceDate)) + " г." +
      "</div>" +

      '<table style="width:100%;border-collapse:collapse;margin-bottom:16px;font-size:11px;">' +
        "<tr>" +
          '<td style="width:92px;padding:4px 0;vertical-align:top;">Поставщик:</td>' +
          '<td style="padding:4px 0;font-weight:700;">' + supplierLine + "</td>" +
        "</tr>" +
        "<tr>" +
          '<td style="width:92px;padding:6px 0 4px 0;vertical-align:top;">Покупатель:</td>' +
          '<td style="padding:6px 0 4px 0;font-weight:700;">' + buyerLine + "</td>" +
        "</tr>" +
      "</table>" +

      '<table style="width:100%;border-collapse:collapse;border:2px solid #000;font-size:10.5px;margin-bottom:8px;">' +
        "<thead>" +
          "<tr>" +
            '<th style="border:1px solid #000;padding:4px 6px;width:34px;text-align:center;">№</th>' +
            '<th style="border:1px solid #000;padding:4px 6px;width:72px;text-align:center;">Коды</th>' +
            '<th style="border:1px solid #000;padding:4px 6px;text-align:center;">Наименование</th>' +
            '<th style="border:1px solid #000;padding:4px 6px;width:68px;text-align:center;">Кол-во</th>' +
            '<th style="border:1px solid #000;padding:4px 6px;width:44px;text-align:center;">Ед.</th>' +
            '<th style="border:1px solid #000;padding:4px 6px;width:82px;text-align:center;">Цена</th>' +
            '<th style="border:1px solid #000;padding:4px 6px;width:92px;text-align:center;">Сумма</th>' +
          "</tr>" +
        "</thead>" +
        "<tbody>" + rowsHtml + "</tbody>" +
      "</table>" +

      '<table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:10px;">' +
        "<tr>" +
          '<td style="text-align:right;padding:2px 10px;font-weight:700;">Итого:</td>' +
          '<td style="width:96px;text-align:right;padding:2px 4px;font-weight:700;white-space:nowrap;">' + format1cDec(totalSum, 2) + "</td>" +
        "</tr>" +
        "<tr>" +
          '<td style="text-align:right;padding:2px 10px;font-weight:700;">Без налога (НДС)</td>' +
          '<td style="width:96px;text-align:right;padding:2px 4px;font-weight:700;">-</td>' +
        "</tr>" +
      "</table>" +

      '<div style="font-size:10.5px;margin-bottom:4px;">' +
        "Всего наименований " + items.length + ", на сумму " + format1cDec(totalSum, 2) + " KZT" +
      "</div>" +
      '<div style="font-size:11px;font-weight:700;padding-bottom:8px;border-bottom:2px solid #000;margin-bottom:24px;">' +
        "(" + escapeHtml(amountToWordsKzt(totalSum)) + ")" +
      "</div>" +

      '<div style="position:relative;min-height:135px;padding-top:16px;font-size:11px;">' +
        stampHtml +
        signHtml +
        '<div style="position:relative;z-index:1;display:flex;align-items:flex-end;gap:14px;">' +
          '<span style="font-weight:700;min-width:95px;">Исполнитель</span>' +
          '<span style="display:inline-block;width:240px;border-bottom:1px solid #000;">&nbsp;</span>' +
          "<span>/" + escapeHtml(seller.director) + "/</span>" +
        "</div>" +
      "</div>";

    return root;
  }

  function buildWaybillNode(doc) {
    var items = doc.items || [];
    var totalQty = 0;
    var totalSum = 0;
    var rowsHtml = "";
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      var q = parseNum(it.qty);
      var p = parseNum(it.price);
      var s = Math.round(q * p * 100) / 100;
      totalQty += q;
      totalSum += s;
      rowsHtml +=
        '<tr style="page-break-inside:avoid;break-inside:avoid;">' +
          '<td style="border:1px solid #000;padding:4px 5px;text-align:center;">' + (i + 1) + "</td>" +
          '<td style="border:1px solid #000;padding:4px 6px;">' + escapeHtml(it.name || "") + "</td>" +
          '<td style="border:1px solid #000;padding:4px 5px;text-align:center;">' + escapeHtml(it.code || "-") + "</td>" +
          '<td style="border:1px solid #000;padding:4px 5px;text-align:center;">' + escapeHtml(it.unit || "Шт.") + "</td>" +
          '<td style="border:1px solid #000;padding:4px 5px;text-align:right;white-space:nowrap;">' + format1cDec(q, 2) + "</td>" +
          '<td style="border:1px solid #000;padding:4px 5px;text-align:right;white-space:nowrap;">' + format1cDec(q, 2) + "</td>" +
          '<td style="border:1px solid #000;padding:4px 5px;text-align:right;white-space:nowrap;">' + format1cDec(p, 2) + "</td>" +
          '<td style="border:1px solid #000;padding:4px 5px;text-align:right;white-space:nowrap;">' + format1cDec(s, 2) + "</td>" +
          '<td style="border:1px solid #000;padding:4px 5px;text-align:center;">-</td>' +
        "</tr>";
    }

    var root = document.createElement("div");
    root.style.cssText =
      "width:100%;box-sizing:border-box;padding:10px 14px 18px 14px;background:#ffffff;color:#000000;" +
      "font-family:Arial,'Helvetica Neue',Helvetica,sans-serif;font-size:10px;line-height:1.3;";

    root.innerHTML =
      '<div style="text-align:right;font-size:9px;font-style:italic;margin-bottom:4px;">' +
        "Приложение 26<br>к приказу Министра финансов<br>Республики Казахстан<br>от 20 декабря 2012 года № 562" +
      "</div>" +
      '<div style="text-align:right;font-size:9.5px;margin-bottom:8px;">Форма З-2</div>' +

      '<table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:10px;">' +
        "<tr>" +
          '<td style="width:27%;">Организация (индивидуальный предприниматель)</td>' +
          '<td style="width:49%;border-bottom:1px solid #000;text-align:center;font-weight:700;padding:2px 4px;">' + escapeHtml(seller.fullName) + "</td>" +
          '<td style="width:9%;text-align:right;padding-right:6px;">ИИН/БИН</td>' +
          '<td style="width:15%;border:1px solid #000;text-align:center;font-weight:700;padding:3px 4px;">' + escapeHtml(seller.bin) + "</td>" +
        "</tr>" +
      "</table>" +

      '<div style="display:flex;justify-content:flex-end;margin-bottom:10px;">' +
        '<table style="border-collapse:collapse;font-size:10px;">' +
          "<tr>" +
            '<td style="border:1px solid #000;padding:2px 10px;text-align:center;">Номер</td>' +
            '<td style="border:1px solid #000;padding:2px 12px;text-align:center;">Дата</td>' +
          "</tr>" +
          "<tr>" +
            '<td style="border:1px solid #000;padding:3px 10px;text-align:center;font-weight:700;">' + escapeHtml(padDocNumber(doc.docNumber, 11)) + "</td>" +
            '<td style="border:1px solid #000;padding:3px 12px;text-align:center;font-weight:700;">' + escapeHtml(formatDisplayDate(doc.waybillDate || doc.invoiceDate)) + "</td>" +
          "</tr>" +
        "</table>" +
      "</div>" +

      '<div style="text-align:center;font-size:12.5px;font-weight:700;margin-bottom:10px;">' +
        "НАКЛАДНАЯ НА ОТПУСК ЗАПАСОВ НА СТОРОНУ" +
      "</div>" +

      '<table style="width:100%;border-collapse:collapse;margin-bottom:12px;font-size:9.5px;">' +
        "<tr>" +
          '<th style="border:1px solid #000;padding:4px;font-weight:400;width:23%;">Организация (индивидуальный предприниматель) - отправитель</th>' +
          '<th style="border:1px solid #000;padding:4px;font-weight:400;width:21%;">Организация (индивидуальный предприниматель) - получатель</th>' +
          '<th style="border:1px solid #000;padding:4px;font-weight:400;width:20%;">Ответственный за поставку (Ф.И.О.)</th>' +
          '<th style="border:1px solid #000;padding:4px;font-weight:400;width:16%;">Транспортная организация</th>' +
          '<th style="border:1px solid #000;padding:4px;font-weight:400;width:20%;">Товарно-транспортная накладная (номер, дата)</th>' +
        "</tr>" +
        "<tr>" +
          '<td style="border:1px solid #000;padding:8px 5px;text-align:center;">' + escapeHtml(seller.fullName) + "</td>" +
          '<td style="border:1px solid #000;padding:8px 5px;text-align:center;"><strong>' + escapeHtml(doc.buyerName || "") + "</strong>" + (doc.buyerBin ? '<div style="font-size:8.5px;margin-top:2px;">БИН/ИИН: ' + escapeHtml(doc.buyerBin) + "</div>" : "") + "</td>" +
          '<td style="border:1px solid #000;padding:8px 5px;text-align:center;">' + escapeHtml(seller.director) + "</td>" +
          '<td style="border:1px solid #000;padding:8px 5px;text-align:center;"></td>' +
          '<td style="border:1px solid #000;padding:8px 5px;text-align:center;"></td>' +
        "</tr>" +
      "</table>" +

      '<table style="width:100%;border-collapse:collapse;margin-bottom:12px;font-size:9.5px;">' +
        "<thead>" +
          "<tr>" +
            '<th rowspan="2" style="border:1px solid #000;padding:4px;font-weight:400;width:44px;">Номер по порядку</th>' +
            '<th rowspan="2" style="border:1px solid #000;padding:4px;font-weight:400;">Наименование, характеристика</th>' +
            '<th rowspan="2" style="border:1px solid #000;padding:4px;font-weight:400;width:76px;">Номенклатурный номер</th>' +
            '<th rowspan="2" style="border:1px solid #000;padding:4px;font-weight:400;width:58px;">Единица измерения</th>' +
            '<th colspan="2" style="border:1px solid #000;padding:3px;font-weight:400;">Количество</th>' +
            '<th rowspan="2" style="border:1px solid #000;padding:4px;font-weight:400;width:96px;">Цена за единицу, в KZT</th>' +
            '<th rowspan="2" style="border:1px solid #000;padding:4px;font-weight:400;width:102px;">Сумма без НДС, в KZT</th>' +
            '<th rowspan="2" style="border:1px solid #000;padding:4px;font-weight:400;width:88px;">Сумма НДС, в KZT</th>' +
          "</tr>" +
          "<tr>" +
            '<th style="border:1px solid #000;padding:3px;font-weight:400;width:76px;">подлежит отпуску</th>' +
            '<th style="border:1px solid #000;padding:3px;font-weight:400;width:68px;">отпущено</th>' +
          "</tr>" +
          '<tr style="text-align:center;">' +
            '<td style="border:1px solid #000;padding:2px;">1</td>' +
            '<td style="border:1px solid #000;padding:2px;">2</td>' +
            '<td style="border:1px solid #000;padding:2px;">3</td>' +
            '<td style="border:1px solid #000;padding:2px;">4</td>' +
            '<td style="border:1px solid #000;padding:2px;">5</td>' +
            '<td style="border:1px solid #000;padding:2px;">6</td>' +
            '<td style="border:1px solid #000;padding:2px;">7</td>' +
            '<td style="border:1px solid #000;padding:2px;">8</td>' +
            '<td style="border:1px solid #000;padding:2px;">9</td>' +
          "</tr>" +
        "</thead>" +
        "<tbody>" + rowsHtml + "</tbody>" +
        "<tfoot>" +
          "<tr>" +
            '<td colspan="4" style="padding:4px 6px;text-align:right;font-weight:700;">Итого</td>' +
            '<td style="border:1px solid #000;padding:4px 5px;text-align:right;font-weight:700;white-space:nowrap;">' + format1cDec(totalQty, 2) + "</td>" +
            '<td style="border:1px solid #000;padding:4px 5px;text-align:right;font-weight:700;white-space:nowrap;">' + format1cDec(totalQty, 2) + "</td>" +
            '<td style="border:1px solid #000;padding:4px 5px;text-align:center;">x</td>' +
            '<td style="border:1px solid #000;padding:4px 5px;text-align:right;font-weight:700;white-space:nowrap;">' + format1cDec(totalSum, 2) + "</td>" +
            '<td style="border:1px solid #000;padding:4px 5px;text-align:center;font-weight:700;">Без НДС</td>' +
          "</tr>" +
        "</tfoot>" +
      "</table>" +

      '<div style="display:flex;align-items:baseline;gap:8px;margin-bottom:14px;font-size:10px;flex-wrap:wrap;">' +
        "<span>Всего отпущено количество запасов (прописью)</span>" +
        '<span style="flex:0.6;min-width:120px;border-bottom:1px solid #000;text-align:center;font-style:italic;font-weight:700;">' + escapeHtml(numberToWordsRu(totalQty)) + "</span>" +
        "<span>на сумму (прописью), в KZT</span>" +
        '<span style="flex:1.4;min-width:240px;border-bottom:1px solid #000;text-align:center;font-style:italic;font-weight:700;">' + escapeHtml(amountToWordsKzt(totalSum)) + "</span>" +
      "</div>" +

      '<table style="width:100%;border-collapse:collapse;font-size:9.5px;">' +
        "<tr>" +
          '<td style="width:52%;vertical-align:top;padding-right:16px;">' +
            '<div style="display:flex;align-items:flex-end;gap:6px;margin-bottom:14px;">' +
              '<span style="min-width:96px;">Отпуск разрешил</span>' +
              '<span style="flex:1;text-align:center;"><div style="border-bottom:1px solid #000;">Руководитель</div><div style="font-size:8px;font-style:italic;">должность</div></span>' +
              "<span>/</span>" +
              '<span style="flex:0.8;text-align:center;"><div style="border-bottom:1px solid #000;">&nbsp;</div><div style="font-size:8px;font-style:italic;">подпись</div></span>' +
              "<span>/</span>" +
              '<span style="flex:1.2;text-align:center;"><div style="border-bottom:1px solid #000;">' + escapeHtml(seller.director) + '</div><div style="font-size:8px;font-style:italic;">расшифровка подписи</div></span>' +
            "</div>" +
            '<div style="display:flex;align-items:flex-end;gap:6px;margin-bottom:10px;">' +
              '<span style="min-width:96px;">Главный бухгалтер</span>' +
              '<span style="flex:0.9;text-align:center;"><div style="border-bottom:1px solid #000;">&nbsp;</div><div style="font-size:8px;font-style:italic;">подпись</div></span>' +
              "<span>/</span>" +
              '<span style="flex:1.3;text-align:center;"><div style="border-bottom:1px solid #000;">' + escapeHtml(seller.accountant || "Не предусмотрен") + '</div><div style="font-size:8px;font-style:italic;">расшифровка подписи</div></span>' +
            "</div>" +
            '<div style="font-weight:700;margin:8px 0 10px 0;">М.П.</div>' +
            '<div style="display:flex;align-items:flex-end;gap:6px;">' +
              '<span style="min-width:96px;">Отпустил</span>' +
              '<span style="flex:0.9;text-align:center;"><div style="border-bottom:1px solid #000;">&nbsp;</div><div style="font-size:8px;font-style:italic;">подпись</div></span>' +
              "<span>/</span>" +
              '<span style="flex:1.3;text-align:center;"><div style="border-bottom:1px solid #000;">' + escapeHtml(seller.director) + '</div><div style="font-size:8px;font-style:italic;">расшифровка подписи</div></span>' +
            "</div>" +
          "</td>" +
          '<td style="width:48%;vertical-align:top;padding-left:16px;">' +
            '<div style="display:flex;align-items:flex-end;gap:6px;margin-bottom:14px;">' +
              '<span style="white-space:nowrap;">По доверенности</span>' +
              '<span style="flex:1;border-bottom:1px solid #000;padding:0 4px;">' +
                (doc.proxyNumber || doc.proxyDate
                  ? escapeHtml((doc.proxyNumber ? "№ " + doc.proxyNumber : "") + (doc.proxyDate ? (doc.proxyNumber ? " от " : "от ") + formatDisplayDate(doc.proxyDate) : ""))
                  : "&nbsp;") +
              "</span>" +
            "</div>" +
            '<div style="display:flex;align-items:flex-end;gap:6px;margin-bottom:46px;">' +
              '<span style="white-space:nowrap;">выданной</span>' +
              '<span style="flex:1;border-bottom:1px solid #000;padding:0 4px;">' +
                (doc.proxyIssued ? escapeHtml(doc.proxyIssued) : "&nbsp;") +
              "</span>" +
            "</div>" +
            '<div style="display:flex;align-items:flex-end;gap:6px;">' +
              '<span style="white-space:nowrap;">Запасы получил</span>' +
              '<span style="flex:0.9;text-align:center;"><div style="border-bottom:1px solid #000;">&nbsp;</div><div style="font-size:8px;font-style:italic;">подпись</div></span>' +
              "<span>/</span>" +
              '<span style="flex:1.2;text-align:center;"><div style="border-bottom:1px solid #000;">&nbsp;</div><div style="font-size:8px;font-style:italic;">расшифровка подписи</div></span>' +
            "</div>" +
          "</td>" +
        "</tr>" +
      "</table>";

    return root;
  }

  function generateInvoicePdf(doc, triggerBtn) {
    if (typeof window.html2pdf !== "function") {
      alert("Модуль PDF ещё загружается. Повторите через пару секунд.");
      return;
    }
    var origText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = "PDF..."; }

    var fileName = buildDocPdfFileName("Счет", doc);
    var shareLabel = "Счёт на оплату № " + doc.docNumber + (doc.buyerName ? " — " + doc.buyerName : "");
    preloadStampAndSign()
      .then(function (assets) {
        var el = buildInvoiceNode(doc, assets);
        var opt = {
          margin: [10, 10, 10, 10],
          filename: fileName,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", logging: false, scrollX: 0, scrollY: 0 },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
          pagebreak: { mode: ["avoid-all", "css", "legacy"] }
        };
        return window.html2pdf().set(opt).from(el).outputPdf("blob");
      })
      .then(function (blob) {
        if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = origText; }
        return saveOrSharePdfBlob(blob, fileName, shareLabel);
      })
      .catch(function () {
        if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = origText; }
        alert("Не удалось сформировать Счёт PDF.");
      });
  }

  function generateWaybillPdf(doc, triggerBtn) {
    if (typeof window.html2pdf !== "function") {
      alert("Модуль PDF ещё загружается. Повторите через пару секунд.");
      return;
    }
    // Если дата накладной ещё не была проставлена — автоматически ставим сегодняшнюю дату в реестре и запускаем отсчёт 15 дней для ЭСФ
    if (!doc.waybillDate) {
      doc.waybillDate = toIsoDate(new Date());
      saveDocs();
      renderDocsTable();
    }

    var origText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = "PDF..."; }

    var fileName = buildDocPdfFileName("Накладная_З2", doc);
    var shareLabel = "Накладная З-2 № " + doc.docNumber + (doc.buyerName ? " — " + doc.buyerName : "");
    var el = buildWaybillNode(doc);
    var opt = {
      margin: [8, 8, 8, 8],
      filename: fileName,
      image: { type: "jpeg", quality: 0.96 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", logging: false, scrollX: 0, scrollY: 0 },
      jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
      pagebreak: { mode: ["avoid-all", "css", "legacy"] }
    };

    window.html2pdf()
      .set(opt)
      .from(el)
      .outputPdf("blob")
      .then(function (blob) {
        if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = origText; }
        return saveOrSharePdfBlob(blob, fileName, shareLabel);
      })
      .catch(function () {
        if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = origText; }
        alert("Не удалось сформировать Накладную PDF.");
      });
  }

  function generateAllDocsForCompany(doc, triggerBtn) {
    if (typeof window.html2pdf !== "function") {
      alert("Модуль PDF ещё загружается. Повторите через пару секунд.");
      return;
    }
    if (!doc.waybillDate) {
      doc.waybillDate = toIsoDate(new Date());
      saveDocs();
      renderDocsTable();
    }

    var origText = triggerBtn ? triggerBtn.textContent : "";
    if (triggerBtn) { triggerBtn.disabled = true; triggerBtn.textContent = "PDF..."; }

    var invName = buildDocPdfFileName("Счет", doc);
    var wbName = buildDocPdfFileName("Накладная_З2", doc);
    var invBlobSaved = null;

    preloadStampAndSign()
      .then(function (assets) {
        var invEl = buildInvoiceNode(doc, assets);
        var invOpt = {
          margin: [10, 10, 10, 10],
          filename: invName,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", logging: false, scrollX: 0, scrollY: 0 },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
          pagebreak: { mode: ["avoid-all", "css", "legacy"] }
        };
        return window.html2pdf().set(invOpt).from(invEl).outputPdf("blob");
      })
      .then(function (invBlob) {
        invBlobSaved = invBlob;
        var wbEl = buildWaybillNode(doc);
        var wbOpt = {
          margin: [8, 8, 8, 8],
          filename: wbName,
          image: { type: "jpeg", quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: "#ffffff", logging: false, scrollX: 0, scrollY: 0 },
          jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
          pagebreak: { mode: ["avoid-all", "css", "legacy"] }
        };
        return window.html2pdf().set(wbOpt).from(wbEl).outputPdf("blob");
      })
      .then(function (wbBlob) {
        if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = origText; }
        var shared = false;
        try {
          if (typeof File === "function" && navigator.share) {
            var f1 = new File([invBlobSaved], invName, { type: "application/pdf" });
            var f2 = new File([wbBlob], wbName, { type: "application/pdf" });
            if (!navigator.canShare || navigator.canShare({ files: [f1, f2] })) {
              shared = true;
              return navigator.share({
                files: [f1, f2],
                title: "Документы № " + doc.docNumber + " (" + doc.buyerName + ")"
              }).catch(function (err) {
                if (err && err.name === "AbortError") return;
                saveOrSharePdfBlob(invBlobSaved, invName, "Счёт № " + doc.docNumber);
                setTimeout(function () {
                  saveOrSharePdfBlob(wbBlob, wbName, "Накладная З-2 № " + doc.docNumber);
                }, 450);
              });
            }
          }
        } catch (e) {}

        if (!shared) {
          var url1 = URL.createObjectURL(invBlobSaved);
          var a1 = document.createElement("a");
          a1.href = url1;
          a1.download = invName;
          document.body.appendChild(a1);
          a1.click();
          setTimeout(function () {
            try { document.body.removeChild(a1); } catch (e) {}
            try { URL.revokeObjectURL(url1); } catch (e) {}
          }, 1500);

          setTimeout(function () {
            var url2 = URL.createObjectURL(wbBlob);
            var a2 = document.createElement("a");
            a2.href = url2;
            a2.download = wbName;
            document.body.appendChild(a2);
            a2.click();
            setTimeout(function () {
              try { document.body.removeChild(a2); } catch (e) {}
              try { URL.revokeObjectURL(url2); } catch (e) {}
            }, 1500);
          }, 450);
        }
      })
      .catch(function () {
        if (triggerBtn) { triggerBtn.disabled = false; triggerBtn.textContent = origText; }
        alert("Не удалось сформировать пакет документов PDF.");
      });
  }

  // ==================== ИИ-РАСПОЗНАВАНИЕ РЕКВИЗИТОВ СО СКРИНШОТА (ФАЙЛ + CTRL+V) ====================
  function setDocOcrStatus(kind, text) {
    if (!docOcrStatus) return;
    docOcrStatus.className = "doc-ocr-status" + (kind === "ok" ? " is-ok" : kind === "err" ? " is-err" : "");
    docOcrStatus.textContent = text;
  }

  function compressScreenshotToBase64(file) {
    return new Promise(function (resolve, reject) {
      function draw(src, ow, oh) {
        var limit = 1400;
        var w = ow;
        var h = oh;
        if (w > limit || h > limit) {
          if (w >= h) { h = Math.round((h * limit) / w); w = limit; }
          else { w = Math.round((w * limit) / h); h = limit; }
        }
        var canvas = document.createElement("canvas");
        canvas.width = Math.max(1, w);
        canvas.height = Math.max(1, h);
        var ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
        var dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        return dataUrl.split(",")[1] || "";
      }

      if (typeof window.createImageBitmap === "function") {
        window.createImageBitmap(file)
          .then(function (bmp) {
            try {
              var b64 = draw(bmp, bmp.width, bmp.height);
              if (bmp.close) bmp.close();
              resolve(b64);
            } catch (err) {
              if (bmp.close) bmp.close();
              reject(err);
            }
          })
          .catch(function () {
            viaUrl();
          });
        return;
      }
      viaUrl();

      function viaUrl() {
        var URLApi = window.URL || window.webkitURL;
        var objUrl = URLApi.createObjectURL(file);
        var img = new Image();
        img.onerror = function () {
          try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
          reject(new Error("img-load-error"));
        };
        img.onload = function () {
          try {
            var b64 = draw(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
            try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
            resolve(b64);
          } catch (err) {
            try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
            reject(err);
          }
        };
        img.src = objUrl;
      }
    });
  }

  function recognizeRequisitesFromFile(file) {
    if (!file) return;
    setDocOcrStatus("", "✨ Распознаю реквизиты со скриншота...");

    var cfg = loadCloudConfig();
    var getToken =
      window.KASSA_AUTH && window.KASSA_AUTH.ensureValidToken
        ? window.KASSA_AUTH.ensureValidToken()
        : Promise.resolve(cfg.key);

    compressScreenshotToBase64(file)
      .then(function (b64) {
        return getToken.then(function (authToken) {
          var fnUrl = cfg.url.replace(/\/+$/, "") + "/functions/v1/lookup-product";
          return fetch(fnUrl, {
            method: "POST",
            headers: {
              apikey: cfg.key,
              Authorization: "Bearer " + authToken,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              mode: "requisites",
              imageBase64: b64,
              imageMime: "image/jpeg"
            })
          });
        });
      })
      .then(function (res) {
        if (!res || !res.ok) throw new Error("HTTP " + (res ? res.status : "err"));
        return res.json();
      })
      .then(function (data) {
        var req = data && data.requisites;
        if (!req || (!req.buyerName && !req.buyerBin && !req.buyerAddress && !req.buyerPhone)) {
          setDocOcrStatus("err", "Не удалось найти реквизиты на скриншоте — попробуйте более чёткий скрин.");
          return;
        }
        if (req.buyerName && docBuyerNameInput) docBuyerNameInput.value = req.buyerName;
        if (req.buyerBin && docBuyerBinInput) docBuyerBinInput.value = req.buyerBin;
        if (req.buyerAddress && docBuyerAddressInput) docBuyerAddressInput.value = req.buyerAddress;
        if (req.buyerPhone && docBuyerPhoneInput) docBuyerPhoneInput.value = req.buyerPhone;
        setDocOcrStatus("ok", "✓ Реквизиты распознаны — проверьте БИН и адрес");
      })
      .catch(function (err) {
        setDocOcrStatus("err", "Ошибка распознавания (" + (err && err.message ? err.message : "сеть") + ")");
      });
  }

  if (docOcrFileInput) {
    docOcrFileInput.addEventListener("click", function () {
      docOcrFileInput.value = "";
    });
    docOcrFileInput.addEventListener("change", function () {
      var f = docOcrFileInput.files && docOcrFileInput.files[0];
      if (f) recognizeRequisitesFromFile(f);
    });
  }

  // Поддержка быстрой вставки скриншота реквизитов через Ctrl+V на вкладке «Документы»
  document.addEventListener("paste", function (e) {
    var docTab = document.getElementById("tab-documents");
    if (!docTab || !docTab.classList.contains("active")) return;
    var items = e.clipboardData && e.clipboardData.items ? e.clipboardData.items : null;
    if (!items) return;
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf("image/") === 0) {
        var blob = items[i].getAsFile();
        if (blob) {
          e.preventDefault();
          recognizeRequisitesFromFile(blob);
          break;
        }
      }
    }
  });

  if (refreshPageBtn) {
    refreshPageBtn.addEventListener("click", function () {
      syncDocsFromCloud();
    });
  }

  // ==================== МОСТ ДАННЫХ ДЛЯ ИИ-ПОМОЩНИКА (KASSA_BRIDGE) ====================
  window.KASSA_BRIDGE = window.KASSA_BRIDGE || {};
  window.KASSA_BRIDGE.documents = {
    getContext: function () {
      var pendingSum = 0;
      var paidSum = 0;
      var allSum = 0;
      var esfPendingCount = 0;
      var withoutWaybillCount = 0;
      var list = [];

      for (var i = 0; i < docs.length; i++) {
        var d = docs[i];
        var s = parseNum(d.totalSum);
        allSum += s;
        if (d.status === "Оплачен" || d.status === "Документы выданы") {
          paidSum += s;
        } else {
          pendingSum += s;
        }
        var curEsf = d.esfStatus || "Не выставлена";
        if (curEsf !== "Выставлена") esfPendingCount++;
        if (!d.waybillDate) withoutWaybillCount++;

        var esfDays = null;
        if (d.waybillDate && curEsf !== "Выставлена" && typeof getDocEsfDaysLeft === "function") {
          var dl = getDocEsfDaysLeft(d);
          if (dl < 9000) esfDays = dl;
        }

        var proxyStr = typeof formatProxyText === "function" ? formatProxyText(d) : "";
        var itemsShort = (d.items || []).slice(0, 6).map(function (it) {
          return String(it.name || "").slice(0, 36) + "×" + parseNum(it.qty);
        }).join("; ");

        list.push({
          num: d.docNumber,
          invoiceDate: d.invoiceDate || "",
          waybillDate: d.waybillDate || "",
          company: d.buyerName || "",
          bin: d.buyerBin || "",
          sum: Math.round(s),
          status: d.status || "Счёт выставлен",
          esfStatus: curEsf,
          esfDaysLeft: esfDays,
          powerOfAttorney: proxyStr,
          items: itemsShort,
          comment: String(d.comment || "").slice(0, 40)
        });
      }

      return {
        totals: {
          count: docs.length,
          pendingSum: Math.round(pendingSum),
          paidSum: Math.round(paidSum),
          allSum: Math.round(allSum),
          esfPendingCount: esfPendingCount,
          withoutWaybillCount: withoutWaybillCount
        },
        documents: list
      };
    },
    checkDuplicateBin: function (binStr) {
      var digits = String(binStr || "").replace(/\D+/g, "");
      if (digits.length < 6) return [];
      var matches = [];
      for (var i = 0; i < docs.length; i++) {
        var db = String(docs[i].buyerBin || "").replace(/\D+/g, "");
        if (db && db === digits) {
          matches.push({
            id: docs[i].id,
            docNumber: docs[i].docNumber,
            buyerName: docs[i].buyerName || "",
            invoiceDate: docs[i].invoiceDate || "",
            totalSum: parseNum(docs[i].totalSum),
            status: docs[i].status || ""
          });
        }
      }
      return matches;
    },
    updateDocument: function (match, patch) {
      if (!match || !patch) return null;
      var target = null;
      var numTarget = Number(match.docNumber || match.num || 0);
      var binTarget = String(match.buyerBin || match.bin || "").replace(/\D+/g, "");
      var nameTarget = String(match.buyerName || match.company || "").trim().toLowerCase();

      if (numTarget > 0) {
        for (var i = 0; i < docs.length; i++) {
          if (Number(docs[i].docNumber) === numTarget) {
            target = docs[i];
            break;
          }
        }
      }
      if (!target && binTarget.length >= 6) {
        for (var j = docs.length - 1; j >= 0; j--) {
          if (String(docs[j].buyerBin || "").replace(/\D+/g, "") === binTarget) {
            target = docs[j];
            break;
          }
        }
      }
      if (!target && nameTarget) {
        for (var k = docs.length - 1; k >= 0; k--) {
          var dn = String(docs[k].buyerName || "").toLowerCase();
          if (dn && (dn === nameTarget || dn.indexOf(nameTarget) !== -1 || nameTarget.indexOf(dn) !== -1)) {
            target = docs[k];
            break;
          }
        }
      }
      if (!target) return null;

      if (patch.proxyNumber !== undefined && String(patch.proxyNumber).trim() !== "") {
        target.proxyNumber = String(patch.proxyNumber).trim();
      }
      if (patch.proxyDate !== undefined && String(patch.proxyDate).trim() !== "") {
        target.proxyDate = String(patch.proxyDate).trim();
      }
      var holderVal = patch.proxyHolder !== undefined ? patch.proxyHolder : patch.proxyIssued;
      if (holderVal !== undefined && String(holderVal).trim() !== "") {
        target.proxyIssued = String(holderVal).trim();
      }
      if (patch.waybillDate !== undefined && String(patch.waybillDate).trim() !== "") {
        target.waybillDate = String(patch.waybillDate).trim();
      }
      if (patch.status !== undefined && String(patch.status).trim() !== "") {
        target.status = String(patch.status).trim();
      }
      if (patch.esfStatus !== undefined && String(patch.esfStatus).trim() !== "") {
        target.esfStatus = String(patch.esfStatus).trim();
      }
      if (patch.comment !== undefined && String(patch.comment).trim() !== "") {
        target.comment = String(patch.comment).trim();
      }

      saveDocs();
      renderDocsTable();
      return target;
    },
    addDocumentCompanies: function (items) {
      if (!Array.isArray(items) || !items.length) return [];
      var todayIso = toIsoDate(new Date());
      var baseTs = Date.now();
      var created = [];

      for (var i = 0; i < items.length; i++) {
        var r = items[i] || {};
        var bName = String(r.buyerName || "").trim();
        if (!bName) continue;

        var rawItems = Array.isArray(r.items) && r.items.length
          ? r.items
          : [{ name: "Новогодний подарок", unit: "шт.", qty: 1, price: 0 }];

        var cleanItems = [];
        var totalSum = 0;
        for (var j = 0; j < rawItems.length; j++) {
          var it = rawItems[j] || {};
          var qty = Math.max(0.01, parseNum(it.qty) || 1);
          var price = Math.max(0, parseNum(it.price) || 0);
          var sum = Math.round(qty * price * 100) / 100;
          totalSum += sum;
          cleanItems.push({
            code: String(it.code || "").trim(),
            name: String(it.name || "Новогодний подарок").trim(),
            unit: String(it.unit || "шт.").trim(),
            qty: qty,
            price: price,
            sum: sum
          });
        }

        var docObj = {
          id: "doc_" + (baseTs + i) + "_" + Math.floor(Math.random() * 1000),
          docNumber: getNextDocNumber(),
          invoiceDate: String(r.invoiceDate || "").trim() || todayIso,
          waybillDate: String(r.waybillDate || "").trim(),
          status: String(r.status || "Счёт выставлен").trim() || "Счёт выставлен",
          esfStatus: String(r.esfStatus || "Не выставлена").trim() || "Не выставлена",
          buyerName: bName,
          buyerBin: String(r.buyerBin || "").replace(/\D+/g, "").slice(0, 12),
          buyerPhone: String(r.buyerPhone || "").trim(),
          buyerAddress: String(r.buyerAddress || "").trim(),
          comment: String(r.comment || "").trim(),
          proxyNumber: String(r.proxyNumber || "").trim(),
          proxyDate: String(r.proxyDate || "").trim(),
          proxyIssued: String(r.proxyHolder || r.proxyIssued || "").trim(),
          items: cleanItems,
          totalSum: Math.round(totalSum * 100) / 100,
          createdAt: baseTs + i
        };

        docs.push(docObj);
        created.push(docObj);
      }

      if (created.length) {
        saveDocs();
        renderDocsTable();
        resetDocForm();
      }
      return created;
    }
  };

  // Инициализация
  if (window.KASSA_MULTISELECT) {
    window.KASSA_MULTISELECT.enhance(docFilterStatusSelect);
    window.KASSA_MULTISELECT.enhance(docFilterEsfSelect);
    window.KASSA_MULTISELECT.enhance(docColFilterStatus);
    window.KASSA_MULTISELECT.enhance(docColFilterEsf);
  }
  resetDocForm();
  renderDocsTable();
  if (window.KASSA_AUTH && window.KASSA_AUTH.whenAuthenticated) {
    window.KASSA_AUTH.whenAuthenticated(function () {
      syncDocsFromCloud();
    });
  } else {
    syncDocsFromCloud();
  }
})();
