(function () {
  "use strict";

  var STORAGE_ORDERS_KEY = "ipad_kassa_orders_v1";
  var STORAGE_CATALOG_KEY = "ipad_kassa_gift_catalog_v1";
  var STORAGE_CLOUD_KEY = "ipad_kassa_cloud_v1";
  var STORAGE_SETTINGS_KEY = "ipad_kassa_settings_v2";

  var DEFAULT_GSHEETS_URL =
    "https://script.google.com/macros/s/AKfycbyNrvnSbqLyyq_i68fckBCd7zeJtfiAcSGoL5zcAh9AKUS9XKIFiM212iSfeuMpe0ya/exec";

  var DEFAULT_CLOUD = {
    url: "https://gedsyywzqbfuhsppxwkt.supabase.co",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZHN5eXd6cWJmdWhzcHB4d2t0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NDg3OTgsImV4cCI6MjExMTEyNDc5OH0.ormZpTy2xAJh6eXxRGIDTGGBEcx1dKiI5Q41Rn7ZLNA"
  };

  var STATUS_LIST = ["Принят", "Собран", "Выдан", "Отменён"];

  var DEFAULT_STATUS_COLORS = {
    "Принят": "#eef8ff",
    "Собран": "#fef7e0",
    "Выдан": "#dcfce7",
    "Отменён": "#fee2e2"
  };

  var COLOR_PRESETS = [
    { hex: "#ffffff", title: "Белый (без заливки)" },
    { hex: "#eef8ff", title: "Голубой" },
    { hex: "#fef7e0", title: "Жёлтый" },
    { hex: "#dcfce7", title: "Зелёный" },
    { hex: "#f3e8ff", title: "Сиреневый" },
    { hex: "#fee2e2", title: "Розовый" }
  ];

  var GIFT_THEMES = [
    { bg: "#dbeafe", text: "#1e3a8a", title: "Синий" },
    { bg: "#fce7f3", text: "#9d174d", title: "Ягодный" },
    { bg: "#dcfce7", text: "#14532d", title: "Изумрудный" },
    { bg: "#fef3c7", text: "#92400e", title: "Янтарный" },
    { bg: "#f3e8ff", text: "#581c87", title: "Сиреневый" },
    { bg: "#ccfbf1", text: "#115e59", title: "Бирюзовый" },
    { bg: "#2563eb", text: "#ffffff", title: "Ярко-синий (белый шрифт)" },
    { bg: "#be123c", text: "#ffffff", title: "Бордовый (белый шрифт)" },
    { bg: "#15803d", text: "#ffffff", title: "Тёмно-зелёный (белый шрифт)" },
    { bg: "transparent", text: "#2d1e17", title: "Без заливки" }
  ];

  var GIFT_FONTS = [
    { id: "default", label: "Стандартный" },
    { id: "rounded", label: "Мягкий округлый" },
    { id: "serif", label: "С засечками" },
    { id: "mono", label: "Чёткий печатный" },
    { id: "caps", label: "ЗАГЛАВНЫЕ (КАПС)" },
    { id: "italic", label: "Курсив" }
  ];

  var EXECUTOR_TEXT_COLORS = [
    { hex: "#1d4ed8", title: "Синий" },
    { hex: "#7e22ce", title: "Фиолетовый" },
    { hex: "#15803d", title: "Зелёный" },
    { hex: "#be123c", title: "Бордовый" },
    { hex: "#b45309", title: "Янтарный" },
    { hex: "#0f766e", title: "Бирюзовый" },
    { hex: "#dc2626", title: "Красный" },
    { hex: "#2d1e17", title: "Тёмный (стандарт)" }
  ];

  var DEFAULT_CATALOG = {
    gifts: [
      { name: "Сладкий бокс «Зима»", price: 4500 },
      { name: "Новогодний тубус", price: 3200 },
      { name: "Премиум корзина", price: 12000 },
      { name: "Мини-набор", price: 1800 }
    ],
    types: ["Основной", "Корпоративный", "Школа / Детский сад", "Индивидуальный"],
    warehouses: ["Магазин (витрина)", "Основной склад", "Цех / Сборка"],
    stock: {},
    statusColors: {
      "Принят": "#eef8ff",
      "Собран": "#fef7e0",
      "Выдан": "#dcfce7",
      "Отменён": "#fee2e2"
    }
  };

  var MONTH_NAMES_RU = [
    "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
    "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
  ];

  var catalog = loadCatalog();
  var orders = loadOrders();
  var editingOrderId = null;
  var editingCatalogIndex = null;

  // Сортировка таблицы заказов: по умолчанию по № по возрастанию (новые заказы внизу)
  var sortKey = "num";
  var sortDir = "asc";

  var now = new Date();
  var giftsCalYear = now.getFullYear();
  var giftsCalMonth = now.getMonth();
  var selectedGiftsDay = toIsoDate(now);

  var activeCatalogTab = "gifts";

  // DOM-элементы вкладки Заказы
  var orderForm = document.getElementById("orderForm");
  if (!orderForm) return;

  var openCatalogBtn = document.getElementById("openCatalogBtn");
  var openExecutorsCatalogBtn = document.getElementById("openExecutorsCatalogBtn");
  var openGiftsCatalogBtn = document.getElementById("openGiftsCatalogBtn");
  var openWarehousesCatalogBtn = document.getElementById("openWarehousesCatalogBtn");
  var openColorsCatalogBtn = document.getElementById("openColorsCatalogBtn");
  var toolbarStatusColorsBtn = document.getElementById("toolbarStatusColorsBtn");
  var syncOrdersSheetBtn = document.getElementById("syncOrdersSheetBtn");
  var saveGoogleSheetsBtn = document.getElementById("saveGoogleSheetsBtn");
  var googleSheetsUrlInput = document.getElementById("googleSheetsUrlInput");
  var googleSheetsStatusText = document.getElementById("googleSheetsStatusText");

  var orderPhoneInput = document.getElementById("orderPhoneInput");
  var orderPhoneNumpadBtn = document.getElementById("orderPhoneNumpadBtn");
  var orderDuplicatePhoneAlert = document.getElementById("orderDuplicatePhoneAlert");
  var orderTypeSelect = document.getElementById("orderTypeSelect");
  var addOrderItemBtn = document.getElementById("addOrderItemBtn");
  var orderItemsContainer = document.getElementById("orderItemsContainer");
  var orderDateInput = document.getElementById("orderDateInput");
  var orderWarehouseSelect = document.getElementById("orderWarehouseSelect");
  var orderCommentInput = document.getElementById("orderCommentInput");
  var orderStatusSelect = document.getElementById("orderStatusSelect");
  var orderBoxesSelect = document.getElementById("orderBoxesSelect");
  var orderBoxesInput = document.getElementById("orderBoxesInput");
  var orderPhotoCameraInput = document.getElementById("orderPhotoCameraInput");
  var orderPhotoGalleryInput = document.getElementById("orderPhotoGalleryInput");
  var orderPhotoPreviewWrap = document.getElementById("orderPhotoPreviewWrap");
  var orderPhotoPreviewImg = document.getElementById("orderPhotoPreviewImg");
  var orderPhotoClearBtn = document.getElementById("orderPhotoClearBtn");
  var orderPhotoStatusText = document.getElementById("orderPhotoStatusText");
  var ordersPdfWithPhotosToggle = document.getElementById("ordersPdfWithPhotosToggle");
  var orderRowPhotoModal = document.getElementById("orderRowPhotoModal");
  var orderRowPhotoModalTitle = document.getElementById("orderRowPhotoModalTitle");
  var orderRowPhotoCloseBtn = document.getElementById("orderRowPhotoCloseBtn");
  var orderRowPhotoCameraInput = document.getElementById("orderRowPhotoCameraInput");
  var orderRowPhotoGalleryInput = document.getElementById("orderRowPhotoGalleryInput");
  var orderRowPhotoViewBtn = document.getElementById("orderRowPhotoViewBtn");
  var orderRowPhotoDeleteBtn = document.getElementById("orderRowPhotoDeleteBtn");
  var orderPhotoLightbox = document.getElementById("orderPhotoLightbox");
  var orderPhotoLightboxCaption = document.getElementById("orderPhotoLightboxCaption");
  var orderPhotoLightboxImg = document.getElementById("orderPhotoLightboxImg");
  var orderPhotoLightboxCloseBtn = document.getElementById("orderPhotoLightboxCloseBtn");

  var orderFormPhotoUrl = "";
  var orderFormPhotoUploading = false;
  var orderFormPhotoUploadPromise = null;
  var orderFormLastPhotoBlob = null;
  var orderFormPhotoCleared = false;
  var orderFormSubmitting = false;
  var activeRowPhotoOrderId = null;

  var orderTotalValue = document.getElementById("orderTotalValue");
  var orderCancelEditBtn = document.getElementById("orderCancelEditBtn");
  var orderResetBtn = document.getElementById("orderResetBtn");
  var orderSubmitBtn = document.getElementById("orderSubmitBtn");

  var orderSearchInput = document.getElementById("orderSearchInput");
  var orderMobileFiltersToggleBtn = document.getElementById("orderMobileFiltersToggleBtn");
  var orderMobileFiltersBadge = document.getElementById("orderMobileFiltersBadge");
  var orderCollapsibleFilters = document.getElementById("orderCollapsibleFilters");
  if (orderMobileFiltersToggleBtn && orderCollapsibleFilters) {
    orderMobileFiltersToggleBtn.addEventListener("click", function () {
      var isOpen = orderCollapsibleFilters.classList.toggle("is-open");
      orderMobileFiltersToggleBtn.classList.toggle("is-open", isOpen);
      orderMobileFiltersToggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
  }
  var orderFilterDateFromBtn = document.getElementById("orderFilterDateFromBtn");
  var orderFilterDateFromLabel = document.getElementById("orderFilterDateFromLabel");
  var orderFilterDateFromClearBtn = document.getElementById("orderFilterDateFromClearBtn");
  var orderFilterDateToBtn = document.getElementById("orderFilterDateToBtn");
  var orderFilterDateToLabel = document.getElementById("orderFilterDateToLabel");
  var orderFilterDateToClearBtn = document.getElementById("orderFilterDateToClearBtn");
  var orderFilterCreatedFromBtn = document.getElementById("orderFilterCreatedFromBtn");
  var orderFilterCreatedFromLabel = document.getElementById("orderFilterCreatedFromLabel");
  var orderFilterCreatedFromClearBtn = document.getElementById("orderFilterCreatedFromClearBtn");
  var orderFilterCreatedToBtn = document.getElementById("orderFilterCreatedToBtn");
  var orderFilterCreatedToLabel = document.getElementById("orderFilterCreatedToLabel");
  var orderFilterCreatedToClearBtn = document.getElementById("orderFilterCreatedToClearBtn");
  var orderResetFiltersBtn = document.getElementById("orderResetFiltersBtn");
  var orderFilterDateFromIso = "";
  var orderFilterDateToIso = "";
  var orderFilterCreatedFromIso = "";
  var orderFilterCreatedToIso = "";
  var orderFilterGiftSelect = document.getElementById("orderFilterGiftSelect");
  var orderFilterExecutorSelect = document.getElementById("orderFilterExecutorSelect");
  var orderFilterStatusSelect = document.getElementById("orderFilterStatusSelect");
  var orderFilterWarehouseSelect = document.getElementById("orderFilterWarehouseSelect");
  var ordersTotalsBar = document.getElementById("ordersTotalsBar");
  var ordersTable = document.getElementById("ordersTable");
  var ordersTableBody = document.getElementById("ordersTableBody");
  var ordersTableFoot = document.getElementById("ordersTableFoot");

  // DOM-элементы вкладки Подарки
  var giftsKpiOrders = document.getElementById("giftsKpiOrders");
  var giftsKpiQty = document.getElementById("giftsKpiQty");
  var giftsKpiNotReady = document.getElementById("giftsKpiNotReady");
  var giftsKpiPending = document.getElementById("giftsKpiPending");
  var giftsKpiSum = document.getElementById("giftsKpiSum");
  var giftsSummaryTableBody = document.getElementById("giftsSummaryTableBody");
  var giftsByWarehouseList = document.getElementById("giftsByWarehouseList");
  var giftsByStatusList = document.getElementById("giftsByStatusList");
  var giftsCalPrevBtn = document.getElementById("giftsCalPrevBtn");
  var giftsCalNextBtn = document.getElementById("giftsCalNextBtn");
  var giftsCalMonthLabel = document.getElementById("giftsCalMonthLabel");
  var giftsCalLegend = document.getElementById("giftsCalLegend");
  var giftsCalGrid = document.getElementById("giftsCalGrid");
  var giftsDayTitle = document.getElementById("giftsDayTitle");
  var giftsDayOrdersList = document.getElementById("giftsDayOrdersList");

  // Модалка справочников
  var catalogModal = document.getElementById("catalogModal");
  var catalogCloseBtn = document.getElementById("catalogCloseBtn");
  var catalogTabBtns = document.querySelectorAll(".catalog-tab-btn");
  var catalogAddRow = document.getElementById("catalogAddRow");
  var catalogAddNameInput = document.getElementById("catalogAddNameInput");
  var catalogAddPriceInput = document.getElementById("catalogAddPriceInput");
  var catalogAddBtn = document.getElementById("catalogAddBtn");
  var catalogItemsList = document.getElementById("catalogItemsList");

  // Утилиты
  function toIsoDate(dateObj) {
    var y = dateObj.getFullYear();
    var m = String(dateObj.getMonth() + 1);
    var d = String(dateObj.getDate());
    if (m.length < 2) m = "0" + m;
    if (d.length < 2) d = "0" + d;
    return y + "-" + m + "-" + d;
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return "";
    var p = String(isoDate).split("-");
    if (p.length !== 3) return isoDate;
    return p[2] + "." + p[1] + "." + p[0];
  }

  function formatCreatedDateTimeHtml(ts) {
    var num = Number(ts) || 0;
    if (!num) return '<span class="muted-text">—</span>';
    var d = new Date(num);
    if (isNaN(d.getTime())) return '<span class="muted-text">—</span>';
    var day = String(d.getDate());
    var mon = String(d.getMonth() + 1);
    var yr = d.getFullYear();
    var hr = String(d.getHours());
    var min = String(d.getMinutes());
    if (day.length < 2) day = "0" + day;
    if (mon.length < 2) mon = "0" + mon;
    if (hr.length < 2) hr = "0" + hr;
    if (min.length < 2) min = "0" + min;
    return (
      "<div>" + day + "." + mon + "." + yr + "</div>" +
      '<span class="cell-sub">' + hr + ":" + min + "</span>"
    );
  }

  function parseIntSafe(val) {
    var digits = String(val === undefined || val === null ? "" : val).replace(/[^\d-]/g, "");
    var n = parseInt(digits, 10);
    return isNaN(n) ? 0 : n;
  }

  function formatPlainNumber(num) {
    var n = Math.round(Number(num) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function formatMoney(num) {
    return formatPlainNumber(num) + " ₸";
  }

  function normalizePhone(phone) {
    return String(phone || "").replace(/[^\d]/g, "");
  }

  function normalizeStatus(st) {
    if (st === "Готов к выдаче") return "Собран";
    if (STATUS_LIST.indexOf(st) !== -1) return st;
    return st || "Принят";
  }

  function getStatusColor(st) {
    var norm = normalizeStatus(st);
    var map = (catalog && catalog.statusColors) || DEFAULT_STATUS_COLORS;
    return map[norm] || DEFAULT_STATUS_COLORS[norm] || "#ffffff";
  }

  function escapeHtml(str) {
    return String(str === undefined || str === null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getOrderItems(o) {
    if (o && Array.isArray(o.items) && o.items.length > 0) {
      return o.items.map(function (it) {
        var q = parseIntSafe(it.qty) || 1;
        var p = parseIntSafe(it.price);
        return {
          giftName: it.giftName || "",
          qty: q,
          price: p,
          total: it.total !== undefined ? parseIntSafe(it.total) : q * p
        };
      });
    }
    var q0 = parseIntSafe(o && o.qty) || 1;
    var p0 = parseIntSafe(o && o.price);
    var t0 = o && o.total !== undefined ? parseIntSafe(o.total) : q0 * p0;
    return [
      {
        giftName: (o && o.giftName) || "",
        qty: q0,
        price: p0,
        total: t0
      }
    ];
  }

  function getOrderTotalQty(o) {
    var items = getOrderItems(o);
    var sum = 0;
    for (var i = 0; i < items.length; i++) {
      sum += parseIntSafe(items[i].qty) || 0;
    }
    return sum;
  }

  function getOrderGiftsSummaryText(o) {
    var items = getOrderItems(o);
    var names = [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].giftName) names.push(items[i].giftName);
    }
    return names.join(", ");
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

  function cloudFetch(path, method, body) {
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

  function normalizeCatalogData(p) {
    var base = p && typeof p === "object" ? p : {};
    var colors = {};
    for (var i = 0; i < STATUS_LIST.length; i++) {
      var st = STATUS_LIST[i];
      colors[st] =
        (base.statusColors && base.statusColors[st]) ||
        DEFAULT_STATUS_COLORS[st];
    }
    return {
      gifts: Array.isArray(base.gifts) && base.gifts.length
        ? base.gifts.map(function (g) {
            var item = {
              name: String(g.name || "").trim(),
              price: parseIntSafe(g.price)
            };
            if (g.bgColor) item.bgColor = String(g.bgColor);
            if (g.textColor) item.textColor = String(g.textColor);
            if (g.fontStyle) item.fontStyle = String(g.fontStyle);
            if (g.defaultWarehouse) item.defaultWarehouse = String(g.defaultWarehouse).trim();
            if (g.defaultExecutor) item.defaultExecutor = String(g.defaultExecutor).trim();
            return item;
          })
        : JSON.parse(JSON.stringify(DEFAULT_CATALOG.gifts)),
      types: Array.isArray(base.types) && base.types.length
        ? base.types.slice()
        : DEFAULT_CATALOG.types.slice(),
      warehouses: Array.isArray(base.warehouses) && base.warehouses.length
        ? base.warehouses.slice()
        : DEFAULT_CATALOG.warehouses.slice(),
      stock: base.stock && typeof base.stock === "object" ? base.stock : {},
      executorColors: base.executorColors && typeof base.executorColors === "object" ? base.executorColors : {},
      warehouseColors: base.warehouseColors && typeof base.warehouseColors === "object" ? base.warehouseColors : {},
      statusColors: colors
    };
  }

  function getExecutorTextColor(execName) {
    var target = String(execName || "").trim();
    if (!target) return "#2d1e17";
    if (catalog && catalog.executorColors && catalog.executorColors[target]) {
      return String(catalog.executorColors[target]);
    }
    var list = (catalog && catalog.types) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] === target || list[i].toLowerCase() === target.toLowerCase()) {
        if (catalog.executorColors && catalog.executorColors[list[i]]) {
          return String(catalog.executorColors[list[i]]);
        }
        return EXECUTOR_TEXT_COLORS[i % EXECUTOR_TEXT_COLORS.length].hex;
      }
    }
    return "#1d4ed8";
  }

  function renderExecutorColoredHtml(execName, overrideColor) {
    var clr = overrideColor || getExecutorTextColor(execName);
    return (
      '<strong class="executor-colored-text" style="color: ' +
      escapeHtml(clr) + ';">' +
      escapeHtml(execName) +
      "</strong>"
    );
  }

  function applyExecutorSelectColor() {
    if (!orderTypeSelect) return;
    orderTypeSelect.style.color = getExecutorTextColor(orderTypeSelect.value);
    orderTypeSelect.style.fontWeight = "700";
  }

  function getWarehouseColor(whName) {
    var target = String(whName || "").trim();
    if (!target) return "#0369a1";
    if (catalog && catalog.warehouseColors && catalog.warehouseColors[target]) {
      return String(catalog.warehouseColors[target]);
    }
    var list = (catalog && catalog.warehouses) || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] === target || list[i].toLowerCase() === target.toLowerCase()) {
        if (catalog.warehouseColors && catalog.warehouseColors[list[i]]) {
          return String(catalog.warehouseColors[list[i]]);
        }
        return EXECUTOR_TEXT_COLORS[(i + 2) % EXECUTOR_TEXT_COLORS.length].hex;
      }
    }
    return "#0369a1";
  }

  function renderWarehouseColoredHtml(whName, overrideColor) {
    var clr = overrideColor || getWarehouseColor(whName);
    return (
      '<span class="warehouse-badge-pill" style="color: ' +
      escapeHtml(clr) + "; border-color: " + escapeHtml(clr) + ';">' +
      escapeHtml(whName) +
      "</span>"
    );
  }

  function applyWarehouseSelectColor() {
    if (!orderWarehouseSelect) return;
    var clr = getWarehouseColor(orderWarehouseSelect.value);
    orderWarehouseSelect.style.color = clr;
    orderWarehouseSelect.style.borderColor = clr;
    orderWarehouseSelect.style.fontWeight = "700";
  }

  function findGiftCatalogObj(giftName) {
    var target = String(giftName || "").trim().toLowerCase();
    var gifts = (catalog && catalog.gifts) || [];
    for (var i = 0; i < gifts.length; i++) {
      if (String(gifts[i].name || "").trim().toLowerCase() === target) return gifts[i];
    }
    return null;
  }

  var orderWhManualOverride = false;
  var orderExecManualOverride = false;

  function applyGiftDefaultBindings(giftName, forceApply) {
    if (editingOrderId) return;
    var gObj = findGiftCatalogObj(giftName);
    if (!gObj) return;
    if (gObj.defaultWarehouse && (forceApply || !orderWhManualOverride)) {
      if (catalog.warehouses.indexOf(gObj.defaultWarehouse) !== -1) {
        orderWarehouseSelect.value = gObj.defaultWarehouse;
        applyWarehouseSelectColor();
      }
    }
    if (gObj.defaultExecutor && (forceApply || !orderExecManualOverride)) {
      if (catalog.types.indexOf(gObj.defaultExecutor) !== -1) {
        orderTypeSelect.value = gObj.defaultExecutor;
        applyExecutorSelectColor();
      }
    }
  }

  function getGiftVisualStyle(giftName) {
    var target = String(giftName || "").trim();
    var gifts = (catalog && catalog.gifts) || [];
    for (var i = 0; i < gifts.length; i++) {
      if (gifts[i].name === target || gifts[i].name.toLowerCase() === target.toLowerCase()) {
        var defTheme = GIFT_THEMES[i % 6];
        return {
          bgColor: gifts[i].bgColor || defTheme.bg,
          textColor: gifts[i].textColor || defTheme.text,
          fontStyle: gifts[i].fontStyle || "default"
        };
      }
    }
    var hash = 0;
    for (var c = 0; c < target.length; c++) {
      hash = (hash * 31 + target.charCodeAt(c)) % 6;
    }
    var fb = GIFT_THEMES[Math.abs(hash) % 6];
    return { bgColor: fb.bg, textColor: fb.text, fontStyle: "default" };
  }

  function renderGiftBadgeHtml(giftName, overrideStyle) {
    var st = overrideStyle || getGiftVisualStyle(giftName);
    var fontCls = "gift-font-" + escapeHtml(st.fontStyle || "default");
    if (st.bgColor === "transparent") {
      return (
        '<span class="gift-name-plain ' + fontCls + '" style="color: ' +
        escapeHtml(st.textColor || "#2d1e17") + ';">' +
        escapeHtml(giftName) +
        "</span>"
      );
    }
    return (
      '<span class="gift-name-badge ' + fontCls + '" style="background-color: ' +
      escapeHtml(st.bgColor) + "; color: " + escapeHtml(st.textColor) + ';">' +
      escapeHtml(giftName) +
      "</span>"
    );
  }

  function applyGiftSelectAccent(selectEl) {
    if (!selectEl) return;
    var st = getGiftVisualStyle(selectEl.value);
    selectEl.style.borderLeftWidth = "6px";
    selectEl.style.borderLeftColor = st.bgColor === "transparent" ? "#cbd5e1" : st.bgColor;
  }

  function loadCatalog() {
    try {
      var raw = localStorage.getItem(STORAGE_CATALOG_KEY);
      if (!raw) return normalizeCatalogData(DEFAULT_CATALOG);
      return normalizeCatalogData(JSON.parse(raw));
    } catch (e) {
      return normalizeCatalogData(DEFAULT_CATALOG);
    }
  }

  function saveCatalog() {
    localStorage.setItem(STORAGE_CATALOG_KEY, JSON.stringify(catalog));
  }

  function syncCatalogToCloud() {
    cloudFetch("gift_catalog", "POST", {
      id: "main",
      data: catalog,
      updated_at: Date.now()
    }).catch(function () {});
  }

  function loadOrders() {
    try {
      var raw = localStorage.getItem(STORAGE_ORDERS_KEY);
      if (!raw) return [];
      var p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch (e) {
      return [];
    }
  }

  function saveOrders() {
    localStorage.setItem(STORAGE_ORDERS_KEY, JSON.stringify(orders));
  }

  function getGoogleSheetsUrl() {
    if (googleSheetsUrlInput && String(googleSheetsUrlInput.value || "").trim()) {
      return String(googleSheetsUrlInput.value || "").trim();
    }
    try {
      var raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.googleSheetsUrl === "string" && parsed.googleSheetsUrl.trim()) {
          return parsed.googleSheetsUrl.trim();
        }
      }
    } catch (e) {}
    return DEFAULT_GSHEETS_URL;
  }

  function syncOrdersToGoogleSheets() {
    var url = getGoogleSheetsUrl();
    if (!url) return Promise.resolve();

    var chrono = orders.slice().sort(function (a, b) {
      var ta = Number(a.createdAt) || 0;
      var tb = Number(b.createdAt) || 0;
      if (ta !== tb) return ta - tb;
      return String(a.id).localeCompare(String(b.id));
    });

    var activeOrdersCount = 0;
    var sumQty = 0;
    var sumMoney = 0;
    var byGift = {};

    var sheetOrders = chrono.map(function (o, idx) {
      var items = getOrderItems(o);
      var totalQty = getOrderTotalQty(o);
      var normSt = normalizeStatus(o.status || "Принят");
      var giftsText =
        items.length === 1
          ? items[0].giftName || ""
          : items
              .map(function (it) { return (it.giftName || "") + " × " + it.qty + " шт."; })
              .join("; ");
      var priceText = items.length === 1 ? parseIntSafe(items[0].price) : "по позициям";

      if (normSt !== "Отменён") {
        activeOrdersCount += 1;
        sumQty += totalQty;
        sumMoney += parseIntSafe(o.total);
        for (var k = 0; k < items.length; k++) {
          var gn = items[k].giftName || "Подарок";
          byGift[gn] = (byGift[gn] || 0) + (parseIntSafe(items[k].qty) || 1);
        }
      }

      return {
        num: idx + 1,
        deliveryDate: formatDisplayDate(o.deliveryDate),
        phone: String(o.phone || ""),
        executor: o.orderType || "",
        giftsText: giftsText,
        qty: totalQty,
        priceText: priceText,
        total: parseIntSafe(o.total),
        warehouse: o.warehouse || "",
        status: normSt,
        comment: o.comment || "",
        rowColor: getStatusColor(normSt)
      };
    });

    var breakdownParts = [];
    for (var cg = 0; cg < catalog.gifts.length; cg++) {
      var cn = catalog.gifts[cg].name;
      if (byGift[cn]) breakdownParts.push(cn + ": " + byGift[cn] + " шт.");
    }
    var bKeys = Object.keys(byGift);
    for (var bk = 0; bk < bKeys.length; bk++) {
      var key = bKeys[bk];
      var already = false;
      for (var c2 = 0; c2 < catalog.gifts.length; c2++) {
        if (catalog.gifts[c2].name === key) { already = true; break; }
      }
      if (!already) breakdownParts.push(key + ": " + byGift[key] + " шт.");
    }

    if (syncOrdersSheetBtn) {
      syncOrdersSheetBtn.textContent = "Выгрузка...";
      syncOrdersSheetBtn.disabled = true;
    }

    return fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        type: "orders",
        orders: sheetOrders,
        summary: {
          activeOrders: activeOrdersCount,
          totalQty: sumQty,
          totalSum: sumMoney,
          giftsBreakdownText: breakdownParts.join("; ")
        }
      })
    })
      .then(function () {
        if (syncOrdersSheetBtn) {
          syncOrdersSheetBtn.textContent = "В Таблице ✓";
          syncOrdersSheetBtn.disabled = false;
          setTimeout(function () {
            if (syncOrdersSheetBtn) syncOrdersSheetBtn.textContent = "В Таблицу";
          }, 2500);
        }
        if (googleSheetsStatusText) {
          googleSheetsStatusText.textContent =
            "Выгружено в Google Таблицу (заказов: " + sheetOrders.length + ")";
        }
      })
      .catch(function () {
        if (syncOrdersSheetBtn) {
          syncOrdersSheetBtn.textContent = "В Таблицу";
          syncOrdersSheetBtn.disabled = false;
        }
      });
  }

  function mapOrderToCloud(o) {
    var items = getOrderItems(o);
    var firstItem = items[0] || { giftName: "", qty: 1, price: 0, total: 0 };
    var totalQty = getOrderTotalQty(o);
    return {
      id: o.id,
      phone: o.phone || "",
      order_type: o.orderType || "",
      gift_name: items.length > 1 ? getOrderGiftsSummaryText(o) : (firstItem.giftName || ""),
      qty: totalQty || 1,
      price: parseIntSafe(firstItem.price),
      total: parseIntSafe(o.total),
      boxes: Math.max(0, parseIntSafe(o.boxes)),
      photo_url: String(o.photoUrl || "").trim(),
      delivery_date: o.deliveryDate || "",
      warehouse: o.warehouse || "",
      status: normalizeStatus(o.status || "Принят"),
      comment: o.comment || "",
      created_at: o.createdAt || Date.now(),
      items: items
    };
  }

  function mapCloudToOrder(r) {
    var rawItems = Array.isArray(r.items) && r.items.length ? r.items : null;
    var items = rawItems
      ? rawItems.map(function (it) {
          var q = parseIntSafe(it.qty) || 1;
          var p = parseIntSafe(it.price);
          return {
            giftName: it.giftName || "",
            qty: q,
            price: p,
            total: it.total !== undefined ? parseIntSafe(it.total) : q * p
          };
        })
      : [
          {
            giftName: r.gift_name || "",
            qty: parseIntSafe(r.qty) || 1,
            price: parseIntSafe(r.price),
            total: parseIntSafe(r.total)
          }
        ];
    return {
      id: r.id,
      phone: r.phone || "",
      orderType: r.order_type || "",
      giftName: r.gift_name || (items[0] ? items[0].giftName : ""),
      qty: parseIntSafe(r.qty) || 1,
      price: parseIntSafe(r.price),
      total: parseIntSafe(r.total),
      boxes: Math.max(0, parseIntSafe(r.boxes)),
      photoUrl: String(r.photo_url || r.photoUrl || "").trim(),
      deliveryDate: r.delivery_date || "",
      warehouse: r.warehouse || "",
      status: normalizeStatus(r.status || "Принят"),
      comment: r.comment || "",
      createdAt: Number(r.created_at) || 0,
      items: items
    };
  }

  function syncOrdersFromCloud() {
    return Promise.all([
      cloudFetch("gift_catalog?id=eq.main", "GET"),
      cloudFetch("gift_orders?order=created_at.asc", "GET")
    ])
      .then(function (results) {
        var catRows = results[0] || [];
        var ordRows = results[1] || [];

        if (catRows.length > 0 && catRows[0].data) {
          catalog = normalizeCatalogData(catRows[0].data);
          saveCatalog();
        } else {
          syncCatalogToCloud();
        }

        orders = ordRows.map(mapCloudToOrder);
        saveOrders();
        populateOrderDropdowns();
        checkDuplicatePhone();
        renderOrdersTable();
        renderGiftsDashboard();
      })
      .catch(function () {
        // Офлайн — работаем с локальным кэшем
      });
  }

  // Проверка дубликатов номера телефона
  function getPhoneCounts() {
    var counts = {};
    for (var i = 0; i < orders.length; i++) {
      var norm = normalizePhone(orders[i].phone);
      if (!norm) continue;
      counts[norm] = (counts[norm] || 0) + 1;
    }
    return counts;
  }

  function checkDuplicatePhone() {
    if (!orderDuplicatePhoneAlert) return;
    var norm = normalizePhone(orderPhoneInput.value);
    if (norm.length < 4) {
      orderDuplicatePhoneAlert.classList.add("hidden");
      orderDuplicatePhoneAlert.style.display = "none";
      orderDuplicatePhoneAlert.textContent = "";
      return;
    }
    var matches = 0;
    for (var i = 0; i < orders.length; i++) {
      if (editingOrderId && orders[i].id === editingOrderId) continue;
      if (normalizePhone(orders[i].phone) === norm) {
        matches++;
      }
    }
    if (matches > 0) {
      orderDuplicatePhoneAlert.textContent =
        "Этот номер уже есть в заказах (" + matches + " шт.) — проверьте перед сохранением";
      orderDuplicatePhoneAlert.classList.remove("hidden");
      orderDuplicatePhoneAlert.style.display = "block";
    } else {
      orderDuplicatePhoneAlert.classList.add("hidden");
      orderDuplicatePhoneAlert.style.display = "none";
      orderDuplicatePhoneAlert.textContent = "";
    }
  }

  // Заполнение выпадающих списков формы заказов
  function populateGiftSelectOptions(selectEl, preserveVal) {
    var html = "";
    for (var i = 0; i < catalog.gifts.length; i++) {
      var g = catalog.gifts[i];
      html += '<option value="' + escapeHtml(g.name) + '">' + escapeHtml(g.name) + "</option>";
    }
    selectEl.innerHTML = html;
    if (preserveVal) {
      var found = false;
      for (var j = 0; j < catalog.gifts.length; j++) {
        if (catalog.gifts[j].name === preserveVal) {
          found = true;
          break;
        }
      }
      if (!found) {
        var opt = document.createElement("option");
        opt.value = preserveVal;
        opt.textContent = preserveVal;
        selectEl.appendChild(opt);
      }
      selectEl.value = preserveVal;
    }
  }

  function populateOrderDropdowns() {
    var prevType = orderTypeSelect.value;
    var prevFilterGift = orderFilterGiftSelect ? orderFilterGiftSelect.value : "ALL";
    var prevFilterExec = orderFilterExecutorSelect ? orderFilterExecutorSelect.value : "ALL";
    var prevWh = orderWarehouseSelect.value;
    var prevFilterWh = orderFilterWarehouseSelect.value;

    if (orderFilterGiftSelect) {
      orderFilterGiftSelect.innerHTML = '<option value="ALL">Все подарки</option>';
      var seenGifts = {};
      for (var gf = 0; gf < catalog.gifts.length; gf++) {
        var gName = catalog.gifts[gf].name;
        if (gName && !seenGifts[gName]) {
          seenGifts[gName] = true;
          var optFG = document.createElement("option");
          optFG.value = gName;
          optFG.textContent = gName;
          orderFilterGiftSelect.appendChild(optFG);
        }
      }
      for (var go = 0; go < orders.length; go++) {
        var gItems = getOrderItems(orders[go]);
        for (var gi = 0; gi < gItems.length; gi++) {
          var ordGName = (gItems[gi].giftName || "").trim();
          if (ordGName && !seenGifts[ordGName]) {
            seenGifts[ordGName] = true;
            var optFGExtra = document.createElement("option");
            optFGExtra.value = ordGName;
            optFGExtra.textContent = ordGName;
            orderFilterGiftSelect.appendChild(optFGExtra);
          }
        }
      }
      if (prevFilterGift && (prevFilterGift === "ALL" || seenGifts[prevFilterGift])) {
        orderFilterGiftSelect.value = prevFilterGift;
      }
    }

    orderTypeSelect.innerHTML = "";
    if (orderFilterExecutorSelect) {
      orderFilterExecutorSelect.innerHTML = '<option value="ALL">Все исполнители</option>';
    }
    var seenExecs = {};
    for (var t = 0; t < catalog.types.length; t++) {
      var execName = catalog.types[t];
      seenExecs[execName] = true;
      var optT = document.createElement("option");
      optT.value = execName;
      optT.textContent = execName;
      orderTypeSelect.appendChild(optT);

      if (orderFilterExecutorSelect) {
        var optFE = document.createElement("option");
        optFE.value = execName;
        optFE.textContent = execName;
        orderFilterExecutorSelect.appendChild(optFE);
      }
    }
    if (orderFilterExecutorSelect) {
      for (var eo = 0; eo < orders.length; eo++) {
        var ordExec = (orders[eo].orderType || "").trim();
        if (ordExec && !seenExecs[ordExec]) {
          seenExecs[ordExec] = true;
          var optExtra = document.createElement("option");
          optExtra.value = ordExec;
          optExtra.textContent = ordExec;
          orderFilterExecutorSelect.appendChild(optExtra);
        }
      }
      if (prevFilterExec && (prevFilterExec === "ALL" || seenExecs[prevFilterExec])) {
        orderFilterExecutorSelect.value = prevFilterExec;
      }
    }
    if (prevType && catalog.types.indexOf(prevType) !== -1) orderTypeSelect.value = prevType;

    orderWarehouseSelect.innerHTML = "";
    orderFilterWarehouseSelect.innerHTML = '<option value="ALL">Все склады</option>';
    for (var w = 0; w < catalog.warehouses.length; w++) {
      var optW = document.createElement("option");
      optW.value = catalog.warehouses[w];
      optW.textContent = catalog.warehouses[w];
      orderWarehouseSelect.appendChild(optW);

      var optFW = document.createElement("option");
      optFW.value = catalog.warehouses[w];
      optFW.textContent = catalog.warehouses[w];
      orderFilterWarehouseSelect.appendChild(optFW);
    }
    if (prevWh && catalog.warehouses.indexOf(prevWh) !== -1) orderWarehouseSelect.value = prevWh;
    if (prevFilterWh) orderFilterWarehouseSelect.value = prevFilterWh;

    var rowSelects = orderItemsContainer.querySelectorAll(".order-item-gift");
    for (var r = 0; r < rowSelects.length; r++) {
      populateGiftSelectOptions(rowSelects[r], rowSelects[r].value);
      applyGiftSelectAccent(rowSelects[r]);
    }
    applyExecutorSelectColor();
  }

  function buildQtyOptionsHtml() {
    var html = "";
    for (var q = 1; q <= 100; q++) {
      html += '<option value="' + q + '">' + q + " шт.</option>";
    }
    html += '<option value="custom">Своё...</option>';
    return html;
  }

  function findGiftCatalogPrice(giftName) {
    for (var i = 0; i < catalog.gifts.length; i++) {
      if (catalog.gifts[i].name === giftName) {
        return parseIntSafe(catalog.gifts[i].price);
      }
    }
    return 0;
  }

  function updateOrderTotal() {
    var rows = orderItemsContainer.querySelectorAll(".order-item-row");
    var grandTotal = 0;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var qtyEl = row.querySelector(".order-item-qty-input");
      var priceEl = row.querySelector(".order-item-price");
      var sumEl = row.querySelector(".order-item-sum");
      var qty = Math.max(1, parseIntSafe(qtyEl.value));
      var price = Math.max(0, parseIntSafe(priceEl.value));
      var rowSum = qty * price;
      if (sumEl) sumEl.textContent = formatMoney(rowSum);
      grandTotal += rowSum;
    }
    orderTotalValue.textContent = formatMoney(grandTotal);
  }

  function updateRemoveButtonsState() {
    var rows = orderItemsContainer.querySelectorAll(".order-item-row");
    var disable = rows.length <= 1;
    for (var i = 0; i < rows.length; i++) {
      var btn = rows[i].querySelector(".order-item-remove");
      if (btn) {
        btn.disabled = disable;
      }
    }
  }

  function createOrderItemRow(itemData) {
    var row = document.createElement("div");
    row.className = "order-item-row";

    var initGift = (itemData && itemData.giftName) || (catalog.gifts[0] ? catalog.gifts[0].name : "");
    var initQty = (itemData && parseIntSafe(itemData.qty)) || 1;
    var initPrice =
      itemData && itemData.price !== undefined
        ? parseIntSafe(itemData.price)
        : findGiftCatalogPrice(initGift);

    row.innerHTML =
      '<select class="ui-select order-item-gift" aria-label="Подарок"></select>' +
      '<div class="order-item-qty-wrap">' +
        '<select class="ui-select order-item-qty-select" aria-label="Быстрое количество">' +
          buildQtyOptionsHtml() +
        "</select>" +
        '<input type="number" class="ui-input order-item-qty-input" min="1" step="1" inputmode="numeric" value="' + initQty + '" aria-label="Количество">' +
      "</div>" +
      '<input type="number" class="ui-input order-item-price" min="0" step="50" inputmode="numeric" placeholder="Цена ₸" value="' + initPrice + '" aria-label="Цена за 1 шт.">' +
      '<span class="order-item-sum">' + formatMoney(initQty * initPrice) + "</span>" +
      '<button type="button" class="order-item-remove" title="Убрать позицию">✕</button>';

    var giftSel = row.querySelector(".order-item-gift");
    var qtySel = row.querySelector(".order-item-qty-select");
    var qtyInput = row.querySelector(".order-item-qty-input");
    var priceInput = row.querySelector(".order-item-price");
    var removeBtn = row.querySelector(".order-item-remove");

    populateGiftSelectOptions(giftSel, initGift);
    applyGiftSelectAccent(giftSel);
    qtySel.value = initQty >= 1 && initQty <= 100 ? String(initQty) : "custom";

    giftSel.addEventListener("change", function () {
      priceInput.value = findGiftCatalogPrice(giftSel.value);
      applyGiftSelectAccent(giftSel);
      applyGiftDefaultBindings(giftSel.value, false);
      updateOrderTotal();
    });

    qtySel.addEventListener("change", function () {
      if (qtySel.value === "custom") {
        qtyInput.focus();
        qtyInput.select();
      } else {
        qtyInput.value = qtySel.value;
        updateOrderTotal();
      }
    });

    qtyInput.addEventListener("input", function () {
      var n = parseIntSafe(qtyInput.value);
      qtySel.value = n >= 1 && n <= 100 ? String(n) : "custom";
      updateOrderTotal();
    });

    priceInput.addEventListener("input", updateOrderTotal);

    removeBtn.addEventListener("click", function () {
      var allRows = orderItemsContainer.querySelectorAll(".order-item-row");
      if (allRows.length <= 1) return;
      orderItemsContainer.removeChild(row);
      updateRemoveButtonsState();
      updateOrderTotal();
    });

    orderItemsContainer.appendChild(row);
    updateRemoveButtonsState();
    updateOrderTotal();
  }

  function setOrderItemRows(itemsList) {
    orderItemsContainer.innerHTML = "";
    var list = Array.isArray(itemsList) && itemsList.length ? itemsList : [null];
    for (var i = 0; i < list.length; i++) {
      createOrderItemRow(list[i]);
    }
  }

  addOrderItemBtn.addEventListener("click", function () {
    createOrderItemRow(null);
  });

  orderPhoneInput.addEventListener("input", function () {
    var cleaned = orderPhoneInput.value.replace(/[^\d]/g, "");
    if (orderPhoneInput.value !== cleaned) orderPhoneInput.value = cleaned;
    checkDuplicatePhone();
  });

  // Цифровая клавиатура для телефона
  function openMiniNumpad(title, currentVal, allowZero, onDone) {
    var backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    var raw = String(currentVal || "").replace(/[^\d]/g, "");

    backdrop.innerHTML =
      '<div class="numpad-dialog">' +
        '<div class="modal-head">' +
          '<span class="modal-title">' + escapeHtml(title) + "</span>" +
          '<button type="button" class="modal-close">✕</button>' +
        "</div>" +
        '<div class="numpad-display">' + (raw || "0") + "</div>" +
        '<div class="numpad-grid">' +
          '<button type="button" class="numpad-key" data-k="1">1</button>' +
          '<button type="button" class="numpad-key" data-k="2">2</button>' +
          '<button type="button" class="numpad-key" data-k="3">3</button>' +
          '<button type="button" class="numpad-key" data-k="4">4</button>' +
          '<button type="button" class="numpad-key" data-k="5">5</button>' +
          '<button type="button" class="numpad-key" data-k="6">6</button>' +
          '<button type="button" class="numpad-key" data-k="7">7</button>' +
          '<button type="button" class="numpad-key" data-k="8">8</button>' +
          '<button type="button" class="numpad-key" data-k="9">9</button>' +
          '<button type="button" class="numpad-key numpad-key-muted" data-k="77">+</button>' +
          '<button type="button" class="numpad-key" data-k="0">0</button>' +
          '<button type="button" class="numpad-key numpad-key-back" data-act="back">⌫</button>' +
        "</div>" +
        '<div class="calendar-actions">' +
          '<button type="button" class="btn btn-secondary" data-act="clear">Очистить</button>' +
          '<button type="button" class="btn btn-primary" data-act="done">Готово</button>' +
        "</div>" +
      "</div>";

    var disp = backdrop.querySelector(".numpad-display");
    function refresh() {
      disp.textContent = raw || (allowZero ? "0" : "");
    }

    backdrop.addEventListener("click", function (e) {
      var t = e.target;
      if (t === backdrop || t.classList.contains("modal-close")) {
        document.body.removeChild(backdrop);
        return;
      }
      var k = t.getAttribute("data-k");
      var act = t.getAttribute("data-act");
      if (k === "77") {
        if (raw.length < 12) raw += "77";
        refresh();
      } else if (k !== null) {
        if (raw.length < 15) raw += k;
        refresh();
      } else if (act === "back") {
        raw = raw.slice(0, -1);
        refresh();
      } else if (act === "clear") {
        raw = "";
        refresh();
      } else if (act === "done") {
        onDone(raw);
        document.body.removeChild(backdrop);
      }
    });

    document.body.appendChild(backdrop);
  }

  orderPhoneNumpadBtn.addEventListener("click", function () {
    openMiniNumpad("Номер телефона (цифры)", orderPhoneInput.value, false, function (val) {
      orderPhoneInput.value = val;
      checkDuplicatePhone();
    });
  });

  // Мини-календарь (для даты выдачи заказа и для фильтра заказов по дате)
  function openMiniDatePicker(title, curIso, allowClear, onPick) {
    var backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";

    // Определим месяц по умолчанию: выбранная дата, либо ближайший месяц с заказами / текущий месяц
    var baseDate = new Date();
    var vYear = baseDate.getFullYear();
    var vMonth = baseDate.getMonth();
    if (curIso) {
      var parts = curIso.split("-");
      if (parts.length === 3) {
        vYear = parseInt(parts[0], 10) || vYear;
        vMonth = (parseInt(parts[1], 10) || (vMonth + 1)) - 1;
      }
    }

    var datesWithOrders = {};
    for (var oi = 0; oi < orders.length; oi++) {
      if (orders[oi].deliveryDate && normalizeStatus(orders[oi].status) !== "Отменён") {
        datesWithOrders[orders[oi].deliveryDate] = true;
      }
    }

    backdrop.innerHTML =
      '<div class="calendar-dialog">' +
        '<div class="modal-head">' +
          '<span class="modal-title">' + escapeHtml(title) + "</span>" +
          '<button type="button" class="modal-close">✕</button>' +
        "</div>" +
        '<div class="calendar-nav">' +
          '<button type="button" class="calendar-nav-btn" data-cal="prev">‹</button>' +
          '<strong class="calendar-month-label"></strong>' +
          '<button type="button" class="calendar-nav-btn" data-cal="next">›</button>' +
        "</div>" +
        '<div class="calendar-weekdays">' +
          "<span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span>" +
        "</div>" +
        '<div class="calendar-days-grid"></div>' +
        '<div class="calendar-actions">' +
          (allowClear
            ? '<button type="button" class="btn btn-secondary" data-cal="clear">Все даты</button>'
            : '<button type="button" class="btn btn-secondary" data-cal="close">Закрыть</button>') +
          '<button type="button" class="btn btn-primary" data-cal="today">Сегодня</button>' +
        "</div>" +
      "</div>";

    var label = backdrop.querySelector(".calendar-month-label");
    var grid = backdrop.querySelector(".calendar-days-grid");

    function draw() {
      label.textContent = MONTH_NAMES_RU[vMonth] + " " + vYear;
      var firstDay = new Date(vYear, vMonth, 1).getDay();
      var offset = firstDay === 0 ? 6 : firstDay - 1;
      var daysInMonth = new Date(vYear, vMonth + 1, 0).getDate();
      var todayIso = toIsoDate(new Date());

      var html = "";
      for (var b = 0; b < offset; b++) {
        html += '<div class="calendar-day empty"></div>';
      }
      for (var d = 1; d <= daysInMonth; d++) {
        var mStr = String(vMonth + 1);
        if (mStr.length < 2) mStr = "0" + mStr;
        var dStr = String(d);
        if (dStr.length < 2) dStr = "0" + dStr;
        var iso = vYear + "-" + mStr + "-" + dStr;
        var cls = "calendar-day";
        if (iso === curIso) cls += " selected";
        if (iso === todayIso) cls += " today";
        if (datesWithOrders[iso]) cls += " has-orders";
        html += '<button type="button" class="' + cls + '" data-iso="' + iso + '">' + d + "</button>";
      }
      grid.innerHTML = html;
    }

    backdrop.addEventListener("click", function (ev) {
      var t = ev.target;
      if (t === backdrop || t.classList.contains("modal-close") || t.getAttribute("data-cal") === "close") {
        document.body.removeChild(backdrop);
        return;
      }
      var act = t.getAttribute("data-cal");
      if (act === "prev") {
        vMonth--;
        if (vMonth < 0) { vMonth = 11; vYear--; }
        draw();
      } else if (act === "next") {
        vMonth++;
        if (vMonth > 11) { vMonth = 0; vYear++; }
        draw();
      } else if (act === "clear") {
        onPick("");
        document.body.removeChild(backdrop);
      } else if (act === "today") {
        onPick(toIsoDate(new Date()));
        document.body.removeChild(backdrop);
      } else if (t.getAttribute("data-iso")) {
        onPick(t.getAttribute("data-iso"));
        document.body.removeChild(backdrop);
      }
    });

    draw();
    document.body.appendChild(backdrop);
  }

  function openOrderDatePicker() {
    var curIso = orderDateInput.getAttribute("data-iso") || "";
    openMiniDatePicker("Дата выдачи заказа", curIso, false, function (pickedIso) {
      orderDateInput.setAttribute("data-iso", pickedIso);
      orderDateInput.value = formatDisplayDate(pickedIso);
      orderDateInput.classList.remove("input-invalid");
    });
  }

  function updateFilterDateUI() {
    if (orderFilterDateFromBtn && orderFilterDateFromLabel) {
      if (orderFilterDateFromIso) {
        orderFilterDateFromLabel.textContent = formatDisplayDate(orderFilterDateFromIso);
        orderFilterDateFromBtn.classList.add("is-active");
        if (orderFilterDateFromClearBtn) orderFilterDateFromClearBtn.classList.remove("hidden");
      } else {
        orderFilterDateFromLabel.textContent = "Выдача с";
        orderFilterDateFromBtn.classList.remove("is-active");
        if (orderFilterDateFromClearBtn) orderFilterDateFromClearBtn.classList.add("hidden");
      }
    }
    if (orderFilterDateToBtn && orderFilterDateToLabel) {
      if (orderFilterDateToIso) {
        orderFilterDateToLabel.textContent = formatDisplayDate(orderFilterDateToIso);
        orderFilterDateToBtn.classList.add("is-active");
        if (orderFilterDateToClearBtn) orderFilterDateToClearBtn.classList.remove("hidden");
      } else {
        orderFilterDateToLabel.textContent = "Выдача по";
        orderFilterDateToBtn.classList.remove("is-active");
        if (orderFilterDateToClearBtn) orderFilterDateToClearBtn.classList.add("hidden");
      }
    }
    if (orderFilterCreatedFromBtn && orderFilterCreatedFromLabel) {
      if (orderFilterCreatedFromIso) {
        orderFilterCreatedFromLabel.textContent = formatDisplayDate(orderFilterCreatedFromIso);
        orderFilterCreatedFromBtn.classList.add("is-active");
        if (orderFilterCreatedFromClearBtn) orderFilterCreatedFromClearBtn.classList.remove("hidden");
      } else {
        orderFilterCreatedFromLabel.textContent = "Заказ с";
        orderFilterCreatedFromBtn.classList.remove("is-active");
        if (orderFilterCreatedFromClearBtn) orderFilterCreatedFromClearBtn.classList.add("hidden");
      }
    }
    if (orderFilterCreatedToBtn && orderFilterCreatedToLabel) {
      if (orderFilterCreatedToIso) {
        orderFilterCreatedToLabel.textContent = formatDisplayDate(orderFilterCreatedToIso);
        orderFilterCreatedToBtn.classList.add("is-active");
        if (orderFilterCreatedToClearBtn) orderFilterCreatedToClearBtn.classList.remove("hidden");
      } else {
        orderFilterCreatedToLabel.textContent = "Заказ по";
        orderFilterCreatedToBtn.classList.remove("is-active");
        if (orderFilterCreatedToClearBtn) orderFilterCreatedToClearBtn.classList.add("hidden");
      }
    }
  }

  orderDateInput.addEventListener("click", openOrderDatePicker);
  orderTypeSelect.addEventListener("change", function () {
    orderExecManualOverride = true;
    applyExecutorSelectColor();
  });
  orderWarehouseSelect.addEventListener("change", function () {
    orderWhManualOverride = true;
    applyWarehouseSelectColor();
  });

  if (orderFilterDateFromBtn) {
    orderFilterDateFromBtn.addEventListener("click", function () {
      openMiniDatePicker("Дата выдачи — С", orderFilterDateFromIso, true, function (pickedIso) {
        orderFilterDateFromIso = pickedIso || "";
        if (orderFilterDateFromIso && orderFilterDateToIso && orderFilterDateFromIso > orderFilterDateToIso) {
          var tmp = orderFilterDateFromIso;
          orderFilterDateFromIso = orderFilterDateToIso;
          orderFilterDateToIso = tmp;
        }
        updateFilterDateUI();
        renderOrdersTable();
      });
    });
  }
  if (orderFilterDateFromClearBtn) {
    orderFilterDateFromClearBtn.addEventListener("click", function () {
      orderFilterDateFromIso = "";
      updateFilterDateUI();
      renderOrdersTable();
    });
  }
  if (orderFilterDateToBtn) {
    orderFilterDateToBtn.addEventListener("click", function () {
      openMiniDatePicker("Дата выдачи — По", orderFilterDateToIso, true, function (pickedIso) {
        orderFilterDateToIso = pickedIso || "";
        if (orderFilterDateFromIso && orderFilterDateToIso && orderFilterDateFromIso > orderFilterDateToIso) {
          var tmp = orderFilterDateFromIso;
          orderFilterDateFromIso = orderFilterDateToIso;
          orderFilterDateToIso = tmp;
        }
        updateFilterDateUI();
        renderOrdersTable();
      });
    });
  }
  if (orderFilterDateToClearBtn) {
    orderFilterDateToClearBtn.addEventListener("click", function () {
      orderFilterDateToIso = "";
      updateFilterDateUI();
      renderOrdersTable();
    });
  }
  if (orderFilterCreatedFromBtn) {
    orderFilterCreatedFromBtn.addEventListener("click", function () {
      openMiniDatePicker("Дата заказа — С", orderFilterCreatedFromIso, true, function (pickedIso) {
        orderFilterCreatedFromIso = pickedIso || "";
        if (orderFilterCreatedFromIso && orderFilterCreatedToIso && orderFilterCreatedFromIso > orderFilterCreatedToIso) {
          var tmp = orderFilterCreatedFromIso;
          orderFilterCreatedFromIso = orderFilterCreatedToIso;
          orderFilterCreatedToIso = tmp;
        }
        updateFilterDateUI();
        renderOrdersTable();
      });
    });
  }
  if (orderFilterCreatedFromClearBtn) {
    orderFilterCreatedFromClearBtn.addEventListener("click", function () {
      orderFilterCreatedFromIso = "";
      updateFilterDateUI();
      renderOrdersTable();
    });
  }
  if (orderFilterCreatedToBtn) {
    orderFilterCreatedToBtn.addEventListener("click", function () {
      openMiniDatePicker("Дата заказа — По", orderFilterCreatedToIso, true, function (pickedIso) {
        orderFilterCreatedToIso = pickedIso || "";
        if (orderFilterCreatedFromIso && orderFilterCreatedToIso && orderFilterCreatedFromIso > orderFilterCreatedToIso) {
          var tmp = orderFilterCreatedFromIso;
          orderFilterCreatedFromIso = orderFilterCreatedToIso;
          orderFilterCreatedToIso = tmp;
        }
        updateFilterDateUI();
        renderOrdersTable();
      });
    });
  }
  if (orderFilterCreatedToClearBtn) {
    orderFilterCreatedToClearBtn.addEventListener("click", function () {
      orderFilterCreatedToIso = "";
      updateFilterDateUI();
      renderOrdersTable();
    });
  }
  if (orderResetFiltersBtn) {
    orderResetFiltersBtn.addEventListener("click", function () {
      if (orderSearchInput) orderSearchInput.value = "";
      orderFilterDateFromIso = "";
      orderFilterDateToIso = "";
      orderFilterCreatedFromIso = "";
      orderFilterCreatedToIso = "";
      updateFilterDateUI();
      if (window.KASSA_MULTISELECT) {
        window.KASSA_MULTISELECT.reset(orderFilterGiftSelect, true);
        window.KASSA_MULTISELECT.reset(orderFilterExecutorSelect, true);
        window.KASSA_MULTISELECT.reset(orderFilterStatusSelect, true);
        window.KASSA_MULTISELECT.reset(orderFilterWarehouseSelect, true);
      } else {
        if (orderFilterGiftSelect) orderFilterGiftSelect.value = "ALL";
        if (orderFilterExecutorSelect) orderFilterExecutorSelect.value = "ALL";
        if (orderFilterStatusSelect) orderFilterStatusSelect.value = "all";
        if (orderFilterWarehouseSelect) orderFilterWarehouseSelect.value = "ALL";
      }
      renderOrdersTable();
    });
  }

  // ==================== КОРОБКИ И ФОТО ЗАКАЗА (СЖАТИЕ + SUPABASE STORAGE) ====================
  function populateOrderBoxesSelect() {
    if (!orderBoxesSelect) return;
    var html = '<option value="0">— (не указано)</option>';
    for (var i = 1; i <= 30; i++) {
      html += '<option value="' + i + '">' + i + " кор.</option>";
    }
    html += '<option value="custom">Своё...</option>';
    orderBoxesSelect.innerHTML = html;
  }

  function setFormBoxesValue(val) {
    var n = Math.max(0, parseIntSafe(val));
    if (!orderBoxesSelect || !orderBoxesInput) return;
    if (n === 0) {
      orderBoxesSelect.value = "0";
      orderBoxesInput.value = "";
      orderBoxesInput.classList.add("hidden");
    } else if (n >= 1 && n <= 30) {
      orderBoxesSelect.value = String(n);
      orderBoxesInput.value = String(n);
      orderBoxesInput.classList.add("hidden");
    } else {
      orderBoxesSelect.value = "custom";
      orderBoxesInput.value = String(n);
      orderBoxesInput.classList.remove("hidden");
    }
  }

  function getFormBoxesValue() {
    if (!orderBoxesSelect) return 0;
    if (orderBoxesSelect.value === "custom") {
      return Math.max(0, parseIntSafe(orderBoxesInput ? orderBoxesInput.value : 0));
    }
    return Math.max(0, parseIntSafe(orderBoxesSelect.value));
  }

  if (orderBoxesSelect) {
    populateOrderBoxesSelect();
    orderBoxesSelect.addEventListener("change", function () {
      if (orderBoxesSelect.value === "custom") {
        if (orderBoxesInput) {
          orderBoxesInput.classList.remove("hidden");
          orderBoxesInput.focus();
        }
      } else {
        if (orderBoxesInput) {
          orderBoxesInput.value = orderBoxesSelect.value === "0" ? "" : orderBoxesSelect.value;
          orderBoxesInput.classList.add("hidden");
        }
      }
    });
  }

  function setFormOrderPhotoUI(previewSrc, statusMsg) {
    if (orderPhotoPreviewWrap && orderPhotoPreviewImg) {
      if (previewSrc) {
        orderPhotoPreviewImg.src = previewSrc;
        orderPhotoPreviewWrap.classList.remove("hidden");
      } else {
        orderPhotoPreviewImg.src = "";
        orderPhotoPreviewWrap.classList.add("hidden");
      }
    }
    if (orderPhotoStatusText) {
      orderPhotoStatusText.textContent = statusMsg || "";
    }
  }

  function compressOrderPhotoViaObjectUrl(file, maxSide) {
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
          var dataUrl = canvas.toDataURL("image/jpeg", 0.82);
          canvas.toBlob(function (blob) {
            canvas.width = 0;
            canvas.height = 0;
            if (!blob) {
              reject(new Error("Ошибка сжатия фото"));
              return;
            }
            resolve({ blob: blob, dataUrl: dataUrl });
          }, "image/jpeg", 0.82);
        } catch (err) {
          URL.revokeObjectURL(objUrl);
          reject(err);
        }
      };
      img.onerror = function () {
        URL.revokeObjectURL(objUrl);
        reject(new Error("Не удалось прочитать фото"));
      };
      img.src = objUrl;
    });
  }

  function compressOrderPhotoFile(file) {
    var maxSide = 1000;
    if (typeof window.createImageBitmap === "function") {
      return window.createImageBitmap(file, { resizeWidth: maxSide, resizeQuality: "medium" })
        .catch(function () {
          return window.createImageBitmap(file);
        })
        .then(function (bitmap) {
          return new Promise(function (resolve, reject) {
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
              var dataUrl = canvas.toDataURL("image/jpeg", 0.82);
              canvas.toBlob(function (blob) {
                canvas.width = 0;
                canvas.height = 0;
                if (!blob) {
                  reject(new Error("Ошибка сжатия фото"));
                  return;
                }
                resolve({ blob: blob, dataUrl: dataUrl });
              }, "image/jpeg", 0.82);
            } catch (err) {
              if (bitmap && bitmap.close) bitmap.close();
              compressOrderPhotoViaObjectUrl(file, maxSide).then(resolve, reject);
            }
          });
        })
        .catch(function () {
          return compressOrderPhotoViaObjectUrl(file, maxSide);
        });
    }
    return compressOrderPhotoViaObjectUrl(file, maxSide);
  }

  function uploadOrderPhotoToSupabase(blob, orderIdHint) {
    var cfg = loadCloudConfig();
    if (!cfg.url || !cfg.key) return Promise.reject(new Error("Нет настроек облака"));
    var getToken = window.KASSA_AUTH && window.KASSA_AUTH.ensureValidToken
      ? window.KASSA_AUTH.ensureValidToken()
      : Promise.resolve(cfg.key);

    var safeId = String(orderIdHint || ("ord_" + Date.now())).replace(/[^a-zA-Z0-9_-]/g, "");
    var filePath = "orders/" + safeId + "_" + Date.now() + ".jpg";
    var uploadUrl = cfg.url.replace(/\/+$/, "") + "/storage/v1/object/product-photos/" + filePath;
    var publicUrl = cfg.url.replace(/\/+$/, "") + "/storage/v1/object/public/product-photos/" + filePath;

    return getToken.then(function (authToken) {
      return fetch(uploadUrl, {
        method: "POST",
        headers: {
          apikey: cfg.key,
          Authorization: "Bearer " + authToken,
          "Content-Type": "image/jpeg",
          "x-upsert": "true"
        },
        body: blob
      }).then(function (res) {
        if (!res.ok) {
          return res.text().then(function (t) {
            throw new Error("Storage HTTP " + res.status + ": " + t.slice(0, 120));
          });
        }
        return publicUrl;
      });
    });
  }

  function handleFormOrderPhotoFile(file) {
    if (!file) return;
    orderFormPhotoCleared = false;
    orderFormPhotoUrl = "";
    orderFormPhotoUploading = true;
    setFormOrderPhotoUI("", "Сжимаю и загружаю фото...");

    orderFormPhotoUploadPromise = compressOrderPhotoFile(file)
      .then(function (res) {
        orderFormLastPhotoBlob = res.blob;
        setFormOrderPhotoUI(res.dataUrl, "Загружаю фото в облако...");
        return uploadOrderPhotoToSupabase(res.blob, editingOrderId || ("ord_" + Date.now()));
      })
      .then(function (publicUrl) {
        orderFormPhotoUploading = false;
        orderFormPhotoUploadPromise = null;
        orderFormPhotoUrl = publicUrl;
        setFormOrderPhotoUI(publicUrl, "Фото загружено ✓");
      })
      .catch(function (err) {
        orderFormPhotoUploading = false;
        orderFormPhotoUploadPromise = null;
        var msg = err && err.message ? err.message : "ошибка сети";
        setFormOrderPhotoUI(orderPhotoPreviewImg ? orderPhotoPreviewImg.src : "", "Не удалось загрузить (" + msg + ")");
      });
  }

  if (orderPhotoCameraInput) {
    orderPhotoCameraInput.addEventListener("click", function () { orderPhotoCameraInput.value = ""; });
    orderPhotoCameraInput.addEventListener("change", function () {
      var f = orderPhotoCameraInput.files && orderPhotoCameraInput.files[0];
      if (f) handleFormOrderPhotoFile(f);
    });
  }
  if (orderPhotoGalleryInput) {
    orderPhotoGalleryInput.addEventListener("click", function () { orderPhotoGalleryInput.value = ""; });
    orderPhotoGalleryInput.addEventListener("change", function () {
      var f = orderPhotoGalleryInput.files && orderPhotoGalleryInput.files[0];
      if (f) handleFormOrderPhotoFile(f);
    });
  }
  if (orderPhotoClearBtn) {
    orderPhotoClearBtn.addEventListener("click", function () {
      orderFormPhotoUrl = "";
      orderFormLastPhotoBlob = null;
      orderFormPhotoCleared = true;
      orderFormPhotoUploading = false;
      orderFormPhotoUploadPromise = null;
      setFormOrderPhotoUI("", "");
    });
  }
  if (orderPhotoPreviewImg) {
    orderPhotoPreviewImg.addEventListener("click", function () {
      if (orderPhotoPreviewImg.src) openOrderPhotoLightbox(orderPhotoPreviewImg.src, "Фото заказа");
    });
  }

  function openOrderPhotoLightbox(url, caption) {
    if (!orderPhotoLightbox || !orderPhotoLightboxImg || !url) return;
    orderPhotoLightboxImg.src = url;
    if (orderPhotoLightboxCaption) orderPhotoLightboxCaption.textContent = caption || "Фото заказа";
    orderPhotoLightbox.classList.remove("hidden");
  }

  function closeOrderPhotoLightbox() {
    if (orderPhotoLightbox) orderPhotoLightbox.classList.add("hidden");
    if (orderPhotoLightboxImg) orderPhotoLightboxImg.src = "";
  }

  if (orderPhotoLightboxCloseBtn) orderPhotoLightboxCloseBtn.addEventListener("click", closeOrderPhotoLightbox);
  if (orderPhotoLightbox) {
    orderPhotoLightbox.addEventListener("click", function (e) {
      if (e.target === orderPhotoLightbox) closeOrderPhotoLightbox();
    });
  }

  function findOrderById(id) {
    for (var i = 0; i < orders.length; i++) {
      if (orders[i].id === id) return orders[i];
    }
    return null;
  }

  function openRowPhotoModal(orderId) {
    var o = findOrderById(orderId);
    if (!o || !orderRowPhotoModal) return;
    activeRowPhotoOrderId = orderId;
    if (orderRowPhotoModalTitle) {
      orderRowPhotoModalTitle.textContent = "📷 Фото заказа (" + (o.phone || "без тел.") + ")";
    }
    var hasPhoto = !!(o.photoUrl && String(o.photoUrl).trim());
    if (orderRowPhotoViewBtn) orderRowPhotoViewBtn.classList.toggle("hidden", !hasPhoto);
    if (orderRowPhotoDeleteBtn) orderRowPhotoDeleteBtn.classList.toggle("hidden", !hasPhoto);
    orderRowPhotoModal.classList.remove("hidden");
  }

  function closeRowPhotoModal() {
    if (orderRowPhotoModal) orderRowPhotoModal.classList.add("hidden");
  }

  function uploadPhotoForRowOrder(orderId, file) {
    if (!orderId || !file) return;
    var o = findOrderById(orderId);
    if (!o) return;
    closeRowPhotoModal();

    var rowBtn = ordersTableBody.querySelector('[data-ord-photo-btn="' + orderId + '"]');
    if (rowBtn) {
      rowBtn.disabled = true;
      rowBtn.textContent = "⏳";
    }

    compressOrderPhotoFile(file)
      .then(function (res) {
        return uploadOrderPhotoToSupabase(res.blob, orderId);
      })
      .then(function (publicUrl) {
        var target = findOrderById(orderId);
        if (!target) return;
        target.photoUrl = publicUrl;
        saveOrders();
        renderOrdersTable();
        cloudFetch("gift_orders", "POST", mapOrderToCloud(target)).catch(function () {});
        syncOrdersToGoogleSheets();
      })
      .catch(function (err) {
        if (rowBtn) {
          rowBtn.disabled = false;
          rowBtn.textContent = "📷";
        }
        alert("Не удалось загрузить фото заказа: " + (err && err.message ? err.message : "ошибка сети"));
      });
  }

  if (orderRowPhotoCloseBtn) orderRowPhotoCloseBtn.addEventListener("click", closeRowPhotoModal);
  if (orderRowPhotoModal) {
    orderRowPhotoModal.addEventListener("click", function (e) {
      if (e.target === orderRowPhotoModal) closeRowPhotoModal();
    });
  }
  if (orderRowPhotoCameraInput) {
    orderRowPhotoCameraInput.addEventListener("click", function () { orderRowPhotoCameraInput.value = ""; });
    orderRowPhotoCameraInput.addEventListener("change", function () {
      var f = orderRowPhotoCameraInput.files && orderRowPhotoCameraInput.files[0];
      if (f && activeRowPhotoOrderId) uploadPhotoForRowOrder(activeRowPhotoOrderId, f);
    });
  }
  if (orderRowPhotoGalleryInput) {
    orderRowPhotoGalleryInput.addEventListener("click", function () { orderRowPhotoGalleryInput.value = ""; });
    orderRowPhotoGalleryInput.addEventListener("change", function () {
      var f = orderRowPhotoGalleryInput.files && orderRowPhotoGalleryInput.files[0];
      if (f && activeRowPhotoOrderId) uploadPhotoForRowOrder(activeRowPhotoOrderId, f);
    });
  }
  if (orderRowPhotoViewBtn) {
    orderRowPhotoViewBtn.addEventListener("click", function () {
      var o = activeRowPhotoOrderId ? findOrderById(activeRowPhotoOrderId) : null;
      closeRowPhotoModal();
      if (o && o.photoUrl) openOrderPhotoLightbox(o.photoUrl, "Фото заказа · " + (o.phone || ""));
    });
  }
  if (orderRowPhotoDeleteBtn) {
    orderRowPhotoDeleteBtn.addEventListener("click", function () {
      var o = activeRowPhotoOrderId ? findOrderById(activeRowPhotoOrderId) : null;
      closeRowPhotoModal();
      if (!o) return;
      if (!confirm("Удалить фото этого заказа?")) return;
      o.photoUrl = "";
      saveOrders();
      renderOrdersTable();
      cloudFetch("gift_orders", "POST", mapOrderToCloud(o)).catch(function () {});
      syncOrdersToGoogleSheets();
    });
  }

  function resetOrderForm() {
    editingOrderId = null;
    orderPhoneInput.value = "";
    orderCommentInput.value = "";
    orderStatusSelect.value = "Принят";
    setFormBoxesValue(0);
    orderFormPhotoUrl = "";
    orderFormLastPhotoBlob = null;
    orderFormPhotoCleared = false;
    orderFormPhotoUploading = false;
    orderFormPhotoUploadPromise = null;
    setFormOrderPhotoUI("", "");

    // По умолчанию для нового заказа дата выдачи пустая (обязательна к выбору)
    orderDateInput.setAttribute("data-iso", "");
    orderDateInput.value = "";
    orderDateInput.classList.remove("input-invalid");

    orderWhManualOverride = false;
    orderExecManualOverride = false;
    if (catalog.types.length) orderTypeSelect.value = catalog.types[0];
    applyExecutorSelectColor();
    if (catalog.warehouses.length) orderWarehouseSelect.value = catalog.warehouses[0];
    applyWarehouseSelectColor();

    setOrderItemRows([null]);
    var firstGiftSel = orderItemsContainer.querySelector(".order-item-gift");
    if (firstGiftSel && firstGiftSel.value) {
      applyGiftDefaultBindings(firstGiftSel.value, true);
    }
    checkDuplicatePhone();

    orderCancelEditBtn.classList.add("hidden");
    orderSubmitBtn.textContent = "Сохранить заказ";
  }

  orderResetBtn.addEventListener("click", resetOrderForm);
  orderCancelEditBtn.addEventListener("click", resetOrderForm);

  // Сохранение / обновление заказа
  orderForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var phone = normalizePhone(orderPhoneInput.value);
    if (!phone || phone.length < 5) {
      alert("Введите корректный номер телефона (только цифры, минимум 5 цифр).");
      orderPhoneInput.focus();
      return;
    }

    var rowEls = orderItemsContainer.querySelectorAll(".order-item-row");
    var items = [];
    var grandTotal = 0;
    var totalQty = 0;
    for (var i = 0; i < rowEls.length; i++) {
      var row = rowEls[i];
      var gName = row.querySelector(".order-item-gift").value;
      var q = Math.max(1, parseIntSafe(row.querySelector(".order-item-qty-input").value));
      var p = Math.max(0, parseIntSafe(row.querySelector(".order-item-price").value));
      var itemTotal = q * p;
      items.push({
        giftName: gName,
        qty: q,
        price: p,
        total: itemTotal
      });
      grandTotal += itemTotal;
      totalQty += q;
    }

    var deliveryDate = (orderDateInput.getAttribute("data-iso") || "").trim();
    if (!deliveryDate) {
      orderDateInput.classList.add("input-invalid");
      alert("Пожалуйста, выберите дату выдачи заказа.");
      openOrderDatePicker();
      return;
    }
    orderDateInput.classList.remove("input-invalid");
    var existing = null;
    if (editingOrderId) {
      for (var k = 0; k < orders.length; k++) {
        if (orders[k].id === editingOrderId) {
          existing = orders[k];
          break;
        }
      }
    }

    var finalizeOrderSave = function () {
      var finalPhotoUrl = orderFormPhotoUrl || "";
      if (!finalPhotoUrl && existing && existing.photoUrl && !orderFormPhotoCleared) {
        finalPhotoUrl = existing.photoUrl;
      }

      var payload = {
        id: editingOrderId || ("ord_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7)),
        phone: phone,
        orderType: orderTypeSelect.value || "",
        giftName: items.length > 1 ? items.map(function (it) { return it.giftName; }).join(", ") : items[0].giftName,
        qty: totalQty,
        price: items[0].price,
        total: grandTotal,
        boxes: getFormBoxesValue(),
        photoUrl: finalPhotoUrl,
        deliveryDate: deliveryDate,
        warehouse: orderWarehouseSelect.value || "",
        status: normalizeStatus(orderStatusSelect.value || "Принят"),
        comment: orderCommentInput.value.trim(),
        createdAt: existing ? existing.createdAt : Date.now(),
        items: items
      };

      if (editingOrderId) {
        for (var j = 0; j < orders.length; j++) {
          if (orders[j].id === editingOrderId) {
            orders[j] = payload;
            break;
          }
        }
      } else {
        orders.push(payload);
      }

      saveOrders();
      populateOrderDropdowns();
      resetOrderForm();
      renderOrdersTable();
      renderGiftsDashboard();

      cloudFetch("gift_orders", "POST", mapOrderToCloud(payload)).catch(function () {});
      syncOrdersToGoogleSheets();
    };

    if (orderFormSubmitting) return;
    var needsPhotoWait = orderFormPhotoUploading || (!orderFormPhotoUrl && !orderFormPhotoCleared && orderFormLastPhotoBlob);
    if (needsPhotoWait) {
      orderFormSubmitting = true;
      var origBtnTxt = orderSubmitBtn ? orderSubmitBtn.textContent : "Сохранить заказ";
      if (orderSubmitBtn) {
        orderSubmitBtn.disabled = true;
        orderSubmitBtn.textContent = "Загружаю фото...";
      }
      var waitP = orderFormPhotoUploadPromise
        ? orderFormPhotoUploadPromise
        : uploadOrderPhotoToSupabase(orderFormLastPhotoBlob, editingOrderId || ("ord_" + Date.now())).then(function (u) {
            orderFormPhotoUrl = u;
          });
      waitP
        .then(function () {
          orderFormSubmitting = false;
          if (orderSubmitBtn) {
            orderSubmitBtn.disabled = false;
            orderSubmitBtn.textContent = origBtnTxt;
          }
          finalizeOrderSave();
        })
        .catch(function () {
          orderFormSubmitting = false;
          if (orderSubmitBtn) {
            orderSubmitBtn.disabled = false;
            orderSubmitBtn.textContent = origBtnTxt;
          }
          if (confirm("Не удалось загрузить фото заказа в облако. Сохранить заказ без фото?")) {
            finalizeOrderSave();
          }
        });
      return;
    }

    finalizeOrderSave();
  });

  function statusBadgeClass(st) {
    var norm = normalizeStatus(st);
    if (norm === "Выдан") return "status-badge is-done";
    if (norm === "Собран") return "status-badge is-ready";
    return "status-badge is-new";
  }

  function buildOrderNumberMap() {
    var chrono = orders.slice().sort(function (a, b) {
      var ta = Number(a.createdAt) || 0;
      var tb = Number(b.createdAt) || 0;
      if (ta !== tb) return ta - tb;
      return String(a.id).localeCompare(String(b.id));
    });
    var map = {};
    for (var i = 0; i < chrono.length; i++) {
      map[chrono[i].id] = i + 1;
    }
    return map;
  }

  function updateSortHeadersUI() {
    if (!ordersTable) return;
    var ths = ordersTable.querySelectorAll("th.sortable-th");
    for (var i = 0; i < ths.length; i++) {
      var th = ths[i];
      var key = th.getAttribute("data-sort");
      var arrow = th.querySelector(".sort-arrow");
      if (key === sortKey) {
        th.classList.add("is-sorted");
        if (arrow) arrow.textContent = sortDir === "asc" ? "▲" : "▼";
      } else {
        th.classList.remove("is-sorted");
        if (arrow) arrow.textContent = "";
      }
    }
  }

  function getSortValue(o, key, numMap) {
    if (key === "num") return numMap[o.id] || 0;
    if (key === "createdAt") return Number(o.createdAt) || 0;
    if (key === "deliveryDate") return o.deliveryDate || "";
    if (key === "phone") return normalizePhone(o.phone);
    if (key === "giftName") return getOrderGiftsSummaryText(o).toLowerCase();
    if (key === "qty") return getOrderTotalQty(o);
    if (key === "boxes") return Math.max(0, parseIntSafe(o.boxes));
    if (key === "price") {
      var items = getOrderItems(o);
      return items.length ? parseIntSafe(items[0].price) : 0;
    }
    if (key === "total") return parseIntSafe(o.total);
    if (key === "warehouse") return (o.warehouse || "").toLowerCase();
    return numMap[o.id] || 0;
  }

  function buildInlineStatusOptionsHtml(currentStatus) {
    var norm = normalizeStatus(currentStatus);
    var html = "";
    for (var i = 0; i < STATUS_LIST.length; i++) {
      var st = STATUS_LIST[i];
      var sel = st === norm ? " selected" : "";
      html += '<option value="' + escapeHtml(st) + '"' + sel + ">" + escapeHtml(st) + "</option>";
    }
    return html;
  }

  function getOrderCreatedIso(o) {
    if (!o) return "";
    if (o.orderDate && /^\d{4}-\d{2}-\d{2}$/.test(String(o.orderDate))) {
      return String(o.orderDate);
    }
    if (o.createdAt) {
      var d = new Date(Number(o.createdAt) || o.createdAt);
      if (!isNaN(d.getTime())) return toIsoDate(d);
    }
    return "";
  }

  function renderOrdersTable() {
    var q = (orderSearchInput.value || "").trim().toLowerCase();
    var fGifts = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(orderFilterGiftSelect)
      : (orderFilterGiftSelect && orderFilterGiftSelect.value && orderFilterGiftSelect.value.toUpperCase() !== "ALL" ? [orderFilterGiftSelect.value] : []);
    var fExecs = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(orderFilterExecutorSelect)
      : (orderFilterExecutorSelect && orderFilterExecutorSelect.value && orderFilterExecutorSelect.value.toUpperCase() !== "ALL" ? [orderFilterExecutorSelect.value] : []);
    var fStatuses = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(orderFilterStatusSelect)
      : (orderFilterStatusSelect && orderFilterStatusSelect.value && orderFilterStatusSelect.value.toUpperCase() !== "ALL" ? [orderFilterStatusSelect.value] : []);
    var fWhs = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(orderFilterWarehouseSelect)
      : (orderFilterWarehouseSelect && orderFilterWarehouseSelect.value && orderFilterWarehouseSelect.value.toUpperCase() !== "ALL" ? [orderFilterWarehouseSelect.value] : []);

    if (orderMobileFiltersBadge && orderMobileFiltersToggleBtn) {
      var activeFilterCount = 0;
      if (orderFilterDateFromIso || orderFilterDateToIso) activeFilterCount++;
      if (orderFilterCreatedFromIso || orderFilterCreatedToIso) activeFilterCount++;
      if (fGifts.length > 0) activeFilterCount++;
      if (fExecs.length > 0) activeFilterCount++;
      if (fStatuses.length > 0) activeFilterCount++;
      if (fWhs.length > 0) activeFilterCount++;
      orderMobileFiltersBadge.textContent = String(activeFilterCount);
      orderMobileFiltersBadge.classList.toggle("hidden", activeFilterCount === 0);
      orderMobileFiltersToggleBtn.classList.toggle("has-active", activeFilterCount > 0);
    }

    var numMap = buildOrderNumberMap();
    var phoneCounts = getPhoneCounts();

    updateSortHeadersUI();

    var filtered = orders.filter(function (o) {
      var oSt = normalizeStatus(o.status);
      if (orderFilterDateFromIso && (!o.deliveryDate || o.deliveryDate < orderFilterDateFromIso)) return false;
      if (orderFilterDateToIso && (!o.deliveryDate || o.deliveryDate > orderFilterDateToIso)) return false;
      if (orderFilterCreatedFromIso || orderFilterCreatedToIso) {
        var oCreated = getOrderCreatedIso(o);
        if (orderFilterCreatedFromIso && (!oCreated || oCreated < orderFilterCreatedFromIso)) return false;
        if (orderFilterCreatedToIso && (!oCreated || oCreated > orderFilterCreatedToIso)) return false;
      }
      if (fGifts.length > 0) {
        var oItems = getOrderItems(o);
        var hasGift = false;
        for (var gi = 0; gi < oItems.length; gi++) {
          if (fGifts.indexOf(oItems[gi].giftName || "") !== -1) {
            hasGift = true;
            break;
          }
        }
        if (!hasGift) return false;
      }
      if (fExecs.length > 0 && fExecs.indexOf(o.orderType || "") === -1) return false;
      if (fStatuses.length > 0 && fStatuses.indexOf(oSt) === -1) return false;
      if (fWhs.length > 0 && fWhs.indexOf(o.warehouse || "") === -1) return false;
      if (q) {
        var hay = [
          String(numMap[o.id] || ""),
          o.phone,
          getOrderGiftsSummaryText(o),
          o.orderType,
          o.warehouse,
          o.comment
        ].join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    filtered.sort(function (a, b) {
      var va = getSortValue(a, sortKey, numMap);
      var vb = getSortValue(b, sortKey, numMap);
      var cmp = 0;
      if (typeof va === "number" && typeof vb === "number") {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), "ru");
      }
      if (cmp === 0) {
        cmp = (numMap[a.id] || 0) - (numMap[b.id] || 0);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    // Подсчёт строки итогов по текущей выборке (если выбран конкретный подарок — считаем именно его)
    var sumOrdersCount = 0;
    var sumTotalQty = 0;
    var sumTotalBoxes = 0;
    var sumTotalMoney = 0;
    var sumByGift = {};
    var isSpecificGiftFilter = fGifts.length > 0;
    for (var sIdx = 0; sIdx < filtered.length; sIdx++) {
      var so = filtered[sIdx];
      var soSt = normalizeStatus(so.status);
      if (fStatuses.length === 0 && soSt === "Отменён") continue;
      sumOrdersCount += 1;
      sumTotalBoxes += Math.max(0, parseIntSafe(so.boxes));
      var sItems = getOrderItems(so);
      if (isSpecificGiftFilter) {
        for (var si1 = 0; si1 < sItems.length; si1++) {
          var sgName1 = sItems[si1].giftName || "Без названия";
          if (fGifts.indexOf(sgName1) === -1) continue;
          var sgQty1 = parseIntSafe(sItems[si1].qty) || 1;
          var sgSum1 = parseIntSafe(sItems[si1].total);
          sumTotalQty += sgQty1;
          sumTotalMoney += sgSum1;
          sumByGift[sgName1] = (sumByGift[sgName1] || 0) + sgQty1;
        }
      } else {
        sumTotalMoney += parseIntSafe(so.total);
        for (var si = 0; si < sItems.length; si++) {
          var sgName = sItems[si].giftName || "Без названия";
          var sgQty = parseIntSafe(sItems[si].qty) || 1;
          sumTotalQty += sgQty;
          sumByGift[sgName] = (sumByGift[sgName] || 0) + sgQty;
        }
      }
    }

    var orderedGiftKeys = [];
    for (var cg = 0; cg < catalog.gifts.length; cg++) {
      var catG = catalog.gifts[cg].name;
      if (sumByGift[catG]) orderedGiftKeys.push(catG);
    }
    var extraKeys = Object.keys(sumByGift);
    for (var ek = 0; ek < extraKeys.length; ek++) {
      if (orderedGiftKeys.indexOf(extraKeys[ek]) === -1) orderedGiftKeys.push(extraKeys[ek]);
    }

    var giftBreakdownInlineHtml = orderedGiftKeys
      .map(function (gk) {
        return (
          '<span class="orders-totals-gift-item">' +
          renderGiftBadgeHtml(gk) +
          " <strong>" + formatPlainNumber(sumByGift[gk]) + " шт.</strong>" +
          "</span>"
        );
      })
      .join("");

    if (ordersTotalsBar) {
      ordersTotalsBar.innerHTML =
        '<div class="orders-totals-main">' +
          "<span>Заказов: <strong>" + sumOrdersCount + "</strong></span>" +
          "<span>Всего подарков: <strong>" + formatPlainNumber(sumTotalQty) + " шт.</strong></span>" +
          "<span>Коробок: <strong>" + formatPlainNumber(sumTotalBoxes) + " кор.</strong></span>" +
          "<span>Сумма: <strong>" + formatMoney(sumTotalMoney) + "</strong></span>" +
        "</div>" +
        (giftBreakdownInlineHtml
          ? '<div class="orders-totals-gifts">' + giftBreakdownInlineHtml + "</div>"
          : "");
    }

    lastOrdersFilteredSnapshot = {
      rows: filtered.slice(),
      numMap: numMap,
      ordersCount: sumOrdersCount,
      totalQty: sumTotalQty,
      totalBoxes: sumTotalBoxes,
      totalMoney: sumTotalMoney
    };

    if (!filtered.length) {
      ordersTableBody.innerHTML =
        '<tr><td colspan="11" class="empty-state">Заказы не найдены. Измените фильтр или добавьте заказ выше.</td></tr>';
      if (ordersTableFoot) ordersTableFoot.innerHTML = "";
      return;
    }

    var html = "";
    for (var i = 0; i < filtered.length; i++) {
      var o = filtered[i];
      var ordNum = numMap[o.id] || (i + 1);
      var normPhone = normalizePhone(o.phone);
      var dupCount = normPhone ? (phoneCounts[normPhone] || 0) : 0;
      var isDup = dupCount > 1;
      var normSt = normalizeStatus(o.status);
      var rowBg = getStatusColor(normSt);

      var items = getOrderItems(o);
      var totalQty = getOrderTotalQty(o);

      var giftHtml = "";
      var priceHtml = "";
      if (items.length === 1) {
        giftHtml = renderGiftBadgeHtml(items[0].giftName);
        priceHtml = formatMoney(items[0].price);
      } else {
        giftHtml = items
          .map(function (it) {
            return (
              '<span class="sub-line">' +
              renderGiftBadgeHtml(it.giftName) +
              " × <strong>" +
              it.qty +
              "</strong> шт.</span>"
            );
          })
          .join("");
        priceHtml = '<span class="cell-sub">по позициям</span>';
      }

      var dupBadge = isDup
        ? ' <span class="dup-phone-badge" title="Повторный номер телефона в базе">повтор ×' + dupCount + "</span>"
        : "";

      html +=
        '<tr class="order-colored-row" style="background-color: ' + escapeHtml(rowBg) + ';">' +
          '<td class="order-num-cell">' + ordNum + "</td>" +
          '<td style="white-space: nowrap; font-variant-numeric: tabular-nums;">' + formatCreatedDateTimeHtml(o.createdAt) + "</td>" +
          '<td style="white-space: nowrap;"><strong>' + escapeHtml(formatDisplayDate(o.deliveryDate)) + "</strong></td>" +
          "<td>" +
            "<div><strong>" + escapeHtml(o.phone) + "</strong>" + dupBadge + "</div>" +
            (o.orderType ? '<span class="cell-sub">Исп.: ' + renderExecutorColoredHtml(o.orderType) + "</span>" : "") +
          "</td>" +
          "<td>" +
            giftHtml +
            (o.comment ? '<span class="cell-sub cell-comment">' + escapeHtml(o.comment) + "</span>" : "") +
          "</td>" +
          '<td class="num"><strong>' + formatPlainNumber(totalQty) + "</strong> шт.</td>" +
          '<td class="num">' +
            '<select class="order-boxes-select' + (parseIntSafe(o.boxes) > 0 ? " has-boxes" : "") + '" data-ord-boxes="' + escapeHtml(o.id) + '" aria-label="Коробок в заказе">' +
              buildInlineBoxesOptionsHtml(o.boxes) +
            "</select>" +
          "</td>" +
          '<td class="num">' + priceHtml + "</td>" +
          '<td class="num col-total">' + formatMoney(o.total) + "</td>" +
          "<td>" +
            '<select class="order-warehouse-select" data-ord-wh="' + escapeHtml(o.id) + '" style="color: ' + escapeHtml(getWarehouseColor(o.warehouse)) + "; border-color: " + escapeHtml(getWarehouseColor(o.warehouse)) + ';" aria-label="Склад заказа">' +
              buildInlineWarehouseOptionsHtml(o.warehouse) +
            "</select>" +
            '<select class="order-status-select" data-ord-status="' + escapeHtml(o.id) + '" aria-label="Статус заказа">' +
              buildInlineStatusOptionsHtml(normSt) +
            "</select>" +
          "</td>" +
          "<td>" +
            '<div class="row-actions-group">' +
              (o.photoUrl
                ? '<img src="' + escapeHtml(o.photoUrl) + '" class="ord-row-thumb" data-ord-photo-view="' + escapeHtml(o.id) + '" alt="Фото" title="Открыть фото заказа">'
                : "") +
              '<button type="button" class="ord-row-photo-btn' + (o.photoUrl ? " has-photo" : "") + '" data-ord-photo-btn="' + escapeHtml(o.id) + '" title="' + (o.photoUrl ? "Заменить или удалить фото заказа" : "Добавить фото заказа") + '">📷</button>' +
              (normSt !== "Выдан"
                ? '<button type="button" class="row-done-btn" data-ord-done="' + escapeHtml(o.id) + '" title="Отметить выданным">✓</button>'
                : "") +
              '<button type="button" class="row-edit-btn" data-ord-edit="' + escapeHtml(o.id) + '" title="Редактировать">Изм.</button>' +
              '<button type="button" class="row-delete-btn" data-ord-del="' + escapeHtml(o.id) + '" title="Удалить">✕</button>' +
            "</div>" +
          "</td>" +
        "</tr>";
    }
    ordersTableBody.innerHTML = html;

    if (ordersTableFoot) {
      ordersTableFoot.innerHTML =
        '<tr class="orders-tfoot-row">' +
          '<td colspan="4">ИТОГО (' + sumOrdersCount + " зак.)</td>" +
          "<td>" +
            (giftBreakdownInlineHtml
              ? '<div class="orders-totals-gifts">' + giftBreakdownInlineHtml + "</div>"
              : "") +
          "</td>" +
          '<td class="num"><strong>' + formatPlainNumber(sumTotalQty) + "</strong> шт.</td>" +
          '<td class="num"><strong>' + formatPlainNumber(sumTotalBoxes) + "</strong> кор.</td>" +
          '<td class="num"></td>' +
          '<td class="num col-total">' + formatMoney(sumTotalMoney) + "</td>" +
          '<td colspan="2"></td>' +
        "</tr>";
    }
  }

  if (ordersTable) {
    var sortableThs = ordersTable.querySelectorAll("th.sortable-th");
    for (var sth = 0; sth < sortableThs.length; sth++) {
      sortableThs[sth].addEventListener("click", function () {
        var clickedKey = this.getAttribute("data-sort");
        if (!clickedKey) return;
        if (sortKey === clickedKey) {
          sortDir = sortDir === "asc" ? "desc" : "asc";
        } else {
          sortKey = clickedKey;
          sortDir = "asc";
        }
        renderOrdersTable();
      });
    }
  }

  function buildInlineBoxesOptionsHtml(currentBoxes) {
    var cur = Math.max(0, parseIntSafe(currentBoxes));
    var html = '<option value="0"' + (cur === 0 ? " selected" : "") + ">—</option>";
    for (var i = 1; i <= 30; i++) {
      html += '<option value="' + i + '"' + (cur === i ? " selected" : "") + ">" + i + " кор.</option>";
    }
    if (cur > 30) {
      html += '<option value="' + cur + '" selected>' + cur + " кор.</option>";
    }
    html += '<option value="custom">Своё...</option>';
    return html;
  }

  function updateOrderBoxes(id, rawVal) {
    var target = findOrderById(id);
    if (!target) return;
    var nextVal = 0;
    if (rawVal === "custom") {
      var entered = prompt("Введите количество коробок для заказа:", String(target.boxes || ""));
      if (entered === null) {
        renderOrdersTable();
        return;
      }
      nextVal = Math.max(0, parseIntSafe(entered));
    } else {
      nextVal = Math.max(0, parseIntSafe(rawVal));
    }
    target.boxes = nextVal;
    saveOrders();
    renderOrdersTable();
    cloudFetch("gift_orders", "POST", mapOrderToCloud(target)).catch(function () {});
    syncOrdersToGoogleSheets();
  }

  function buildInlineWarehouseOptionsHtml(currentWh) {
    var list = (catalog && catalog.warehouses ? catalog.warehouses.slice() : []);
    var cur = String(currentWh || "").trim();
    if (cur && list.indexOf(cur) === -1) {
      list.unshift(cur);
    }
    var html = "";
    for (var i = 0; i < list.length; i++) {
      var w = list[i];
      html += '<option value="' + escapeHtml(w) + '"' + (w === cur ? " selected" : "") + ">" + escapeHtml(w) + "</option>";
    }
    return html;
  }

  function updateOrderWarehouse(id, nextWh) {
    for (var i = 0; i < orders.length; i++) {
      if (orders[i].id === id) {
        orders[i].warehouse = String(nextWh || "").trim();
        saveOrders();
        renderOrdersTable();
        renderGiftsDashboard();
        cloudFetch("gift_orders", "POST", mapOrderToCloud(orders[i])).catch(function () {});
        syncOrdersToGoogleSheets();
        break;
      }
    }
  }

  function updateOrderStatus(id, nextStatus) {
    for (var i = 0; i < orders.length; i++) {
      if (orders[i].id === id) {
        orders[i].status = normalizeStatus(nextStatus);
        saveOrders();
        renderOrdersTable();
        renderGiftsDashboard();
        cloudFetch("gift_orders", "POST", mapOrderToCloud(orders[i])).catch(function () {});
        syncOrdersToGoogleSheets();
        break;
      }
    }
  }

  ordersTableBody.addEventListener("change", function (e) {
    var boxId = e.target && e.target.getAttribute("data-ord-boxes");
    if (boxId) {
      updateOrderBoxes(boxId, e.target.value);
      return;
    }
    var whId = e.target && e.target.getAttribute("data-ord-wh");
    if (whId) {
      updateOrderWarehouse(whId, e.target.value);
      return;
    }
    var statusId = e.target && e.target.getAttribute("data-ord-status");
    if (statusId) {
      updateOrderStatus(statusId, e.target.value);
    }
  });

  ordersTableBody.addEventListener("click", function (e) {
    var photoViewId = e.target && e.target.getAttribute("data-ord-photo-view");
    if (photoViewId) {
      var oPv = findOrderById(photoViewId);
      if (oPv && oPv.photoUrl) {
        openOrderPhotoLightbox(oPv.photoUrl, "Фото заказа · " + (oPv.phone || ""));
      }
      return;
    }

    var photoBtnId = e.target && e.target.getAttribute("data-ord-photo-btn");
    if (photoBtnId) {
      openRowPhotoModal(photoBtnId);
      return;
    }

    var doneId = e.target && e.target.getAttribute("data-ord-done");
    if (doneId) {
      updateOrderStatus(doneId, "Выдан");
      return;
    }

    var editId = e.target && e.target.getAttribute("data-ord-edit");
    if (editId) {
      for (var i = 0; i < orders.length; i++) {
        if (orders[i].id === editId) {
          var o = orders[i];
          editingOrderId = o.id;
          orderPhoneInput.value = o.phone || "";
          if (o.orderType) {
            if (catalog.types.indexOf(o.orderType) === -1) {
              var optT = document.createElement("option");
              optT.value = o.orderType;
              optT.textContent = o.orderType;
              orderTypeSelect.appendChild(optT);
            }
            orderTypeSelect.value = o.orderType;
          }
          setOrderItemRows(getOrderItems(o));
          applyExecutorSelectColor();
          orderDateInput.setAttribute("data-iso", o.deliveryDate || "");
          orderDateInput.value = formatDisplayDate(o.deliveryDate || "");
          orderDateInput.classList.remove("input-invalid");
          if (o.warehouse) {
            if (catalog.warehouses.indexOf(o.warehouse) === -1) {
              var optW = document.createElement("option");
              optW.value = o.warehouse;
              optW.textContent = o.warehouse;
              orderWarehouseSelect.appendChild(optW);
            }
            orderWarehouseSelect.value = o.warehouse;
          }
          orderStatusSelect.value = normalizeStatus(o.status || "Принят");
          orderCommentInput.value = o.comment || "";
          setFormBoxesValue(o.boxes || 0);
          orderFormPhotoUrl = o.photoUrl || "";
          orderFormLastPhotoBlob = null;
          orderFormPhotoCleared = false;
          orderFormPhotoUploading = false;
          orderFormPhotoUploadPromise = null;
          setFormOrderPhotoUI(orderFormPhotoUrl, orderFormPhotoUrl ? "Фото заказа прикреплено" : "");
          checkDuplicatePhone();
          orderCancelEditBtn.classList.remove("hidden");
          orderSubmitBtn.textContent = "Обновить заказ";
          window.scrollTo({ top: 0, behavior: "smooth" });
          break;
        }
      }
      return;
    }

    var delId = e.target && e.target.getAttribute("data-ord-del");
    if (delId) {
      var removedOrder = null;
      for (var di = 0; di < orders.length; di++) {
        if (orders[di].id === delId) {
          removedOrder = orders[di];
          break;
        }
      }
      if (!removedOrder) return;
      if (ordersTrashStore) {
        ordersTrashStore.push(removedOrder);
      }
      orders = orders.filter(function (item) { return item.id !== delId; });
      saveOrders();
      checkDuplicatePhone();
      renderOrdersTable();
      renderGiftsDashboard();
      cloudFetch("gift_orders?id=eq." + encodeURIComponent(delId), "DELETE").catch(function () {});
      syncOrdersToGoogleSheets();
    }
  });

  // ==================== КОРЗИНА УДАЛЁННЫХ ЗАКАЗОВ + UNDO ====================
  var lastOrdersFilteredSnapshot = {
    rows: [],
    numMap: {},
    ordersCount: 0,
    totalQty: 0,
    totalMoney: 0
  };

  var ordersTrashStore =
    window.KASSA_TRASH && window.KASSA_TRASH.createStore
      ? window.KASSA_TRASH.createStore({
          storageKey: "ipad_kassa_orders_trash_v1",
          maxItems: 25,
          title: "🗑 Корзина удалённых заказов",
          countElId: "ordersTrashCount",
          openBtnId: "ordersOpenTrashBtn",
          getLabel: function (o) {
            return (o.phone || "Заказ") + " · " + formatDisplayDate(o.deliveryDate);
          },
          getMetaHtml: function (o) {
            return (
              escapeHtml(getOrderGiftsSummaryText(o)) +
              " · <strong>" + escapeHtml(formatMoney(o.total)) + "</strong>" +
              (o.warehouse ? " · " + escapeHtml(o.warehouse) : "")
            );
          },
          onRestore: function (restored) {
            if (!restored || !restored.id) return;
            var exists = false;
            for (var i = 0; i < orders.length; i++) {
              if (orders[i].id === restored.id) { exists = true; break; }
            }
            if (!exists) {
              orders.push(restored);
            }
            saveOrders();
            checkDuplicatePhone();
            renderOrdersTable();
            renderGiftsDashboard();
            cloudFetch("gift_orders", "POST", mapOrderToCloud(restored)).catch(function () {});
            syncOrdersToGoogleSheets();
          }
        })
      : null;

  // ==================== ОТПРАВКА ОТЧЁТА ПО ЗАКАЗАМ В WHATSAPP (PDF) ====================
  var ordersShareWhatsappPdfBtn = document.getElementById("ordersShareWhatsappPdfBtn");

  function resolveOrdersReportPeriod(rows) {
    var minD = "";
    var maxD = "";
    for (var i = 0; i < (rows || []).length; i++) {
      var d = String(rows[i].deliveryDate || "").trim();
      if (!d) continue;
      if (!minD || d < minD) minD = d;
      if (!maxD || d > maxD) maxD = d;
    }
    var today = toIsoDate(new Date());
    var fromIso = orderFilterDateFromIso || minD || today;
    var toIso = orderFilterDateToIso || maxD || fromIso;
    return { from: fromIso, to: toIso };
  }

  function buildOrdersPdfFiltersText() {
    var parts = [];
    if (orderFilterDateFromIso && orderFilterDateToIso) {
      parts.push("Выдача: с " + formatDisplayDate(orderFilterDateFromIso) + " по " + formatDisplayDate(orderFilterDateToIso));
    } else if (orderFilterDateFromIso) {
      parts.push("Выдача с: " + formatDisplayDate(orderFilterDateFromIso));
    } else if (orderFilterDateToIso) {
      parts.push("Выдача по: " + formatDisplayDate(orderFilterDateToIso));
    }
    if (orderFilterCreatedFromIso && orderFilterCreatedToIso) {
      parts.push("Дата заказа: с " + formatDisplayDate(orderFilterCreatedFromIso) + " по " + formatDisplayDate(orderFilterCreatedToIso));
    } else if (orderFilterCreatedFromIso) {
      parts.push("Дата заказа с: " + formatDisplayDate(orderFilterCreatedFromIso));
    } else if (orderFilterCreatedToIso) {
      parts.push("Дата заказа по: " + formatDisplayDate(orderFilterCreatedToIso));
    }
    var ms = window.KASSA_MULTISELECT;
    var fGift = ms ? ms.formatSummary(orderFilterGiftSelect) : (orderFilterGiftSelect && orderFilterGiftSelect.value.toUpperCase() !== "ALL" ? orderFilterGiftSelect.value : "");
    var fExec = ms ? ms.formatSummary(orderFilterExecutorSelect) : (orderFilterExecutorSelect && orderFilterExecutorSelect.value.toUpperCase() !== "ALL" ? orderFilterExecutorSelect.value : "");
    var fSt = ms ? ms.formatSummary(orderFilterStatusSelect) : (orderFilterStatusSelect && orderFilterStatusSelect.value.toUpperCase() !== "ALL" ? orderFilterStatusSelect.value : "");
    var fWh = ms ? ms.formatSummary(orderFilterWarehouseSelect) : (orderFilterWarehouseSelect && orderFilterWarehouseSelect.value.toUpperCase() !== "ALL" ? orderFilterWarehouseSelect.value : "");
    var q = orderSearchInput ? String(orderSearchInput.value || "").trim() : "";
    if (fGift) parts.push("Подарки: " + fGift);
    if (fExec) parts.push("Исполнители: " + fExec);
    if (fSt) parts.push("Статусы: " + fSt);
    if (fWh) parts.push("Склады: " + fWh);
    if (q) parts.push("Поиск: «" + q + "»");
    return parts.length ? parts.join(" · ") : "Все заказы (без фильтров)";
  }

  function preloadOrdersPdfPhotos(rows) {
    var map = {};
    var uniqueUrls = [];
    for (var i = 0; i < rows.length; i++) {
      var u = rows[i] && rows[i].photoUrl ? String(rows[i].photoUrl).trim() : "";
      if (u && uniqueUrls.indexOf(u) === -1) uniqueUrls.push(u);
    }
    if (!uniqueUrls.length) return Promise.resolve(map);

    var tasks = uniqueUrls.map(function (url) {
      return fetch(url, { mode: "cors", credentials: "omit" })
        .then(function (res) {
          if (!res.ok) throw new Error("img-fetch");
          return res.blob();
        })
        .then(function (blob) {
          return new Promise(function (resolve) {
            var reader = new FileReader();
            reader.onload = function () {
              map[url] = reader.result || url;
              resolve();
            };
            reader.onerror = function () {
              map[url] = url;
              resolve();
            };
            reader.readAsDataURL(blob);
          });
        })
        .catch(function () {
          map[url] = url;
        });
    });

    return Promise.all(tasks).then(function () { return map; });
  }

  function waitForPdfImagesLoaded(container) {
    var imgs = container ? container.querySelectorAll("img") : [];
    if (!imgs.length) return Promise.resolve();
    var waiters = [];
    for (var i = 0; i < imgs.length; i++) {
      (function (img) {
        if (img.complete && img.naturalWidth > 0) return;
        waiters.push(new Promise(function (resolve) {
          var done = false;
          var finish = function () {
            if (done) return;
            done = true;
            resolve();
          };
          img.onload = finish;
          img.onerror = finish;
          setTimeout(finish, 3500);
        }));
      })(imgs[i]);
    }
    return Promise.all(waiters);
  }

  function buildOrdersPdfReportNode(snap, period, includePhotos, photoDataMap) {
    var rows = snap.rows || [];
    var numMap = snap.numMap || {};
    var fromTxt = formatDisplayDate(period.from);
    var toTxt = formatDisplayDate(period.to);
    var pMap = photoDataMap || {};
    var totalBoxes = snap.totalBoxes !== undefined ? snap.totalBoxes : 0;

    var rowsHtml = "";
    for (var i = 0; i < rows.length; i++) {
      var o = rows[i];
      var ordNum = numMap[o.id] || (i + 1);
      var qty = getOrderTotalQty(o);
      var bx = Math.max(0, parseIntSafe(o.boxes));
      var normSt = normalizeStatus(o.status);
      var giftsTxt = getOrderGiftsSummaryText(o);
      var photoCellHtml = "";
      if (includePhotos) {
        var pUrl = o.photoUrl ? String(o.photoUrl).trim() : "";
        var imgSrc = pUrl ? (pMap[pUrl] || pUrl) : "";
        photoCellHtml =
          '<td style="border:1px solid #e2dbd0;padding:3px;text-align:center;vertical-align:middle;width:52px;">' +
            (imgSrc
              ? '<img src="' + escapeHtml(imgSrc) + '" crossOrigin="anonymous" style="width:44px;height:44px;object-fit:cover;border-radius:6px;display:block;margin:0 auto;border:1px solid #d5cab9;" alt="">'
              : '<span style="color:#b6a99c;font-size:10px;">—</span>') +
          "</td>";
      }
      rowsHtml +=
        '<tr style="page-break-inside: avoid; break-inside: avoid;">' +
          '<td style="border:1px solid #e2dbd0;padding:5px 6px;text-align:center;white-space:nowrap;">' + ordNum + "</td>" +
          '<td style="border:1px solid #e2dbd0;padding:5px 6px;white-space:nowrap;">' + escapeHtml(formatDisplayDate(o.deliveryDate)) + "</td>" +
          '<td style="border:1px solid #e2dbd0;padding:5px 6px;white-space:nowrap;">' +
            "<strong>" + escapeHtml(o.phone || "—") + "</strong>" +
            (o.orderType ? '<div style="font-size:9.5px;color:#685449;">' + escapeHtml(o.orderType) + "</div>" : "") +
          "</td>" +
          '<td style="border:1px solid #e2dbd0;padding:5px 6px;">' +
            escapeHtml(giftsTxt) +
            (o.comment ? '<div style="font-size:9.5px;color:#685449;margin-top:2px;">' + escapeHtml(o.comment) + "</div>" : "") +
          "</td>" +
          '<td style="border:1px solid #e2dbd0;padding:5px 6px;text-align:right;white-space:nowrap;">' + formatPlainNumber(qty) + " шт.</td>" +
          '<td style="border:1px solid #e2dbd0;padding:5px 6px;text-align:center;white-space:nowrap;">' + (bx > 0 ? (formatPlainNumber(bx) + " кор.") : "—") + "</td>" +
          '<td style="border:1px solid #e2dbd0;padding:5px 6px;text-align:right;font-weight:700;white-space:nowrap;">' + escapeHtml(formatMoney(o.total)) + "</td>" +
          '<td style="border:1px solid #e2dbd0;padding:5px 6px;white-space:nowrap;">' +
            escapeHtml(normSt) +
            (o.warehouse ? '<div style="font-size:9.5px;color:#685449;">' + escapeHtml(o.warehouse) + "</div>" : "") +
          "</td>" +
          photoCellHtml +
        "</tr>";
    }

    var root = document.createElement("div");
    root.style.cssText =
      "width: 100%; background: #ffffff; color: #2d1e17; " +
      "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; " +
      "font-size: 11px; line-height: 1.35; box-sizing: border-box; padding: 2px;";

    root.innerHTML =
      '<div style="border-bottom: 2px solid #1b5e20; padding-bottom: 8px; margin-bottom: 10px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;">' +
          '<div style="font-size:17px;font-weight:800;color:#1b5e20;">Sladosty Evropa — Отчёт по заказам</div>' +
          '<div style="font-size:11px;color:#685449;white-space:nowrap;">Период: с ' + escapeHtml(fromTxt) + " по " + escapeHtml(toTxt) + "</div>" +
        "</div>" +
        '<div style="font-size:10.5px;color:#685449;margin-top:4px;">Фильтры: ' + escapeHtml(buildOrdersPdfFiltersText()) + "</div>" +
      "</div>" +
      '<div style="display:flex;gap:8px;margin-bottom:10px;">' +
        '<div style="flex:1;background:#eef8ff;border:1px solid #bae6fd;border-radius:8px;padding:7px 10px;">' +
          '<div style="font-size:9.5px;color:#0c4a6e;text-transform:uppercase;font-weight:700;">Заказов</div>' +
          '<div style="font-size:14px;font-weight:800;color:#0c4a6e;">' + formatPlainNumber(snap.ordersCount) + "</div>" +
        "</div>" +
        '<div style="flex:1;background:#fff9eb;border:1px solid #fcd34d;border-radius:8px;padding:7px 10px;">' +
          '<div style="font-size:9.5px;color:#92400e;text-transform:uppercase;font-weight:700;">Всего подарков</div>' +
          '<div style="font-size:14px;font-weight:800;color:#92400e;">' + formatPlainNumber(snap.totalQty) + " шт.</div>" +
        "</div>" +
        '<div style="flex:1;background:#f5f3ff;border:1px solid #c4b5fd;border-radius:8px;padding:7px 10px;">' +
          '<div style="font-size:9.5px;color:#5b21b6;text-transform:uppercase;font-weight:700;">Коробок</div>' +
          '<div style="font-size:14px;font-weight:800;color:#5b21b6;">' + formatPlainNumber(totalBoxes) + " кор.</div>" +
        "</div>" +
        '<div style="flex:1;background:#f0fae8;border:1px solid #9bd96e;border-radius:8px;padding:7px 10px;">' +
          '<div style="font-size:9.5px;color:#1b5e20;text-transform:uppercase;font-weight:700;">Итого сумма</div>' +
          '<div style="font-size:14px;font-weight:800;color:#1b5e20;white-space:nowrap;">' + escapeHtml(formatMoney(snap.totalMoney)) + "</div>" +
        "</div>" +
      "</div>" +
      '<table style="width:100%;border-collapse:collapse;font-size:10px;">' +
        "<thead>" +
          '<tr style="background:#1b5e20;color:#ffffff;">' +
            '<th style="border:1px solid #1b5e20;padding:5px;text-align:center;width:28px;">№</th>' +
            '<th style="border:1px solid #1b5e20;padding:5px;text-align:left;white-space:nowrap;">Дата</th>' +
            '<th style="border:1px solid #1b5e20;padding:5px;text-align:left;">Телефон / Исп.</th>' +
            '<th style="border:1px solid #1b5e20;padding:5px;text-align:left;">Подарки / Комментарий</th>' +
            '<th style="border:1px solid #1b5e20;padding:5px;text-align:right;white-space:nowrap;">Кол-во</th>' +
            '<th style="border:1px solid #1b5e20;padding:5px;text-align:center;white-space:nowrap;">Коробок</th>' +
            '<th style="border:1px solid #1b5e20;padding:5px;text-align:right;white-space:nowrap;">Сумма</th>' +
            '<th style="border:1px solid #1b5e20;padding:5px;text-align:left;">Статус / Склад</th>' +
            (includePhotos ? '<th style="border:1px solid #1b5e20;padding:5px;text-align:center;width:52px;">Фото</th>' : "") +
          "</tr>" +
        "</thead>" +
        "<tbody>" + rowsHtml + "</tbody>" +
      "</table>";

    return root;
  }

  function downloadBlobPdf(blob, fileName) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { document.body.removeChild(a); } catch (e) {}
      try { URL.revokeObjectURL(url); } catch (e) {}
    }, 1500);
  }

  function shareOrdersPdfToWhatsapp() {
    if (typeof window.html2pdf !== "function") {
      alert("Библиотека PDF ещё загружается. Попробуйте через пару секунд.");
      return;
    }
    var snap = lastOrdersFilteredSnapshot;
    if (!snap || !snap.rows || !snap.rows.length) {
      alert("Нет заказов по текущему фильтру для выгрузки в PDF.");
      return;
    }

    var includePhotos = ordersPdfWithPhotosToggle ? !!ordersPdfWithPhotosToggle.checked : true;
    var origText = ordersShareWhatsappPdfBtn ? ordersShareWhatsappPdfBtn.textContent : "";
    if (ordersShareWhatsappPdfBtn) {
      ordersShareWhatsappPdfBtn.disabled = true;
      ordersShareWhatsappPdfBtn.textContent = includePhotos ? "Загружаю фото..." : "Готовлю PDF...";
    }

    var period = resolveOrdersReportPeriod(snap.rows);
    var fileName = "Заказы_с_" + formatDisplayDate(period.from) + "_по_" + formatDisplayDate(period.to) + ".pdf";

    var photoPrep = includePhotos ? preloadOrdersPdfPhotos(snap.rows) : Promise.resolve({});

    photoPrep
      .then(function (photoDataMap) {
        if (ordersShareWhatsappPdfBtn) ordersShareWhatsappPdfBtn.textContent = "Готовлю PDF...";
        var reportEl = buildOrdersPdfReportNode(snap, period, includePhotos, photoDataMap);
        return waitForPdfImagesLoaded(reportEl).then(function () {
          var opts = {
            margin: [8, 8, 8, 8],
            filename: fileName,
            image: { type: "jpeg", quality: 0.94 },
            html2canvas: { scale: 2, useCORS: true, allowTaint: false, scrollX: 0, scrollY: 0, backgroundColor: "#ffffff" },
            jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
            pagebreak: { mode: ["css", "legacy"] }
          };
          return window.html2pdf().set(opts).from(reportEl).outputPdf("blob");
        });
      })
      .then(function (pdfBlob) {
        var shared = false;
        try {
          if (typeof File === "function" && navigator.share) {
            var file = new File([pdfBlob], fileName, { type: "application/pdf" });
            if (!navigator.canShare || navigator.canShare({ files: [file] })) {
              shared = true;
              return navigator.share({
                files: [file],
                title: "Отчёт по заказам Sladosty Evropa",
                text: "Заказы с " + formatDisplayDate(period.from) + " по " + formatDisplayDate(period.to)
              }).catch(function (err) {
                if (err && err.name === "AbortError") return;
                downloadBlobPdf(pdfBlob, fileName);
              });
            }
          }
        } catch (e) {}
        if (!shared) {
          downloadBlobPdf(pdfBlob, fileName);
        }
      })
      .catch(function (err) {
        alert("Не удалось сформировать PDF: " + (err && err.message ? err.message : "ошибка"));
      })
      .then(function () {
        if (ordersShareWhatsappPdfBtn) {
          ordersShareWhatsappPdfBtn.disabled = false;
          ordersShareWhatsappPdfBtn.textContent = origText;
        }
      });
  }

  if (ordersShareWhatsappPdfBtn) {
    ordersShareWhatsappPdfBtn.addEventListener("click", shareOrdersPdfToWhatsapp);
  }

  if (syncOrdersSheetBtn) {
    syncOrdersSheetBtn.addEventListener("click", function () {
      syncOrdersToGoogleSheets();
    });
  }
  if (saveGoogleSheetsBtn) {
    saveGoogleSheetsBtn.addEventListener("click", function () {
      setTimeout(function () {
        syncOrdersToGoogleSheets();
      }, 600);
    });
  }

  orderSearchInput.addEventListener("input", renderOrdersTable);
  if (orderFilterGiftSelect) {
    orderFilterGiftSelect.addEventListener("change", renderOrdersTable);
  }
  if (orderFilterExecutorSelect) {
    orderFilterExecutorSelect.addEventListener("change", renderOrdersTable);
  }
  orderFilterStatusSelect.addEventListener("change", renderOrdersTable);
  orderFilterWarehouseSelect.addEventListener("change", renderOrdersTable);

  function renderBreakdownList(container, mapObj, isStatusMap) {
    if (!container) return;
    var keys = Object.keys(mapObj).sort(function (a, b) {
      return mapObj[b].qty - mapObj[a].qty;
    });
    if (!keys.length) {
      container.innerHTML = '<div class="muted-text">Нет данных</div>';
      return;
    }
    var html = "";
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var row = mapObj[k];
      var nameHtml = isStatusMap
        ? '<span class="status-color-dot" style="background-color: ' + escapeHtml(getStatusColor(k)) + ';"></span>' + escapeHtml(k)
        : renderWarehouseColoredHtml(k);
      html +=
        '<div class="mini-summary-row">' +
          '<span class="mini-summary-name">' + nameHtml + "</span>" +
          '<strong class="mini-summary-val">' +
            row.orders + " зак. · " + formatPlainNumber(row.qty) + " шт. · " + formatMoney(row.sum) +
          "</strong>" +
        "</div>";
    }
    container.innerHTML = html;
  }

  // Вкладка "Подарки": сводка + остатки + разбивки (по складам и статусам) + календарь выдачи
  function renderGiftsDashboard() {
    var activeOrders = 0;
    var totalQty = 0;
    var notReadyQty = 0;
    var pendingQty = 0;
    var totalSum = 0;
    var byGift = {};
    var byWarehouse = {};
    var byStatus = {};

    for (var cg = 0; cg < catalog.gifts.length; cg++) {
      var cgName = catalog.gifts[cg].name;
      if (!byGift[cgName]) {
        byGift[cgName] = { ordered: 0, notReady: 0, done: 0, sum: 0 };
      }
    }

    for (var i = 0; i < orders.length; i++) {
      var o = orders[i];
      var oQty = getOrderTotalQty(o);
      var oSum = parseIntSafe(o.total);
      var stKey = normalizeStatus(o.status || "Принят");

      if (!byStatus[stKey]) byStatus[stKey] = { orders: 0, qty: 0, sum: 0 };
      byStatus[stKey].orders += 1;
      byStatus[stKey].qty += oQty;
      byStatus[stKey].sum += oSum;

      if (stKey === "Отменён") continue;

      activeOrders += 1;
      totalQty += oQty;
      totalSum += oSum;
      if (stKey === "Принят") notReadyQty += oQty;
      if (stKey !== "Выдан") pendingQty += oQty;

      var whKey = o.warehouse || "Не указан";
      if (!byWarehouse[whKey]) byWarehouse[whKey] = { orders: 0, qty: 0, sum: 0 };
      byWarehouse[whKey].orders += 1;
      byWarehouse[whKey].qty += oQty;
      byWarehouse[whKey].sum += oSum;

      var items = getOrderItems(o);
      for (var j = 0; j < items.length; j++) {
        var it = items[j];
        var gName = it.giftName || "Без названия";
        var q = parseIntSafe(it.qty) || 1;
        var s = parseIntSafe(it.total);
        if (!byGift[gName]) byGift[gName] = { ordered: 0, notReady: 0, done: 0, sum: 0 };
        byGift[gName].ordered += q;
        if (stKey === "Принят") byGift[gName].notReady += q;
        if (stKey === "Выдан") byGift[gName].done += q;
        byGift[gName].sum += s;
      }
    }

    giftsKpiOrders.textContent = String(activeOrders);
    giftsKpiQty.textContent = formatPlainNumber(totalQty) + " шт.";
    giftsKpiPending.textContent = formatPlainNumber(pendingQty) + " шт.";
    giftsKpiSum.textContent = formatMoney(totalSum);

    var giftNames = Object.keys(byGift).sort(function (a, b) {
      return byGift[b].ordered - byGift[a].ordered;
    });

    var totalEffectiveNotReady = 0;
    if (!giftNames.length) {
      giftsSummaryTableBody.innerHTML =
        '<tr><td colspan="7" class="empty-state">Пока нет подарков.</td></tr>';
    } else {
      var rowsHtml = "";
      for (var k = 0; k < giftNames.length; k++) {
        var g = giftNames[k];
        var st = byGift[g];
        var hasStock = catalog.stock && catalog.stock[g] !== undefined && catalog.stock[g] !== "";
        var stockVal = hasStock ? parseIntSafe(catalog.stock[g]) : 0;
        // Нераспределённый остаток "В наличии" сначала закрывает "Не готово", а излишек идёт в "Свободно"
        var effectiveNotReady = Math.max(0, st.notReady - stockVal);
        totalEffectiveNotReady += effectiveNotReady;

        var freeHtml = '<span class="muted-text">—</span>';
        if (hasStock) {
          var free = Math.max(0, stockVal - st.notReady);
          var freeCls = free > 0 ? "stock-free-pos" : "muted-text";
          freeHtml = '<span class="' + freeCls + '">' + formatPlainNumber(free) + " шт.</span>";
        }
        var nrTitle =
          hasStock && st.notReady > 0
            ? ' title="По заказам не собрано: ' + st.notReady + " шт., в наличии: " + stockVal + ' шт."'
            : "";
        var notReadyHtml =
          effectiveNotReady > 0
            ? '<span class="not-ready-pos"' + nrTitle + ">" + formatPlainNumber(effectiveNotReady) + " шт.</span>"
            : '<span class="muted-text"' + nrTitle + ">0 шт.</span>";

        rowsHtml +=
          "<tr>" +
            "<td>" + renderGiftBadgeHtml(g) + "</td>" +
            '<td class="num">' +
              '<input type="number" min="0" step="1" inputmode="numeric" class="stock-input" ' +
              'data-stock-gift="' + escapeHtml(g) + '" ' +
              'value="' + (hasStock ? stockVal : "") + '" placeholder="0">' +
            "</td>" +
            '<td class="num"><strong>' + formatPlainNumber(st.ordered) + "</strong> шт.</td>" +
            '<td class="num gift-not-ready-cell">' + notReadyHtml + "</td>" +
            '<td class="num">' + formatPlainNumber(st.done) + " шт.</td>" +
            '<td class="num stock-free-cell">' + freeHtml + "</td>" +
            '<td class="num col-total">' + formatMoney(st.sum) + "</td>" +
          "</tr>";
      }
      giftsSummaryTableBody.innerHTML = rowsHtml;
    }

    if (giftsKpiNotReady) {
      giftsKpiNotReady.textContent = formatPlainNumber(totalEffectiveNotReady) + " шт.";
    }

    renderBreakdownList(giftsByWarehouseList, byWarehouse, false);
    renderBreakdownList(giftsByStatusList, byStatus, true);

    renderGiftsCalendar();
    renderGiftsDayList();
  }

  // Ввод остатка "В наличии" прямо в таблице Подарков
  giftsSummaryTableBody.addEventListener("input", function (e) {
    var inp = e.target;
    if (!inp || !inp.classList.contains("stock-input")) return;
    var gName = inp.getAttribute("data-stock-gift");
    if (!gName) return;

    if (!catalog.stock) catalog.stock = {};
    var raw = String(inp.value || "").trim();
    if (raw === "") {
      delete catalog.stock[gName];
    } else {
      catalog.stock[gName] = Math.max(0, parseIntSafe(raw));
    }
    saveCatalog();

    // Пересчитываем "Не готово" и "Свободно" для изменённой строки + общий KPI "Не готово"
    var rawNotReadyByGift = {};
    for (var i = 0; i < orders.length; i++) {
      var stKey = normalizeStatus(orders[i].status || "Принят");
      if (stKey !== "Принят") continue;
      var items = getOrderItems(orders[i]);
      for (var j = 0; j < items.length; j++) {
        var gn = items[j].giftName || "Без названия";
        rawNotReadyByGift[gn] = (rawNotReadyByGift[gn] || 0) + (parseIntSafe(items[j].qty) || 1);
      }
    }

    var rowRawNotReady = rawNotReadyByGift[gName] || 0;
    var rowStockVal = raw === "" ? 0 : catalog.stock[gName];
    var rowEffNotReady = Math.max(0, rowRawNotReady - rowStockVal);

    var tr = inp.closest("tr");
    var nrCell = tr ? tr.querySelector(".gift-not-ready-cell") : null;
    if (nrCell) {
      nrCell.innerHTML =
        rowEffNotReady > 0
          ? '<span class="not-ready-pos">' + formatPlainNumber(rowEffNotReady) + " шт.</span>"
          : '<span class="muted-text">0 шт.</span>';
    }
    var freeCell = tr ? tr.querySelector(".stock-free-cell") : null;
    if (freeCell) {
      if (raw === "") {
        freeCell.innerHTML = '<span class="muted-text">—</span>';
      } else {
        var free = Math.max(0, rowStockVal - rowRawNotReady);
        var cls = free > 0 ? "stock-free-pos" : "muted-text";
        freeCell.innerHTML = '<span class="' + cls + '">' + formatPlainNumber(free) + " шт.</span>";
      }
    }

    if (giftsKpiNotReady) {
      var kpiTotal = 0;
      var allNrKeys = Object.keys(rawNotReadyByGift);
      for (var kn = 0; kn < allNrKeys.length; kn++) {
        var kg = allNrKeys[kn];
        var ks = catalog.stock && catalog.stock[kg] !== undefined && catalog.stock[kg] !== "" ? parseIntSafe(catalog.stock[kg]) : 0;
        kpiTotal += Math.max(0, rawNotReadyByGift[kg] - ks);
      }
      giftsKpiNotReady.textContent = formatPlainNumber(kpiTotal) + " шт.";
    }
  });

  giftsSummaryTableBody.addEventListener("change", function (e) {
    var inp = e.target;
    if (!inp || !inp.classList.contains("stock-input")) return;
    syncCatalogToCloud();
  });

  var selectedCalendarGiftFilter = "ALL";
  var giftsDayBreakdown = document.getElementById("giftsDayBreakdown");

  function renderGiftsCalendar() {
    giftsCalMonthLabel.textContent = MONTH_NAMES_RU[giftsCalMonth] + " " + giftsCalYear;

    var byDay = {};
    var monthGiftsSeen = {};
    var monthPrefix =
      giftsCalYear +
      "-" +
      (giftsCalMonth + 1 < 10 ? "0" + (giftsCalMonth + 1) : String(giftsCalMonth + 1)) +
      "-";

    for (var i = 0; i < orders.length; i++) {
      var o = orders[i];
      var st = normalizeStatus(o.status);
      if (!o.deliveryDate || st === "Отменён") continue;
      if (!byDay[o.deliveryDate]) {
        byDay[o.deliveryDate] = { count: 0, qty: 0, notReadyQty: 0, pendingQty: 0, byGift: {} };
      }
      var items = getOrderItems(o);
      var qTotal = 0;
      for (var itIdx = 0; itIdx < items.length; itIdx++) {
        var gName = items[itIdx].giftName || "Подарок";
        var iq = parseIntSafe(items[itIdx].qty) || 1;
        qTotal += iq;
        if (!byDay[o.deliveryDate].byGift[gName]) {
          byDay[o.deliveryDate].byGift[gName] = { qty: 0, notReady: 0 };
        }
        byDay[o.deliveryDate].byGift[gName].qty += iq;
        if (st === "Принят") {
          byDay[o.deliveryDate].byGift[gName].notReady += iq;
        }
        if (o.deliveryDate.indexOf(monthPrefix) === 0) {
          monthGiftsSeen[gName] = true;
        }
      }
      byDay[o.deliveryDate].count += 1;
      byDay[o.deliveryDate].qty += qTotal;
      if (st === "Принят") byDay[o.deliveryDate].notReadyQty += qTotal;
      if (st !== "Выдан") byDay[o.deliveryDate].pendingQty += qTotal;
    }

    if (giftsCalLegend) {
      var legNames = [];
      for (var lg = 0; lg < catalog.gifts.length; lg++) {
        legNames.push(catalog.gifts[lg].name);
      }
      var mKeys = Object.keys(monthGiftsSeen);
      for (var mk = 0; mk < mKeys.length; mk++) {
        if (legNames.indexOf(mKeys[mk]) === -1) legNames.push(mKeys[mk]);
      }
      var allActiveCls = selectedCalendarGiftFilter === "ALL" ? " is-active" : "";
      var legendBtnsHtml =
        '<button type="button" class="cal-gift-filter-btn is-all-btn' + allActiveCls + '" data-cal-gift-filter="ALL">Все подарки</button>' +
        legNames.map(function (gn) {
          var isAct = selectedCalendarGiftFilter === gn ? " is-active" : "";
          return (
            '<button type="button" class="cal-gift-filter-btn' + isAct + '" data-cal-gift-filter="' + escapeHtml(gn) + '" title="Показать в календаре только: ' + escapeHtml(gn) + '">' +
              renderGiftBadgeHtml(gn) +
            "</button>"
          );
        }).join("");

      giftsCalLegend.innerHTML =
        '<div class="gifts-cal-legend-badges">' + legendBtnsHtml + "</div>" +
        '<span class="cal-legend-hint">Нажмите на вид подарка для фильтра · В скобках — <strong>не готово</strong></span>';
    }

    var firstDay = new Date(giftsCalYear, giftsCalMonth, 1).getDay();
    var offset = firstDay === 0 ? 6 : firstDay - 1;
    var daysInMonth = new Date(giftsCalYear, giftsCalMonth + 1, 0).getDate();
    var todayIso = toIsoDate(new Date());
    var isGiftFiltered = selectedCalendarGiftFilter && selectedCalendarGiftFilter !== "ALL";

    var html = "";
    for (var b = 0; b < offset; b++) {
      html += '<div class="gifts-cal-day empty"></div>';
    }
    for (var d = 1; d <= daysInMonth; d++) {
      var mStr = String(giftsCalMonth + 1);
      if (mStr.length < 2) mStr = "0" + mStr;
      var dStr = String(d);
      if (dStr.length < 2) dStr = "0" + dStr;
      var iso = giftsCalYear + "-" + mStr + "-" + dStr;

      var info = byDay[iso];
      var cls = "gifts-cal-day";
      if (iso === selectedGiftsDay) cls += " selected";
      if (iso === todayIso) cls += " today";

      var badgesHtml = "";
      var hasFilteredMatch = false;
      if (info) {
        var dayGiftKeys = [];
        for (var cg = 0; cg < catalog.gifts.length; cg++) {
          var cName = catalog.gifts[cg].name;
          if (info.byGift[cName]) dayGiftKeys.push(cName);
        }
        var rawDayKeys = Object.keys(info.byGift);
        for (var rk = 0; rk < rawDayKeys.length; rk++) {
          if (dayGiftKeys.indexOf(rawDayKeys[rk]) === -1) dayGiftKeys.push(rawDayKeys[rk]);
        }

        if (isGiftFiltered) {
          dayGiftKeys = dayGiftKeys.filter(function (k) { return k === selectedCalendarGiftFilter; });
          hasFilteredMatch = dayGiftKeys.length > 0;
        }

        var doneCls = info.pendingQty === 0 ? " is-all-done" : "";
        var pills = "";
        for (var pk = 0; pk < dayGiftKeys.length; pk++) {
          var gKey = dayGiftKeys[pk];
          var gStat = info.byGift[gKey];
          var gQty = gStat.qty;
          var gNotReady = gStat.notReady;
          var gStyle = getGiftVisualStyle(gKey);
          var pillBg = gStyle.bgColor === "transparent" ? "#f3efe8" : gStyle.bgColor;
          var pillText = gStyle.textColor || "#2d1e17";
          var fontCls = " gift-font-" + escapeHtml(gStyle.fontStyle || "default");
          var parenHtml =
            gNotReady > 0
              ? '<span class="cal-not-ready-part">(' + gNotReady + ")</span>"
              : '<span class="cal-not-ready-zero">(0)</span>';
          pills +=
            '<span class="gifts-cal-gift-pill' + doneCls + fontCls + '" ' +
            'style="background-color: ' + escapeHtml(pillBg) + "; color: " + escapeHtml(pillText) + ';" ' +
            'title="' + escapeHtml(gKey + ": всего " + gQty + " шт., не готово: " + gNotReady + " шт.") + '">' +
              "<span>" + gQty + " шт.</span> " + parenHtml +
            "</span>";
        }
        if (pills) {
          badgesHtml = '<div class="gifts-cal-badges-wrap">' + pills + "</div>";
        }
      }

      if (isGiftFiltered) {
        cls += hasFilteredMatch ? " is-filtered-match" : " is-filtered-dim";
      }

      html +=
        '<button type="button" class="' + cls + '" data-cal-day="' + iso + '">' +
          '<span class="gifts-cal-num">' + d + "</span>" +
          badgesHtml +
        "</button>";
    }
    giftsCalGrid.innerHTML = html;
  }

  function renderGiftsDayList() {
    var isGiftFiltered = selectedCalendarGiftFilter && selectedCalendarGiftFilter !== "ALL";
    var dayOrders = orders.filter(function (o) {
      if (o.deliveryDate !== selectedGiftsDay) return false;
      if (!isGiftFiltered) return true;
      var items = getOrderItems(o);
      for (var ii = 0; ii < items.length; ii++) {
        if ((items[ii].giftName || "Подарок") === selectedCalendarGiftFilter) return true;
      }
      return false;
    });

    var dayTotalQty = 0;
    var dayNotReadyQty = 0;
    var dayByGift = {};

    for (var di = 0; di < dayOrders.length; di++) {
      var dst = normalizeStatus(dayOrders[di].status);
      if (dst === "Отменён") continue;
      var dItems = getOrderItems(dayOrders[di]);
      for (var dj = 0; dj < dItems.length; dj++) {
        var gName = dItems[dj].giftName || "Подарок";
        if (isGiftFiltered && gName !== selectedCalendarGiftFilter) continue;
        var dq = parseIntSafe(dItems[dj].qty) || 1;
        dayTotalQty += dq;
        if (dst === "Принят") dayNotReadyQty += dq;
        if (!dayByGift[gName]) dayByGift[gName] = { qty: 0, notReady: 0 };
        dayByGift[gName].qty += dq;
        if (dst === "Принят") dayByGift[gName].notReady += dq;
      }
    }

    var filterLabel = isGiftFiltered ? " · " + selectedCalendarGiftFilter : "";
    giftsDayTitle.textContent =
      dayTotalQty > 0
        ? "Выдачи на " + formatDisplayDate(selectedGiftsDay) + filterLabel + " — " + dayTotalQty + " шт. (не готово: " + dayNotReadyQty + " шт.)"
        : "Выдачи на " + formatDisplayDate(selectedGiftsDay) + filterLabel;

    // Разбивка выдачи выбранного дня по видам подарков (например: 140 шт. · не готово: 20 шт.)
    if (giftsDayBreakdown) {
      var bdKeys = [];
      for (var cg = 0; cg < catalog.gifts.length; cg++) {
        var cName = catalog.gifts[cg].name;
        if (dayByGift[cName]) bdKeys.push(cName);
      }
      var extraBd = Object.keys(dayByGift);
      for (var eb = 0; eb < extraBd.length; eb++) {
        if (bdKeys.indexOf(extraBd[eb]) === -1) bdKeys.push(extraBd[eb]);
      }

      if (!bdKeys.length) {
        giftsDayBreakdown.innerHTML = "";
      } else {
        var bdHtml = "";
        for (var bi = 0; bi < bdKeys.length; bi++) {
          var bg = bdKeys[bi];
          var bStat = dayByGift[bg];
          var nrPart =
            bStat.notReady > 0
              ? '<span class="gifts-day-bd-nr">не готово: ' + formatPlainNumber(bStat.notReady) + " шт.</span>"
              : '<span class="gifts-day-bd-ok">все готовы ✓</span>';
          bdHtml +=
            '<div class="gifts-day-bd-chip">' +
              renderGiftBadgeHtml(bg) +
              "<strong>" + formatPlainNumber(bStat.qty) + " шт.</strong>" +
              "<span>·</span>" +
              nrPart +
            "</div>";
        }
        giftsDayBreakdown.innerHTML = bdHtml;
      }
    }

    if (!dayOrders.length) {
      giftsDayOrdersList.innerHTML =
        '<div class="muted-text">' +
        (isGiftFiltered ? "На эту дату нет выдач выбранного вида подарков." : "На эту дату выдач нет.") +
        "</div>";
      return;
    }

    var html = "";
    for (var i = 0; i < dayOrders.length; i++) {
      var o = dayOrders[i];
      var normSt = normalizeStatus(o.status);
      var items = getOrderItems(o);
      var giftsBadgesHtml = items
        .map(function (it) {
          return renderGiftBadgeHtml(it.giftName) + " <strong>× " + it.qty + " шт.</strong>";
        })
        .join(" &nbsp; ");

      html +=
        '<div class="gifts-day-card" style="background-color: ' + escapeHtml(getStatusColor(normSt)) + ';">' +
          '<div class="gifts-day-info">' +
            '<div style="margin-bottom: 3px;">' + giftsBadgesHtml + "</div>" +
            "<span>Тел: " + escapeHtml(o.phone) + " · " + renderWarehouseColoredHtml(o.warehouse) +
              (o.orderType ? " · Исп.: " + renderExecutorColoredHtml(o.orderType) : "") +
              " · " + formatMoney(o.total) +
            "</span>" +
            (o.comment ? "<span>" + escapeHtml(o.comment) + "</span>" : "") +
          "</div>" +
          '<div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">' +
            '<span class="' + statusBadgeClass(normSt) + '">' + escapeHtml(normSt) + "</span>" +
            (normSt !== "Выдан" && normSt !== "Отменён"
              ? '<button type="button" class="row-done-btn" data-day-done="' + escapeHtml(o.id) + '" title="Отметить выданным">✓</button>'
              : "") +
          "</div>" +
        "</div>";
    }
    giftsDayOrdersList.innerHTML = html;
  }

  if (giftsCalLegend) {
    giftsCalLegend.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest("[data-cal-gift-filter]");
      if (!btn) return;
      var val = btn.getAttribute("data-cal-gift-filter") || "ALL";
      if (val !== "ALL" && selectedCalendarGiftFilter === val) {
        selectedCalendarGiftFilter = "ALL";
      } else {
        selectedCalendarGiftFilter = val;
      }
      renderGiftsCalendar();
      renderGiftsDayList();
    });
  }

  giftsCalGrid.addEventListener("click", function (e) {
    var btn = e.target && e.target.closest("[data-cal-day]");
    if (!btn) return;
    selectedGiftsDay = btn.getAttribute("data-cal-day");
    renderGiftsCalendar();
    renderGiftsDayList();
  });

  // ==================== ДИАГРАММА ПОДАРКОВ ПО ДНЯМ (CANVAS + WHATSAPP) ====================
  var openGiftsChartBtn = document.getElementById("openGiftsChartBtn");
  var giftsChartModal = document.getElementById("giftsChartModal");
  var giftsChartCloseBtn = document.getElementById("giftsChartCloseBtn");
  var giftsChartPrevBtn = document.getElementById("giftsChartPrevBtn");
  var giftsChartNextBtn = document.getElementById("giftsChartNextBtn");
  var giftsChartMonthLabel = document.getElementById("giftsChartMonthLabel");
  var giftsChartFilterSelect = document.getElementById("giftsChartFilterSelect");
  var giftsChartShareBtn = document.getElementById("giftsChartShareBtn");
  var giftsChartDownloadBtn = document.getElementById("giftsChartDownloadBtn");
  var giftsChartCanvas = document.getElementById("giftsChartCanvas");

  var chartYear = giftsCalYear;
  var chartMonth = giftsCalMonth;

  var CHART_FALLBACK_PALETTE = [
    "#43a025", "#0284c7", "#d97706", "#d81b60", "#7c3aed",
    "#0f766e", "#ea580c", "#2563eb", "#65a30d", "#9333ea"
  ];

  function getChartGiftColor(gName, idx) {
    var st = getGiftVisualStyle(gName);
    if (st && st.bgColor && st.bgColor !== "transparent" && st.bgColor.toLowerCase() !== "#ffffff") {
      return st.bgColor;
    }
    return CHART_FALLBACK_PALETTE[idx % CHART_FALLBACK_PALETTE.length];
  }

  function populateGiftsChartFilterSelect() {
    if (!giftsChartFilterSelect) return;
    var cur = selectedCalendarGiftFilter || "ALL";
    var names = [];
    for (var i = 0; i < catalog.gifts.length; i++) {
      names.push(catalog.gifts[i].name);
    }
    for (var j = 0; j < orders.length; j++) {
      if (normalizeStatus(orders[j].status) === "Отменён") continue;
      var its = getOrderItems(orders[j]);
      for (var k = 0; k < its.length; k++) {
        var gn = its[k].giftName || "Подарок";
        if (names.indexOf(gn) === -1) names.push(gn);
      }
    }
    var html = '<option value="ALL">Все подарки</option>';
    for (var n = 0; n < names.length; n++) {
      html += '<option value="' + escapeHtml(names[n]) + '">' + escapeHtml(names[n]) + "</option>";
    }
    giftsChartFilterSelect.innerHTML = html;
    if (window.KASSA_MULTISELECT) {
      window.KASSA_MULTISELECT.enhance(giftsChartFilterSelect, { allLabel: "Все подарки" });
      if (cur && cur !== "ALL" && names.indexOf(cur) !== -1) {
        window.KASSA_MULTISELECT.setValues(giftsChartFilterSelect, [cur], true);
      } else {
        window.KASSA_MULTISELECT.reset(giftsChartFilterSelect, true);
      }
    } else {
      giftsChartFilterSelect.value = names.indexOf(cur) !== -1 ? cur : "ALL";
    }
  }

  function getSelectedChartGifts() {
    if (!giftsChartFilterSelect) return [];
    if (window.KASSA_MULTISELECT) {
      return window.KASSA_MULTISELECT.getValues(giftsChartFilterSelect);
    }
    var v = giftsChartFilterSelect.value || "ALL";
    return v && v.toUpperCase() !== "ALL" ? [v] : [];
  }

  function computeChartStockInfo(selectedGifts, monthGiftNames) {
    var stockMap = catalog.stock || {};
    var checkNames = [];
    if (selectedGifts.length > 0) {
      checkNames = selectedGifts.slice();
    } else {
      for (var i = 0; i < catalog.gifts.length; i++) {
        if (checkNames.indexOf(catalog.gifts[i].name) === -1) checkNames.push(catalog.gifts[i].name);
      }
      for (var j = 0; j < monthGiftNames.length; j++) {
        if (checkNames.indexOf(monthGiftNames[j]) === -1) checkNames.push(monthGiftNames[j]);
      }
      for (var sk in stockMap) {
        if (Object.prototype.hasOwnProperty.call(stockMap, sk) && checkNames.indexOf(sk) === -1) {
          checkNames.push(sk);
        }
      }
    }

    var hasAnyStock = false;
    var totalStock = 0;
    for (var k = 0; k < checkNames.length; k++) {
      var g = checkNames[k];
      if (stockMap[g] !== undefined && stockMap[g] !== "") {
        hasAnyStock = true;
        totalStock += Math.max(0, parseIntSafe(stockMap[g]));
      }
    }
    return { hasAnyStock: hasAnyStock, totalStock: totalStock };
  }

  function drawGiftsChart() {
    if (!giftsChartCanvas) return;
    var ctx = giftsChartCanvas.getContext("2d");
    if (!ctx) return;

    var W = 1100;
    var H = 600;
    giftsChartCanvas.width = W;
    giftsChartCanvas.height = H;

    var selectedGifts = getSelectedChartGifts();
    var monthStr = chartMonth + 1 < 10 ? "0" + (chartMonth + 1) : String(chartMonth + 1);
    var monthPrefix = chartYear + "-" + monthStr + "-";
    if (giftsChartMonthLabel) {
      giftsChartMonthLabel.textContent = MONTH_NAMES_RU[chartMonth] + " " + chartYear;
    }

    var allGiftNamesInMonth = [];
    for (var a = 0; a < orders.length; a++) {
      var ao = orders[a];
      var ast = normalizeStatus(ao.status);
      if (ast === "Отменён" || !ao.deliveryDate || ao.deliveryDate.indexOf(monthPrefix) !== 0) continue;
      var aIts = getOrderItems(ao);
      for (var aj = 0; aj < aIts.length; aj++) {
        var agn = aIts[aj].giftName || "Подарок";
        if (selectedGifts.length > 0 && selectedGifts.indexOf(agn) === -1) continue;
        if (allGiftNamesInMonth.indexOf(agn) === -1) allGiftNamesInMonth.push(agn);
      }
    }

    var stockInfo = computeChartStockInfo(selectedGifts, allGiftNamesInMonth);
    var stockMode = stockInfo.hasAnyStock;

    var dayMap = {};
    var giftOrder = [];
    var totalMonthQty = 0;
    var totalMonthNotReady = 0;

    for (var i = 0; i < orders.length; i++) {
      var o = orders[i];
      var st = normalizeStatus(o.status);
      if (st === "Отменён" || !o.deliveryDate || o.deliveryDate.indexOf(monthPrefix) !== 0) continue;
      // В режиме покрытия остатком «В наличии» учитываем только ещё НЕ собранные заказы («Принят»),
      // так как заказы со статусом «Собран» / «Выдан» уже укомплектованы и не расходуют нераспределённый остаток
      if (stockMode && st !== "Принят") continue;
      var its = getOrderItems(o);
      for (var j = 0; j < its.length; j++) {
        var gn = its[j].giftName || "Подарок";
        if (selectedGifts.length > 0 && selectedGifts.indexOf(gn) === -1) continue;
        var q = parseIntSafe(its[j].qty) || 1;
        if (!dayMap[o.deliveryDate]) dayMap[o.deliveryDate] = { total: 0, notReady: 0, byGift: {} };
        dayMap[o.deliveryDate].total += q;
        if (st === "Принят") dayMap[o.deliveryDate].notReady += q;
        dayMap[o.deliveryDate].byGift[gn] = (dayMap[o.deliveryDate].byGift[gn] || 0) + q;
        totalMonthQty += q;
        if (st === "Принят") totalMonthNotReady += q;
        if (giftOrder.indexOf(gn) === -1) giftOrder.push(gn);
      }
    }

    // Фон
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);

    // Верхняя фирменная полоса
    var grad = ctx.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, "#43a025");
    grad.addColorStop(0.5, "#29b6f6");
    grad.addColorStop(1, "#f59e0b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, 6);

    // Заголовок
    ctx.fillStyle = "#1b5e20";
    ctx.font = "bold 23px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("Sladosty Evropa — Подарки по дням (" + MONTH_NAMES_RU[chartMonth] + " " + chartYear + ")", 32, 42);

    var filterLabel = selectedGifts.length === 0
      ? "Все виды подарков"
      : (selectedGifts.length <= 3 ? "Подарки: " + selectedGifts.join(", ") : "Выбрано подарков: " + selectedGifts.length);

    if (stockMode) {
      var totalDeficit = Math.max(0, totalMonthQty - stockInfo.totalStock);
      var totalFree = Math.max(0, stockInfo.totalStock - totalMonthQty);
      ctx.fillStyle = "#685449";
      ctx.font = "600 14px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
      ctx.fillText(filterLabel + "   (только не собранные заказы — «Принят»)", 32, 66);

      // Сводная плашка остатка прямо внутри Canvas (попадает и в WhatsApp PNG)
      var pillY = 76;
      ctx.fillStyle = totalDeficit > 0 ? "#fef2f2" : "#f0fdf4";
      ctx.strokeStyle = totalDeficit > 0 ? "#fca5a5" : "#86efac";
      ctx.lineWidth = 1.2;
      ctx.fillRect(32, pillY, W - 64, 30);
      ctx.strokeRect(32, pillY, W - 64, 30);

      ctx.font = "bold 14px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
      ctx.fillStyle = "#15803d";
      var p1 = "В наличии: " + formatPlainNumber(stockInfo.totalStock) + " шт.";
      ctx.fillText(p1, 44, pillY + 20);
      var xPos = 44 + ctx.measureText(p1).width + 24;

      ctx.fillStyle = "#2d1e17";
      var p2 = "·   Не собрано: " + formatPlainNumber(totalMonthQty) + " шт.";
      ctx.fillText(p2, xPos, pillY + 20);
      xPos += ctx.measureText(p2).width + 24;

      if (totalDeficit > 0) {
        ctx.fillStyle = "#dc2626";
        ctx.fillText("·   Не хватает: " + formatPlainNumber(totalDeficit) + " шт.", xPos, pillY + 20);
      } else {
        ctx.fillStyle = "#15803d";
        ctx.fillText("·   Хватает с запасом: +" + formatPlainNumber(totalFree) + " шт.", xPos, pillY + 20);
      }
    } else {
      ctx.fillStyle = "#685449";
      ctx.font = "600 15px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
      var subText =
        filterLabel +
        "   ·   Всего: " + formatPlainNumber(totalMonthQty) + " шт." +
        "   ·   Не готово: " + formatPlainNumber(totalMonthNotReady) + " шт.";
      ctx.fillText(subText, 32, 70);
    }

    var days = Object.keys(dayMap).sort();
    if (!days.length) {
      ctx.fillStyle = "#9a877c";
      ctx.font = "600 19px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        stockMode
          ? "Нет не собранных заказов («Принят») в этом месяце по выбранным подаркам"
          : "Нет выдач подарков в этом месяце по выбранному фильтру",
        W / 2,
        H / 2
      );
      return;
    }

    // Хронологическое распределение остатка по дням
    var remStock = stockInfo.totalStock;
    var cumDeficit = 0;
    if (stockMode) {
      for (var sc = 0; sc < days.length; sc++) {
        var dInfo = dayMap[days[sc]];
        var need = dInfo.total;
        var covered = Math.min(need, remStock);
        var shortage = Math.max(0, need - covered);
        remStock = Math.max(0, remStock - covered);
        cumDeficit += shortage;
        dInfo.covered = covered;
        dInfo.shortage = shortage;
        dInfo.cumDeficit = cumDeficit;
      }
    }

    var padL = 62;
    var padR = 30;
    var padT = stockMode ? 148 : 108;
    var padB = 104;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;

    var maxVal = 0;
    for (var d = 0; d < days.length; d++) {
      if (dayMap[days[d]].total > maxVal) maxVal = dayMap[days[d]].total;
    }
    if (maxVal < 5) maxVal = 5;
    var step = Math.ceil(maxVal / 5 / 5) * 5 || 1;
    var yMax = Math.ceil(maxVal / step) * step;

    // Горизонтальная сетка
    ctx.strokeStyle = "#ece6dd";
    ctx.lineWidth = 1;
    ctx.fillStyle = "#685449";
    ctx.font = "600 12px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
    ctx.textAlign = "right";
    for (var gLine = 0; gLine <= 5; gLine++) {
      var val = Math.round((yMax / 5) * gLine);
      var yy = padT + plotH - (val / yMax) * plotH;
      ctx.beginPath();
      ctx.moveTo(padL, yy);
      ctx.lineTo(W - padR, yy);
      ctx.stroke();
      ctx.fillText(String(val), padL - 10, yy + 4);
    }

    // Столбики по дням
    var slotW = plotW / days.length;
    var barW = Math.min(54, Math.max(18, Math.floor(slotW * 0.62)));

    for (var bi = 0; bi < days.length; bi++) {
      var iso = days[bi];
      var info = dayMap[iso];
      var cx = padL + slotW * bi + slotW / 2;
      var x = cx - barW / 2;
      var curY = padT + plotH;

      if (stockMode) {
        if (info.covered > 0) {
          var covH = (info.covered / yMax) * plotH;
          curY -= covH;
          ctx.fillStyle = "#22c55e";
          ctx.fillRect(x, curY, barW, covH);
          ctx.strokeStyle = "#15803d";
          ctx.lineWidth = 1;
          ctx.strokeRect(x, curY, barW, covH);
        }
        if (info.shortage > 0) {
          var shH = (info.shortage / yMax) * plotH;
          curY -= shH;
          ctx.fillStyle = "#ef4444";
          ctx.fillRect(x, curY, barW, shH);
          ctx.strokeStyle = "#b91c1c";
          ctx.lineWidth = 1;
          ctx.strokeRect(x, curY, barW, shH);
        }

        // Подписи над столбиком (без наложения)
        ctx.textAlign = "center";
        if (info.shortage === 0) {
          ctx.fillStyle = "#15803d";
          ctx.font = "bold 13px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
          ctx.fillText(String(info.total), cx, curY - 7);
        } else {
          var isPartial = info.covered > 0;
          var mainLine = isPartial ? (info.total + " (-" + info.shortage + ")") : String(info.total);
          var subLine = info.cumDeficit > info.shortage
            ? ("всего -" + info.cumDeficit)
            : ("-" + info.shortage);

          ctx.font = "bold 12px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
          var mainFits = ctx.measureText(mainLine).width <= slotW - 4;
          if (!mainFits) {
            mainLine = String(info.total);
            subLine = "-" + info.cumDeficit;
          }
          ctx.font = "bold 10.5px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
          if (ctx.measureText(subLine).width > slotW - 4) {
            subLine = "Σ-" + info.cumDeficit;
          }

          // Нижняя строка (количество за день)
          ctx.fillStyle = "#2d1e17";
          ctx.font = "bold 12px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
          ctx.fillText(mainLine, cx, curY - 6);

          // Верхняя строка (нехватка / нарастающий дефицит)
          if (!isPartial || info.cumDeficit > info.shortage || !mainFits) {
            ctx.fillStyle = "#dc2626";
            ctx.font = "bold 10.5px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
            ctx.fillText(subLine, cx, curY - 21);
          }
        }
      } else {
        for (var gi = 0; gi < giftOrder.length; gi++) {
          var gKey = giftOrder[gi];
          var segVal = info.byGift[gKey] || 0;
          if (!segVal) continue;
          var segH = (segVal / yMax) * plotH;
          curY -= segH;
          ctx.fillStyle = getChartGiftColor(gKey, gi);
          ctx.fillRect(x, curY, barW, segH);
          ctx.strokeStyle = "rgba(45, 30, 23, 0.22)";
          ctx.lineWidth = 1;
          ctx.strokeRect(x, curY, barW, segH);
        }

        // Число над столбиком
        ctx.fillStyle = "#2d1e17";
        ctx.font = "bold 13px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(String(info.total), cx, curY - 7);
      }

      // Подпись даты под осью X (ДД.ММ)
      var dp = iso.split("-");
      var lbl = dp[2] + "." + dp[1];
      ctx.fillStyle = "#4b3b32";
      ctx.font = "700 12px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(lbl, cx, padT + plotH + 20);

      if (!stockMode && info.notReady > 0) {
        ctx.fillStyle = "#c2410c";
        ctx.font = "600 11px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
        ctx.fillText("(" + info.notReady + ")", cx, padT + plotH + 35);
      }
    }

    // Легенда внизу
    var lx = 32;
    var ly = H - 38;
    ctx.textAlign = "left";
    ctx.font = "600 13px -apple-system, BlinkMacSystemFont, Segoe UI, Arial, sans-serif";
    if (stockMode) {
      ctx.fillStyle = "#22c55e";
      ctx.fillRect(lx, ly - 11, 14, 14);
      ctx.strokeStyle = "#15803d";
      ctx.strokeRect(lx, ly - 11, 14, 14);
      ctx.fillStyle = "#15803d";
      var lg1 = "Хватает (покрыто остатком «В наличии»)";
      ctx.fillText(lg1, lx + 20, ly);

      lx += ctx.measureText(lg1).width + 44;
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(lx, ly - 11, 14, 14);
      ctx.strokeStyle = "#b91c1c";
      ctx.strokeRect(lx, ly - 11, 14, 14);
      ctx.fillStyle = "#dc2626";
      ctx.fillText("Дефицит (красным над столбцом — нарастающая нехватка к дате)", lx + 20, ly);
    } else {
      for (var li = 0; li < giftOrder.length; li++) {
        var lName = giftOrder[li];
        var tw = ctx.measureText(lName).width + 28;
        if (lx + tw > W - 32) {
          lx = 32;
          ly += 22;
        }
        ctx.fillStyle = getChartGiftColor(lName, li);
        ctx.fillRect(lx, ly - 11, 14, 14);
        ctx.strokeStyle = "rgba(45, 30, 23, 0.3)";
        ctx.strokeRect(lx, ly - 11, 14, 14);
        ctx.fillStyle = "#2d1e17";
        ctx.fillText(lName, lx + 20, ly);
        lx += tw + 12;
      }
    }
  }

  function exportGiftsChartPng(tryShare) {
    if (!giftsChartCanvas) return;
    drawGiftsChart();
    var mStr = chartMonth + 1 < 10 ? "0" + (chartMonth + 1) : String(chartMonth + 1);
    var fileName = "Диаграмма_подарков_" + mStr + "_" + chartYear + ".png";

    function triggerDownload(blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        try { document.body.removeChild(a); } catch (e) {}
        try { URL.revokeObjectURL(url); } catch (e) {}
      }, 1500);
    }

    if (typeof giftsChartCanvas.toBlob === "function") {
      giftsChartCanvas.toBlob(function (blob) {
        if (!blob) return;
        if (tryShare) {
          try {
            if (typeof File === "function" && navigator.share) {
              var file = new File([blob], fileName, { type: "image/png" });
              if (!navigator.canShare || navigator.canShare({ files: [file] })) {
                navigator.share({
                  files: [file],
                  title: "Диаграмма подарков Sladosty Evropa",
                  text: "Подарки по дням (" + MONTH_NAMES_RU[chartMonth] + " " + chartYear + ")"
                }).catch(function (err) {
                  if (err && err.name === "AbortError") return;
                  triggerDownload(blob);
                });
                return;
              }
            }
          } catch (e) {}
        }
        triggerDownload(blob);
      }, "image/png");
    }
  }

  function openGiftsChartModal() {
    if (!giftsChartModal) return;
    chartYear = giftsCalYear;
    chartMonth = giftsCalMonth;
    populateGiftsChartFilterSelect();
    giftsChartModal.classList.remove("hidden");
    drawGiftsChart();
  }

  function closeGiftsChartModal() {
    if (giftsChartModal) giftsChartModal.classList.add("hidden");
  }

  if (openGiftsChartBtn) openGiftsChartBtn.addEventListener("click", openGiftsChartModal);
  if (giftsChartCloseBtn) giftsChartCloseBtn.addEventListener("click", closeGiftsChartModal);
  if (giftsChartModal) {
    giftsChartModal.addEventListener("click", function (e) {
      if (e.target === giftsChartModal) closeGiftsChartModal();
    });
  }
  if (giftsChartPrevBtn) {
    giftsChartPrevBtn.addEventListener("click", function () {
      chartMonth--;
      if (chartMonth < 0) { chartMonth = 11; chartYear--; }
      drawGiftsChart();
    });
  }
  if (giftsChartNextBtn) {
    giftsChartNextBtn.addEventListener("click", function () {
      chartMonth++;
      if (chartMonth > 11) { chartMonth = 0; chartYear++; }
      drawGiftsChart();
    });
  }
  if (giftsChartFilterSelect) {
    giftsChartFilterSelect.addEventListener("change", drawGiftsChart);
  }
  if (giftsChartShareBtn) {
    giftsChartShareBtn.addEventListener("click", function () { exportGiftsChartPng(true); });
  }
  if (giftsChartDownloadBtn) {
    giftsChartDownloadBtn.addEventListener("click", function () { exportGiftsChartPng(false); });
  }

  giftsCalPrevBtn.addEventListener("click", function () {
    giftsCalMonth--;
    if (giftsCalMonth < 0) { giftsCalMonth = 11; giftsCalYear--; }
    renderGiftsCalendar();
  });

  giftsCalNextBtn.addEventListener("click", function () {
    giftsCalMonth++;
    if (giftsCalMonth > 11) { giftsCalMonth = 0; giftsCalYear++; }
    renderGiftsCalendar();
  });

  giftsDayOrdersList.addEventListener("click", function (e) {
    var id = e.target && e.target.getAttribute("data-day-done");
    if (id) updateOrderStatus(id, "Выдан");
  });

  // ==================== СПРАВОЧНИКИ И ЦВЕТА СТАТУСОВ ====================
  var editingGiftDraft = null;
  var editingExecColorDraft = null;
  var editingWhColorDraft = null;

  function openCatalogModalOnTab(tabName) {
    activeCatalogTab = tabName || activeCatalogTab || "gifts";
    editingCatalogIndex = null;
    editingGiftDraft = null;
    editingExecColorDraft = null;
    editingWhColorDraft = null;
    editingExecColorDraft = null;
    for (var k = 0; k < catalogTabBtns.length; k++) {
      var btnTab = catalogTabBtns[k].getAttribute("data-cat");
      catalogTabBtns[k].classList.toggle("active", btnTab === activeCatalogTab);
    }
    renderCatalogModalList();
    catalogModal.classList.remove("hidden");
  }

  function closeCatalogModal() {
    editingCatalogIndex = null;
    editingGiftDraft = null;
    editingExecColorDraft = null;
    catalogModal.classList.add("hidden");
  }

  function refreshGiftLivePreview() {
    var prevWrap = document.getElementById("catGiftLivePreview");
    var nameInp = document.getElementById("catInlineNameInput");
    if (!prevWrap || !editingGiftDraft) return;
    var previewName = (nameInp && nameInp.value.trim()) || "Пример подарка";
    prevWrap.innerHTML = renderGiftBadgeHtml(previewName, editingGiftDraft);
  }

  function refreshExecLivePreview() {
    var prevWrap = document.getElementById("catExecLivePreview");
    var nameInp = document.getElementById("catInlineNameInput");
    if (!prevWrap || !editingExecColorDraft) return;
    var previewName = (nameInp && nameInp.value.trim()) || "Исполнитель";
    prevWrap.innerHTML = "Исп.: " + renderExecutorColoredHtml(previewName, editingExecColorDraft);
  }

  function refreshWhLivePreview() {
    if (!editingWhColorDraft) return;
    var prevWrap = document.getElementById("catWhLivePreview");
    var nameInp = document.getElementById("catInlineNameInput");
    if (!prevWrap) return;
    var previewName = (nameInp && String(nameInp.value || "").trim()) || "Склад";
    prevWrap.innerHTML = renderWarehouseColoredHtml(previewName, editingWhColorDraft);
  }

  function renderCatalogModalList() {
    if (activeCatalogTab === "colors") {
      if (catalogAddRow) catalogAddRow.classList.add("hidden");
      var colorsHtml = "";
      for (var s = 0; s < STATUS_LIST.length; s++) {
        var st = STATUS_LIST[s];
        var curHex = getStatusColor(st);
        var swatches = "";
        for (var p = 0; p < COLOR_PRESETS.length; p++) {
          var pr = COLOR_PRESETS[p];
          var selCls = curHex.toLowerCase() === pr.hex.toLowerCase() ? " is-selected" : "";
          swatches +=
            '<button type="button" class="color-swatch-btn' + selCls + '" ' +
            'style="background-color: ' + pr.hex + ';" ' +
            'title="' + escapeHtml(pr.title) + '" ' +
            'data-color-status="' + escapeHtml(st) + '" ' +
            'data-color-hex="' + pr.hex + '"></button>';
        }
        colorsHtml +=
          '<div class="status-color-card" style="background-color: ' + escapeHtml(curHex) + ';">' +
            '<span class="status-color-label">' + escapeHtml(st) + "</span>" +
            '<div class="status-color-controls">' +
              swatches +
              '<input type="color" class="status-color-picker" data-picker-status="' + escapeHtml(st) + '" value="' + escapeHtml(curHex) + '" title="Выбрать свой цвет">' +
            "</div>" +
          "</div>";
      }
      colorsHtml +=
        '<div style="display: flex; justify-content: flex-end; margin-top: 6px;">' +
          '<button type="button" class="btn-link" data-reset-colors="1">Вернуть цвета по умолчанию</button>' +
        "</div>";
      catalogItemsList.innerHTML = colorsHtml;
      return;
    }

    if (catalogAddRow) catalogAddRow.classList.remove("hidden");
    catalogAddPriceInput.classList.toggle("hidden", activeCatalogTab !== "gifts");

    if (activeCatalogTab === "gifts") {
      catalogAddNameInput.placeholder = "Название подарка";
    } else if (activeCatalogTab === "types") {
      catalogAddNameInput.placeholder = "Имя / название исполнителя";
    } else {
      catalogAddNameInput.placeholder = "Название склада";
    }

    var list = catalog[activeCatalogTab] || [];
    if (!list.length) {
      catalogItemsList.innerHTML = '<div class="empty-state">Список пуст.</div>';
      return;
    }

    var html = "";
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (editingCatalogIndex === i) {
        if (activeCatalogTab === "gifts") {
          if (!editingGiftDraft) {
            editingGiftDraft = getGiftVisualStyle(item.name);
          }
          var themeBtnsHtml = "";
          for (var gt = 0; gt < GIFT_THEMES.length; gt++) {
            var thm = GIFT_THEMES[gt];
            var isMatch =
              editingGiftDraft.bgColor.toLowerCase() === thm.bg.toLowerCase() &&
              editingGiftDraft.textColor.toLowerCase() === thm.text.toLowerCase();
            var btnBg = thm.bg === "transparent" ? "#ffffff" : thm.bg;
            themeBtnsHtml +=
              '<button type="button" class="gift-theme-btn' + (isMatch ? " is-selected" : "") + '" ' +
              'style="background-color: ' + btnBg + "; color: " + thm.text + ';" ' +
              'title="' + escapeHtml(thm.title) + '" ' +
              'data-gift-theme-bg="' + thm.bg + '" ' +
              'data-gift-theme-text="' + thm.text + '">' +
                (thm.bg === "transparent" ? "Без фона" : "Аа") +
              "</button>";
          }

          var fontOptsHtml = "";
          for (var gf = 0; gf < GIFT_FONTS.length; gf++) {
            var fObj = GIFT_FONTS[gf];
            var fSel = editingGiftDraft.fontStyle === fObj.id ? " selected" : "";
            fontOptsHtml +=
              '<option value="' + escapeHtml(fObj.id) + '"' + fSel + ">" + escapeHtml(fObj.label) + "</option>";
          }

          var bgPickerVal = editingGiftDraft.bgColor === "transparent" ? "#ffffff" : editingGiftDraft.bgColor;

          var curDefWh = item.defaultWarehouse || "";
          var defWhOpts = '<option value="">— не задан —</option>';
          for (var dw = 0; dw < catalog.warehouses.length; dw++) {
            var wName = catalog.warehouses[dw];
            defWhOpts += '<option value="' + escapeHtml(wName) + '"' + (wName === curDefWh ? " selected" : "") + ">" + escapeHtml(wName) + "</option>";
          }

          var curDefExec = item.defaultExecutor || "";
          var defExecOpts = '<option value="">— не задан —</option>';
          for (var de = 0; de < catalog.types.length; de++) {
            var eName = catalog.types[de];
            defExecOpts += '<option value="' + escapeHtml(eName) + '"' + (eName === curDefExec ? " selected" : "") + ">" + escapeHtml(eName) + "</option>";
          }

          html +=
            '<div class="crud-item crud-item-editing">' +
              '<div class="gift-edit-panel">' +
                '<div class="gift-edit-preview-row">' +
                  '<span class="muted-text" style="font-size: 12px;">Предпросмотр:</span>' +
                  '<div id="catGiftLivePreview">' + renderGiftBadgeHtml(item.name, editingGiftDraft) + "</div>" +
                "</div>" +
                '<div class="gift-edit-top">' +
                  '<input type="text" class="ui-input" id="catInlineNameInput" style="flex: 1; min-width: 170px; height: 36px;" value="' + escapeHtml(item.name) + '">' +
                  '<input type="number" class="ui-input" id="catInlinePriceInput" value="' + parseIntSafe(item.price) + '" style="width: 115px; height: 36px;" placeholder="Цена ₸">' +
                "</div>" +
                '<div class="gift-theme-swatches">' + themeBtnsHtml + "</div>" +
                '<div class="gift-style-controls">' +
                  '<label class="gift-style-field">Заливка <input type="color" class="status-color-picker" id="catInlineBgInput" value="' + escapeHtml(bgPickerVal) + '"></label>' +
                  '<label class="gift-style-field">Цвет шрифта <input type="color" class="status-color-picker" id="catInlineTextInput" value="' + escapeHtml(editingGiftDraft.textColor || "#1e3a8a") + '"></label>' +
                  '<label class="gift-style-field">Шрифт <select id="catInlineFontSelect" class="ui-select gift-font-select">' + fontOptsHtml + "</select></label>" +
                "</div>" +
                '<div class="gift-binding-controls">' +
                  '<label class="gift-binding-field">Склад по умолчанию <select id="catInlineDefWhSelect" class="ui-select">' + defWhOpts + "</select></label>" +
                  '<label class="gift-binding-field">Исполнитель по умолчанию <select id="catInlineDefExecSelect" class="ui-select">' + defExecOpts + "</select></label>" +
                "</div>" +
                '<div class="crud-btns" style="justify-content: flex-end;">' +
                  '<button type="button" class="crud-btn" style="background: var(--brand-green-dark); color: #fff; border-color: var(--brand-green-dark);" data-cat-save="' + i + '">Сохранить</button>' +
                  '<button type="button" class="crud-btn" data-cat-cancel="1">Отмена</button>' +
                "</div>" +
              "</div>" +
            "</div>";
        } else if (activeCatalogTab === "types") {
          if (!editingExecColorDraft) {
            editingExecColorDraft = getExecutorTextColor(item);
          }
          var execSwatchesHtml = "";
          for (var ec = 0; ec < EXECUTOR_TEXT_COLORS.length; ec++) {
            var ecObj = EXECUTOR_TEXT_COLORS[ec];
            var ecMatch = editingExecColorDraft.toLowerCase() === ecObj.hex.toLowerCase();
            execSwatchesHtml +=
              '<button type="button" class="gift-theme-btn' + (ecMatch ? " is-selected" : "") + '" ' +
              'style="background-color: #ffffff; color: ' + ecObj.hex + ';" ' +
              'title="' + escapeHtml(ecObj.title) + '" ' +
              'data-exec-color="' + ecObj.hex + '">Аа</button>';
          }
          html +=
            '<div class="crud-item crud-item-editing">' +
              '<div class="gift-edit-panel">' +
                '<div class="gift-edit-preview-row">' +
                  '<span class="muted-text" style="font-size: 12px;">Предпросмотр:</span>' +
                  '<div id="catExecLivePreview">Исп.: ' + renderExecutorColoredHtml(item, editingExecColorDraft) + "</div>" +
                "</div>" +
                '<div class="gift-edit-top">' +
                  '<input type="text" class="ui-input" id="catInlineNameInput" style="flex: 1; min-width: 180px; height: 36px;" value="' + escapeHtml(item) + '">' +
                "</div>" +
                '<div class="gift-theme-swatches">' + execSwatchesHtml + "</div>" +
                '<div class="gift-style-controls">' +
                  '<label class="gift-style-field">Цвет шрифта <input type="color" class="status-color-picker" id="catInlineExecColorInput" value="' + escapeHtml(editingExecColorDraft) + '"></label>' +
                "</div>" +
                '<div class="crud-btns" style="justify-content: flex-end;">' +
                  '<button type="button" class="crud-btn" style="background: var(--brand-green-dark); color: #fff; border-color: var(--brand-green-dark);" data-cat-save="' + i + '">Сохранить</button>' +
                  '<button type="button" class="crud-btn" data-cat-cancel="1">Отмена</button>' +
                "</div>" +
              "</div>" +
            "</div>";
        } else {
          if (!editingWhColorDraft) {
            editingWhColorDraft = getWarehouseColor(item);
          }
          var whSwatchesHtml = "";
          for (var wc = 0; wc < EXECUTOR_TEXT_COLORS.length; wc++) {
            var wcObj = EXECUTOR_TEXT_COLORS[wc];
            var wcMatch = editingWhColorDraft.toLowerCase() === wcObj.hex.toLowerCase();
            whSwatchesHtml +=
              '<button type="button" class="gift-theme-btn' + (wcMatch ? " is-selected" : "") + '" ' +
              'style="background-color: #ffffff; color: ' + wcObj.hex + '; border-color: ' + wcObj.hex + ';" ' +
              'title="' + escapeHtml(wcObj.title) + '" ' +
              'data-wh-color="' + wcObj.hex + '">Аа</button>';
          }
          html +=
            '<div class="crud-item crud-item-editing">' +
              '<div class="gift-edit-panel">' +
                '<div class="gift-edit-preview-row">' +
                  '<span class="muted-text" style="font-size: 12px;">Предпросмотр:</span>' +
                  '<div id="catWhLivePreview">' + renderWarehouseColoredHtml(item, editingWhColorDraft) + "</div>" +
                "</div>" +
                '<div class="gift-edit-top">' +
                  '<input type="text" class="ui-input" id="catInlineNameInput" style="flex: 1; min-width: 180px; height: 36px;" value="' + escapeHtml(item) + '">' +
                "</div>" +
                '<div class="gift-theme-swatches">' + whSwatchesHtml + "</div>" +
                '<div class="gift-style-controls">' +
                  '<label class="gift-style-field">Цвет ярлыка <input type="color" class="status-color-picker" id="catInlineWhColorInput" value="' + escapeHtml(editingWhColorDraft) + '"></label>' +
                "</div>" +
                '<div class="crud-btns" style="justify-content: flex-end;">' +
                  '<button type="button" class="crud-btn" style="background: var(--brand-green-dark); color: #fff; border-color: var(--brand-green-dark);" data-cat-save="' + i + '">Сохранить</button>' +
                  '<button type="button" class="crud-btn" data-cat-cancel="1">Отмена</button>' +
                "</div>" +
              "</div>" +
            "</div>";
        }
      } else {
        var label = "";
        if (activeCatalogTab === "gifts") {
          var bindParts = [];
          if (item.defaultWarehouse) bindParts.push("Склад: " + renderWarehouseColoredHtml(item.defaultWarehouse));
          if (item.defaultExecutor) bindParts.push("Исп.: " + renderExecutorColoredHtml(item.defaultExecutor));
          label =
            renderGiftBadgeHtml(item.name) +
            ' <span class="muted-text" style="font-weight: 600; margin-left: 6px;">' + formatMoney(item.price) + "</span>" +
            (bindParts.length ? '<span class="gift-binding-meta">· ' + bindParts.join(" · ") + "</span>" : "");
        } else if (activeCatalogTab === "types") {
          label = renderExecutorColoredHtml(item);
        } else {
          label = renderWarehouseColoredHtml(item);
        }

        var editLabel = "Цвет / Изм.";

        html +=
          '<div class="crud-item">' +
            '<span class="crud-name">' + label + "</span>" +
            '<div class="crud-btns">' +
              '<button type="button" class="crud-btn" data-cat-edit="' + i + '">' + editLabel + "</button>" +
              '<button type="button" class="crud-btn crud-btn-del" data-cat-del="' + i + '">Удалить</button>' +
            "</div>" +
          "</div>";
      }
    }
    catalogItemsList.innerHTML = html;

    if (editingCatalogIndex !== null && activeCatalogTab !== "gifts") {
      var focusInp = document.getElementById("catInlineNameInput");
      if (focusInp) {
        focusInp.focus();
        focusInp.select();
      }
    }
  }

  function addCatalogItem() {
    if (activeCatalogTab === "colors") return;
    var name = (catalogAddNameInput.value || "").trim();
    if (!name) {
      catalogAddNameInput.focus();
      return;
    }

    if (activeCatalogTab === "gifts") {
      for (var g = 0; g < catalog.gifts.length; g++) {
        if (catalog.gifts[g].name.toLowerCase() === name.toLowerCase()) {
          alert("Подарок с таким названием уже есть.");
          return;
        }
      }
      var price = Math.max(0, parseIntSafe(catalogAddPriceInput.value));
      var autoTheme = GIFT_THEMES[catalog.gifts.length % 6];
      catalog.gifts.push({
        name: name,
        price: price,
        bgColor: autoTheme.bg,
        textColor: autoTheme.text,
        fontStyle: "default"
      });
    } else {
      var arr = catalog[activeCatalogTab];
      if (arr.indexOf(name) !== -1) {
        alert("Такое значение уже есть в списке.");
        return;
      }
      arr.push(name);
    }

    catalogAddNameInput.value = "";
    catalogAddPriceInput.value = "";
    editingCatalogIndex = null;
    editingGiftDraft = null;
    saveCatalog();
    populateOrderDropdowns();
    renderCatalogModalList();
    renderGiftsDashboard();
    syncCatalogToCloud();
  }

  function saveInlineCatalogEdit(idx) {
    var nameInp = document.getElementById("catInlineNameInput");
    if (!nameInp) return;
    var newName = (nameInp.value || "").trim();
    if (!newName) {
      alert("Название не может быть пустым.");
      nameInp.focus();
      return;
    }

    var modifiedOrders = [];

    if (activeCatalogTab === "gifts") {
      var priceInp = document.getElementById("catInlinePriceInput");
      var newPrice = Math.max(0, parseIntSafe(priceInp ? priceInp.value : 0));
      var oldGiftName = catalog.gifts[idx].name;

      for (var g = 0; g < catalog.gifts.length; g++) {
        if (g !== idx && catalog.gifts[g].name.toLowerCase() === newName.toLowerCase()) {
          alert("Подарок с таким названием уже существует.");
          return;
        }
      }

      var styleToSave = editingGiftDraft || getGiftVisualStyle(oldGiftName);
      var defWhSel = document.getElementById("catInlineDefWhSelect");
      var defExecSel = document.getElementById("catInlineDefExecSelect");
      catalog.gifts[idx] = {
        name: newName,
        price: newPrice,
        bgColor: styleToSave.bgColor,
        textColor: styleToSave.textColor,
        fontStyle: styleToSave.fontStyle || "default",
        defaultWarehouse: defWhSel ? String(defWhSel.value || "").trim() : (catalog.gifts[idx].defaultWarehouse || ""),
        defaultExecutor: defExecSel ? String(defExecSel.value || "").trim() : (catalog.gifts[idx].defaultExecutor || "")
      };

      if (oldGiftName !== newName) {
        if (catalog.stock && catalog.stock[oldGiftName] !== undefined) {
          catalog.stock[newName] = catalog.stock[oldGiftName];
          delete catalog.stock[oldGiftName];
        }
        for (var oi = 0; oi < orders.length; oi++) {
          var o = orders[oi];
          var items = getOrderItems(o);
          var touched = false;
          for (var ii = 0; ii < items.length; ii++) {
            if (items[ii].giftName === oldGiftName) {
              items[ii].giftName = newName;
              touched = true;
            }
          }
          if (touched) {
            o.items = items;
            o.giftName = items.length > 1 ? getOrderGiftsSummaryText(o) : items[0].giftName;
            modifiedOrders.push(o);
          }
        }
      }
    } else {
      var arr = catalog[activeCatalogTab];
      var oldVal = arr[idx];
      for (var k = 0; k < arr.length; k++) {
        if (k !== idx && arr[k].toLowerCase() === newName.toLowerCase()) {
          alert("Такое название уже есть в списке.");
          return;
        }
      }
      arr[idx] = newName;

      if (activeCatalogTab === "types") {
        if (!catalog.executorColors) catalog.executorColors = {};
        if (oldVal !== newName && catalog.executorColors[oldVal]) {
          delete catalog.executorColors[oldVal];
        }
        catalog.executorColors[newName] = editingExecColorDraft || getExecutorTextColor(oldVal);
      } else if (activeCatalogTab === "warehouses") {
        if (!catalog.warehouseColors) catalog.warehouseColors = {};
        if (oldVal !== newName && catalog.warehouseColors[oldVal]) {
          delete catalog.warehouseColors[oldVal];
        }
        catalog.warehouseColors[newName] = editingWhColorDraft || getWarehouseColor(oldVal);
      }

      if (oldVal !== newName) {
        for (var j = 0; j < orders.length; j++) {
          if (activeCatalogTab === "types" && orders[j].orderType === oldVal) {
            orders[j].orderType = newName;
            modifiedOrders.push(orders[j]);
          } else if (activeCatalogTab === "warehouses" && orders[j].warehouse === oldVal) {
            orders[j].warehouse = newName;
            modifiedOrders.push(orders[j]);
          }
        }
        // Обновляем привязки в подарках при переименовании склада или исполнителя
        for (var gb = 0; gb < catalog.gifts.length; gb++) {
          if (activeCatalogTab === "types" && catalog.gifts[gb].defaultExecutor === oldVal) {
            catalog.gifts[gb].defaultExecutor = newName;
          } else if (activeCatalogTab === "warehouses" && catalog.gifts[gb].defaultWarehouse === oldVal) {
            catalog.gifts[gb].defaultWarehouse = newName;
          }
        }
      }
    }

    editingCatalogIndex = null;
    editingGiftDraft = null;
    editingExecColorDraft = null;
    editingWhColorDraft = null;
    saveCatalog();
    syncCatalogToCloud();

    if (modifiedOrders.length > 0) {
      saveOrders();
      for (var m = 0; m < modifiedOrders.length; m++) {
        cloudFetch("gift_orders", "POST", mapOrderToCloud(modifiedOrders[m])).catch(function () {});
      }
    }

    populateOrderDropdowns();
    renderCatalogModalList();
    renderOrdersTable();
    renderGiftsDashboard();
  }

  openCatalogBtn.addEventListener("click", function () {
    openCatalogModalOnTab(activeCatalogTab);
  });
  if (openGiftsCatalogBtn) {
    openGiftsCatalogBtn.addEventListener("click", function () {
      openCatalogModalOnTab("gifts");
    });
  }
  if (openExecutorsCatalogBtn) {
    openExecutorsCatalogBtn.addEventListener("click", function () {
      openCatalogModalOnTab("types");
    });
  }
  if (openWarehousesCatalogBtn) {
    openWarehousesCatalogBtn.addEventListener("click", function () {
      openCatalogModalOnTab("warehouses");
    });
  }
  if (openColorsCatalogBtn) {
    openColorsCatalogBtn.addEventListener("click", function () {
      openCatalogModalOnTab("colors");
    });
  }
  if (toolbarStatusColorsBtn) {
    toolbarStatusColorsBtn.addEventListener("click", function () {
      openCatalogModalOnTab("colors");
    });
  }

  catalogCloseBtn.addEventListener("click", closeCatalogModal);

  catalogModal.addEventListener("click", function (e) {
    if (e.target === catalogModal) closeCatalogModal();
  });

  for (var ct = 0; ct < catalogTabBtns.length; ct++) {
    catalogTabBtns[ct].addEventListener("click", function () {
      openCatalogModalOnTab(this.getAttribute("data-cat"));
    });
  }

  catalogAddBtn.addEventListener("click", addCatalogItem);

  catalogAddNameInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      addCatalogItem();
    }
  });
  catalogAddPriceInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      addCatalogItem();
    }
  });

  catalogItemsList.addEventListener("click", function (e) {
    var t = e.target;
    if (!t) return;

    // Пресеты цветов статуса
    var colorSt = t.getAttribute("data-color-status");
    var colorHex = t.getAttribute("data-color-hex");
    if (colorSt && colorHex) {
      if (!catalog.statusColors) catalog.statusColors = {};
      catalog.statusColors[colorSt] = colorHex;
      saveCatalog();
      renderCatalogModalList();
      renderOrdersTable();
      renderGiftsDashboard();
      syncCatalogToCloud();
      return;
    }

    if (t.getAttribute("data-reset-colors")) {
      catalog.statusColors = JSON.parse(JSON.stringify(DEFAULT_STATUS_COLORS));
      saveCatalog();
      renderCatalogModalList();
      renderOrdersTable();
      renderGiftsDashboard();
      syncCatalogToCloud();
      return;
    }

    var editIdx = t.getAttribute("data-cat-edit");
    if (editIdx !== null && editIdx !== undefined) {
      editingCatalogIndex = parseInt(editIdx, 10);
      editingGiftDraft = null;
      editingExecColorDraft = null;
      editingWhColorDraft = null;
      renderCatalogModalList();
      return;
    }

    var whClr = t.getAttribute("data-wh-color");
    if (whClr && editingCatalogIndex !== null && activeCatalogTab === "warehouses") {
      editingWhColorDraft = whClr;
      var whColorInp = document.getElementById("catInlineWhColorInput");
      if (whColorInp) whColorInp.value = whClr;
      var whBtns = catalogItemsList.querySelectorAll(".gift-theme-btn");
      for (var wb = 0; wb < whBtns.length; wb++) {
        whBtns[wb].classList.toggle("is-selected", whBtns[wb] === t);
      }
      refreshWhLivePreview();
      return;
    }

    var execClr = t.getAttribute("data-exec-color");
    if (execClr && editingCatalogIndex !== null && activeCatalogTab === "types") {
      editingExecColorDraft = execClr;
      var execColorInp = document.getElementById("catInlineExecColorInput");
      if (execColorInp) execColorInp.value = execClr;
      var exBtns = catalogItemsList.querySelectorAll(".gift-theme-btn");
      for (var eb = 0; eb < exBtns.length; eb++) {
        exBtns[eb].classList.toggle("is-selected", exBtns[eb] === t);
      }
      refreshExecLivePreview();
      return;
    }

    var giftThemeBg = t.getAttribute("data-gift-theme-bg");
    var giftThemeText = t.getAttribute("data-gift-theme-text");
    if (giftThemeBg && giftThemeText && editingGiftDraft) {
      editingGiftDraft.bgColor = giftThemeBg;
      editingGiftDraft.textColor = giftThemeText;
      var bgInp = document.getElementById("catInlineBgInput");
      var txtInp = document.getElementById("catInlineTextInput");
      if (bgInp && giftThemeBg !== "transparent") bgInp.value = giftThemeBg;
      if (txtInp) txtInp.value = giftThemeText;
      var swBtns = catalogItemsList.querySelectorAll(".gift-theme-btn");
      for (var sb = 0; sb < swBtns.length; sb++) {
        swBtns[sb].classList.toggle("is-selected", swBtns[sb] === t);
      }
      refreshGiftLivePreview();
      return;
    }

    if (t.getAttribute("data-cat-cancel")) {
      editingCatalogIndex = null;
      editingGiftDraft = null;
      editingExecColorDraft = null;
      editingWhColorDraft = null;
      renderCatalogModalList();
      return;
    }

    var saveIdx = t.getAttribute("data-cat-save");
    if (saveIdx !== null && saveIdx !== undefined) {
      saveInlineCatalogEdit(parseInt(saveIdx, 10));
      return;
    }

    var idxStr = t.getAttribute("data-cat-del");
    if (idxStr !== null && idxStr !== undefined) {
      var idx = parseInt(idxStr, 10);
      var arr = catalog[activeCatalogTab];
      if (arr.length <= 1) {
        alert("Должен остаться хотя бы один элемент.");
        return;
      }
      var itemLabel = activeCatalogTab === "gifts" ? arr[idx].name : arr[idx];
      if (!confirm("Удалить «" + itemLabel + "» из справочника?")) return;
      if (activeCatalogTab === "types" && catalog.executorColors && catalog.executorColors[itemLabel]) {
        delete catalog.executorColors[itemLabel];
      }
      if (activeCatalogTab === "warehouses" && catalog.warehouseColors && catalog.warehouseColors[itemLabel]) {
        delete catalog.warehouseColors[itemLabel];
      }
      arr.splice(idx, 1);
      editingCatalogIndex = null;
      editingGiftDraft = null;
      editingExecColorDraft = null;
      editingWhColorDraft = null;
      saveCatalog();
      populateOrderDropdowns();
      renderCatalogModalList();
      renderGiftsDashboard();
      syncCatalogToCloud();
    }
  });

  catalogItemsList.addEventListener("input", function (e) {
    var t = e.target;
    if (!t) return;
    var pickerSt = t.getAttribute("data-picker-status");
    if (pickerSt) {
      if (!catalog.statusColors) catalog.statusColors = {};
      catalog.statusColors[pickerSt] = t.value;
      var card = t.closest(".status-color-card");
      if (card) card.style.backgroundColor = t.value;
      saveCatalog();
      renderOrdersTable();
      renderGiftsDashboard();
      return;
    }

    if (editingGiftDraft) {
      if (t.id === "catInlineBgInput") {
        editingGiftDraft.bgColor = t.value;
        refreshGiftLivePreview();
      } else if (t.id === "catInlineTextInput") {
        editingGiftDraft.textColor = t.value;
        refreshGiftLivePreview();
      } else if (t.id === "catInlineNameInput") {
        refreshGiftLivePreview();
      }
    }

    if (editingExecColorDraft) {
      if (t.id === "catInlineExecColorInput") {
        editingExecColorDraft = t.value;
        refreshExecLivePreview();
      } else if (t.id === "catInlineNameInput") {
        refreshExecLivePreview();
      }
    }

    if (editingWhColorDraft) {
      if (t.id === "catInlineWhColorInput") {
        editingWhColorDraft = t.value;
        refreshWhLivePreview();
      } else if (t.id === "catInlineNameInput") {
        refreshWhLivePreview();
      }
    }
  });

  catalogItemsList.addEventListener("change", function (e) {
    var t = e.target;
    if (!t) return;
    if (t.getAttribute("data-picker-status")) {
      syncCatalogToCloud();
      return;
    }
    if (editingGiftDraft && t.id === "catInlineFontSelect") {
      editingGiftDraft.fontStyle = t.value;
      refreshGiftLivePreview();
    }
  });

  catalogItemsList.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && editingCatalogIndex !== null) {
      e.preventDefault();
      saveInlineCatalogEdit(editingCatalogIndex);
    } else if (e.key === "Escape" && editingCatalogIndex !== null) {
      editingCatalogIndex = null;
      editingGiftDraft = null;
      renderCatalogModalList();
    }
  });

  // ==================== МАССОВЫЙ ИМПОРТ ЗАКАЗОВ С ФОТО ЛИСТА (OCR) ====================
  var openOrdersSheetImportBtn = document.getElementById("openOrdersSheetImportBtn");
  var ordersSheetImportModal = document.getElementById("ordersSheetImportModal");
  var ordSheetCloseBtn = document.getElementById("ordSheetCloseBtn");
  var ordSheetCancelBtn = document.getElementById("ordSheetCancelBtn");
  var ordSheetCameraInput = document.getElementById("ordSheetCameraInput");
  var ordSheetFileInput = document.getElementById("ordSheetFileInput");
  var ordSheetTogglePhotoBtn = document.getElementById("ordSheetTogglePhotoBtn");
  var ordSheetStatusText = document.getElementById("ordSheetStatusText");
  var ordSheetPhotoPanel = document.getElementById("ordSheetPhotoPanel");
  var ordSheetPhotoPreviewImg = document.getElementById("ordSheetPhotoPreviewImg");
  var ordSheetZoomToggleBtn = document.getElementById("ordSheetZoomToggleBtn");
  var ordSheetExecSelect = document.getElementById("ordSheetExecSelect");
  var ordSheetWhSelect = document.getElementById("ordSheetWhSelect");
  var ordSheetStatusSelect = document.getElementById("ordSheetStatusSelect");
  var ordSheetAddRowBtn = document.getElementById("ordSheetAddRowBtn");
  var ordSheetSelectAllChk = document.getElementById("ordSheetSelectAllChk");
  var ordSheetTableBody = document.getElementById("ordSheetTableBody");
  var ordSheetSummaryText = document.getElementById("ordSheetSummaryText");
  var ordSheetSaveBtn = document.getElementById("ordSheetSaveBtn");

  var sheetDraftRows = [];
  var sheetRowSeq = 1;
  var sheetPhotoDataUrl = "";
  var sheetBusy = false;

  function setSheetStatus(kind, msg) {
    if (!ordSheetStatusText) return;
    ordSheetStatusText.className = "ord-sheet-status" + (kind === "err" ? " is-err" : kind === "ok" ? " is-ok" : "");
    ordSheetStatusText.textContent = msg;
  }

  function populateSheetBatchDropdowns() {
    if (ordSheetExecSelect) {
      var prevE = ordSheetExecSelect.value || (orderTypeSelect ? orderTypeSelect.value : "");
      ordSheetExecSelect.innerHTML = "";
      for (var i = 0; i < catalog.types.length; i++) {
        var oe = document.createElement("option");
        oe.value = catalog.types[i];
        oe.textContent = catalog.types[i];
        ordSheetExecSelect.appendChild(oe);
      }
      if (prevE && catalog.types.indexOf(prevE) !== -1) ordSheetExecSelect.value = prevE;
    }
    if (ordSheetWhSelect) {
      var prevW = ordSheetWhSelect.value || (orderWarehouseSelect ? orderWarehouseSelect.value : "");
      ordSheetWhSelect.innerHTML = "";
      for (var j = 0; j < catalog.warehouses.length; j++) {
        var ow = document.createElement("option");
        ow.value = catalog.warehouses[j];
        ow.textContent = catalog.warehouses[j];
        ordSheetWhSelect.appendChild(ow);
      }
      if (prevW && catalog.warehouses.indexOf(prevW) !== -1) ordSheetWhSelect.value = prevW;
    }
    if (ordSheetStatusSelect) {
      ordSheetStatusSelect.value = "Принят";
    }
  }

  function matchGiftByPrice(priceNum) {
    var p = parseIntSafe(priceNum);
    if (p > 0 && catalog && Array.isArray(catalog.gifts)) {
      for (var i = 0; i < catalog.gifts.length; i++) {
        if (parseIntSafe(catalog.gifts[i].price) === p) {
          return catalog.gifts[i].name;
        }
      }
    }
    return catalog && catalog.gifts && catalog.gifts.length ? catalog.gifts[0].name : "Подарок";
  }

  function buildSheetGiftOptionsHtml(selectedGift) {
    var html = "";
    var list = (catalog && catalog.gifts) || [];
    var found = false;
    for (var i = 0; i < list.length; i++) {
      var gn = list[i].name;
      if (gn === selectedGift) found = true;
      html += '<option value="' + escapeHtml(gn) + '"' + (gn === selectedGift ? " selected" : "") + ">" + escapeHtml(gn) + "</option>";
    }
    if (selectedGift && !found) {
      html = '<option value="' + escapeHtml(selectedGift) + '" selected>' + escapeHtml(selectedGift) + "</option>" + html;
    }
    return html;
  }

  function getDbMatchesForPhone(normPhone) {
    if (!normPhone || normPhone.length < 5) return [];
    var hits = [];
    for (var i = 0; i < orders.length; i++) {
      var o = orders[i];
      if (normalizeStatus(o.status) === "Отменён") continue;
      if (normalizePhone(o.phone) === normPhone) {
        hits.push(o);
      }
    }
    return hits;
  }

  function updateSheetRowBadgesAndSummary() {
    if (!ordSheetTableBody) return;

    // Подсчёт повторов телефонов внутри самого листа
    var sheetPhoneCounts = {};
    for (var i = 0; i < sheetDraftRows.length; i++) {
      var np = normalizePhone(sheetDraftRows[i].phone);
      if (np && np.length >= 5) {
        sheetPhoneCounts[np] = (sheetPhoneCounts[np] || 0) + 1;
      }
    }

    var selectedCount = 0;
    var selectedQty = 0;
    var selectedSum = 0;
    var allChecked = sheetDraftRows.length > 0;

    for (var j = 0; j < sheetDraftRows.length; j++) {
      var row = sheetDraftRows[j];
      var tr = ordSheetTableBody.querySelector('tr[data-sheet-rid="' + row.rid + '"]');
      var normPh = normalizePhone(row.phone);
      var dbHits = getDbMatchesForPhone(normPh);
      var isDbDup = dbHits.length > 0;
      var isSheetDup = !!(normPh && sheetPhoneCounts[normPh] > 1);

      if (row.checked) {
        selectedCount++;
        var rq = Math.max(1, parseIntSafe(row.qty));
        var rp = Math.max(0, parseIntSafe(row.price));
        selectedQty += rq;
        selectedSum += rq * rp;
      } else {
        allChecked = false;
      }

      if (tr) {
        tr.classList.toggle("is-dup-db", isDbDup);
        tr.classList.toggle("is-dup-sheet", !isDbDup && isSheetDup);
        tr.classList.toggle("is-uncertain", !isDbDup && !isSheetDup && !!row.uncertain);
        tr.classList.toggle("is-unchecked", !row.checked);

        var badgeWrap = tr.querySelector("[data-sheet-badges]");
        if (badgeWrap) {
          var bHtml = "";
          if (isDbDup) {
            var lastHit = dbHits[dbHits.length - 1];
            var lastDate = lastHit.deliveryDate ? formatDisplayDate(lastHit.deliveryDate).slice(0, 5) : "—";
            var lastQty = getOrderTotalQty(lastHit);
            bHtml +=
              '<span class="ord-sheet-badge is-db-dup">Уже есть в базе (×' +
              dbHits.length + ": " + escapeHtml(lastDate) + ", " + formatPlainNumber(lastQty) + " шт.)</span>";
          }
          if (isSheetDup) {
            bHtml += '<span class="ord-sheet-badge is-sheet-dup">Повтор на листе</span>';
          }
          if (row.uncertain) {
            bHtml += '<span class="ord-sheet-badge is-uncertain">⚠ ' + escapeHtml(row.note || "Проверьте цифры") + "</span>";
          }
          badgeWrap.innerHTML = bHtml;
        }
      }
    }

    if (ordSheetSelectAllChk) {
      ordSheetSelectAllChk.checked = allChecked;
    }
    if (ordSheetSummaryText) {
      ordSheetSummaryText.textContent =
        "Выбрано: " + selectedCount + " из " + sheetDraftRows.length +
        " · " + formatPlainNumber(selectedQty) + " шт. · " + formatMoney(selectedSum);
    }
    if (ordSheetSaveBtn) {
      ordSheetSaveBtn.disabled = selectedCount === 0 || sheetBusy;
      ordSheetSaveBtn.textContent = "Сохранить выбранные (" + selectedCount + ")";
    }
  }

  function renderSheetDraftTable() {
    if (!ordSheetTableBody) return;
    if (!sheetDraftRows.length) {
      ordSheetTableBody.innerHTML =
        '<tr><td colspan="8" class="empty-state">Загрузите фото листа выше или добавьте строку вручную.</td></tr>';
      updateSheetRowBadgesAndSummary();
      return;
    }

    var html = "";
    for (var i = 0; i < sheetDraftRows.length; i++) {
      var r = sheetDraftRows[i];
      html +=
        '<tr class="ord-sheet-row" data-sheet-rid="' + r.rid + '">' +
          '<td style="text-align: center; padding-top: 10px;">' +
            '<input type="checkbox" data-sheet-field="checked" ' + (r.checked ? "checked" : "") + ">" +
          "</td>" +
          "<td>" +
            '<input type="tel" class="ui-input" data-sheet-field="phone" inputmode="numeric" value="' + escapeHtml(r.phone) + '" placeholder="8701...">' +
            '<div class="ord-sheet-badges" data-sheet-badges="1"></div>' +
          "</td>" +
          "<td>" +
            '<select class="ui-select" data-sheet-field="giftName">' + buildSheetGiftOptionsHtml(r.giftName) + "</select>" +
          "</td>" +
          "<td>" +
            '<input type="number" class="ui-input" data-sheet-field="qty" min="1" step="1" inputmode="numeric" value="' + escapeHtml(r.qty) + '">' +
          "</td>" +
          "<td>" +
            '<input type="number" class="ui-input" data-sheet-field="price" min="0" step="1" inputmode="numeric" value="' + escapeHtml(r.price) + '">' +
          "</td>" +
          "<td>" +
            '<input type="date" class="ui-input" data-sheet-field="deliveryDate" value="' + escapeHtml(r.deliveryDate) + '">' +
          "</td>" +
          "<td>" +
            '<input type="text" class="ui-input" data-sheet-field="comment" value="' + escapeHtml(r.comment) + '" placeholder="Комментарий">' +
          "</td>" +
          '<td style="text-align: center;">' +
            '<button type="button" class="row-delete-btn wh-icon-btn" data-sheet-rm="' + r.rid + '" title="Удалить строку">✕</button>' +
          "</td>" +
        "</tr>";
    }
    ordSheetTableBody.innerHTML = html;
    updateSheetRowBadgesAndSummary();
  }

  function findSheetRowByRid(rid) {
    var num = parseInt(rid, 10);
    for (var i = 0; i < sheetDraftRows.length; i++) {
      if (sheetDraftRows[i].rid === num) return sheetDraftRows[i];
    }
    return null;
  }

  function drawSheetSourceToJpeg(source, origW, origH) {
    var limit = 1200;
    var w = origW;
    var h = origH;
    if (w > limit || h > limit) {
      if (w >= h) {
        h = Math.round((h * limit) / w);
        w = limit;
      } else {
        w = Math.round((w * limit) / h);
        h = limit;
      }
    }
    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(source, 0, 0, w, h);
    var dataUrl = canvas.toDataURL("image/jpeg", 0.8);
    return {
      dataUrl: dataUrl,
      base64: dataUrl.split(",")[1] || "",
      width: w,
      height: h
    };
  }

  function compressSheetImageViaObjectUrl(file) {
    return new Promise(function (resolve, reject) {
      var URLApi = window.URL || window.webkitURL;
      var objUrl = URLApi && URLApi.createObjectURL ? URLApi.createObjectURL(file) : "";
      if (objUrl) {
        var img = new Image();
        img.onload = function () {
          try {
            var res = drawSheetSourceToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height);
            try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
            resolve(res);
          } catch (err) {
            try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
            reject(err);
          }
        };
        img.onerror = function () {
          try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
          reject(new Error("image-decode-failed"));
        };
        img.src = objUrl;
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("file-read-failed")); };
      reader.onload = function (ev) {
        var img2 = new Image();
        img2.onload = function () {
          try {
            resolve(drawSheetSourceToJpeg(img2, img2.naturalWidth || img2.width, img2.naturalHeight || img2.height));
          } catch (err) {
            reject(err);
          }
        };
        img2.onerror = function () { reject(new Error("image-decode-failed")); };
        img2.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function compressSheetImageFile(file) {
    if (typeof window.createImageBitmap === "function") {
      var p;
      try {
        p = window.createImageBitmap(file, { resizeWidth: 1200, resizeQuality: "medium" });
      } catch (syncErr) {
        p = Promise.reject(syncErr);
      }
      return p
        .catch(function () {
          return window.createImageBitmap(file);
        })
        .then(function (bitmap) {
          try {
            var res = drawSheetSourceToJpeg(bitmap, bitmap.width, bitmap.height);
            if (bitmap.close) bitmap.close();
            return res;
          } catch (err) {
            if (bitmap.close) bitmap.close();
            throw err;
          }
        })
        .catch(function () {
          return compressSheetImageViaObjectUrl(file);
        });
    }
    return compressSheetImageViaObjectUrl(file);
  }

  function processOrderSheetImageFile(file) {
    if (!file || sheetBusy) return;
    if (ordersSheetImportModal && ordersSheetImportModal.classList.contains("hidden")) {
      openOrdersSheetModal();
    }

    sheetBusy = true;
    setSheetStatus("", "Сжимаю фото листа...");
    if (ordSheetSaveBtn) ordSheetSaveBtn.disabled = true;

    compressSheetImageFile(file)
      .then(function (comp) {
        sheetPhotoDataUrl = comp.dataUrl;
        if (ordSheetPhotoPreviewImg) {
          ordSheetPhotoPreviewImg.src = sheetPhotoDataUrl;
          ordSheetPhotoPreviewImg.classList.remove("is-zoomed");
        }
        if (ordSheetZoomToggleBtn) ordSheetZoomToggleBtn.textContent = "Увеличить 2×";
        if (ordSheetTogglePhotoBtn) ordSheetTogglePhotoBtn.classList.remove("hidden");
        if (ordSheetPhotoPanel) ordSheetPhotoPanel.classList.remove("hidden");

        setSheetStatus("", "✨ Распознаю рукописный список заказов через Gemini...");

        var cfg = loadCloudConfig();
        if (!cfg.url || !cfg.key) throw new Error("Не настроено облако Supabase");
        var getToken =
          window.KASSA_AUTH && window.KASSA_AUTH.ensureValidToken
            ? window.KASSA_AUTH.ensureValidToken()
            : Promise.resolve(cfg.key);

        var catGiftsPayload = (catalog.gifts || []).map(function (g) {
          return { name: g.name, price: parseIntSafe(g.price) };
        });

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
              mode: "orders_sheet",
              imageBase64: comp.base64,
              imageMime: "image/jpeg",
              catalogGifts: catGiftsPayload,
              defaultYear: new Date().getFullYear()
            })
          });
        });
      })
      .then(function (res) {
        if (!res || !res.ok) {
          throw new Error("Ошибка сервера (" + (res ? res.status : "сеть") + ")");
        }
        return res.json();
      })
      .then(function (data) {
        sheetBusy = false;
        var list = data && Array.isArray(data.orders) ? data.orders : [];
        sheetDraftRows = [];
        for (var i = 0; i < list.length; i++) {
          var it = list[i];
          var ph = normalizePhone(it.phone || "");
          var q = Math.max(1, parseIntSafe(it.qty) || 1);
          var pr = Math.max(0, parseIntSafe(it.price));
          var matchedGift = matchGiftByPrice(pr);
          var finalPrice = pr > 0 ? pr : findGiftCatalogPrice(matchedGift);
          sheetDraftRows.push({
            rid: sheetRowSeq++,
            checked: true,
            phone: ph,
            giftName: matchedGift,
            qty: q,
            price: finalPrice,
            deliveryDate: String(it.deliveryDate || "").trim(),
            comment: String(it.note || "").trim(),
            uncertain: !!it.uncertain,
            note: String(it.note || "").trim()
          });
        }

        renderSheetDraftTable();
        if (sheetDraftRows.length) {
          setSheetStatus("ok", "✓ Распознано заказов: " + sheetDraftRows.length + ". Сверьте цифры и дубликаты перед сохранением.");
        } else {
          setSheetStatus("err", "Не удалось найти строки заказов на фото. Попробуйте более чёткое фото.");
        }
      })
      .catch(function (err) {
        sheetBusy = false;
        updateSheetRowBadgesAndSummary();
        setSheetStatus("err", "Ошибка распознавания: " + (err && err.message ? err.message : "проверьте соединение и Edge Function"));
      });
  }

  function openOrdersSheetModal() {
    if (!ordersSheetImportModal) return;
    populateSheetBatchDropdowns();
    ordersSheetImportModal.classList.remove("hidden");
    renderSheetDraftTable();
  }

  function closeOrdersSheetModal() {
    if (ordersSheetImportModal) ordersSheetImportModal.classList.add("hidden");
  }

  if (openOrdersSheetImportBtn) {
    openOrdersSheetImportBtn.addEventListener("click", openOrdersSheetModal);
  }
  if (ordSheetCloseBtn) ordSheetCloseBtn.addEventListener("click", closeOrdersSheetModal);
  if (ordSheetCancelBtn) ordSheetCancelBtn.addEventListener("click", closeOrdersSheetModal);
  if (ordersSheetImportModal) {
    ordersSheetImportModal.addEventListener("click", function (e) {
      if (e.target === ordersSheetImportModal) closeOrdersSheetModal();
    });
  }

  if (ordSheetCameraInput) {
    ordSheetCameraInput.addEventListener("click", function () { ordSheetCameraInput.value = ""; });
    ordSheetCameraInput.addEventListener("change", function () {
      var f = ordSheetCameraInput.files && ordSheetCameraInput.files[0];
      if (f) processOrderSheetImageFile(f);
    });
  }
  if (ordSheetFileInput) {
    ordSheetFileInput.addEventListener("click", function () { ordSheetFileInput.value = ""; });
    ordSheetFileInput.addEventListener("change", function () {
      var f = ordSheetFileInput.files && ordSheetFileInput.files[0];
      if (f) processOrderSheetImageFile(f);
    });
  }

  if (ordSheetTogglePhotoBtn) {
    ordSheetTogglePhotoBtn.addEventListener("click", function () {
      if (!ordSheetPhotoPanel) return;
      ordSheetPhotoPanel.classList.toggle("hidden");
    });
  }
  function toggleSheetPhotoZoom() {
    if (!ordSheetPhotoPreviewImg) return;
    var zoomed = ordSheetPhotoPreviewImg.classList.toggle("is-zoomed");
    if (ordSheetZoomToggleBtn) ordSheetZoomToggleBtn.textContent = zoomed ? "Уменьшить" : "Увеличить 2×";
  }
  if (ordSheetPhotoPreviewImg) ordSheetPhotoPreviewImg.addEventListener("click", toggleSheetPhotoZoom);
  if (ordSheetZoomToggleBtn) ordSheetZoomToggleBtn.addEventListener("click", toggleSheetPhotoZoom);

  if (ordSheetAddRowBtn) {
    ordSheetAddRowBtn.addEventListener("click", function () {
      var defGift = catalog.gifts && catalog.gifts.length ? catalog.gifts[0].name : "Подарок";
      sheetDraftRows.push({
        rid: sheetRowSeq++,
        checked: true,
        phone: "",
        giftName: defGift,
        qty: 1,
        price: findGiftCatalogPrice(defGift),
        deliveryDate: "",
        comment: "",
        uncertain: false,
        note: ""
      });
      renderSheetDraftTable();
    });
  }

  if (ordSheetSelectAllChk) {
    ordSheetSelectAllChk.addEventListener("change", function () {
      var val = !!ordSheetSelectAllChk.checked;
      for (var i = 0; i < sheetDraftRows.length; i++) {
        sheetDraftRows[i].checked = val;
      }
      renderSheetDraftTable();
    });
  }

  if (ordSheetTableBody) {
    ordSheetTableBody.addEventListener("input", function (e) {
      var t = e.target;
      if (!t) return;
      var field = t.getAttribute("data-sheet-field");
      if (!field) return;
      var tr = t.closest("tr[data-sheet-rid]");
      if (!tr) return;
      var row = findSheetRowByRid(tr.getAttribute("data-sheet-rid"));
      if (!row) return;

      if (field === "phone") {
        var clean = String(t.value || "").replace(/[^\d]/g, "");
        if (t.value !== clean) t.value = clean;
        row.phone = clean;
      } else if (field === "qty") {
        row.qty = Math.max(1, parseIntSafe(t.value) || 1);
      } else if (field === "price") {
        row.price = Math.max(0, parseIntSafe(t.value));
      } else if (field === "comment") {
        row.comment = String(t.value || "");
      }
      updateSheetRowBadgesAndSummary();
    });

    ordSheetTableBody.addEventListener("change", function (e) {
      var t = e.target;
      if (!t) return;
      var field = t.getAttribute("data-sheet-field");
      if (!field) return;
      var tr = t.closest("tr[data-sheet-rid]");
      if (!tr) return;
      var row = findSheetRowByRid(tr.getAttribute("data-sheet-rid"));
      if (!row) return;

      if (field === "checked") {
        row.checked = !!t.checked;
      } else if (field === "giftName") {
        row.giftName = t.value;
        var catPr = findGiftCatalogPrice(t.value);
        if (catPr > 0) {
          row.price = catPr;
          var prInp = tr.querySelector('[data-sheet-field="price"]');
          if (prInp) prInp.value = String(catPr);
        }
      } else if (field === "deliveryDate") {
        row.deliveryDate = String(t.value || "").trim();
      }
      updateSheetRowBadgesAndSummary();
    });

    ordSheetTableBody.addEventListener("click", function (e) {
      var rmId = e.target && e.target.getAttribute("data-sheet-rm");
      if (!rmId) return;
      var num = parseInt(rmId, 10);
      sheetDraftRows = sheetDraftRows.filter(function (r) { return r.rid !== num; });
      renderSheetDraftTable();
    });
  }

  if (ordSheetSaveBtn) {
    ordSheetSaveBtn.addEventListener("click", function () {
      var selected = sheetDraftRows.filter(function (r) { return r.checked; });
      if (!selected.length) return;

      for (var v = 0; v < selected.length; v++) {
        var sr = selected[v];
        if (!sr.phone || sr.phone.length < 5) {
          alert("Укажите корректный номер телефона (минимум 5 цифр) у всех отмеченных строк.");
          return;
        }
        if (!sr.deliveryDate) {
          alert("Укажите дату выдачи для заказа с телефоном " + sr.phone + ".");
          return;
        }
      }

      var batchExec = ordSheetExecSelect ? (ordSheetExecSelect.value || "") : "";
      var batchWh = ordSheetWhSelect ? (ordSheetWhSelect.value || "") : "";
      var batchStatus = normalizeStatus(ordSheetStatusSelect ? ordSheetStatusSelect.value : "Принят");
      var baseTs = Date.now();
      var createdOrders = [];

      for (var i = 0; i < selected.length; i++) {
        var r = selected[i];
        var qty = Math.max(1, parseIntSafe(r.qty) || 1);
        var price = Math.max(0, parseIntSafe(r.price));
        var total = qty * price;
        var gName = r.giftName || "Подарок";
        var newOrd = {
          id: "ord_" + (baseTs + i) + "_" + Math.random().toString(36).slice(2, 6),
          phone: normalizePhone(r.phone),
          orderType: batchExec,
          items: [{ giftName: gName, qty: qty, price: price, total: total }],
          giftName: gName,
          qty: qty,
          price: price,
          total: total,
          deliveryDate: r.deliveryDate,
          warehouse: batchWh,
          status: batchStatus,
          comment: String(r.comment || "").trim(),
          createdAt: baseTs + i
        };
        orders.push(newOrd);
        createdOrders.push(newOrd);
      }

      saveOrders();
      checkDuplicatePhone();
      renderOrdersTable();
      renderGiftsDashboard();

      for (var c = 0; c < createdOrders.length; c++) {
        cloudFetch("gift_orders", "POST", mapOrderToCloud(createdOrders[c])).catch(function () {});
      }
      syncOrdersToGoogleSheets();

      sheetDraftRows = [];
      closeOrdersSheetModal();
    });
  }

  // Поддержка вставки фото листа через Ctrl+V на вкладке «Заказы» или при открытой модалке импорта
  document.addEventListener("paste", function (e) {
    var tabOrdersEl = document.getElementById("tab-orders");
    var modalOpen = ordersSheetImportModal && !ordersSheetImportModal.classList.contains("hidden");
    var ordersTabActive = tabOrdersEl && tabOrdersEl.classList.contains("active");
    if (!modalOpen && !ordersTabActive) return;

    var clip = e.clipboardData || window.clipboardData;
    if (!clip || !clip.items) return;
    for (var i = 0; i < clip.items.length; i++) {
      var item = clip.items[i];
      if (item && item.type && item.type.indexOf("image/") === 0) {
        var file = item.getAsFile();
        if (file) {
          e.preventDefault();
          processOrderSheetImageFile(file);
          break;
        }
      }
    }
  });

  // Обновление вкладок при переключении
  var navBtns = document.querySelectorAll(".tab-btn");
  for (var nb = 0; nb < navBtns.length; nb++) {
    navBtns[nb].addEventListener("click", function () {
      var t = this.getAttribute("data-tab");
      if (t === "orders") {
        renderOrdersTable();
      } else if (t === "gifts") {
        renderGiftsDashboard();
      }
    });
  }

  // ==================== МОСТ ДАННЫХ ДЛЯ ИИ-ПОМОЩНИКА (KASSA_BRIDGE) ====================
  window.KASSA_BRIDGE = window.KASSA_BRIDGE || {};
  window.KASSA_BRIDGE.orders = {
    getContext: function () {
      var giftsList = (catalog.gifts || []).map(function (g) {
        return {
          name: g.name,
          price: Number(g.price) || 0,
          defaultWarehouse: g.defaultWarehouse || "",
          defaultExecutor: g.defaultExecutor || ""
        };
      });
      var numMap = buildOrderNumberMap();
      var byDeliveryDate = {};
      var byCreatedDate = {};
      var byStatus = {};
      var totalOrders = orders.length;
      var totalQty = 0;
      var totalSum = 0;
      var ordersRows = [];

      function cleanPipe(val, maxLen) {
        var s = String(val === undefined || val === null ? "" : val).replace(/[|\r\n]+/g, " ").trim();
        return maxLen && s.length > maxLen ? s.slice(0, maxLen) : s;
      }

      var sorted = orders.slice().sort(function (a, b) {
        return (Number(numMap[a.id]) || 0) - (Number(numMap[b.id]) || 0);
      });

      for (var i = 0; i < sorted.length; i++) {
        var o = sorted[i];
        var ordNum = numMap[o.id] || (i + 1);
        var q = getOrderTotalQty(o);
        var s = parseIntSafe(o.total);
        var st = normalizeStatus(o.status);
        var isCancelled = st === "Отменён";
        totalQty += q;
        totalSum += s;
        byStatus[st] = (byStatus[st] || 0) + 1;

        var dKey = o.deliveryDate || "без даты";
        if (!byDeliveryDate[dKey]) byDeliveryDate[dKey] = { orders: 0, qty: 0, sum: 0, gifts: {} };
        if (!isCancelled) {
          byDeliveryDate[dKey].orders += 1;
          byDeliveryDate[dKey].qty += q;
          byDeliveryDate[dKey].sum += s;
        }
        var oItems = getOrderItems(o);
        for (var j = 0; j < oItems.length; j++) {
          var gn = oItems[j].giftName || "Подарок";
          var gq = parseIntSafe(oItems[j].qty) || 1;
          if (!isCancelled) {
            if (!byDeliveryDate[dKey].gifts[gn]) byDeliveryDate[dKey].gifts[gn] = { total: 0, notReady: 0 };
            byDeliveryDate[dKey].gifts[gn].total += gq;
            if (st !== "Собран" && st !== "Готов" && st !== "Выдан") {
              byDeliveryDate[dKey].gifts[gn].notReady += gq;
            }
          }
        }

        var cKey = getOrderCreatedIso(o) || "без даты";
        if (!byCreatedDate[cKey]) {
          byCreatedDate[cKey] = { orders: 0, qty: 0, sum: 0, cancelled: 0 };
        }
        if (isCancelled) {
          byCreatedDate[cKey].cancelled += 1;
        } else {
          byCreatedDate[cKey].orders += 1;
          byCreatedDate[cKey].qty += q;
          byCreatedDate[cKey].sum += s;
        }

        var giftSummary = oItems.length > 1
          ? oItems.map(function (it) { return cleanPipe(it.giftName, 24) + "×" + (parseIntSafe(it.qty) || 1); }).join("+")
          : cleanPipe(o.giftName || (oItems[0] && oItems[0].giftName) || "", 36);

        ordersRows.push(
          ordNum + "|" +
          (cKey === "без даты" ? "" : cKey) + "|" +
          (o.deliveryDate || "") + "|" +
          cleanPipe(o.phone, 20) + "|" +
          giftSummary + "|" +
          q + "|" +
          s + "|" +
          cleanPipe(st, 16) + "|" +
          cleanPipe(o.warehouse, 20) + "|" +
          cleanPipe(o.orderType, 20) + "|" +
          cleanPipe(o.comment, 40)
        );
      }

      return {
        gifts: giftsList,
        warehouses: (catalog.warehouses || []).slice(),
        executors: (catalog.types || []).slice(),
        statuses: STATUS_LIST.slice(),
        totals: { orders: totalOrders, qty: totalQty, sum: totalSum, byStatus: byStatus },
        byCreatedDate: byCreatedDate,
        byDeliveryDate: byDeliveryDate,
        ordersRowsFormat: "№|createdDate|deliveryDate|phone|giftName|qty|total|status|warehouse|executor|comment",
        ordersRows: ordersRows
      };
    },
    checkDuplicatePhone: function (phoneStr) {
      var digits = String(phoneStr || "").replace(/\D+/g, "");
      if (digits.length < 7) return [];
      var tail = digits.slice(-10);
      var matches = [];
      for (var i = 0; i < orders.length; i++) {
        var od = String(orders[i].phone || "").replace(/\D+/g, "");
        if (od && od.slice(-10) === tail) {
          matches.push({
            id: orders[i].id,
            deliveryDate: orders[i].deliveryDate || "",
            qty: Number(orders[i].qty) || 0,
            giftName: orders[i].giftName || "",
            status: orders[i].status || ""
          });
        }
      }
      return matches;
    },
    addOrders: function (items) {
      if (!Array.isArray(items) || !items.length) return [];
      var todayIso = toIsoDate(new Date());
      var baseTs = Date.now();
      var created = [];

      for (var i = 0; i < items.length; i++) {
        var r = items[i] || {};
        var qty = Math.max(1, Math.round(Number(r.qty) || 1));
        var price = Math.max(0, Math.round(Number(r.price) || 0));
        var gName = String(r.giftName || "").trim();

        var matchedGift = null;
        for (var g = 0; g < (catalog.gifts || []).length; g++) {
          var cg = catalog.gifts[g];
          if (gName && String(cg.name || "").toLowerCase() === gName.toLowerCase()) {
            matchedGift = cg;
            break;
          }
        }
        if (!matchedGift && price > 0) {
          for (var g2 = 0; g2 < (catalog.gifts || []).length; g2++) {
            if (Math.round(Number(catalog.gifts[g2].price) || 0) === price) {
              matchedGift = catalog.gifts[g2];
              break;
            }
          }
        }
        if (matchedGift) {
          gName = matchedGift.name;
          if (!price) price = Math.round(Number(matchedGift.price) || 0);
        }
        if (!gName) gName = price > 0 ? ("Подарок " + price) : ((catalog.gifts[0] && catalog.gifts[0].name) || "Подарок");

        var wh = String(r.warehouse || "").trim();
        if (!wh && matchedGift && matchedGift.defaultWarehouse) wh = matchedGift.defaultWarehouse;
        if (!wh) wh = (catalog.warehouses && catalog.warehouses[0]) || "";

        var exec = String(r.executor || r.orderType || "").trim();
        if (!exec && matchedGift && matchedGift.defaultExecutor) exec = matchedGift.defaultExecutor;
        if (!exec) exec = (catalog.types && catalog.types[0]) || "";

        var st = String(r.status || "Принят").trim() || "Принят";
        var total = qty * price;
        var phoneStr = String(r.phone || "").replace(/\D+/g, "");
        var cmtParts = [];
        if (r.clientName) cmtParts.push(String(r.clientName).trim());
        if (r.comment) cmtParts.push(String(r.comment).trim());

        var newOrd = {
          id: "ord_" + (baseTs + i) + "_" + Math.floor(Math.random() * 1000),
          orderDate: todayIso,
          orderType: exec,
          phone: phoneStr,
          items: [{ giftName: gName, qty: qty, price: price, total: total }],
          giftName: gName,
          qty: qty,
          price: price,
          total: total,
          deliveryDate: String(r.deliveryDate || "").trim(),
          warehouse: wh,
          status: st,
          comment: cmtParts.join(" · "),
          createdAt: baseTs + i
        };

        orders.push(newOrd);
        created.push(newOrd);
        cloudFetch("gift_orders", "POST", mapOrderToCloud(newOrd)).catch(function () {});
      }

      saveOrders();
      checkDuplicatePhone();
      renderOrdersTable();
      renderGiftsDashboard();
      syncOrdersToGoogleSheets();
      return created;
    }
  };

  // Инициализация модуля заказов
  populateOrderDropdowns();
  if (window.KASSA_MULTISELECT) {
    window.KASSA_MULTISELECT.enhance(orderFilterGiftSelect);
    window.KASSA_MULTISELECT.enhance(orderFilterExecutorSelect);
    window.KASSA_MULTISELECT.enhance(orderFilterStatusSelect);
    window.KASSA_MULTISELECT.enhance(orderFilterWarehouseSelect);
  }
  resetOrderForm();
  renderOrdersTable();
  renderGiftsDashboard();
  if (window.KASSA_AUTH && window.KASSA_AUTH.whenAuthenticated) {
    window.KASSA_AUTH.whenAuthenticated(function () {
      syncOrdersFromCloud();
    });
  } else {
    syncOrdersFromCloud();
  }
})();
