(function () {
  "use strict";

  var STORAGE_WH_ENTRIES_KEY = "ipad_kassa_wh_entries_v2";
  var STORAGE_WH_PRODUCTS_KEY = "ipad_kassa_wh_products_v2";
  var STORAGE_WH_SUPPLIERS_KEY = "ipad_kassa_wh_suppliers_v1";
  var STORAGE_WH_LOOKUP_CACHE_KEY = "ipad_kassa_wh_lookup_cache_v1";
  var STORAGE_WH_PENDING_KEY = "ipad_kassa_wh_pending_v1";
  var STORAGE_WH_TRASH_KEY = "ipad_kassa_wh_trash_v1";
  var STORAGE_CLOUD_KEY = "ipad_kassa_cloud_v1";
  var STORAGE_SETTINGS_KEY = "ipad_kassa_settings_v2";

  var DEFAULT_GSHEETS_URL =
    "https://script.google.com/macros/s/AKfycbyNrvnSbqLyyq_i68fckBCd7zeJtfiAcSGoL5zcAh9AKUS9XKIFiM212iSfeuMpe0ya/exec";

  var DEFAULT_CLOUD = {
    url: "https://gedsyywzqbfuhsppxwkt.supabase.co",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZHN5eXd6cWJmdWhzcHB4d2t0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NDg3OTgsImV4cCI6MjExMTEyNDc5OH0.ormZpTy2xAJh6eXxRGIDTGGBEcx1dKiI5Q41Rn7ZLNA"
  };

  var MONTH_NAMES_RU = [
    "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
    "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
  ];

  var DEFAULT_SUPPLIERS = ["Основной склад", "Европа Опт", "Кондитер Трейд"];

  var DEFAULT_DEMO_PRODUCTS = [
    {
      name: "печенье twix 132 гр",
      perBox: 12,
      perBoxDate: "2026-12-01",
      perBoxHistory: [{ value: 12, date: "2026-12-01" }],
      price: 1300,
      priceDate: "2026-12-05",
      priceHistory: [
        { value: 1300, date: "2026-12-05" },
        { value: 1250, date: "2026-12-01" }
      ],
      barcodeItem: "5000159459228",
      barcodeBox: "15000159459225"
    },
    {
      name: "Милка Лео р",
      perBox: 8,
      perBoxDate: "2026-12-01",
      perBoxHistory: [{ value: 8, date: "2026-12-01" }],
      price: 1800,
      priceDate: "2026-12-01",
      priceHistory: [{ value: 1800, date: "2026-12-01" }],
      barcodeItem: "7622210100917",
      barcodeBox: ""
    },
    {
      name: "кноперс батончик 40 гр",
      perBox: 24,
      perBoxDate: "2026-12-01",
      perBoxHistory: [{ value: 24, date: "2026-12-01" }],
      price: 270,
      priceDate: "2026-12-05",
      priceHistory: [
        { value: 270, date: "2026-12-05" },
        { value: 370, date: "2026-11-20" }
      ],
      barcodeItem: "4014400900514",
      barcodeBox: "4014400900521"
    },
    {
      name: "паста Лотус 400 гр",
      perBox: 12,
      perBoxDate: "2026-12-01",
      perBoxHistory: [{ value: 12, date: "2026-12-01" }],
      price: 2500,
      priceDate: "2026-12-01",
      priceHistory: [{ value: 2500, date: "2026-12-01" }],
      barcodeItem: "5410126116953",
      barcodeBox: ""
    },
    {
      name: "мармелад видал 20 гр",
      perBox: 144,
      perBoxDate: "2026-12-01",
      perBoxHistory: [{ value: 144, date: "2026-12-01" }],
      price: 170,
      priceDate: "2026-12-01",
      priceHistory: [{ value: 170, date: "2026-12-01" }],
      barcodeItem: "",
      barcodeBox: ""
    }
  ];

  var whForm = document.getElementById("warehouseForm");
  if (!whForm) return;

  // Состояние
  var suppliers = loadSuppliers();
  var products = loadProducts();
  var entries = loadEntries();
  var currentMode = "in"; // "in" | "out"
  var editingEntryId = null;
  var editingProdIdx = null;
  var editingSupIdx = null;
  var whFilterDateFromIso = "";
  var whFilterDateToIso = "";
  var sortKey = "date";
  var sortDir = "asc";

  // DOM-элементы сводки
  var whKpiIncoming = document.getElementById("whKpiIncoming");
  var whKpiExpense = document.getElementById("whKpiExpense");
  var whKpiDebt = document.getElementById("whKpiDebt");
  var whKpiDebtCard = document.getElementById("whKpiDebtCard");
  var whKpiCount = document.getElementById("whKpiCount");
  var whProductsCount = document.getElementById("whProductsCount");
  var whSuppliersCount = document.getElementById("whSuppliersCount");
  var whBySupplierList = document.getElementById("whBySupplierList");

  var openWhProductsBtn = document.getElementById("openWhProductsBtn");
  var openWhSuppliersBtn = document.getElementById("openWhSuppliersBtn");
  var whEditSuppliersInlineBtn = document.getElementById("whEditSuppliersInlineBtn");
  var whPendingSyncBtn = document.getElementById("whPendingSyncBtn");
  var whPendingCount = document.getElementById("whPendingCount");
  var syncWhSheetBtn = document.getElementById("syncWhSheetBtn");
  var syncWhSheetToolbarBtn = document.getElementById("syncWhSheetToolbarBtn");
  var whOpenTrashBtn = document.getElementById("whOpenTrashBtn");
  var whTrashCount = document.getElementById("whTrashCount");
  var whTrashModal = document.getElementById("whTrashModal");
  var whTrashCloseBtn = document.getElementById("whTrashCloseBtn");
  var whTrashDoneBtn = document.getElementById("whTrashDoneBtn");
  var whTrashList = document.getElementById("whTrashList");
  var whClearTrashBtn = document.getElementById("whClearTrashBtn");
  var whUndoToast = document.getElementById("whUndoToast");
  var whUndoToastText = document.getElementById("whUndoToastText");
  var whUndoToastBtn = document.getElementById("whUndoToastBtn");
  var whUndoToastCloseBtn = document.getElementById("whUndoToastCloseBtn");
  var undoToastTimer = null;
  var undoToastEntryId = null;
  var whFilterNoPriceBtn = document.getElementById("whFilterNoPriceBtn");
  var whNoPriceCount = document.getElementById("whNoPriceCount");
  var whResetFiltersBtn = document.getElementById("whResetFiltersBtn");
  var whExportXlsxBtn = document.getElementById("whExportXlsxBtn");
  var whExportPdfBtn = document.getElementById("whExportPdfBtn");
  var whShareWhatsappPdfBtn = document.getElementById("whShareWhatsappPdfBtn");
  var whPdfWithPhotosToggle = document.getElementById("whPdfWithPhotosToggle");
  var refreshCloudBtn = document.getElementById("refreshCloudBtn");
  var whInlinePricePopover = document.getElementById("whInlinePricePopover");
  var whPricePopTitle = document.getElementById("whPricePopTitle");
  var whPricePopList = document.getElementById("whPricePopList");
  var whPricePopInput = document.getElementById("whPricePopInput");
  var whPricePopApplyBtn = document.getElementById("whPricePopApplyBtn");
  var whPricePopClose = document.getElementById("whPricePopClose");
  var activePriceEditEntryId = null;
  var whBulkPriceModal = document.getElementById("whBulkPriceModal");
  var whBulkPriceCloseBtn = document.getElementById("whBulkPriceCloseBtn");
  var whBulkPriceSubtitle = document.getElementById("whBulkPriceSubtitle");
  var whBulkPriceList = document.getElementById("whBulkPriceList");
  var whBulkPriceCancelBtn = document.getElementById("whBulkPriceCancelBtn");
  var whBulkPriceApplyBtn = document.getElementById("whBulkPriceApplyBtn");
  var pendingBulkPriceContext = null;

  // DOM-элементы формы
  var modeBtns = document.querySelectorAll(".wh-mode-btn");
  var whDateInput = document.getElementById("whDateInput");
  var whSupplierSelect = document.getElementById("whSupplierSelect");
  var whSupplierFieldWrap = document.getElementById("whSupplierFieldWrap");
  var whProductSupplierSlot = document.getElementById("whProductSupplierSlot");
  var whExpenseSupplierSlot = document.getElementById("whExpenseSupplierSlot");
  var whIncomingFields = document.getElementById("whIncomingFields");
  var whExpenseFields = document.getElementById("whExpenseFields");

  var whNameInput = document.getElementById("whNameInput");
  var whOpenScannerBtn = document.getElementById("whOpenScannerBtn");
  var whSuggestList = document.getElementById("whSuggestList");
  var whProductBadgeHint = document.getElementById("whProductBadgeHint");
  var whBarcodeItemInput = document.getElementById("whBarcodeItemInput");
  var whBarcodeBoxInput = document.getElementById("whBarcodeBoxInput");
  var whAddBarcodeItemBtn = document.getElementById("whAddBarcodeItemBtn");
  var whAddBarcodeBoxBtn = document.getElementById("whAddBarcodeBoxBtn");
  var whBarcodeItemsChips = document.getElementById("whBarcodeItemsChips");
  var whBarcodeBoxesChips = document.getElementById("whBarcodeBoxesChips");
  var formBarcodeItems = [];
  var formBarcodeBoxes = [];
  var whScanItemBtn = document.getElementById("whScanItemBtn");
  var whScanBoxBtn = document.getElementById("whScanBoxBtn");
  var whStreamScanToggle = document.getElementById("whStreamScanToggle");
  var whScanStatusBadge = document.getElementById("whScanStatusBadge");
  var whAiLookupBtn = document.getElementById("whAiLookupBtn");
  var whAiSuggestBar = document.getElementById("whAiSuggestBar");
  var whAiSuggestTitle = document.getElementById("whAiSuggestTitle");
  var whAiDupWarn = document.getElementById("whAiDupWarn");
  var whAiSuggestChips = document.getElementById("whAiSuggestChips");
  var whAiSuggestCloseBtn = document.getElementById("whAiSuggestCloseBtn");
  var whPhotoThumbBox = document.getElementById("whPhotoThumbBox");
  var whPhotoPlaceholder = document.getElementById("whPhotoPlaceholder");
  var whPhotoPreviewImg = document.getElementById("whPhotoPreviewImg");
  var whPhotoCameraInput = document.getElementById("whPhotoCameraInput");
  var whPhotoGalleryInput = document.getElementById("whPhotoGalleryInput");
  var whPhotoIdentifyBtn = document.getElementById("whPhotoIdentifyBtn");
  var whPhotoRemoveBtn = document.getElementById("whPhotoRemoveBtn");
  var whPhotoStatusText = document.getElementById("whPhotoStatusText");
  var whPhotoLightbox = document.getElementById("whPhotoLightbox");
  var whPhotoLightboxImg = document.getElementById("whPhotoLightboxImg");
  var whPhotoLightboxCaption = document.getElementById("whPhotoLightboxCaption");
  var whPhotoLightboxClose = document.getElementById("whPhotoLightboxClose");
  var currentPhotoUrl = "";
  var currentPhotoBase64 = "";
  var lastPhotoBlob = null;
  var activePhotoUploadPromise = null;
  var photoUploading = false;
  var photoCleared = false;
  var isSubmittingForm = false;
  var whBoxesSelect = document.getElementById("whBoxesSelect");
  var whBoxesInput = document.getElementById("whBoxesInput");
  var whPerBoxInput = document.getElementById("whPerBoxInput");
  var whPerBoxUserEdited = false;
  var whHintPerBox = document.getElementById("whHintPerBox");
  var whPerBoxHistorySelect = document.getElementById("whPerBoxHistorySelect");
  var whPriceInput = document.getElementById("whPriceInput");
  var whHintPrice = document.getElementById("whHintPrice");
  var whPriceHistorySelect = document.getElementById("whPriceHistorySelect");
  var whCommentInput = document.getElementById("whCommentInput");
  var whLivePiecesText = document.getElementById("whLivePiecesText");
  var whLiveSumText = document.getElementById("whLiveSumText");
  var whCancelEditBtn = document.getElementById("whCancelEditBtn");
  var whSubmitBtn = document.getElementById("whSubmitBtn");

  var whExpNameInput = document.getElementById("whExpNameInput");
  var whExpAmountInput = document.getElementById("whExpAmountInput");
  var whExpCommentInput = document.getElementById("whExpCommentInput");
  var whCancelEditExpBtn = document.getElementById("whCancelEditExpBtn");
  var whSubmitExpBtn = document.getElementById("whSubmitExpBtn");

  // DOM-элементы фильтров и таблицы
  var whSearchInput = document.getElementById("whSearchInput");
  var whFilterDateFromBtn = document.getElementById("whFilterDateFromBtn");
  var whFilterDateFromLabel = document.getElementById("whFilterDateFromLabel");
  var whFilterDateFromClearBtn = document.getElementById("whFilterDateFromClearBtn");
  var whFilterDateToBtn = document.getElementById("whFilterDateToBtn");
  var whFilterDateToLabel = document.getElementById("whFilterDateToLabel");
  var whFilterDateToClearBtn = document.getElementById("whFilterDateToClearBtn");
  var whFilterSupplierSelect = document.getElementById("whFilterSupplierSelect");
  var whMobileFiltersToggleBtn = document.getElementById("whMobileFiltersToggleBtn");
  var whMobileFiltersBadge = document.getElementById("whMobileFiltersBadge");
  var whCollapsibleFilters = document.getElementById("whCollapsibleFilters");
  if (whMobileFiltersToggleBtn && whCollapsibleFilters) {
    whMobileFiltersToggleBtn.addEventListener("click", function () {
      var isOpen = whCollapsibleFilters.classList.toggle("is-open");
      whMobileFiltersToggleBtn.classList.toggle("is-open", isOpen);
      whMobileFiltersToggleBtn.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
  }
  var whFilterProductSelect = document.getElementById("whFilterProductSelect");
  var whFilterPerBoxSelect = document.getElementById("whFilterPerBoxSelect");
  var whFilterTypeSelect = document.getElementById("whFilterTypeSelect");
  var whSameDayDupModal = document.getElementById("whSameDayDupModal");
  var whSameDayDupCloseBtn = document.getElementById("whSameDayDupCloseBtn");
  var whSameDayDupInfo = document.getElementById("whSameDayDupInfo");
  var whSameDayMergeBtn = document.getElementById("whSameDayMergeBtn");
  var whSameDayAddNewBtn = document.getElementById("whSameDayAddNewBtn");
  var whSameDayCancelBtn = document.getElementById("whSameDayCancelBtn");
  var pendingSameDayContext = null;
  var warehouseTable = document.getElementById("warehouseTable");
  var warehouseTableBody = document.getElementById("warehouseTableBody");
  var warehouseTableFoot = document.getElementById("warehouseTableFoot");

  // Модалка поставщиков
  var whSuppliersModal = document.getElementById("whSuppliersModal");
  var whSuppliersCloseBtn = document.getElementById("whSuppliersCloseBtn");
  var whSupAddNameInput = document.getElementById("whSupAddNameInput");
  var whSupAddBtn = document.getElementById("whSupAddBtn");
  var whSuppliersList = document.getElementById("whSuppliersList");

  // Модалка базы товаров
  var whProductsModal = document.getElementById("whProductsModal");
  var whProductsCloseBtn = document.getElementById("whProductsCloseBtn");
  var whProdAddNameInput = document.getElementById("whProdAddNameInput");
  var whProdAddPerBoxInput = document.getElementById("whProdAddPerBoxInput");
  var whProdAddPriceInput = document.getElementById("whProdAddPriceInput");
  var whProdAddBarcodeItemInput = document.getElementById("whProdAddBarcodeItemInput");
  var whProdAddBarcodeBoxInput = document.getElementById("whProdAddBarcodeBoxInput");
  var whProdAddScanItemBtn = document.getElementById("whProdAddScanItemBtn");
  var whProdAddScanBoxBtn = document.getElementById("whProdAddScanBoxBtn");
  var whProdAddBtn = document.getElementById("whProdAddBtn");
  var whProdSearchInput = document.getElementById("whProdSearchInput");
  var whProductsList = document.getElementById("whProductsList");

  // Модалка сканера штрихкодов
  var whScannerModal = document.getElementById("whScannerModal");
  var whScannerTitle = document.getElementById("whScannerTitle");
  var whScannerCloseBtn = document.getElementById("whScannerCloseBtn");
  var whScannerCancelBtn = document.getElementById("whScannerCancelBtn");
  var whScannerStatus = document.getElementById("whScannerStatus");
  var whScannerManualInput = document.getElementById("whScannerManualInput");
  var whScannerManualApplyBtn = document.getElementById("whScannerManualApplyBtn");
  var whScannerFileInput = document.getElementById("whScannerFileInput");
  var whScannerStreamWrap = document.getElementById("whScannerStreamWrap");
  var whScannerStreamToggle = document.getElementById("whScannerStreamToggle");
  var activeHtml5Qr = null;
  var activeScannerCallback = null;
  var activeScannerAllowStream = false;
  var lastCameraScanTs = 0;
  var streamScanEnabled = false;

  // Утилиты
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

  function formatEntryTime(ts) {
    var num = Number(ts) || 0;
    if (!num) return "";
    var d = new Date(num);
    if (isNaN(d.getTime())) return "";
    var hr = String(d.getHours());
    var min = String(d.getMinutes());
    if (hr.length < 2) hr = "0" + hr;
    if (min.length < 2) min = "0" + min;
    return hr + ":" + min;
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

  function escapeHtml(str) {
    return String(str === undefined || str === null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cleanBarcode(val) {
    return String(val === undefined || val === null ? "" : val).replace(/\s+/g, "").trim();
  }

  function normalizeBarcodeList(arr, legacySingle) {
    var out = [];
    var seen = {};
    function addOne(raw) {
      var str = String(raw === undefined || raw === null ? "" : raw);
      var parts = str.split(/[,;\n]+/);
      for (var i = 0; i < parts.length; i++) {
        var c = cleanBarcode(parts[i]);
        var k = c.toLowerCase();
        if (c && !seen[k]) {
          seen[k] = true;
          out.push(c);
        }
      }
    }
    if (Array.isArray(arr)) {
      for (var a = 0; a < arr.length; a++) addOne(arr[a]);
    } else if (arr) {
      addOne(arr);
    }
    if (legacySingle) addOne(legacySingle);
    return out;
  }

  function appendUniqueBarcode(list, code) {
    var res = normalizeBarcodeList(list, "");
    var c = cleanBarcode(code);
    if (!c) return res;
    var k = c.toLowerCase();
    for (var i = 0; i < res.length; i++) {
      if (res[i].toLowerCase() === k) return res;
    }
    res.push(c);
    return res;
  }

  function removeBarcodeFromList(list, code) {
    var k = cleanBarcode(code).toLowerCase();
    var res = [];
    for (var i = 0; i < (list || []).length; i++) {
      if (cleanBarcode(list[i]).toLowerCase() !== k) res.push(list[i]);
    }
    return res;
  }

  function mergeBarcodeLists(listA, listB) {
    return normalizeBarcodeList((listA || []).concat(listB || []), "");
  }

  function getProductItemBarcodes(p) {
    if (!p) return [];
    return normalizeBarcodeList(p.barcodeItems, p.barcodeItem);
  }

  function getProductBoxBarcodes(p) {
    if (!p) return [];
    return normalizeBarcodeList(p.barcodeBoxes, p.barcodeBox);
  }

  function formatProductBarcodesSubHtml(p) {
    if (!p) return "";
    var items = getProductItemBarcodes(p);
    var boxes = getProductBoxBarcodes(p);
    if (!items.length && !boxes.length) return "";
    var parts = [];
    if (items.length) parts.push("ШК: " + escapeHtml(items.join(", ")));
    if (boxes.length) parts.push("Кор.: " + escapeHtml(boxes.join(", ")));
    return '<span class="wh-table-bc-sub">' + parts.join(" · ") + "</span>";
  }

  function normalizeProduct(p) {
    var today = toIsoDate(new Date());
    var perBox = Math.max(1, parseNum(p.perBox));
    var price = Math.max(0, parseNum(p.price));
    var perBoxDate = p.perBoxDate || today;
    var priceDate = p.priceDate || today;
    var perBoxHistory = Array.isArray(p.perBoxHistory) && p.perBoxHistory.length
      ? p.perBoxHistory.slice()
      : [{ value: perBox, date: perBoxDate }];
    var priceHistory = Array.isArray(p.priceHistory) && p.priceHistory.length
      ? p.priceHistory.slice()
      : [{ value: price, date: priceDate }];
    var barcodeItems = normalizeBarcodeList(p.barcodeItems, p.barcodeItem);
    var barcodeBoxes = normalizeBarcodeList(p.barcodeBoxes, p.barcodeBox);

    return {
      name: String(p.name || "").trim(),
      perBox: perBox,
      perBoxDate: perBoxDate,
      perBoxHistory: perBoxHistory,
      price: price,
      priceDate: priceDate,
      priceHistory: priceHistory,
      barcodeItems: barcodeItems,
      barcodeBoxes: barcodeBoxes,
      barcodeItem: barcodeItems[0] || "",
      barcodeBox: barcodeBoxes[0] || "",
      supplier: String(p.supplier || "").trim(),
      photoUrl: String(p.photoUrl || "").trim()
    };
  }

  // Безопасная запись в localStorage: при QuotaExceededError очищает кэш ИИ и повторяет без падения UI
  function safeStorageSet(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (err) {
      var isQuota =
        err &&
        (err.name === "QuotaExceededError" ||
          err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
          err.code === 22 ||
          err.code === 1014);
      if (isQuota && key !== STORAGE_WH_LOOKUP_CACHE_KEY) {
        try {
          localStorage.removeItem(STORAGE_WH_LOOKUP_CACHE_KEY);
          localStorage.setItem(key, value);
          return true;
        } catch (err2) {
          return false;
        }
      }
      return false;
    }
  }

  function loadPendingQueue() {
    var empty = { upserts: {}, deletes: {}, metaDirty: false };
    try {
      var raw = localStorage.getItem(STORAGE_WH_PENDING_KEY);
      if (!raw) return empty;
      var p = JSON.parse(raw);
      return {
        upserts: p && p.upserts && typeof p.upserts === "object" ? p.upserts : {},
        deletes: p && p.deletes && typeof p.deletes === "object" ? p.deletes : {},
        metaDirty: !!(p && p.metaDirty)
      };
    } catch (e) {
      return empty;
    }
  }

  var pendingQueue = loadPendingQueue();
  var isFlushingPending = false;

  function savePendingQueue() {
    safeStorageSet(STORAGE_WH_PENDING_KEY, JSON.stringify(pendingQueue));
  }

  function getPendingCount() {
    return (
      Object.keys(pendingQueue.upserts || {}).length +
      Object.keys(pendingQueue.deletes || {}).length +
      (pendingQueue.metaDirty ? 1 : 0)
    );
  }

  function updatePendingUI() {
    if (!whPendingSyncBtn) return;
    var cnt = getPendingCount();
    if (whPendingCount) whPendingCount.textContent = String(cnt);
    if (cnt > 0) {
      whPendingSyncBtn.classList.remove("hidden");
      if (!isFlushingPending) {
        whPendingSyncBtn.innerHTML = '⏳ В очереди: <span id="whPendingCount">' + cnt + "</span>";
        whPendingCount = document.getElementById("whPendingCount");
      }
    } else {
      whPendingSyncBtn.classList.add("hidden");
    }
  }

  function loadTrash() {
    try {
      var raw = localStorage.getItem(STORAGE_WH_TRASH_KEY);
      if (!raw) return [];
      var p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch (e) {
      return [];
    }
  }

  var trashItems = loadTrash();

  function saveTrash() {
    if (trashItems.length > 25) {
      trashItems = trashItems.slice(0, 25);
    }
    safeStorageSet(STORAGE_WH_TRASH_KEY, JSON.stringify(trashItems));
  }

  function updateTrashCountUI() {
    if (whTrashCount) whTrashCount.textContent = String(trashItems.length);
  }

  function loadSuppliers() {
    try {
      var raw = localStorage.getItem(STORAGE_WH_SUPPLIERS_KEY);
      if (!raw) return DEFAULT_SUPPLIERS.slice();
      var p = JSON.parse(raw);
      return Array.isArray(p) && p.length ? p : DEFAULT_SUPPLIERS.slice();
    } catch (e) {
      return DEFAULT_SUPPLIERS.slice();
    }
  }

  function saveSuppliers(skipCloud) {
    safeStorageSet(STORAGE_WH_SUPPLIERS_KEY, JSON.stringify(suppliers));
    if (whSuppliersCount) whSuppliersCount.textContent = String(suppliers.length);
    if (!skipCloud) syncWhMetaToCloud();
  }

  function loadProducts() {
    try {
      var raw = localStorage.getItem(STORAGE_WH_PRODUCTS_KEY);
      if (!raw) return [];
      var p = JSON.parse(raw);
      return Array.isArray(p) ? p.map(normalizeProduct) : [];
    } catch (e) {
      return [];
    }
  }

  function saveProducts(skipCloud) {
    safeStorageSet(STORAGE_WH_PRODUCTS_KEY, JSON.stringify(products));
    if (whProductsCount) whProductsCount.textContent = String(products.length);
    if (!skipCloud) syncWhMetaToCloud();
  }

  function loadEntries() {
    try {
      var raw = localStorage.getItem(STORAGE_WH_ENTRIES_KEY);
      if (!raw) return [];
      var p = JSON.parse(raw);
      return Array.isArray(p) ? p : [];
    } catch (e) {
      return [];
    }
  }

  function saveEntries() {
    safeStorageSet(STORAGE_WH_ENTRIES_KEY, JSON.stringify(entries));
  }

  // ==================== ОБЛАКО SUPABASE + GOOGLE ТАБЛИЦА (ЛИСТ «СКЛАД») ====================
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

  function whCloudFetch(path, method, body) {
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

  function mapWhEntryToCloud(e) {
    return {
      id: e.id,
      type: e.type === "out" ? "out" : "in",
      date: e.date || "",
      supplier: e.supplier || "",
      name: e.name || "",
      boxes: parseNum(e.boxes),
      per_box: parseNum(e.perBox),
      price: parseNum(e.price),
      total: Math.round(parseNum(e.total)),
      expense: Math.round(parseNum(e.expense)),
      comment: e.comment || "",
      created_at: Number(e.createdAt) || Date.now()
    };
  }

  function mapCloudToWhEntry(r) {
    return {
      id: r.id,
      type: r.type === "out" ? "out" : "in",
      date: r.date || "",
      supplier: r.supplier || "",
      name: r.name || "",
      boxes: parseNum(r.boxes),
      perBox: parseNum(r.per_box),
      price: parseNum(r.price),
      total: Math.round(parseNum(r.total)),
      expense: Math.round(parseNum(r.expense)),
      comment: r.comment || "",
      createdAt: Number(r.created_at) || 0
    };
  }

  function cloneEntryShallow(e) {
    if (!e || typeof e !== "object") return null;
    return {
      id: e.id,
      type: e.type === "out" ? "out" : "in",
      date: e.date || "",
      supplier: e.supplier || "",
      name: e.name || "",
      boxes: parseNum(e.boxes),
      perBox: parseNum(e.perBox),
      price: parseNum(e.price),
      total: Math.round(parseNum(e.total)),
      expense: Math.round(parseNum(e.expense)),
      comment: e.comment || "",
      createdAt: Number(e.createdAt) || Date.now()
    };
  }

  function mergeHistoryArrays(histA, histB) {
    var combined = [];
    var seen = {};
    var all = (Array.isArray(histA) ? histA : []).concat(Array.isArray(histB) ? histB : []);
    for (var i = 0; i < all.length; i++) {
      var h = all[i];
      if (!h || typeof h !== "object") continue;
      var val = parseNum(h.value);
      var dt = String(h.date || "");
      var key = dt + "|" + val;
      if (!seen[key]) {
        seen[key] = true;
        combined.push({ value: val, date: dt });
      }
    }
    combined.sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    return combined.slice(0, 30);
  }

  // Безопасное объединение каталога товаров с разных устройств без затирания правок друг друга
  function mergeProductsCatalog(cloudList, localList, keepLocalOnly) {
    var byKey = {};
    var order = [];
    var changed = false;

    for (var i = 0; i < (cloudList || []).length; i++) {
      var cp = normalizeProduct(cloudList[i]);
      var ck = String(cp.name || "").trim().toLowerCase();
      if (!ck) continue;
      byKey[ck] = cp;
      order.push(ck);
    }

    for (var j = 0; j < (localList || []).length; j++) {
      var lp = normalizeProduct(localList[j]);
      var lk = String(lp.name || "").trim().toLowerCase();
      if (!lk) continue;

      if (!byKey[lk]) {
        if (keepLocalOnly) {
          byKey[lk] = lp;
          order.push(lk);
          changed = true;
        }
      } else {
        var base = byKey[lk];
        var mergedPerBoxHist = mergeHistoryArrays(base.perBoxHistory, lp.perBoxHistory);
        var mergedPriceHist = mergeHistoryArrays(base.priceHistory, lp.priceHistory);

        if (mergedPerBoxHist.length > (base.perBoxHistory || []).length) changed = true;
        if (mergedPriceHist.length > (base.priceHistory || []).length) changed = true;

        var mergedBcItems = mergeBarcodeLists(getProductItemBarcodes(base), getProductItemBarcodes(lp));
        var mergedBcBoxes = mergeBarcodeLists(getProductBoxBarcodes(base), getProductBoxBarcodes(lp));
        if (mergedBcItems.length > getProductItemBarcodes(base).length) changed = true;
        if (mergedBcBoxes.length > getProductBoxBarcodes(base).length) changed = true;

        var merged = normalizeProduct({
          name: base.name,
          perBox: mergedPerBoxHist.length ? mergedPerBoxHist[0].value : (lp.perBox || base.perBox),
          perBoxDate: mergedPerBoxHist.length ? mergedPerBoxHist[0].date : (lp.perBoxDate || base.perBoxDate),
          perBoxHistory: mergedPerBoxHist,
          price: mergedPriceHist.length ? mergedPriceHist[0].value : (lp.price || base.price),
          priceDate: mergedPriceHist.length ? mergedPriceHist[0].date : (lp.priceDate || base.priceDate),
          priceHistory: mergedPriceHist,
          barcodeItems: mergedBcItems,
          barcodeBoxes: mergedBcBoxes,
          supplier: base.supplier || lp.supplier || "",
          photoUrl: base.photoUrl || lp.photoUrl || ""
        });

        if (keepLocalOnly) {
          if (lp.photoUrl && lp.photoUrl !== base.photoUrl) { merged.photoUrl = lp.photoUrl; changed = true; }
          if (lp.supplier && lp.supplier !== base.supplier) { merged.supplier = lp.supplier; changed = true; }
        } else {
          if (!base.photoUrl && lp.photoUrl) changed = true;
          if (!base.supplier && lp.supplier) changed = true;
        }
        byKey[lk] = merged;
      }
    }

    var result = [];
    for (var k = 0; k < order.length; k++) {
      result.push(byKey[order[k]]);
    }
    return { products: result, needsPush: changed };
  }

  function mergeSuppliersList(cloudSups, localSups, keepLocalOnly) {
    var res = [];
    var seen = {};
    var changed = false;
    var cList = Array.isArray(cloudSups) ? cloudSups : [];
    for (var i = 0; i < cList.length; i++) {
      var s = String(cList[i] || "").trim();
      if (s && !seen[s.toLowerCase()]) {
        seen[s.toLowerCase()] = true;
        res.push(s);
      }
    }
    if (keepLocalOnly && Array.isArray(localSups)) {
      for (var j = 0; j < localSups.length; j++) {
        var ls = String(localSups[j] || "").trim();
        if (ls && !seen[ls.toLowerCase()]) {
          seen[ls.toLowerCase()] = true;
          res.push(ls);
          changed = true;
        }
      }
    }
    return { suppliers: res.length ? res : DEFAULT_SUPPLIERS.slice(), needsPush: changed };
  }

  function syncWhMetaToCloud() {
    pendingQueue.metaDirty = true;
    savePendingQueue();
    updatePendingUI();

    return whCloudFetch("warehouse_products", "POST", {
      id: "main",
      data: {
        products: products,
        suppliers: suppliers
      },
      updated_at: Date.now()
    })
      .then(function () {
        pendingQueue.metaDirty = false;
        savePendingQueue();
        updatePendingUI();
      })
      .catch(function () {
        // Остаётся в pendingQueue.metaDirty до восстановления сети
      });
  }

  function syncWhEntryToCloud(entry) {
    if (!entry || !entry.id) return Promise.resolve();
    var copy = cloneEntryShallow(entry);
    var sentStamp = Date.now();
    copy._pendingStamp = sentStamp;
    pendingQueue.upserts[entry.id] = copy;
    delete pendingQueue.deletes[entry.id];
    savePendingQueue();
    updatePendingUI();

    return whCloudFetch("warehouse_entries", "POST", mapWhEntryToCloud(copy))
      .then(function () {
        if (pendingQueue.upserts[entry.id] && pendingQueue.upserts[entry.id]._pendingStamp === sentStamp) {
          delete pendingQueue.upserts[entry.id];
          savePendingQueue();
          updatePendingUI();
        }
      })
      .catch(function () {
        // Остаётся в pendingQueue.upserts
      });
  }

  function deleteWhEntryFromCloud(entryId) {
    if (!entryId) return Promise.resolve();
    delete pendingQueue.upserts[entryId];
    pendingQueue.deletes[entryId] = Date.now();
    savePendingQueue();
    updatePendingUI();

    return whCloudFetch("warehouse_entries?id=eq." + encodeURIComponent(entryId), "DELETE")
      .then(function () {
        delete pendingQueue.deletes[entryId];
        savePendingQueue();
        updatePendingUI();
      })
      .catch(function () {
        // Остаётся в pendingQueue.deletes
      });
  }

  function flushPendingQueue(manualTrigger) {
    if (isFlushingPending) return Promise.resolve();
    var upsertIds = Object.keys(pendingQueue.upserts || {});
    var deleteIds = Object.keys(pendingQueue.deletes || {});
    var needMeta = !!pendingQueue.metaDirty;
    if (!upsertIds.length && !deleteIds.length && !needMeta) {
      updatePendingUI();
      return Promise.resolve();
    }

    isFlushingPending = true;
    if (whPendingSyncBtn && !whPendingSyncBtn.classList.contains("hidden")) {
      whPendingSyncBtn.textContent = "⏳ Отправка...";
    }

    var tasks = [];
    for (var u = 0; u < upsertIds.length; u++) {
      (function (id) {
        var item = pendingQueue.upserts[id];
        if (!item) return;
        var stamp = item._pendingStamp || 0;
        tasks.push(
          whCloudFetch("warehouse_entries", "POST", mapWhEntryToCloud(item))
            .then(function () {
              if (pendingQueue.upserts[id] && (pendingQueue.upserts[id]._pendingStamp || 0) === stamp) {
                delete pendingQueue.upserts[id];
              }
            })
            .catch(function () {})
        );
      })(upsertIds[u]);
    }

    for (var d = 0; d < deleteIds.length; d++) {
      (function (id) {
        tasks.push(
          whCloudFetch("warehouse_entries?id=eq." + encodeURIComponent(id), "DELETE")
            .then(function () {
              delete pendingQueue.deletes[id];
            })
            .catch(function () {})
        );
      })(deleteIds[d]);
    }

    if (needMeta) {
      tasks.push(
        whCloudFetch("warehouse_products", "POST", {
          id: "main",
          data: {
            products: products,
            suppliers: suppliers
          },
          updated_at: Date.now()
        })
          .then(function () {
            pendingQueue.metaDirty = false;
          })
          .catch(function () {})
      );
    }

    return Promise.all(tasks).then(function () {
      isFlushingPending = false;
      savePendingQueue();
      updatePendingUI();
      if (manualTrigger && getPendingCount() > 0) {
        alert("Часть записей пока не удалось отправить (нет связи с облаком). Они сохранены в очереди и отправятся автоматически при появлении интернета.");
      }
    });
  }

  function syncWarehouseFromCloud() {
    return Promise.all([
      whCloudFetch("warehouse_products?id=eq.main", "GET"),
      whCloudFetch("warehouse_entries?order=created_at.asc", "GET")
    ])
      .then(function (results) {
        var metaRows = results[0] || [];
        var entryRows = results[1] || [];
        var hadMetaDirty = !!pendingQueue.metaDirty;
        var shouldPushMergedMeta = false;

        if (metaRows.length > 0 && metaRows[0].data) {
          var meta = metaRows[0].data;
          var cloudProds = [];
          var cloudSups = [];
          if (Array.isArray(meta)) {
            cloudProds = meta;
          } else if (meta && typeof meta === "object") {
            if (Array.isArray(meta.products)) cloudProds = meta.products;
            if (Array.isArray(meta.suppliers)) cloudSups = meta.suppliers;
          }

          var mergedProdRes = mergeProductsCatalog(cloudProds, products, hadMetaDirty);
          products = mergedProdRes.products;
          if (mergedProdRes.needsPush) shouldPushMergedMeta = true;

          if (cloudSups.length) {
            var mergedSupRes = mergeSuppliersList(cloudSups, suppliers, hadMetaDirty);
            suppliers = mergedSupRes.suppliers;
            if (mergedSupRes.needsPush) shouldPushMergedMeta = true;
          }

          saveProducts(true);
          saveSuppliers(true);
          if (hadMetaDirty || shouldPushMergedMeta) {
            syncWhMetaToCloud();
          }
        } else {
          syncWhMetaToCloud();
        }

        // Сливаем облачные записи с локальной очередью pending (не затираем неотправленные и не воскрешаем удалённые)
        var mergedMap = {};
        var mergedList = [];
        for (var i = 0; i < entryRows.length; i++) {
          var mapped = mapCloudToWhEntry(entryRows[i]);
          if (pendingQueue.deletes && pendingQueue.deletes[mapped.id]) {
            continue;
          }
          mergedMap[mapped.id] = mergedList.length;
          mergedList.push(mapped);
        }

        var pendingUpsertIds = Object.keys(pendingQueue.upserts || {});
        for (var j = 0; j < pendingUpsertIds.length; j++) {
          var pid = pendingUpsertIds[j];
          var pEntry = cloneEntryShallow(pendingQueue.upserts[pid]);
          if (!pEntry) continue;
          if (Object.prototype.hasOwnProperty.call(mergedMap, pid)) {
            mergedList[mergedMap[pid]] = pEntry;
          } else {
            mergedMap[pid] = mergedList.length;
            mergedList.push(pEntry);
          }
        }

        mergedList.sort(function (a, b) {
          return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
        });

        entries = mergedList;
        saveEntries();
        populateDropdowns();
        renderWarehouseTable();
        updatePendingUI();

        if (getPendingCount() > 0) {
          flushPendingQueue(false);
        }
      })
      .catch(function () {
        // Офлайн — работаем с локальным кэшем
        updatePendingUI();
      });
  }

  function getGoogleSheetsUrl() {
    var inp = document.getElementById("googleSheetsUrlInput");
    if (inp && String(inp.value || "").trim()) {
      return String(inp.value || "").trim();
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

  function syncWarehouseToGoogleSheets() {
    var url = getGoogleSheetsUrl();
    if (!url) return Promise.resolve();

    var chrono = entries.slice().sort(function (a, b) {
      var dc = String(a.date || "").localeCompare(String(b.date || ""));
      if (dc !== 0) return dc;
      return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
    });

    var totalIn = 0;
    var totalOut = 0;
    var totalBoxes = 0;
    var sheetRows = chrono.map(function (it) {
      var isOut = it.type === "out";
      if (isOut) {
        totalOut += parseNum(it.expense);
      } else {
        totalIn += parseNum(it.total);
        totalBoxes += parseNum(it.boxes);
      }
      var prod = !isOut ? findProductByName(it.name) : null;
      var tStr = formatEntryTime(it.createdAt);
      return {
        date: formatDisplayDate(it.date) + (tStr ? " " + tStr : ""),
        type: isOut ? "Расход" : "Приход",
        supplier: it.supplier || "",
        name: it.name || "",
        boxes: isOut ? "" : parseNum(it.boxes),
        perBox: isOut ? "" : parseNum(it.perBox),
        price: isOut ? "" : parseNum(it.price),
        total: isOut ? "" : Math.round(parseNum(it.total)),
        expense: isOut ? Math.round(parseNum(it.expense)) : "",
        comment: it.comment || "",
        barcodeItem: prod ? (prod.barcodeItem || "") : "",
        barcodeBox: prod ? (prod.barcodeBox || "") : "",
        photoUrl: prod ? (prod.photoUrl || "") : ""
      };
    });

    var sheetBtns = [syncWhSheetBtn, syncWhSheetToolbarBtn];
    for (var sb1 = 0; sb1 < sheetBtns.length; sb1++) {
      if (sheetBtns[sb1]) {
        sheetBtns[sb1].textContent = "Выгрузка...";
        sheetBtns[sb1].disabled = true;
      }
    }

    return fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        type: "warehouse",
        entries: sheetRows,
        summary: {
          totalIncoming: Math.round(totalIn),
          totalExpense: Math.round(totalOut),
          balance: Math.round(totalIn - totalOut),
          totalBoxes: totalBoxes,
          count: sheetRows.length
        }
      })
    })
      .then(function () {
        for (var sb2 = 0; sb2 < sheetBtns.length; sb2++) {
          if (sheetBtns[sb2]) {
            sheetBtns[sb2].textContent = "В Таблице ✓";
            sheetBtns[sb2].disabled = false;
          }
        }
        setTimeout(function () {
          for (var sb3 = 0; sb3 < sheetBtns.length; sb3++) {
            if (sheetBtns[sb3]) sheetBtns[sb3].textContent = "В Таблицу";
          }
        }, 2500);
      })
      .catch(function () {
        for (var sb4 = 0; sb4 < sheetBtns.length; sb4++) {
          if (sheetBtns[sb4]) {
            sheetBtns[sb4].textContent = "В Таблицу";
            sheetBtns[sb4].disabled = false;
          }
        }
      });
  }

  // ==================== УМНЫЙ ПОИСК (КИРИЛЛИЦА <-> ЛАТИНИЦА + РАСКЛАДКА, ES5) ====================
  var CYR_TO_LAT_MAP = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e",
    "ж": "zh", "з": "z", "и": "i", "й": "i", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "h", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sch",
    "ъ": "", "ы": "i", "ь": "", "э": "e", "ю": "yu", "я": "ya"
  };

  var EN_LAYOUT_CHARS = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`";
  var RU_LAYOUT_CHARS = "йцукенгшщзхъфывапролджэячсмитьбюё";

  function swapKeyboardLayout(str) {
    var s = String(str || "").toLowerCase();
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      var idxEn = EN_LAYOUT_CHARS.indexOf(ch);
      if (idxEn !== -1) {
        out += RU_LAYOUT_CHARS.charAt(idxEn);
        continue;
      }
      var idxRu = RU_LAYOUT_CHARS.indexOf(ch);
      if (idxRu !== -1) {
        out += EN_LAYOUT_CHARS.charAt(idxRu);
        continue;
      }
      out += ch;
    }
    return out;
  }

  function normalizeSearchKey(str) {
    var s = String(str || "").toLowerCase();
    var lat = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (Object.prototype.hasOwnProperty.call(CYR_TO_LAT_MAP, ch)) {
        lat += CYR_TO_LAT_MAP[ch];
      } else {
        lat += ch;
      }
    }
    // Унификация частых английских сочетаний
    lat = lat
      .replace(/ph/g, "f")
      .replace(/qu/g, "kv")
      .replace(/ck/g, "k")
      .replace(/x/g, "ks")
      .replace(/c(?=[eiy])/g, "s")
      .replace(/c/g, "k")
      .replace(/w/g, "v")
      .replace(/oo/g, "u")
      .replace(/ee/g, "i")
      .replace(/ea/g, "i")
      .replace(/ou/g, "au")
      .replace(/y/g, "i")
      // Убираем повторяющиеся подряд согласные (ll -> l, ss -> s, ff -> f, tt -> t, nn -> n и т.д.)
      .replace(/([bcdfghjklmnpqrstvwxz])\1+/g, "$1")
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return lat;
  }

  function matchesSmartSearch(haystack, query) {
    var qRaw = String(query || "").trim().toLowerCase();
    if (!qRaw) return true;
    var hRaw = String(haystack || "").toLowerCase();
    if (hRaw.indexOf(qRaw) !== -1) return true;

    var hKey = normalizeSearchKey(hRaw);
    var qKey = normalizeSearchKey(qRaw);
    if (qKey && hKey.indexOf(qKey) !== -1) return true;

    // Проверка исправленной раскладки клавиатуры (EN <-> RU)
    var qSwap = swapKeyboardLayout(qRaw);
    if (qSwap && hRaw.indexOf(qSwap) !== -1) return true;
    var qSwapKey = normalizeSearchKey(qSwap);
    if (qSwapKey && hKey.indexOf(qSwapKey) !== -1) return true;

    // Многословный поиск (все слова запроса встречаются в любом порядке)
    var tokens = qRaw.split(/\s+/);
    if (tokens.length > 1) {
      var allMatch = true;
      for (var t = 0; t < tokens.length; t++) {
        var tk = tokens[t];
        if (!tk) continue;
        var tkKey = normalizeSearchKey(tk);
        var tkSwap = swapKeyboardLayout(tk);
        var tkSwapKey = normalizeSearchKey(tkSwap);
        var ok =
          hRaw.indexOf(tk) !== -1 ||
          (tkKey && hKey.indexOf(tkKey) !== -1) ||
          (tkSwap && hRaw.indexOf(tkSwap) !== -1) ||
          (tkSwapKey && hKey.indexOf(tkSwapKey) !== -1);
        if (!ok) {
          allMatch = false;
          break;
        }
      }
      if (allMatch) return true;
    }

    return false;
  }

  function findProductByName(name) {
    var q = String(name || "").trim().toLowerCase();
    if (!q) return null;
    for (var i = 0; i < products.length; i++) {
      if (String(products[i].name || "").trim().toLowerCase() === q) {
        return products[i];
      }
    }
    // Фонетическое совпадение (например «киндер буэно 43 г» == «Kinder Bueno 43 г»)
    var qKey = normalizeSearchKey(q);
    if (qKey && qKey.length >= 3) {
      for (var j = 0; j < products.length; j++) {
        if (normalizeSearchKey(products[j].name) === qKey) {
          return products[j];
        }
      }
    }
    return null;
  }

  // Извлечение нормализованных токенов веса/объёма (например: «110г», «110 гр», «110 g» -> «110g», «0.5 кг» -> «500g»)
  function extractWeightTokens(str) {
    var s = String(str || "").toLowerCase().replace(/,/g, ".");
    var out = [];
    var seen = {};
    var re = /(\d+(?:\.\d+)?)\s*(кг|kg|гр|г|gr|g|мл|ml|л|l)(?![a-zа-яё])/gi;
    var m;
    while ((m = re.exec(s)) !== null) {
      var val = parseFloat(m[1]);
      var unit = m[2].toLowerCase();
      if (!isFinite(val) || val <= 0) continue;
      var norm = "";
      if (unit === "кг" || unit === "kg") {
        norm = String(Math.round(val * 1000)) + "g";
      } else if (unit === "гр" || unit === "г" || unit === "gr" || unit === "g") {
        norm = String(Math.round(val)) + "g";
      } else if (unit === "л" || unit === "l") {
        norm = String(Math.round(val * 1000)) + "ml";
      } else if (unit === "мл" || unit === "ml") {
        norm = String(Math.round(val)) + "ml";
      }
      if (norm && !seen[norm]) {
        seen[norm] = true;
        out.push(norm);
      }
    }
    return out;
  }

  function extractCompareWords(str) {
    var cleaned = String(str || "")
      .toLowerCase()
      .replace(/,/g, ".")
      .replace(/\d+(?:\.\d+)?\s*(кг|kg|гр|г|gr|g|мл|ml|л|l)(?![a-zа-яё])/gi, " ");
    var key = normalizeSearchKey(cleaned);
    if (!key) return [];
    var parts = key.split(" ");
    var stop = { gr: 1, g: 1, kg: 1, ml: 1, l: 1, sht: 1, pcs: 1, up: 1, kor: 1, v: 1, s: 1, i: 1, po: 1, na: 1 };
    var out = [];
    var seen = {};
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i];
      if (!w || w.length < 2 || stop[w]) continue;
      if (/^\d+$/.test(w) && w.length < 2) continue;
      if (!seen[w]) {
        seen[w] = true;
        out.push(w);
      }
    }
    return out;
  }

  function wordsAreSimilar(a, b) {
    if (a === b) return true;
    var minLen = Math.min(a.length, b.length);
    if (minLen >= 4) {
      if (a.indexOf(b) === 0 || b.indexOf(a) === 0) return true;
    }
    return false;
  }

  // Поиск похожих товаров в локальном каталоге с учётом транслита, пробелов/знаков и граммовки
  function findSimilarProductsInCatalog(text) {
    var raw = String(text || "").trim();
    if (raw.length < 3 || !products.length) return [];

    var qKey = normalizeSearchKey(raw);
    var qWords = extractCompareWords(raw);
    var qWeights = extractWeightTokens(raw);
    if (!qKey && !qWords.length) return [];

    var scored = [];
    for (var i = 0; i < products.length; i++) {
      var prod = products[i];
      var pName = String(prod.name || "").trim();
      if (!pName) continue;

      var pKey = normalizeSearchKey(pName);
      var pWords = extractCompareWords(pName);
      var pWeights = extractWeightTokens(pName);

      var score = 0;
      if (qKey && pKey && qKey === pKey) {
        score = 100;
      } else {
        if (qKey && pKey && qKey.length >= 4 && pKey.length >= 4) {
          if (pKey.indexOf(qKey) !== -1 || qKey.indexOf(pKey) !== -1) {
            score = Math.max(score, 75);
          }
        }

        var matched = 0;
        var firstWordMatched = false;
        for (var qw = 0; qw < qWords.length; qw++) {
          for (var pw = 0; pw < pWords.length; pw++) {
            if (wordsAreSimilar(qWords[qw], pWords[pw])) {
              matched++;
              if (qw === 0 && pw === 0) firstWordMatched = true;
              break;
            }
          }
        }

        if (matched > 0) {
          var minCount = Math.min(qWords.length, pWords.length);
          var maxCount = Math.max(qWords.length, pWords.length);
          var ratioMin = minCount > 0 ? matched / minCount : 0;
          var ratioMax = maxCount > 0 ? matched / maxCount : 0;

          if (matched >= 2) {
            score = Math.max(score, Math.round(45 + ratioMin * 30 + ratioMax * 15));
          } else if (matched === 1 && firstWordMatched && qWords[0].length >= 4 && ratioMin >= 0.5) {
            score = Math.max(score, 42);
          }
        }

        // Учитываем совпадение или конфликт веса/граммовки (110г == 110 гр)
        if (score > 0 && qWeights.length && pWeights.length) {
          var weightMatch = false;
          for (var wi = 0; wi < qWeights.length; wi++) {
            for (var wj = 0; wj < pWeights.length; wj++) {
              if (qWeights[wi] === pWeights[wj]) {
                weightMatch = true;
                break;
              }
            }
            if (weightMatch) break;
          }
          if (weightMatch) {
            score += 22;
          } else {
            score -= 22;
          }
        }
      }

      if (score >= 42) {
        scored.push({ product: prod, score: score });
      }
    }

    scored.sort(function (a, b) {
      return b.score - a.score;
    });

    var res = [];
    for (var r = 0; r < scored.length && res.length < 5; r++) {
      res.push(scored[r].product);
    }
    return res;
  }

  function getProductStockInfo(prodName) {
    var target = String(prodName || "").trim().toLowerCase();
    var totalBoxes = 0;
    var totalPieces = 0;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e.type === "in" && String(e.name || "").trim().toLowerCase() === target) {
        totalBoxes += parseNum(e.boxes);
        totalPieces += parseNum(e.totalPieces);
      }
    }
    return { boxes: totalBoxes, pieces: totalPieces };
  }

  function findProductByBarcode(code) {
    var bc = cleanBarcode(code).toLowerCase();
    if (!bc) return null;
    for (var i = 0; i < products.length; i++) {
      var boxes = getProductBoxBarcodes(products[i]);
      for (var b = 0; b < boxes.length; b++) {
        if (boxes[b].toLowerCase() === bc) {
          return { product: products[i], matchedBy: "box" };
        }
      }
      var items = getProductItemBarcodes(products[i]);
      for (var j = 0; j < items.length; j++) {
        if (items[j].toLowerCase() === bc) {
          return { product: products[i], matchedBy: "item" };
        }
      }
    }
    return null;
  }

  function findBarcodeConflict(code, excludeName, excludeIdx) {
    var bc = cleanBarcode(code).toLowerCase();
    if (!bc) return null;
    var exName = String(excludeName || "").trim().toLowerCase();
    for (var i = 0; i < products.length; i++) {
      if (typeof excludeIdx === "number" && i === excludeIdx) continue;
      if (exName && String(products[i].name || "").trim().toLowerCase() === exName) continue;
      var items = getProductItemBarcodes(products[i]);
      for (var j = 0; j < items.length; j++) {
        if (items[j].toLowerCase() === bc) {
          return { product: products[i], field: "ШК товара" };
        }
      }
      var boxes = getProductBoxBarcodes(products[i]);
      for (var b = 0; b < boxes.length; b++) {
        if (boxes[b].toLowerCase() === bc) {
          return { product: products[i], field: "ШК коробки" };
        }
      }
    }
    return null;
  }

  function validateProductBarcodes(bcItemOrArr, bcBoxOrArr, excludeName, excludeIdx) {
    var itemList = normalizeBarcodeList(bcItemOrArr, "");
    var boxList = normalizeBarcodeList(bcBoxOrArr, "");
    var itemMap = {};
    for (var i = 0; i < itemList.length; i++) {
      var ic = itemList[i];
      itemMap[ic.toLowerCase()] = true;
      var c1 = findBarcodeConflict(ic, excludeName, excludeIdx);
      if (c1) {
        return "Штрихкод «" + ic + "» уже закреплён за товаром «" + c1.product.name + "» (" + c1.field + "). Один штрихкод нельзя привязать к разным товарам.";
      }
    }
    for (var j = 0; j < boxList.length; j++) {
      var bc = boxList[j];
      if (itemMap[bc.toLowerCase()]) {
        return "Штрихкод товара и штрихкод коробки не могут быть одинаковыми («" + bc + "»).";
      }
      var c2 = findBarcodeConflict(bc, excludeName, excludeIdx);
      if (c2) {
        return "Штрихкод «" + bc + "» уже закреплён за товаром «" + c2.product.name + "» (" + c2.field + "). Один штрихкод нельзя привязать к разным товарам.";
      }
    }
    return "";
  }

  function recordHistoryValue(historyArr, newVal, dateIso) {
    var list = Array.isArray(historyArr) ? historyArr.slice() : [];
    // Проверяем, есть ли уже запись с тем же значением и датой
    for (var i = 0; i < list.length; i++) {
      if (parseNum(list[i].value) === parseNum(newVal) && list[i].date === dateIso) {
        return list;
      }
    }
    list.unshift({ value: newVal, date: dateIso });
    // Сортируем от самых свежих дат к старым
    list.sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
    return list;
  }

  function populateDropdowns() {
    var prevSup = whSupplierSelect.value;
    var prevFilterSup = whFilterSupplierSelect.value;
    var prevFilterProd = whFilterProductSelect.value;

    // Поставщики (форма и фильтр)
    whSupplierSelect.innerHTML = "";
    whFilterSupplierSelect.innerHTML = '<option value="ALL">Все поставщики</option>';
    var seenSup = {};
    for (var s = 0; s < suppliers.length; s++) {
      var sName = suppliers[s];
      seenSup[sName] = true;
      var optS = document.createElement("option");
      optS.value = sName;
      optS.textContent = sName;
      whSupplierSelect.appendChild(optS);

      var optFS = document.createElement("option");
      optFS.value = sName;
      optFS.textContent = sName;
      whFilterSupplierSelect.appendChild(optFS);
    }
    for (var ei = 0; ei < entries.length; ei++) {
      var es = String(entries[ei].supplier || "").trim();
      if (es && !seenSup[es]) {
        seenSup[es] = true;
        var optExtraS = document.createElement("option");
        optExtraS.value = es;
        optExtraS.textContent = es;
        whFilterSupplierSelect.appendChild(optExtraS);
      }
    }
    if (prevSup && suppliers.indexOf(prevSup) !== -1) whSupplierSelect.value = prevSup;
    if (prevFilterSup && (prevFilterSup === "ALL" || seenSup[prevFilterSup])) {
      whFilterSupplierSelect.value = prevFilterSup;
    }

    // Фильтр товаров
    whFilterProductSelect.innerHTML = '<option value="ALL">Все товары</option>';
    var seenProd = {};
    for (var p = 0; p < products.length; p++) {
      var pn = products[p].name;
      if (pn && !seenProd[pn]) {
        seenProd[pn] = true;
        var optFP = document.createElement("option");
        optFP.value = pn;
        optFP.textContent = pn;
        whFilterProductSelect.appendChild(optFP);
      }
    }
    for (var ep = 0; ep < entries.length; ep++) {
      if (entries[ep].type === "in" && entries[ep].name && !seenProd[entries[ep].name]) {
        seenProd[entries[ep].name] = true;
        var optFPE = document.createElement("option");
        optFPE.value = entries[ep].name;
        optFPE.textContent = entries[ep].name;
        whFilterProductSelect.appendChild(optFPE);
      }
    }
    if (prevFilterProd && (prevFilterProd === "ALL" || seenProd[prevFilterProd])) {
      whFilterProductSelect.value = prevFilterProd;
    }

    // Фильтр по штукам в коробке
    if (whFilterPerBoxSelect) {
      var prevPerBox = whFilterPerBoxSelect.value || "ALL";
      var seenPerBox = {};
      var perBoxVals = [];
      for (var pbi = 0; pbi < entries.length; pbi++) {
        if (entries[pbi].type === "in") {
          var pbVal = parseNum(entries[pbi].perBox);
          var pbKey = String(pbVal);
          if (!seenPerBox[pbKey]) {
            seenPerBox[pbKey] = true;
            perBoxVals.push(pbVal);
          }
        }
      }
      for (var pbp = 0; pbp < products.length; pbp++) {
        var pbProd = parseNum(products[pbp].perBox);
        if (pbProd > 0) {
          var pbPKey = String(pbProd);
          if (!seenPerBox[pbPKey]) {
            seenPerBox[pbPKey] = true;
            perBoxVals.push(pbProd);
          }
        }
      }
      perBoxVals.sort(function (a, b) { return a - b; });
      whFilterPerBoxSelect.innerHTML = '<option value="ALL">Все шт/кор</option>';
      for (var pbk = 0; pbk < perBoxVals.length; pbk++) {
        var optPB = document.createElement("option");
        optPB.value = String(perBoxVals[pbk]);
        optPB.textContent = perBoxVals[pbk] > 0 ? (formatPlain(perBoxVals[pbk]) + " шт/кор") : "Без шт/кор (0)";
        whFilterPerBoxSelect.appendChild(optPB);
      }
      if (prevPerBox && (prevPerBox === "ALL" || seenPerBox[prevPerBox])) {
        whFilterPerBoxSelect.value = prevPerBox;
      }
    }

    if (whSuppliersCount) whSuppliersCount.textContent = String(suppliers.length);
    if (whProductsCount) whProductsCount.textContent = String(products.length);
  }

  function populateBoxesDropdown() {
    var html = "";
    for (var i = 1; i <= 30; i++) {
      html += '<option value="' + i + '">' + i + " кор.</option>";
    }
    html += '<option value="custom">Своё...</option>';
    whBoxesSelect.innerHTML = html;
    whBoxesSelect.value = "1";
  }

  // Мини-календарь
  function openWhCalendar(title, curIso, allowClear, onPick, rangeInfo) {
    var backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";

    var base = new Date();
    var vYear = base.getFullYear();
    var vMonth = base.getMonth();
    var focusIso = curIso || (rangeInfo && (rangeInfo.from || rangeInfo.to)) || "";
    if (focusIso) {
      var parts = focusIso.split("-");
      if (parts.length === 3) {
        vYear = parseInt(parts[0], 10) || vYear;
        vMonth = (parseInt(parts[1], 10) || (vMonth + 1)) - 1;
      }
    }

    var datesWithEntries = {};
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].date) datesWithEntries[entries[i].date] = true;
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
        if (rangeInfo && rangeInfo.from && rangeInfo.to && iso >= rangeInfo.from && iso <= rangeInfo.to) {
          cls += " in-range";
        }
        if (iso === curIso || (rangeInfo && (iso === rangeInfo.from || iso === rangeInfo.to))) cls += " selected";
        if (iso === todayIso) cls += " today";
        if (datesWithEntries[iso]) cls += " has-orders";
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

  function setFormMode(mode) {
    currentMode = mode === "out" ? "out" : "in";
    for (var i = 0; i < modeBtns.length; i++) {
      modeBtns[i].classList.toggle("active", modeBtns[i].getAttribute("data-wh-mode") === currentMode);
    }
    whIncomingFields.classList.toggle("hidden", currentMode !== "in");
    whExpenseFields.classList.toggle("hidden", currentMode !== "out");
    if (whSupplierFieldWrap) {
      if (currentMode === "in" && whProductSupplierSlot && whSupplierFieldWrap.parentNode !== whProductSupplierSlot) {
        whProductSupplierSlot.appendChild(whSupplierFieldWrap);
      } else if (currentMode === "out" && whExpenseSupplierSlot && whSupplierFieldWrap.parentNode !== whExpenseSupplierSlot) {
        whExpenseSupplierSlot.appendChild(whSupplierFieldWrap);
      }
    }
  }

  for (var mb = 0; mb < modeBtns.length; mb++) {
    modeBtns[mb].addEventListener("click", function () {
      if (editingEntryId) return;
      setFormMode(this.getAttribute("data-wh-mode"));
    });
  }

  // Выпадающие списки истории цен и штук в упаковке с датами
  function populateHistoryDropdowns(prod) {
    if (!prod) {
      whPerBoxHistorySelect.classList.add("hidden");
      whPriceHistorySelect.classList.add("hidden");
      whPerBoxHistorySelect.innerHTML = "";
      whPriceHistorySelect.innerHTML = "";
      return;
    }

    var pbHist = prod.perBoxHistory && prod.perBoxHistory.length
      ? prod.perBoxHistory
      : [{ value: prod.perBox, date: prod.perBoxDate }];
    var pbHtml = '<option value="">История фасовок (' + pbHist.length + ')</option>';
    for (var i = 0; i < pbHist.length; i++) {
      pbHtml +=
        '<option value="' + pbHist[i].value + '">' +
        pbHist[i].value + " шт/кор (от " + formatDisplayDate(pbHist[i].date) + ")" +
        "</option>";
    }
    whPerBoxHistorySelect.innerHTML = pbHtml;
    whPerBoxHistorySelect.classList.remove("hidden");

    var prHist = prod.priceHistory && prod.priceHistory.length
      ? prod.priceHistory
      : [{ value: prod.price, date: prod.priceDate }];
    var prHtml = '<option value="">История цен (' + prHist.length + ')</option>';
    for (var j = 0; j < prHist.length; j++) {
      prHtml +=
        '<option value="' + prHist[j].value + '">' +
        formatMoney(prHist[j].value) + " (от " + formatDisplayDate(prHist[j].date) + ")" +
        "</option>";
    }
    whPriceHistorySelect.innerHTML = prHtml;
    whPriceHistorySelect.classList.remove("hidden");
  }

  whPerBoxHistorySelect.addEventListener("change", function () {
    if (!whPerBoxHistorySelect.value) return;
    whPerBoxInput.value = whPerBoxHistorySelect.value;
    whPerBoxUserEdited = true;
    whPerBoxHistorySelect.value = "";
    updateLiveSum();
  });

  whPriceHistorySelect.addEventListener("change", function () {
    if (!whPriceHistorySelect.value) return;
    whPriceInput.value = whPriceHistorySelect.value;
    whPriceHistorySelect.value = "";
    updateLiveSum();
  });

  function updateProductHints() {
    var prod = findProductByName(whNameInput.value);
    if (prod) {
      whProductBadgeHint.textContent = "В базе ✓ (новая цена добавится в историю)";
      whProductBadgeHint.style.color = "var(--brand-green-dark)";
      whHintPerBox.textContent = prod.perBox + " шт. (" + formatDisplayDate(prod.perBoxDate) + ")";
      whHintPrice.textContent = formatPlain(prod.price) + " ₸ (" + formatDisplayDate(prod.priceDate) + ")";
      populateHistoryDropdowns(prod);
    } else {
      whProductBadgeHint.textContent = whNameInput.value.trim()
        ? "Новый товар — сохранится в базу"
        : "Начните вводить или выберите";
      whProductBadgeHint.style.color = "";
      whHintPerBox.textContent = "";
      whHintPrice.textContent = "";
      populateHistoryDropdowns(null);
    }
  }

  function updateLiveSum() {
    var boxes = Math.max(0, parseNum(whBoxesInput.value));
    var perBox = Math.max(0, parseNum(whPerBoxInput.value));
    var price = Math.max(0, parseNum(whPriceInput.value));
    var totalPieces = boxes * perBox;
    var totalSum = totalPieces * price;
    whLivePiecesText.textContent = formatPlain(totalPieces) + " шт.";
    whLiveSumText.textContent = formatMoney(totalSum);
    updateProductHints();
  }

  function renderFormBarcodeChips() {
    if (whBarcodeItemsChips) {
      var iHtml = "";
      for (var i = 0; i < formBarcodeItems.length; i++) {
        var ic = formBarcodeItems[i];
        iHtml +=
          '<span class="wh-bc-chip">' +
            "<span>" + escapeHtml(ic) + "</span>" +
            '<button type="button" class="wh-bc-chip-rm" data-wh-rm-bc-item="' + escapeHtml(ic) + '" title="Убрать штрихкод">✕</button>' +
          "</span>";
      }
      whBarcodeItemsChips.innerHTML = iHtml;
    }
    if (whBarcodeBoxesChips) {
      var bHtml = "";
      for (var j = 0; j < formBarcodeBoxes.length; j++) {
        var bc = formBarcodeBoxes[j];
        bHtml +=
          '<span class="wh-bc-chip is-box">' +
            "<span>" + escapeHtml(bc) + "</span>" +
            '<button type="button" class="wh-bc-chip-rm" data-wh-rm-bc-box="' + escapeHtml(bc) + '" title="Убрать штрихкод коробки">✕</button>' +
          "</span>";
      }
      whBarcodeBoxesChips.innerHTML = bHtml;
    }
  }

  function addFormBarcode(kind, rawCode) {
    var code = cleanBarcode(rawCode);
    if (!code) return false;
    var curName = String(whNameInput.value || "").trim();
    var nextItems = kind === "item" ? appendUniqueBarcode(formBarcodeItems, code) : formBarcodeItems.slice();
    var nextBoxes = kind === "box" ? appendUniqueBarcode(formBarcodeBoxes, code) : formBarcodeBoxes.slice();
    var err = validateProductBarcodes(nextItems, nextBoxes, curName);
    if (err) {
      alert(err);
      showScanStatus("error", "⚠ " + escapeHtml(err));
      return false;
    }
    formBarcodeItems = nextItems;
    formBarcodeBoxes = nextBoxes;
    if (kind === "item" && whBarcodeItemInput) whBarcodeItemInput.value = "";
    if (kind === "box" && whBarcodeBoxInput) whBarcodeBoxInput.value = "";
    renderFormBarcodeChips();
    checkInlineBarcodeDupes();
    return true;
  }

  if (whAddBarcodeItemBtn) {
    whAddBarcodeItemBtn.addEventListener("click", function () {
      if (whBarcodeItemInput && whBarcodeItemInput.value.trim()) {
        addFormBarcode("item", whBarcodeItemInput.value);
      }
    });
  }
  if (whAddBarcodeBoxBtn) {
    whAddBarcodeBoxBtn.addEventListener("click", function () {
      if (whBarcodeBoxInput && whBarcodeBoxInput.value.trim()) {
        addFormBarcode("box", whBarcodeBoxInput.value);
      }
    });
  }
  if (whBarcodeItemInput) {
    whBarcodeItemInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && whBarcodeItemInput.value.trim()) {
        e.preventDefault();
        addFormBarcode("item", whBarcodeItemInput.value);
      }
    });
  }
  if (whBarcodeBoxInput) {
    whBarcodeBoxInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && whBarcodeBoxInput.value.trim()) {
        e.preventDefault();
        addFormBarcode("box", whBarcodeBoxInput.value);
      }
    });
  }
  if (whBarcodeItemsChips) {
    whBarcodeItemsChips.addEventListener("click", function (e) {
      var rm = e.target && e.target.getAttribute("data-wh-rm-bc-item");
      if (!rm) return;
      formBarcodeItems = removeBarcodeFromList(formBarcodeItems, rm);
      renderFormBarcodeChips();
      checkInlineBarcodeDupes();
    });
  }
  if (whBarcodeBoxesChips) {
    whBarcodeBoxesChips.addEventListener("click", function (e) {
      var rm = e.target && e.target.getAttribute("data-wh-rm-bc-box");
      if (!rm) return;
      formBarcodeBoxes = removeBarcodeFromList(formBarcodeBoxes, rm);
      renderFormBarcodeChips();
      checkInlineBarcodeDupes();
    });
  }

  // Автоподсказки товаров (по названию с транслитом/раскладкой или штрихкоду товара/коробки)
  function renderSuggestions() {
    var q = String(whNameInput.value || "").trim();
    var qLow = q.toLowerCase();
    var matches = [];
    for (var i = 0; i < products.length; i++) {
      var p = products[i];
      var matchName = !q || matchesSmartSearch(p.name, q);
      var itemBcs = getProductItemBarcodes(p);
      var boxBcs = getProductBoxBarcodes(p);
      var matchItemBc = qLow && itemBcs.join(" ").toLowerCase().indexOf(qLow) !== -1;
      var matchBoxBc = qLow && boxBcs.join(" ").toLowerCase().indexOf(qLow) !== -1;
      if (matchName || matchItemBc || matchBoxBc) {
        matches.push(p);
      }
      if (matches.length >= 12) break;
    }

    if (!matches.length) {
      whSuggestList.classList.add("hidden");
      whSuggestList.innerHTML = "";
      return;
    }

    var html = "";
    for (var j = 0; j < matches.length; j++) {
      var item = matches[j];
      var iBcs = getProductItemBarcodes(item);
      var bBcs = getProductBoxBarcodes(item);
      var bcLine = "";
      if (iBcs.length || bBcs.length) {
        bcLine = '<span class="wh-bc-tags">';
        for (var bi = 0; bi < iBcs.length; bi++) {
          bcLine += '<span class="wh-bc-tag">Товар: ' + escapeHtml(iBcs[bi]) + "</span>";
        }
        for (var bb = 0; bb < bBcs.length; bb++) {
          bcLine += '<span class="wh-bc-tag is-box">Коробка: ' + escapeHtml(bBcs[bb]) + "</span>";
        }
        bcLine += "</span>";
      }
      html +=
        '<button type="button" class="wh-suggest-item" data-wh-pick="' + escapeHtml(item.name) + '">' +
          "<span><strong>" + escapeHtml(item.name) + "</strong>" + bcLine + "</span>" +
          '<span class="wh-suggest-meta">' +
            item.perBox + " шт/кор · " + formatMoney(item.price) + " (от " + formatDisplayDate(item.priceDate) + ")" +
          "</span>" +
        "</button>";
    }
    whSuggestList.innerHTML = html;
    whSuggestList.classList.remove("hidden");
  }

  function getProductSupplier(prod) {
    if (!prod) return "";
    if (prod.supplier && String(prod.supplier).trim()) {
      return String(prod.supplier).trim();
    }
    // Если в старой карточке товара поставщик ещё не записан — берём из последнего прихода по этому товару
    var target = String(prod.name || "").trim().toLowerCase();
    if (!target) return "";
    var bestSup = "";
    var bestTs = -1;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e.type !== "in" || !e.supplier) continue;
      if (String(e.name || "").trim().toLowerCase() === target) {
        var ts = Number(e.createdAt) || 0;
        if (ts >= bestTs) {
          bestTs = ts;
          bestSup = String(e.supplier).trim();
        }
      }
    }
    return bestSup;
  }

  function applyProductSupplierToSelect(prod) {
    if (!prod || !whSupplierSelect) return;
    var sup = getProductSupplier(prod);
    if (!sup) return;
    var exists = false;
    for (var i = 0; i < whSupplierSelect.options.length; i++) {
      if (whSupplierSelect.options[i].value === sup) {
        exists = true;
        break;
      }
    }
    if (!exists) {
      var opt = document.createElement("option");
      opt.value = sup;
      opt.textContent = sup;
      whSupplierSelect.appendChild(opt);
    }
    whSupplierSelect.value = sup;
  }

  function pickProductFromCatalog(prodName, opts) {
    var prod = findProductByName(prodName);
    whNameInput.value = prod ? prod.name : prodName;
    if (prod) {
      applyProductSupplierToSelect(prod);
      if (prod.perBox > 0 || !whPerBoxInput.value) {
        whPerBoxInput.value = prod.perBox > 0 ? String(prod.perBox) : "";
      }
      whPerBoxUserEdited = false;
      whPriceInput.value = String(prod.price);
      formBarcodeItems = mergeBarcodeLists(getProductItemBarcodes(prod), formBarcodeItems);
      formBarcodeBoxes = mergeBarcodeLists(getProductBoxBarcodes(prod), formBarcodeBoxes);
      if (whBarcodeItemInput) whBarcodeItemInput.value = "";
      if (whBarcodeBoxInput) whBarcodeBoxInput.value = "";
      renderFormBarcodeChips();

      var hasFreshCapturedPhoto = !!(currentPhotoBase64 || lastPhotoBlob);
      var hasPendingNewPhoto = !!(hasFreshCapturedPhoto || currentPhotoUrl);
      if (hasFreshCapturedPhoto) {
        // Пользователь только что снял фото коробки — не теряем его, привяжем к выбранному товару
        photoCleared = false;
        if (whPhotoStatusText) {
          whPhotoStatusText.textContent = prod.photoUrl
            ? "Новое фото заменит старое при сохранении (или нажмите ✕ чтобы убрать)"
            : "Новое фото сохранится и привяжется к этому товару при добавлении";
        }
      } else if (prod.photoUrl) {
        setFormPhotoUI(prod.photoUrl, "", "Фото загружено из базы товаров");
      } else if (hasPendingNewPhoto) {
        photoCleared = false;
        if (whPhotoStatusText) {
          whPhotoStatusText.textContent = "Фото будет привязано к выбранному товару";
        }
      } else {
        setFormPhotoUI("", "", "");
      }
    }
    whSuggestList.classList.add("hidden");
    clearAiSuggestions();
    updateLiveSum();
    whBoxesInput.focus();
  }

  whNameInput.addEventListener("focus", renderSuggestions);
  whNameInput.addEventListener("input", function () {
    renderSuggestions();
    var exact = findProductByName(whNameInput.value);
    if (exact) {
      applyProductSupplierToSelect(exact);
      if (!whPerBoxInput.value) whPerBoxInput.value = String(exact.perBox);
      if (!whPriceInput.value) whPriceInput.value = String(exact.price);
      formBarcodeItems = mergeBarcodeLists(getProductItemBarcodes(exact), formBarcodeItems);
      formBarcodeBoxes = mergeBarcodeLists(getProductBoxBarcodes(exact), formBarcodeBoxes);
      renderFormBarcodeChips();
      clearAiSuggestions();
    } else {
      scheduleDraftAiLookup();
    }
    updateLiveSum();
  });

  whNameInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      var val = cleanBarcode(whNameInput.value);
      if (val && /^[0-9A-Za-z-]{6,}$/.test(val)) {
        var found = findProductByBarcode(val);
        if (found) {
          e.preventDefault();
          handleScannedBarcode(val, "lookup");
        }
      }
    }
  });

  whSuggestList.addEventListener("mousedown", function (e) {
    var btn = e.target && e.target.closest("[data-wh-pick]");
    if (!btn) return;
    e.preventDefault();
    pickProductFromCatalog(btn.getAttribute("data-wh-pick"));
  });

  document.addEventListener("click", function (e) {
    if (!whSuggestList.classList.contains("hidden")) {
      if (e.target !== whNameInput && !whSuggestList.contains(e.target)) {
        whSuggestList.classList.add("hidden");
      }
    }
  });

  whBoxesSelect.addEventListener("change", function () {
    if (whBoxesSelect.value === "custom") {
      whBoxesInput.focus();
      whBoxesInput.select();
    } else {
      whBoxesInput.value = whBoxesSelect.value;
      updateLiveSum();
    }
  });

  whBoxesInput.addEventListener("input", function () {
    var n = parseInt(whBoxesInput.value, 10);
    whBoxesSelect.value = n >= 1 && n <= 30 ? String(n) : "custom";
    updateLiveSum();
  });

  whPerBoxInput.addEventListener("input", function () {
    whPerBoxUserEdited = String(whPerBoxInput.value || "").trim() !== "";
    updateLiveSum();
  });
  whPriceInput.addEventListener("input", updateLiveSum);

  whDateInput.addEventListener("click", function () {
    openWhCalendar("Дата операции", whDateInput.getAttribute("data-iso") || toIsoDate(new Date()), false, function (iso) {
      whDateInput.setAttribute("data-iso", iso);
      whDateInput.value = formatDisplayDate(iso);
    });
  });

  function resetForm(keepDateAndSupplier) {
    editingEntryId = null;
    if (!keepDateAndSupplier || !whDateInput.getAttribute("data-iso")) {
      var today = toIsoDate(new Date());
      whDateInput.setAttribute("data-iso", today);
      whDateInput.value = formatDisplayDate(today);
    }
    if (!keepDateAndSupplier && suppliers.length) {
      whSupplierSelect.value = suppliers[0];
    }

    whNameInput.value = "";
    whBoxesInput.value = "1";
    whBoxesSelect.value = "1";
    whPerBoxInput.value = "";
    whPerBoxUserEdited = false;
    whPriceInput.value = "";
    whCommentInput.value = "";
    formBarcodeItems = [];
    formBarcodeBoxes = [];
    if (whBarcodeItemInput) {
      whBarcodeItemInput.value = "";
      whBarcodeItemInput.classList.remove("is-dup-error");
    }
    if (whBarcodeBoxInput) {
      whBarcodeBoxInput.value = "";
      whBarcodeBoxInput.classList.remove("is-dup-error");
    }
    renderFormBarcodeChips();
    if (whScanStatusBadge) {
      whScanStatusBadge.classList.add("hidden");
      whScanStatusBadge.innerHTML = "";
    }
    setFormPhotoUI("", "", "");
    clearAiSuggestions();

    whExpNameInput.value = "";
    whExpAmountInput.value = "";
    whExpCommentInput.value = "";

    whSubmitBtn.textContent = "+ Добавить приход";
    whSubmitExpBtn.textContent = "− Записать расход";
    whSuggestList.classList.add("hidden");
    updateLiveSum();
  }

  whCancelEditBtn.addEventListener("click", function () { resetForm(true); });
  whCancelEditExpBtn.addEventListener("click", function () { resetForm(true); });

  function findSameDayIncomingMatches(dateIso, productName) {
    var normTarget = normalizeSearchKey(productName);
    var lowTarget = String(productName || "").trim().toLowerCase();
    var matches = [];
    for (var i = 0; i < entries.length; i++) {
      var en = entries[i];
      if (!en || en.type !== "in" || en.date !== dateIso) continue;
      var enLow = String(en.name || "").trim().toLowerCase();
      if ((enLow && enLow === lowTarget) || (normTarget && normalizeSearchKey(en.name) === normTarget)) {
        matches.push(en);
      }
    }
    return matches;
  }

  function closeSameDayDupModal() {
    pendingSameDayContext = null;
    if (whSameDayDupModal) whSameDayDupModal.classList.add("hidden");
  }

  function openSameDayDupModal(matches, newBoxes, newPerBox, newPrice, newSupplier, onMerge, onAddNew) {
    if (!whSameDayDupModal || !whSameDayDupInfo || !matches.length) {
      if (onAddNew) onAddNew();
      return;
    }
    var target = matches[matches.length - 1]; // последний приход этого товара за сегодня
    var oldBoxes = parseNum(target.boxes);
    var oldPerBox = parseNum(target.perBox);
    var oldPrice = parseNum(target.price);
    var oldTotal = parseNum(target.total);

    var mergedBoxes = oldBoxes + newBoxes;
    var mergedPerBox = newPerBox > 0 ? newPerBox : oldPerBox;
    var mergedPrice = newPrice > 0 ? newPrice : oldPrice;
    var mergedTotal = Math.round(mergedBoxes * mergedPerBox * mergedPrice);

    pendingSameDayContext = {
      targetEntry: target,
      onMerge: onMerge,
      onAddNew: onAddNew
    };

    var moreNote = matches.length > 1
      ? '<div class="muted-text" style="font-size:12px;margin-top:4px;">За эту дату найдено ' + matches.length + ' приходов этого товара (будет обновлён последний).</div>'
      : "";

    whSameDayDupInfo.innerHTML =
      '<div class="wh-sameday-msg">' +
        "Товар <strong>«" + escapeHtml(target.name) + "»</strong> уже был оприходован <strong>" + escapeHtml(formatDisplayDate(target.date)) + "</strong>." +
      "</div>" +
      '<div class="wh-sameday-card">' +
        '<div class="wh-sameday-row"><span>Текущий приход:</span><strong>' +
          formatPlain(oldBoxes) + " кор. × " + formatPlain(oldPerBox) + " шт. · " + formatMoney(oldPrice) + " = " + formatMoney(oldTotal) +
        "</strong></div>" +
        '<div class="wh-sameday-row"><span>Поставщик:</span><span>' + escapeHtml(target.supplier || "—") + "</span></div>" +
        '<div class="wh-sameday-row"><span>Новый ввод:</span><strong>+' +
          formatPlain(newBoxes) + " кор. × " + formatPlain(newPerBox) + " шт. · " + formatMoney(newPrice) +
        "</strong></div>" +
      "</div>" +
      '<div class="wh-sameday-preview">' +
        "Если объединить: <strong>" +
          formatPlain(mergedBoxes) + " кор. × " + formatPlain(mergedPerBox) + " шт. · " + formatMoney(mergedPrice) +
          " = " + formatMoney(mergedTotal) +
        "</strong>" +
      "</div>" +
      moreNote;

    whSameDayDupModal.classList.remove("hidden");
  }

  if (whSameDayDupCloseBtn) whSameDayDupCloseBtn.addEventListener("click", closeSameDayDupModal);
  if (whSameDayCancelBtn) whSameDayCancelBtn.addEventListener("click", closeSameDayDupModal);
  if (whSameDayDupModal) {
    whSameDayDupModal.addEventListener("click", function (e) {
      if (e.target === whSameDayDupModal) closeSameDayDupModal();
    });
  }
  if (whSameDayMergeBtn) {
    whSameDayMergeBtn.addEventListener("click", function () {
      var ctx = pendingSameDayContext;
      closeSameDayDupModal();
      if (ctx && ctx.onMerge) ctx.onMerge(ctx.targetEntry);
    });
  }
  if (whSameDayAddNewBtn) {
    whSameDayAddNewBtn.addEventListener("click", function () {
      var ctx = pendingSameDayContext;
      closeSameDayDupModal();
      if (ctx && ctx.onAddNew) ctx.onAddNew();
    });
  }

  function ensurePhotoUploadedBeforeSave() {
    if (photoUploading && activePhotoUploadPromise) {
      return activePhotoUploadPromise;
    }
    if (!currentPhotoUrl && (lastPhotoBlob || currentPhotoBase64)) {
      var blobToSend = lastPhotoBlob;
      if (!blobToSend && currentPhotoBase64) {
        try {
          blobToSend = dataUrlToBlob("data:image/jpeg;base64," + currentPhotoBase64);
          lastPhotoBlob = blobToSend;
        } catch (e) {
          blobToSend = null;
        }
      }
      if (!blobToSend) return Promise.resolve();
      photoUploading = true;
      if (whPhotoStatusText) whPhotoStatusText.textContent = "Повторная загрузка фото в облако...";
      activePhotoUploadPromise = uploadProductPhotoToSupabase(blobToSend)
        .then(function (publicUrl) {
          photoUploading = false;
          activePhotoUploadPromise = null;
          currentPhotoUrl = publicUrl;
          photoCleared = false;
          if (whPhotoStatusText) whPhotoStatusText.textContent = "Фото загружено в облако ✓";
        })
        .catch(function (err) {
          photoUploading = false;
          activePhotoUploadPromise = null;
          var msg = err && err.message ? err.message : "нет сети";
          if (whPhotoStatusText) whPhotoStatusText.textContent = "Не удалось загрузить фото (" + msg + ")";
          throw err;
        });
      return activePhotoUploadPromise;
    }
    return Promise.resolve();
  }

  // Сохранение операции
  whForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (isSubmittingForm) return;
    var dateIso = whDateInput.getAttribute("data-iso") || toIsoDate(new Date());
    var supplierName = whSupplierSelect.value || (suppliers[0] || "Не указан");
    var existing = null;
    if (editingEntryId) {
      for (var k = 0; k < entries.length; k++) {
        if (entries[k].id === editingEntryId) {
          existing = entries[k];
          break;
        }
      }
    }

    if (currentMode === "in") {
      var name = String(whNameInput.value || "").trim();
      var boxes = Math.max(0, parseNum(whBoxesInput.value));
      var perBox = Math.max(0, parseNum(whPerBoxInput.value));
      var price = Math.max(0, parseNum(whPriceInput.value));

      if (!name) {
        alert("Введите название товара.");
        whNameInput.focus();
        return;
      }
      if (boxes <= 0 || perBox <= 0) {
        alert("Укажите количество коробок и штук в коробке.");
        return;
      }

      // Собираем все штрихкоды (чипы + введённое в поле) без перезаписи старых
      var typedBcItem = whBarcodeItemInput ? cleanBarcode(whBarcodeItemInput.value) : "";
      var typedBcBox = whBarcodeBoxInput ? cleanBarcode(whBarcodeBoxInput.value) : "";
      var finalBcItems = typedBcItem ? appendUniqueBarcode(formBarcodeItems, typedBcItem) : formBarcodeItems.slice();
      var finalBcBoxes = typedBcBox ? appendUniqueBarcode(formBarcodeBoxes, typedBcBox) : formBarcodeBoxes.slice();

      var dupErr = validateProductBarcodes(finalBcItems, finalBcBoxes, name);
      if (dupErr) {
        alert(dupErr);
        showScanStatus("error", "⚠ " + escapeHtml(dupErr));
        return;
      }

      var finalizeIncoming = function (mergeTargetEntry) {
        var prod = findProductByName(name);
        if (!prod) {
          products.push(normalizeProduct({
            name: name,
            perBox: perBox,
            perBoxDate: dateIso,
            perBoxHistory: [{ value: perBox, date: dateIso }],
            price: price,
            priceDate: dateIso,
            priceHistory: [{ value: price, date: dateIso }],
            barcodeItems: finalBcItems,
            barcodeBoxes: finalBcBoxes,
            supplier: supplierName,
            photoUrl: currentPhotoUrl || ""
          }));
          saveProducts();
        } else {
          prod.perBoxHistory = recordHistoryValue(prod.perBoxHistory, perBox, dateIso);
          prod.priceHistory = recordHistoryValue(prod.priceHistory, price, dateIso);
          if (prod.perBoxHistory.length) {
            prod.perBox = prod.perBoxHistory[0].value;
            prod.perBoxDate = prod.perBoxHistory[0].date;
          }
          if (prod.priceHistory.length) {
            prod.price = prod.priceHistory[0].value;
            prod.priceDate = prod.priceHistory[0].date;
          }
          // Добавляем новые ШК (и учитываем удаления через чипы), не теряя существующие
          prod.barcodeItems = finalBcItems.slice();
          prod.barcodeBoxes = finalBcBoxes.slice();
          prod.barcodeItem = prod.barcodeItems[0] || "";
          prod.barcodeBox = prod.barcodeBoxes[0] || "";
          if (supplierName) prod.supplier = supplierName;

          if (currentPhotoUrl) {
            prod.photoUrl = currentPhotoUrl;
          } else if (photoCleared) {
            prod.photoUrl = "";
          }
          saveProducts();
        }

        var newComment = String(whCommentInput.value || "").trim();
        var payloadIn;
        if (mergeTargetEntry) {
          var mergedBoxes = parseNum(mergeTargetEntry.boxes) + boxes;
          var mergedPerBox = perBox > 0 ? perBox : parseNum(mergeTargetEntry.perBox);
          var mergedPrice = price > 0 ? price : parseNum(mergeTargetEntry.price);
          var mergedComment = mergeTargetEntry.comment || "";
          if (newComment && mergedComment.indexOf(newComment) === -1) {
            mergedComment = mergedComment ? (mergedComment + "; " + newComment) : newComment;
          }
          mergeTargetEntry.boxes = mergedBoxes;
          mergeTargetEntry.perBox = mergedPerBox;
          mergeTargetEntry.price = mergedPrice;
          mergeTargetEntry.total = Math.round(mergedBoxes * mergedPerBox * mergedPrice);
          mergeTargetEntry.comment = mergedComment;
          payloadIn = mergeTargetEntry;
        } else {
          var total = Math.round(boxes * perBox * price);
          payloadIn = {
            id: editingEntryId || ("wh_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6)),
            type: "in",
            date: dateIso,
            supplier: supplierName,
            name: name,
            boxes: boxes,
            perBox: perBox,
            price: price,
            total: total,
            expense: 0,
            comment: newComment,
            createdAt: existing ? existing.createdAt : Date.now()
          };

          if (editingEntryId) {
            for (var i = 0; i < entries.length; i++) {
              if (entries[i].id === editingEntryId) {
                entries[i] = payloadIn;
                break;
              }
            }
          } else {
            entries.push(payloadIn);
          }
        }

        saveEntries();
        syncWhEntryToCloud(payloadIn);
        syncWarehouseToGoogleSheets();
        resetForm(true);
        populateDropdowns();
        renderWarehouseTable();
      };

      var runSaveWithPhotoWait = function (mergeTargetEntry) {
        var needsPhotoWait = photoUploading || (!currentPhotoUrl && !photoCleared && (lastPhotoBlob || currentPhotoBase64));
        if (needsPhotoWait) {
          isSubmittingForm = true;
          var origSubmitTxt = whSubmitBtn ? whSubmitBtn.textContent : "+ Добавить приход";
          if (whSubmitBtn) {
            whSubmitBtn.disabled = true;
            whSubmitBtn.textContent = "Загружаю фото...";
          }
          ensurePhotoUploadedBeforeSave()
            .then(function () {
              isSubmittingForm = false;
              if (whSubmitBtn) {
                whSubmitBtn.disabled = false;
                whSubmitBtn.textContent = origSubmitTxt;
              }
              finalizeIncoming(mergeTargetEntry);
            })
            .catch(function () {
              isSubmittingForm = false;
              if (whSubmitBtn) {
                whSubmitBtn.disabled = false;
                whSubmitBtn.textContent = origSubmitTxt;
              }
              if (confirm("Не удалось загрузить фото в облако (проверьте интернет). Сохранить приход без фото?")) {
                finalizeIncoming(mergeTargetEntry);
              }
            });
          return;
        }
        finalizeIncoming(mergeTargetEntry);
      };

      // Проверка повторного ввода того же товара за ту же дату (только при новом приходе)
      if (!editingEntryId) {
        var sameDayMatches = findSameDayIncomingMatches(dateIso, name);
        if (sameDayMatches.length > 0) {
          openSameDayDupModal(
            sameDayMatches,
            boxes,
            perBox,
            price,
            supplierName,
            function (targetEntry) { runSaveWithPhotoWait(targetEntry); },
            function () { runSaveWithPhotoWait(null); }
          );
          return;
        }
      }

      runSaveWithPhotoWait(null);
      return;
    }

    var payload;
    if (currentMode === "out") {
      var expName = String(whExpNameInput.value || "").trim() || "Оплата поставщику";
      var expAmount = Math.max(0, parseNum(whExpAmountInput.value));
      if (expAmount <= 0) {
        alert("Введите сумму расхода / оплаты.");
        whExpAmountInput.focus();
        return;
      }
      payload = {
        id: editingEntryId || ("wh_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6)),
        type: "out",
        date: dateIso,
        supplier: supplierName,
        name: expName,
        boxes: 0,
        perBox: 0,
        price: 0,
        total: 0,
        expense: Math.round(expAmount),
        comment: String(whExpCommentInput.value || "").trim(),
        createdAt: existing ? existing.createdAt : Date.now()
      };
    }

    var wasEditingIncoming = !!(editingEntryId && existing && existing.type !== "out" && payload.type !== "out");
    var prevEditedPrice = existing ? parseNum(existing.price) : 0;

    if (editingEntryId) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].id === editingEntryId) {
          entries[i] = payload;
          break;
        }
      }
    } else {
      entries.push(payload);
    }

    saveEntries();
    syncWhEntryToCloud(payload);
    syncWarehouseToGoogleSheets();
    populateDropdowns();
    resetForm(true);
    renderWarehouseTable();

    if (wasEditingIncoming && parseNum(payload.price) !== prevEditedPrice) {
      promptBulkPriceUpdateIfNeeded(payload, prevEditedPrice, parseNum(payload.price));
    }
  });

  // Фильтры таблицы (диапазон дат с / по)
  function updateFilterDateUI() {
    if (whFilterDateFromIso) {
      whFilterDateFromLabel.textContent = "с " + formatDisplayDate(whFilterDateFromIso);
      whFilterDateFromBtn.classList.add("is-active");
      whFilterDateFromClearBtn.classList.remove("hidden");
    } else {
      whFilterDateFromLabel.textContent = "С даты";
      whFilterDateFromBtn.classList.remove("is-active");
      whFilterDateFromClearBtn.classList.add("hidden");
    }

    if (whFilterDateToIso) {
      whFilterDateToLabel.textContent = "по " + formatDisplayDate(whFilterDateToIso);
      whFilterDateToBtn.classList.add("is-active");
      whFilterDateToClearBtn.classList.remove("hidden");
    } else {
      whFilterDateToLabel.textContent = "По дату";
      whFilterDateToBtn.classList.remove("is-active");
      whFilterDateToClearBtn.classList.add("hidden");
    }
  }

  whFilterDateFromBtn.addEventListener("click", function () {
    openWhCalendar(
      "Период: дата начала (с)",
      whFilterDateFromIso,
      true,
      function (iso) {
        whFilterDateFromIso = iso || "";
        if (whFilterDateFromIso && whFilterDateToIso && whFilterDateFromIso > whFilterDateToIso) {
          var tmp = whFilterDateFromIso;
          whFilterDateFromIso = whFilterDateToIso;
          whFilterDateToIso = tmp;
        }
        updateFilterDateUI();
        renderWarehouseTable();
      },
      { from: whFilterDateFromIso, to: whFilterDateToIso }
    );
  });

  whFilterDateFromClearBtn.addEventListener("click", function () {
    whFilterDateFromIso = "";
    updateFilterDateUI();
    renderWarehouseTable();
  });

  whFilterDateToBtn.addEventListener("click", function () {
    openWhCalendar(
      "Период: дата окончания (по)",
      whFilterDateToIso,
      true,
      function (iso) {
        whFilterDateToIso = iso || "";
        if (whFilterDateFromIso && whFilterDateToIso && whFilterDateFromIso > whFilterDateToIso) {
          var tmp = whFilterDateFromIso;
          whFilterDateFromIso = whFilterDateToIso;
          whFilterDateToIso = tmp;
        }
        updateFilterDateUI();
        renderWarehouseTable();
      },
      { from: whFilterDateFromIso, to: whFilterDateToIso }
    );
  });

  whFilterDateToClearBtn.addEventListener("click", function () {
    whFilterDateToIso = "";
    updateFilterDateUI();
    renderWarehouseTable();
  });

  function getWhFilterTypes() {
    if (window.KASSA_MULTISELECT) return window.KASSA_MULTISELECT.getValues(whFilterTypeSelect);
    return whFilterTypeSelect.value && whFilterTypeSelect.value !== "all" ? [whFilterTypeSelect.value] : [];
  }

  function matchesWhTypes(item, types) {
    if (!types || !types.length) return true;
    for (var i = 0; i < types.length; i++) {
      var t = types[i];
      if (t === "no_price") {
        if (item.type !== "out" && parseNum(item.price) <= 0) return true;
      } else if (item.type === t) {
        return true;
      }
    }
    return false;
  }

  whSearchInput.addEventListener("input", renderWarehouseTable);
  whFilterSupplierSelect.addEventListener("change", renderWarehouseTable);
  whFilterProductSelect.addEventListener("change", renderWarehouseTable);
  if (whFilterPerBoxSelect) {
    whFilterPerBoxSelect.addEventListener("change", renderWarehouseTable);
  }
  whFilterTypeSelect.addEventListener("change", function () {
    if (whFilterNoPriceBtn) {
      var curTypes = getWhFilterTypes();
      whFilterNoPriceBtn.classList.toggle("is-active", curTypes.indexOf("no_price") !== -1);
    }
    renderWarehouseTable();
  });
  if (whFilterNoPriceBtn) {
    whFilterNoPriceBtn.addEventListener("click", function () {
      var curTypes = getWhFilterTypes();
      var hasNoPrice = curTypes.indexOf("no_price") !== -1;
      if (window.KASSA_MULTISELECT) {
        var nextTypes = hasNoPrice ? [] : ["no_price"];
        window.KASSA_MULTISELECT.setValues(whFilterTypeSelect, nextTypes, true);
      } else {
        whFilterTypeSelect.value = hasNoPrice ? "all" : "no_price";
      }
      whFilterNoPriceBtn.classList.toggle("is-active", !hasNoPrice);
      renderWarehouseTable();
    });
  }

  // Сортировка по каждому столбцу
  function updateSortHeadersUI() {
    if (!warehouseTable) return;
    var ths = warehouseTable.querySelectorAll("th[data-wh-sort]");
    for (var i = 0; i < ths.length; i++) {
      var key = ths[i].getAttribute("data-wh-sort");
      var arrow = ths[i].querySelector(".sort-arrow");
      if (key === sortKey) {
        ths[i].classList.add("is-sorted");
        if (arrow) arrow.textContent = sortDir === "asc" ? "▲" : "▼";
      } else {
        ths[i].classList.remove("is-sorted");
        if (arrow) arrow.textContent = "";
      }
    }
  }

  function getSortVal(item, key) {
    if (key === "date") return item.date || "";
    if (key === "supplier") return String(item.supplier || "").toLowerCase();
    if (key === "name") return String(item.name || "").toLowerCase();
    if (key === "boxes") return parseNum(item.boxes);
    if (key === "perBox") return parseNum(item.perBox);
    if (key === "price") return parseNum(item.price);
    if (key === "total") return parseNum(item.total);
    if (key === "expense") return parseNum(item.expense);
    if (key === "comment") return String(item.comment || "").toLowerCase();
    return item.date || "";
  }

  if (warehouseTable) {
    var sortThs = warehouseTable.querySelectorAll("th[data-wh-sort]");
    for (var st = 0; st < sortThs.length; st++) {
      sortThs[st].addEventListener("click", function () {
        var clicked = this.getAttribute("data-wh-sort");
        if (!clicked) return;
        if (sortKey === clicked) {
          sortDir = sortDir === "asc" ? "desc" : "asc";
        } else {
          sortKey = clicked;
          sortDir = "asc";
        }
        renderWarehouseTable();
      });
    }
  }

  // Клик по поставщику в верхнем своде — сразу фильтрует таблицу по нему (повторный клик сбрасывает)
  if (whBySupplierList) {
    whBySupplierList.addEventListener("click", function (e) {
      var row = e.target && e.target.closest("[data-sup-filter]");
      if (!row) return;
      var sup = row.getAttribute("data-sup-filter");
      if (window.KASSA_MULTISELECT) {
        var cur = window.KASSA_MULTISELECT.getValues(whFilterSupplierSelect);
        if (cur.length === 1 && cur[0] === sup) {
          window.KASSA_MULTISELECT.reset(whFilterSupplierSelect, true);
        } else {
          window.KASSA_MULTISELECT.setValues(whFilterSupplierSelect, [sup], true);
        }
      } else {
        whFilterSupplierSelect.value = whFilterSupplierSelect.value === sup ? "ALL" : sup;
      }
      renderWarehouseTable();
    });
  }

  // Отрисовка KPI, свода по поставщикам и таблицы
  function renderWarehouseTable() {
    updateSortHeadersUI();

    var allIn = 0;
    var allOut = 0;
    var allBoxes = 0;
    var noPriceTotalCount = 0;
    var bySupplier = {};

    for (var a = 0; a < entries.length; a++) {
      var e = entries[a];
      var supKey = String(e.supplier || "Без поставщика").trim() || "Без поставщика";
      if (!bySupplier[supKey]) bySupplier[supKey] = { inSum: 0, outSum: 0, boxes: 0 };

      if (e.type === "out") {
        var ex = parseNum(e.expense);
        allOut += ex;
        bySupplier[supKey].outSum += ex;
      } else {
        var sm = parseNum(e.total);
        var bx = parseNum(e.boxes);
        if (parseNum(e.price) <= 0) noPriceTotalCount++;
        allIn += sm;
        allBoxes += bx;
        bySupplier[supKey].inSum += sm;
        bySupplier[supKey].boxes += bx;
      }
    }

    if (whNoPriceCount) whNoPriceCount.textContent = String(noPriceTotalCount);
    if (whFilterNoPriceBtn) {
      whFilterNoPriceBtn.classList.toggle("is-active", whFilterTypeSelect.value === "no_price");
    }

    var debt = allIn - allOut;
    whKpiIncoming.textContent = formatMoney(allIn);
    whKpiExpense.textContent = formatMoney(allOut);
    whKpiDebt.textContent = (debt < 0 ? "−" : "") + formatMoney(Math.abs(debt));
    if (whKpiDebtCard) {
      whKpiDebtCard.classList.remove("kpi-pill-expense", "kpi-pill-green", "kpi-pill-primary");
      whKpiDebtCard.classList.add(debt > 0 ? "kpi-pill-expense" : "kpi-pill-green");
    }
    whKpiCount.textContent = entries.length + " зап. / " + formatPlain(allBoxes) + " кор.";

    // Свод по поставщикам
    if (whBySupplierList) {
      var supKeys = Object.keys(bySupplier).sort(function (x, y) {
        return bySupplier[y].inSum - bySupplier[x].inSum;
      });
      if (!supKeys.length) {
        whBySupplierList.innerHTML = '<div class="muted-text">Нет операций по поставщикам.</div>';
      } else {
        var supHtml = "";
        for (var sk = 0; sk < supKeys.length; sk++) {
          var sName = supKeys[sk];
          var stObj = bySupplier[sName];
          var bal = stObj.inSum - stObj.outSum;
          var balCls = bal > 0 ? "wh-sup-bal-debt" : "wh-sup-bal-ok";
          supHtml +=
            '<div class="mini-summary-row wh-sup-summary-row" data-sup-filter="' + escapeHtml(sName) + '" title="Нажмите, чтобы отфильтровать таблицу по этому поставщику">' +
              '<span class="mini-summary-name">' + escapeHtml(sName) + "</span>" +
              '<strong class="mini-summary-val">' +
                "Приход: " + formatMoney(stObj.inSum) +
                " · Расход: " + formatMoney(stObj.outSum) +
                ' · <span class="' + balCls + '">Итог: ' + (bal < 0 ? "−" : "") + formatMoney(Math.abs(bal)) + "</span>" +
              "</strong>" +
            "</div>";
        }
        whBySupplierList.innerHTML = supHtml;
      }
    }

    // Фильтрация
    var q = String(whSearchInput.value || "").trim().toLowerCase();
    var fSups = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(whFilterSupplierSelect)
      : (whFilterSupplierSelect.value && whFilterSupplierSelect.value !== "ALL" ? [whFilterSupplierSelect.value] : []);
    var fProds = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(whFilterProductSelect)
      : (whFilterProductSelect.value && whFilterProductSelect.value !== "ALL" ? [whFilterProductSelect.value] : []);
    var fPerBoxes = whFilterPerBoxSelect
      ? (window.KASSA_MULTISELECT
          ? window.KASSA_MULTISELECT.getValues(whFilterPerBoxSelect)
          : (whFilterPerBoxSelect.value && whFilterPerBoxSelect.value !== "ALL" ? [whFilterPerBoxSelect.value] : []))
      : [];
    var fTypes = getWhFilterTypes();

    if (whMobileFiltersBadge && whMobileFiltersToggleBtn) {
      var whActiveCount = 0;
      if (whFilterDateFromIso || whFilterDateToIso) whActiveCount++;
      if (fSups.length > 0) whActiveCount++;
      if (fProds.length > 0) whActiveCount++;
      if (fPerBoxes.length > 0) whActiveCount++;
      if (fTypes.length > 0) whActiveCount++;
      whMobileFiltersBadge.textContent = String(whActiveCount);
      whMobileFiltersBadge.classList.toggle("hidden", whActiveCount === 0);
      whMobileFiltersToggleBtn.classList.toggle("has-active", whActiveCount > 0);
    }

    var filtered = entries.filter(function (item) {
      if (whFilterDateFromIso && (!item.date || item.date < whFilterDateFromIso)) return false;
      if (whFilterDateToIso && (!item.date || item.date > whFilterDateToIso)) return false;
      if (fSups.length > 0 && fSups.indexOf(item.supplier || "") === -1) return false;
      if (fProds.length > 0 && (item.type !== "in" || fProds.indexOf(item.name || "") === -1)) return false;
      if (fPerBoxes.length > 0 && (item.type !== "in" || fPerBoxes.indexOf(String(parseNum(item.perBox))) === -1)) return false;
      if (!matchesWhTypes(item, fTypes)) return false;
      if (q) {
        var linkedProd = item.type === "in" ? findProductByName(item.name) : null;
        var hay = [
          item.name,
          item.supplier,
          item.comment,
          formatDisplayDate(item.date),
          linkedProd ? getProductItemBarcodes(linkedProd).join(" ") : "",
          linkedProd ? getProductBoxBarcodes(linkedProd).join(" ") : ""
        ].join(" ");
        if (!matchesSmartSearch(hay, q)) return false;
      }
      return true;
    });

    filtered.sort(function (x, y) {
      var vx = getSortVal(x, sortKey);
      var vy = getSortVal(y, sortKey);
      var cmp = 0;
      if (typeof vx === "number" && typeof vy === "number") {
        cmp = vx - vy;
      } else {
        cmp = String(vx).localeCompare(String(vy), "ru");
      }
      if (cmp === 0) cmp = (Number(x.createdAt) || 0) - (Number(y.createdAt) || 0);
      return sortDir === "asc" ? cmp : -cmp;
    });

    if (!filtered.length) {
      warehouseTableBody.innerHTML =
        '<tr><td colspan="10" class="empty-state">Записи не найдены. Измените фильтры или добавьте операцию выше.</td></tr>';
      warehouseTableFoot.innerHTML = "";
      return;
    }

    var fInSum = 0;
    var fOutSum = 0;
    var fBoxes = 0;
    var html = "";

    for (var i = 0; i < filtered.length; i++) {
      var item = filtered[i];
      var timeStr = formatEntryTime(item.createdAt);
      var dateCellHtml =
        '<td style="white-space: nowrap;"><strong>' +
        escapeHtml(formatDisplayDate(item.date)) +
        "</strong>" +
        (timeStr ? '<span class="cell-sub">' + escapeHtml(timeStr) + "</span>" : "") +
        "</td>";
      if (item.type === "out") {
        fOutSum += parseNum(item.expense);
        html +=
          '<tr class="wh-row-out">' +
            dateCellHtml +
            "<td><strong>" + escapeHtml(item.supplier || "—") + "</strong></td>" +
            "<td><strong>" + escapeHtml(item.name) + '</strong><span class="cell-sub">Расход / Оплата</span></td>' +
            '<td class="num muted-text">—</td>' +
            '<td class="num muted-text">—</td>' +
            '<td class="num muted-text">—</td>' +
            '<td class="num col-total muted-text">—</td>' +
            '<td class="num wh-out-sum">' + formatMoney(item.expense) + "</td>" +
            "<td>" + escapeHtml(item.comment || "") + "</td>" +
            '<td class="wh-actions-td">' +
              '<div class="row-actions-group">' +
                '<button type="button" class="row-edit-btn wh-icon-btn" data-wh-edit="' + escapeHtml(item.id) + '" title="Редактировать">✎</button>' +
                '<button type="button" class="row-delete-btn wh-icon-btn" data-wh-del="' + escapeHtml(item.id) + '" title="Удалить">✕</button>' +
              "</div>" +
            "</td>" +
          "</tr>";
      } else {
        fInSum += parseNum(item.total);
        fBoxes += parseNum(item.boxes);
        var prod = findProductByName(item.name);
        var basePriceHint = "";
        var priceCls = "";
        if (prod) {
          basePriceHint = '<span class="cell-sub">База: ' + formatPlain(prod.price) + " ₸ (" + formatDisplayDate(prod.priceDate) + ")</span>";
          if (parseNum(item.price) !== parseNum(prod.price)) {
            priceCls = " wh-price-diff";
          }
        }
        var thumbHtml =
          prod && prod.photoUrl
            ? '<img class="wh-table-thumb" src="' +
              escapeHtml(prod.photoUrl) +
              '" alt="" data-wh-zoom="' +
              escapeHtml(prod.photoUrl) +
              '" data-wh-zoom-cap="' +
              escapeHtml(item.name) +
              '">'
            : "";
        var isNoPrice = parseNum(item.price) <= 0;
        html +=
          '<tr class="wh-row-in' + (isNoPrice ? " wh-row-no-price" : "") + '">' +
            dateCellHtml +
            "<td><strong>" + escapeHtml(item.supplier || "—") + "</strong></td>" +
            '<td><div class="wh-name-with-thumb">' + thumbHtml + '<div><strong>' + escapeHtml(item.name) + "</strong>" + formatProductBarcodesSubHtml(prod) + "</div></div></td>" +
            '<td class="num"><strong>' + formatPlain(item.boxes) + "</strong></td>" +
            '<td class="num">' + formatPlain(item.perBox) + "</td>" +
            '<td class="num wh-price-cell' + priceCls + '" data-wh-price-edit="' + escapeHtml(item.id) + '" title="Нажмите, чтобы быстро изменить цену">' +
              '<span class="wh-price-val-line">' + formatPlain(item.price) + ' ₸ <span class="wh-price-caret">▾</span></span>' +
              basePriceHint +
            "</td>" +
            '<td class="num col-total">' + formatMoney(item.total) + "</td>" +
            '<td class="num muted-text">—</td>' +
            "<td>" + escapeHtml(item.comment || "") + "</td>" +
            '<td class="wh-actions-td">' +
              '<div class="row-actions-group">' +
                '<button type="button" class="row-edit-btn wh-icon-btn" data-wh-edit="' + escapeHtml(item.id) + '" title="Редактировать">✎</button>' +
                '<button type="button" class="row-delete-btn wh-icon-btn" data-wh-del="' + escapeHtml(item.id) + '" title="Удалить">✕</button>' +
              "</div>" +
            "</td>" +
          "</tr>";
      }
    }

    warehouseTableBody.innerHTML = html;

    var fBal = fInSum - fOutSum;
    warehouseTableFoot.innerHTML =
      '<tr class="orders-tfoot-row">' +
        '<td colspan="3">ИТОГО (' + filtered.length + " зап.)</td>" +
        '<td class="num">' + formatPlain(fBoxes) + " кор.</td>" +
        '<td colspan="2"></td>' +
        '<td class="num col-total">' + formatMoney(fInSum) + "</td>" +
        '<td class="num wh-out-sum">' + formatMoney(fOutSum) + "</td>" +
        '<td colspan="2" class="num">Баланс: ' + (fBal < 0 ? "−" : "") + formatMoney(Math.abs(fBal)) + "</td>" +
      "</tr>";
  }

  // Редактирование, просмотр фото, быстрая смена цены и удаление записей таблицы
  warehouseTableBody.addEventListener("click", function (e) {
    var zoomUrl = e.target && e.target.getAttribute("data-wh-zoom");
    if (zoomUrl) {
      openPhotoLightbox(zoomUrl, e.target.getAttribute("data-wh-zoom-cap") || "");
      return;
    }
    var priceCell = e.target && e.target.closest ? e.target.closest("[data-wh-price-edit]") : null;
    if (priceCell) {
      e.stopPropagation();
      openInlinePricePopover(priceCell.getAttribute("data-wh-price-edit"), priceCell);
      return;
    }
    var editId = e.target && e.target.getAttribute("data-wh-edit");
    if (editId) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].id === editId) {
          var it = entries[i];
          editingEntryId = it.id;
          whDateInput.setAttribute("data-iso", it.date || toIsoDate(new Date()));
          whDateInput.value = formatDisplayDate(it.date || toIsoDate(new Date()));
          if (it.supplier) {
            if (suppliers.indexOf(it.supplier) === -1) {
              var optS = document.createElement("option");
              optS.value = it.supplier;
              optS.textContent = it.supplier;
              whSupplierSelect.appendChild(optS);
            }
            whSupplierSelect.value = it.supplier;
          }
          setFormMode(it.type === "out" ? "out" : "in");

          if (it.type === "out") {
            whExpNameInput.value = it.name || "";
            whExpAmountInput.value = String(it.expense || 0);
            whExpCommentInput.value = it.comment || "";
            whCancelEditExpBtn.classList.remove("hidden");
            whSubmitExpBtn.textContent = "Обновить расход";
          } else {
            whNameInput.value = it.name || "";
            whBoxesInput.value = String(it.boxes || 1);
            whBoxesSelect.value = it.boxes >= 1 && it.boxes <= 30 ? String(it.boxes) : "custom";
            var editProd = findProductByName(it.name);
            formBarcodeItems = editProd ? getProductItemBarcodes(editProd) : [];
            formBarcodeBoxes = editProd ? getProductBoxBarcodes(editProd) : [];
            if (whBarcodeItemInput) whBarcodeItemInput.value = "";
            if (whBarcodeBoxInput) whBarcodeBoxInput.value = "";
            renderFormBarcodeChips();
            setFormPhotoUI(
              editProd && editProd.photoUrl ? editProd.photoUrl : "",
              "",
              editProd && editProd.photoUrl ? "Фото из базы товаров" : ""
            );
            whPerBoxInput.value = String(it.perBox || "");
            whPriceInput.value = String(it.price || "");
            whCommentInput.value = it.comment || "";
            whCancelEditBtn.classList.remove("hidden");
            whSubmitBtn.textContent = "Обновить приход";
            updateLiveSum();
          }
          window.scrollTo({ top: 0, behavior: "smooth" });
          break;
        }
      }
      return;
    }

    var delId = e.target && e.target.getAttribute("data-wh-del");
    if (delId) {
      var targetEntry = null;
      for (var di = 0; di < entries.length; di++) {
        if (entries[di].id === delId) {
          targetEntry = entries[di];
          break;
        }
      }
      if (!targetEntry) return;
      moveEntryToTrash(targetEntry);
      entries = entries.filter(function (x) { return x.id !== delId; });
      saveEntries();
      deleteWhEntryFromCloud(delId);
      syncWarehouseToGoogleSheets();
      populateDropdowns();
      renderWarehouseTable();
    }
  });

  // ==================== UNDO TOAST И КОРЗИНА УДАЛЁННЫХ ЗАПИСЕЙ ====================
  function formatTrashTimestamp(ts) {
    var d = new Date(Number(ts) || Date.now());
    var dd = String(d.getDate()).length < 2 ? "0" + d.getDate() : String(d.getDate());
    var mm = String(d.getMonth() + 1).length < 2 ? "0" + (d.getMonth() + 1) : String(d.getMonth() + 1);
    var hh = String(d.getHours()).length < 2 ? "0" + d.getHours() : String(d.getHours());
    var mi = String(d.getMinutes()).length < 2 ? "0" + d.getMinutes() : String(d.getMinutes());
    return dd + "." + mm + "." + d.getFullYear() + " " + hh + ":" + mi;
  }

  function hideUndoToast() {
    if (undoToastTimer) {
      clearTimeout(undoToastTimer);
      undoToastTimer = null;
    }
    undoToastEntryId = null;
    if (whUndoToast) whUndoToast.classList.add("hidden");
  }

  function showUndoToast(entry) {
    if (!whUndoToast || !whUndoToastText || !entry) return;
    if (undoToastTimer) {
      clearTimeout(undoToastTimer);
      undoToastTimer = null;
    }
    undoToastEntryId = entry.id;
    var label = String(entry.name || (entry.type === "out" ? "Расход" : "Приход")).trim();
    if (label.length > 42) label = label.slice(0, 42) + "…";
    whUndoToastText.textContent = "Запись «" + label + "» удалена";
    whUndoToast.classList.remove("hidden");
    undoToastTimer = setTimeout(function () {
      hideUndoToast();
    }, 7000);
  }

  function moveEntryToTrash(entry) {
    var copy = cloneEntryShallow(entry);
    if (!copy) return;
    trashItems.unshift({
      deletedAt: Date.now(),
      entry: copy
    });
    if (trashItems.length > 25) {
      trashItems = trashItems.slice(0, 25);
    }
    saveTrash();
    updateTrashCountUI();
    showUndoToast(copy);
  }

  function restoreEntryFromTrash(entryId) {
    if (!entryId) return;
    var foundIdx = -1;
    for (var i = 0; i < trashItems.length; i++) {
      if (trashItems[i] && trashItems[i].entry && trashItems[i].entry.id === entryId) {
        foundIdx = i;
        break;
      }
    }
    if (foundIdx === -1) return;
    var rec = trashItems[foundIdx];
    trashItems.splice(foundIdx, 1);
    saveTrash();
    updateTrashCountUI();

    var restored = cloneEntryShallow(rec.entry);
    if (restored) {
      var exists = false;
      for (var j = 0; j < entries.length; j++) {
        if (entries[j].id === restored.id) {
          exists = true;
          break;
        }
      }
      if (!exists) {
        entries.push(restored);
        entries.sort(function (a, b) {
          return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
        });
      }
      saveEntries();
      syncWhEntryToCloud(restored);
      syncWarehouseToGoogleSheets();
      populateDropdowns();
      renderWarehouseTable();
    }

    if (undoToastEntryId === entryId) {
      hideUndoToast();
    }
    if (whTrashModal && !whTrashModal.classList.contains("hidden")) {
      renderTrashModal();
    }
  }

  function renderTrashModal() {
    if (!whTrashList) return;
    if (!trashItems.length) {
      whTrashList.innerHTML = '<div class="muted-text" style="padding: 16px 4px; text-align: center;">Корзина пуста. Удалённые записи склада появятся здесь.</div>';
      if (whClearTrashBtn) whClearTrashBtn.disabled = true;
      return;
    }
    if (whClearTrashBtn) whClearTrashBtn.disabled = false;

    var html = "";
    for (var i = 0; i < trashItems.length; i++) {
      var item = trashItems[i];
      if (!item || !item.entry) continue;
      var en = item.entry;
      var isOut = en.type === "out";
      var sumTxt = isOut ? "−" + formatMoney(en.expense) : formatMoney(en.total);
      var qtyTxt = isOut
        ? "Расход"
        : formatPlain(en.boxes) + " кор. × " + formatPlain(en.perBox) + " шт · " + formatMoney(en.price);
      html +=
        '<div class="wh-trash-item">' +
          '<div class="wh-trash-item-info">' +
            '<div class="wh-trash-item-title">' + escapeHtml(en.name || (isOut ? "Расход" : "Приход")) + "</div>" +
            '<div class="wh-trash-item-meta">' +
              escapeHtml(formatDisplayDate(en.date)) + " · " + escapeHtml(en.supplier || "—") +
              " · " + escapeHtml(qtyTxt) + " · <strong>" + escapeHtml(sumTxt) + "</strong>" +
              "<br>Удалено: " + escapeHtml(formatTrashTimestamp(item.deletedAt)) +
            "</div>" +
          "</div>" +
          '<button type="button" class="btn btn-secondary btn-compact" data-wh-trash-restore="' + escapeHtml(en.id) + '">Восстановить</button>' +
        "</div>";
    }
    whTrashList.innerHTML = html;
  }

  function openTrashModal() {
    if (!whTrashModal) return;
    renderTrashModal();
    whTrashModal.classList.remove("hidden");
  }

  function closeTrashModal() {
    if (whTrashModal) whTrashModal.classList.add("hidden");
  }

  if (whOpenTrashBtn) {
    whOpenTrashBtn.addEventListener("click", openTrashModal);
  }
  if (whTrashCloseBtn) {
    whTrashCloseBtn.addEventListener("click", closeTrashModal);
  }
  if (whTrashDoneBtn) {
    whTrashDoneBtn.addEventListener("click", closeTrashModal);
  }
  if (whTrashModal) {
    whTrashModal.addEventListener("click", function (e) {
      if (e.target === whTrashModal) closeTrashModal();
    });
  }
  if (whTrashList) {
    whTrashList.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest("[data-wh-trash-restore]");
      if (!btn) return;
      restoreEntryFromTrash(btn.getAttribute("data-wh-trash-restore"));
    });
  }
  if (whClearTrashBtn) {
    whClearTrashBtn.addEventListener("click", function () {
      if (!trashItems.length) return;
      if (!confirm("Очистить корзину? Удалённые записи больше нельзя будет восстановить.")) return;
      trashItems = [];
      saveTrash();
      updateTrashCountUI();
      hideUndoToast();
      renderTrashModal();
    });
  }
  if (whUndoToastBtn) {
    whUndoToastBtn.addEventListener("click", function () {
      if (undoToastEntryId) {
        restoreEntryFromTrash(undoToastEntryId);
      }
    });
  }
  if (whUndoToastCloseBtn) {
    whUndoToastCloseBtn.addEventListener("click", hideUndoToast);
  }

  if (whPendingSyncBtn) {
    whPendingSyncBtn.addEventListener("click", function () {
      flushPendingQueue(true);
    });
  }

  window.addEventListener("online", function () {
    if (getPendingCount() > 0) {
      flushPendingQueue(false).then(function () {
        syncWarehouseFromCloud();
      });
    } else {
      syncWarehouseFromCloud();
    }
  });

  if (syncWhSheetBtn) {
    syncWhSheetBtn.addEventListener("click", function () {
      syncWarehouseToGoogleSheets();
    });
  }
  if (syncWhSheetToolbarBtn) {
    syncWhSheetToolbarBtn.addEventListener("click", function () {
      syncWarehouseToGoogleSheets();
    });
  }

  if (refreshCloudBtn) {
    refreshCloudBtn.addEventListener("click", function () {
      syncWarehouseFromCloud();
    });
  }

  if (whResetFiltersBtn) {
    whResetFiltersBtn.addEventListener("click", function () {
      whSearchInput.value = "";
      whFilterDateFromIso = "";
      whFilterDateToIso = "";
      updateFilterDateUI();
      if (window.KASSA_MULTISELECT) {
        window.KASSA_MULTISELECT.reset(whFilterSupplierSelect, true);
        window.KASSA_MULTISELECT.reset(whFilterProductSelect, true);
        window.KASSA_MULTISELECT.reset(whFilterPerBoxSelect, true);
        window.KASSA_MULTISELECT.reset(whFilterTypeSelect, true);
      } else {
        whFilterSupplierSelect.value = "ALL";
        whFilterProductSelect.value = "ALL";
        if (whFilterPerBoxSelect) whFilterPerBoxSelect.value = "ALL";
        whFilterTypeSelect.value = "all";
      }
      if (whFilterNoPriceBtn) whFilterNoPriceBtn.classList.remove("is-active");
      renderWarehouseTable();
    });
  }

  // ==================== МОДАЛКА ПОСТАВЩИКОВ ====================
  function renderSuppliersModal() {
    var html = "";
    for (var i = 0; i < suppliers.length; i++) {
      var sName = suppliers[i];
      if (editingSupIdx === i) {
        html +=
          '<div class="crud-item crud-item-editing">' +
            '<div class="crud-edit-fields">' +
              '<input type="text" class="ui-input" id="whSupEditInput" value="' + escapeHtml(sName) + '">' +
            "</div>" +
            '<div class="crud-btns">' +
              '<button type="button" class="crud-btn" style="background: var(--brand-green-dark); color:#fff; border-color: var(--brand-green-dark);" data-whs-save="' + i + '">Сохранить</button>' +
              '<button type="button" class="crud-btn" data-whs-cancel="1">Отмена</button>' +
            "</div>" +
          "</div>";
      } else {
        html +=
          '<div class="crud-item">' +
            '<span class="crud-name">' + escapeHtml(sName) + "</span>" +
            '<div class="crud-btns">' +
              '<button type="button" class="crud-btn" data-whs-edit="' + i + '">Изменить</button>' +
              '<button type="button" class="crud-btn crud-btn-del" data-whs-del="' + i + '">Удалить</button>' +
            "</div>" +
          "</div>";
      }
    }
    whSuppliersList.innerHTML = html || '<div class="empty-state">Список поставщиков пуст.</div>';
  }

  function openSuppliersModal() {
    editingSupIdx = null;
    renderSuppliersModal();
    whSuppliersModal.classList.remove("hidden");
  }

  if (openWhSuppliersBtn) openWhSuppliersBtn.addEventListener("click", openSuppliersModal);
  if (whEditSuppliersInlineBtn) whEditSuppliersInlineBtn.addEventListener("click", openSuppliersModal);
  whSuppliersCloseBtn.addEventListener("click", function () { whSuppliersModal.classList.add("hidden"); });
  whSuppliersModal.addEventListener("click", function (e) {
    if (e.target === whSuppliersModal) whSuppliersModal.classList.add("hidden");
  });

  whSupAddBtn.addEventListener("click", function () {
    var name = String(whSupAddNameInput.value || "").trim();
    if (!name) { whSupAddNameInput.focus(); return; }
    if (suppliers.indexOf(name) !== -1) {
      alert("Такой поставщик уже есть.");
      return;
    }
    suppliers.push(name);
    whSupAddNameInput.value = "";
    saveSuppliers();
    populateDropdowns();
    renderSuppliersModal();
  });

  whSuppliersList.addEventListener("click", function (e) {
    var t = e.target;
    if (!t) return;
    var editIdx = t.getAttribute("data-whs-edit");
    if (editIdx !== null && editIdx !== undefined) {
      editingSupIdx = parseInt(editIdx, 10);
      renderSuppliersModal();
      return;
    }
    if (t.getAttribute("data-whs-cancel")) {
      editingSupIdx = null;
      renderSuppliersModal();
      return;
    }
    var saveIdx = t.getAttribute("data-whs-save");
    if (saveIdx !== null && saveIdx !== undefined) {
      var idx = parseInt(saveIdx, 10);
      var newName = String(document.getElementById("whSupEditInput").value || "").trim();
      if (!newName) return;
      var oldName = suppliers[idx];
      suppliers[idx] = newName;
      if (oldName !== newName) {
        var changedSup = false;
        for (var j = 0; j < entries.length; j++) {
          if (entries[j].supplier === oldName) {
            entries[j].supplier = newName;
            syncWhEntryToCloud(entries[j]);
            changedSup = true;
          }
        }
        saveEntries();
        if (changedSup) syncWarehouseToGoogleSheets();
      }
      editingSupIdx = null;
      saveSuppliers();
      populateDropdowns();
      renderSuppliersModal();
      renderWarehouseTable();
      return;
    }
    var delIdx = t.getAttribute("data-whs-del");
    if (delIdx !== null && delIdx !== undefined) {
      if (suppliers.length <= 1) {
        alert("Должен остаться хотя бы один поставщик.");
        return;
      }
      var di = parseInt(delIdx, 10);
      if (!confirm("Удалить поставщика «" + suppliers[di] + "»?")) return;
      suppliers.splice(di, 1);
      editingSupIdx = null;
      saveSuppliers();
      populateDropdowns();
      renderSuppliersModal();
    }
  });

  // ==================== МОДАЛКА БАЗЫ ТОВАРОВ ====================
  function renderProductsModal() {
    var q = String(whProdSearchInput.value || "").trim().toLowerCase();
    var html = "";
    var shown = 0;
    for (var i = 0; i < products.length; i++) {
      var p = products[i];
      if (q) {
        var pHay = [p.name, getProductItemBarcodes(p).join(" "), getProductBoxBarcodes(p).join(" ")].join(" ");
        if (!matchesSmartSearch(pHay, q)) continue;
      }
      shown++;
      var pItemBcs = getProductItemBarcodes(p);
      var pBoxBcs = getProductBoxBarcodes(p);
      if (editingProdIdx === i) {
        html +=
          '<div class="crud-item crud-item-editing" style="flex-direction: column; align-items: stretch; gap: 8px;">' +
            '<div class="crud-edit-fields">' +
              '<input type="text" class="ui-input" id="whProdEditName" value="' + escapeHtml(p.name) + '" style="flex:1;" placeholder="Название">' +
              '<input type="number" class="ui-input" id="whProdEditPerBox" value="' + p.perBox + '" style="width:76px;" min="1" placeholder="Шт">' +
              '<input type="number" class="ui-input" id="whProdEditPrice" value="' + p.price + '" style="width:96px;" min="0" placeholder="Цена">' +
            "</div>" +
            '<div class="crud-edit-fields">' +
              '<div class="wh-barcode-input-wrap" style="flex:1;">' +
                '<input type="text" class="ui-input wh-barcode-input" id="whProdEditBarcodeItem" value="' + escapeHtml(pItemBcs.join(", ")) + '" placeholder="ШК товара (через запятую)">' +
                '<button type="button" class="wh-mini-scan-btn" data-whp-scan="editItem" title="Сканировать штрихкод товара">⌁</button>' +
              "</div>" +
              '<div class="wh-barcode-input-wrap" style="flex:1;">' +
                '<input type="text" class="ui-input wh-barcode-input" id="whProdEditBarcodeBox" value="' + escapeHtml(pBoxBcs.join(", ")) + '" placeholder="ШК коробки (через запятую)">' +
                '<button type="button" class="wh-mini-scan-btn" data-whp-scan="editBox" title="Сканировать штрихкод коробки">⌁</button>' +
              "</div>" +
              '<div class="crud-btns">' +
                '<button type="button" class="crud-btn" style="background: var(--brand-green-dark); color:#fff; border-color: var(--brand-green-dark);" data-whp-save="' + i + '">Сохранить</button>' +
                '<button type="button" class="crud-btn" data-whp-cancel="1">Отмена</button>' +
              "</div>" +
            "</div>" +
          "</div>";
      } else {
        var histNote = p.priceHistory && p.priceHistory.length > 1
          ? " · истор. цен: " + p.priceHistory.length
          : "";
        var bcTags = "";
        if (pItemBcs.length || pBoxBcs.length) {
          bcTags = '<div class="wh-bc-tags">';
          for (var bi = 0; bi < pItemBcs.length; bi++) {
            bcTags += '<span class="wh-bc-tag">Товар: ' + escapeHtml(pItemBcs[bi]) + "</span>";
          }
          for (var bb = 0; bb < pBoxBcs.length; bb++) {
            bcTags += '<span class="wh-bc-tag is-box">Коробка: ' + escapeHtml(pBoxBcs[bb]) + "</span>";
          }
          bcTags += "</div>";
        }
        var pThumb = p.photoUrl
          ? '<img class="wh-table-thumb" src="' + escapeHtml(p.photoUrl) + '" alt="" data-wh-zoom="' + escapeHtml(p.photoUrl) + '" data-wh-zoom-cap="' + escapeHtml(p.name) + '">'
          : "";
        html +=
          '<div class="crud-item">' +
            '<span class="crud-name" style="display:flex; align-items:center; gap:9px;">' +
              pThumb +
              '<span>' +
                escapeHtml(p.name) +
                '<span class="cell-sub" style="margin-top:2px;">' +
                  p.perBox + " шт/кор (от " + formatDisplayDate(p.perBoxDate) + ") · " +
                  formatMoney(p.price) + " (от " + formatDisplayDate(p.priceDate) + ")" + histNote +
                "</span>" +
                bcTags +
              "</span>" +
            "</span>" +
            '<div class="crud-btns">' +
              '<button type="button" class="crud-btn" data-whp-edit="' + i + '">Изменить</button>' +
              '<button type="button" class="crud-btn crud-btn-del" data-whp-del="' + i + '">Удалить</button>' +
            "</div>" +
          "</div>";
      }
    }
    whProductsList.innerHTML = shown
      ? html
      : '<div class="empty-state">Товаров пока нет. Добавьте выше или при вводе прихода.</div>';
  }

  openWhProductsBtn.addEventListener("click", function () {
    editingProdIdx = null;
    whProdSearchInput.value = "";
    renderProductsModal();
    whProductsModal.classList.remove("hidden");
  });

  whProductsCloseBtn.addEventListener("click", function () {
    whProductsModal.classList.add("hidden");
  });

  whProductsModal.addEventListener("click", function (e) {
    if (e.target === whProductsModal) whProductsModal.classList.add("hidden");
  });

  whProdSearchInput.addEventListener("input", renderProductsModal);

  whProdAddBtn.addEventListener("click", function () {
    var name = String(whProdAddNameInput.value || "").trim();
    var perBox = Math.max(1, parseNum(whProdAddPerBoxInput.value));
    var price = Math.max(0, parseNum(whProdAddPriceInput.value));
    var bcItem = whProdAddBarcodeItemInput ? cleanBarcode(whProdAddBarcodeItemInput.value) : "";
    var bcBox = whProdAddBarcodeBoxInput ? cleanBarcode(whProdAddBarcodeBoxInput.value) : "";
    if (!name) { whProdAddNameInput.focus(); return; }
    if (findProductByName(name)) {
      alert("Товар с таким названием уже есть в базе.");
      return;
    }
    var addDupErr = validateProductBarcodes(bcItem, bcBox, name);
    if (addDupErr) {
      alert(addDupErr);
      return;
    }
    var today = toIsoDate(new Date());
    products.push(normalizeProduct({
      name: name,
      perBox: perBox,
      perBoxDate: today,
      perBoxHistory: [{ value: perBox, date: today }],
      price: price,
      priceDate: today,
      priceHistory: [{ value: price, date: today }],
      barcodeItem: bcItem,
      barcodeBox: bcBox
    }));
    whProdAddNameInput.value = "";
    whProdAddPerBoxInput.value = "";
    whProdAddPriceInput.value = "";
    if (whProdAddBarcodeItemInput) whProdAddBarcodeItemInput.value = "";
    if (whProdAddBarcodeBoxInput) whProdAddBarcodeBoxInput.value = "";
    saveProducts();
    populateDropdowns();
    renderProductsModal();
  });

  whProductsList.addEventListener("click", function (e) {
    var t = e.target;
    if (!t) return;
    var zUrl = t.getAttribute("data-wh-zoom");
    if (zUrl) {
      openPhotoLightbox(zUrl, t.getAttribute("data-wh-zoom-cap") || "");
      return;
    }
    var scanTarget = t.getAttribute("data-whp-scan");
    if (scanTarget === "editItem") {
      openScannerModal("Сканировать штрихкод товара", function (code) {
        var el = document.getElementById("whProdEditBarcodeItem");
        if (el) {
          var list = appendUniqueBarcode(normalizeBarcodeList(el.value, ""), code);
          el.value = list.join(", ");
        }
      });
      return;
    }
    if (scanTarget === "editBox") {
      openScannerModal("Сканировать штрихкод коробки", function (code) {
        var el = document.getElementById("whProdEditBarcodeBox");
        if (el) {
          var list = appendUniqueBarcode(normalizeBarcodeList(el.value, ""), code);
          el.value = list.join(", ");
        }
      });
      return;
    }
    var editIdx = t.getAttribute("data-whp-edit");
    if (editIdx !== null && editIdx !== undefined) {
      editingProdIdx = parseInt(editIdx, 10);
      renderProductsModal();
      return;
    }
    if (t.getAttribute("data-whp-cancel")) {
      editingProdIdx = null;
      renderProductsModal();
      return;
    }
    var saveIdx = t.getAttribute("data-whp-save");
    if (saveIdx !== null && saveIdx !== undefined) {
      var idx = parseInt(saveIdx, 10);
      var newName = String(document.getElementById("whProdEditName").value || "").trim();
      var newPerBox = Math.max(1, parseNum(document.getElementById("whProdEditPerBox").value));
      var newPrice = Math.max(0, parseNum(document.getElementById("whProdEditPrice").value));
      var elItem = document.getElementById("whProdEditBarcodeItem");
      var elBox = document.getElementById("whProdEditBarcodeBox");
      if (!newName) return;
      var newBcItems = elItem ? normalizeBarcodeList(elItem.value, "") : getProductItemBarcodes(products[idx]);
      var newBcBoxes = elBox ? normalizeBarcodeList(elBox.value, "") : getProductBoxBarcodes(products[idx]);
      var editDupErr = validateProductBarcodes(newBcItems, newBcBoxes, "", idx);
      if (editDupErr) {
        alert(editDupErr);
        return;
      }
      var today = toIsoDate(new Date());
      var oldP = products[idx];
      oldP.name = newName;
      oldP.perBoxHistory = recordHistoryValue(oldP.perBoxHistory, newPerBox, today);
      oldP.priceHistory = recordHistoryValue(oldP.priceHistory, newPrice, today);
      oldP.perBox = newPerBox;
      oldP.perBoxDate = today;
      oldP.price = newPrice;
      oldP.priceDate = today;
      oldP.barcodeItems = newBcItems;
      oldP.barcodeBoxes = newBcBoxes;
      oldP.barcodeItem = newBcItems[0] || "";
      oldP.barcodeBox = newBcBoxes[0] || "";
      editingProdIdx = null;
      saveProducts();
      populateDropdowns();
      renderProductsModal();
      renderWarehouseTable();
      return;
    }
    var delIdx = t.getAttribute("data-whp-del");
    if (delIdx !== null && delIdx !== undefined) {
      var di = parseInt(delIdx, 10);
      if (!confirm("Удалить «" + products[di].name + "» из базы товаров?")) return;
      products.splice(di, 1);
      editingProdIdx = null;
      saveProducts();
      populateDropdowns();
      renderProductsModal();
      renderWarehouseTable();
    }
  });

  // ==================== СКАНЕР ШТРИХКОДОВ (КАМЕРА + USB/BT + ФОТО + ПОТОК) ====================
  function setStreamMode(val) {
    streamScanEnabled = !!val;
    if (whStreamScanToggle) whStreamScanToggle.checked = streamScanEnabled;
    if (whScannerStreamToggle) whScannerStreamToggle.checked = streamScanEnabled;
  }

  if (whStreamScanToggle) {
    whStreamScanToggle.addEventListener("change", function () {
      setStreamMode(whStreamScanToggle.checked);
    });
  }
  if (whScannerStreamToggle) {
    whScannerStreamToggle.addEventListener("change", function () {
      setStreamMode(whScannerStreamToggle.checked);
    });
  }

  function checkInlineBarcodeDupes() {
    if (!whBarcodeItemInput || !whBarcodeBoxInput) return;
    var name = String(whNameInput.value || "").trim();
    var bcItem = cleanBarcode(whBarcodeItemInput.value);
    var bcBox = cleanBarcode(whBarcodeBoxInput.value);
    var same = bcItem && bcBox && bcItem.toLowerCase() === bcBox.toLowerCase();
    var c1 = bcItem ? findBarcodeConflict(bcItem, name) : null;
    var c2 = bcBox ? findBarcodeConflict(bcBox, name) : null;

    whBarcodeItemInput.classList.toggle("is-dup-error", !!(same || c1));
    whBarcodeBoxInput.classList.toggle("is-dup-error", !!(same || c2));

    if (same) {
      showScanStatus("error", "⚠ ШК товара и ШК коробки не могут совпадать");
    } else if (c1) {
      showScanStatus("error", "⚠ ШК «" + escapeHtml(bcItem) + "» уже у «" + escapeHtml(c1.product.name) + "» (" + c1.field + ")");
    } else if (c2) {
      showScanStatus("error", "⚠ ШК «" + escapeHtml(bcBox) + "» уже у «" + escapeHtml(c2.product.name) + "» (" + c2.field + ")");
    } else if (whScanStatusBadge && whScanStatusBadge.classList.contains("is-error")) {
      whScanStatusBadge.classList.add("hidden");
      whScanStatusBadge.innerHTML = "";
    }
  }

  if (whBarcodeItemInput) whBarcodeItemInput.addEventListener("input", checkInlineBarcodeDupes);
  if (whBarcodeBoxInput) whBarcodeBoxInput.addEventListener("input", checkInlineBarcodeDupes);

  var sharedScanAudioCtx = null;

  function unlockScanAudio() {
    try {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!sharedScanAudioCtx) {
        sharedScanAudioCtx = new AudioCtx();
      }
      if (sharedScanAudioCtx.state === "suspended" && sharedScanAudioCtx.resume) {
        sharedScanAudioCtx.resume().catch(function () {});
      }
      // Короткий бесшумный импульс для разблокировки звука на iOS Safari
      var buf = sharedScanAudioCtx.createBuffer(1, 1, 22050);
      var src = sharedScanAudioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(sharedScanAudioCtx.destination);
      if (src.start) src.start(0);
      return sharedScanAudioCtx;
    } catch (e) {
      return null;
    }
  }

  document.addEventListener("touchstart", unlockScanAudio, { once: true, passive: true });
  document.addEventListener("mousedown", unlockScanAudio, { once: true, passive: true });

  function playScanBeep(kind) {
    try {
      var ctx = unlockScanAudio();
      if (!ctx) return;
      var now = ctx.currentTime;
      var mode = kind || "ok";

      if (mode === "error") {
        var oscE = ctx.createOscillator();
        var gainE = ctx.createGain();
        oscE.type = "sawtooth";
        oscE.frequency.setValueAtTime(300, now);
        gainE.gain.setValueAtTime(0.28, now);
        gainE.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        oscE.connect(gainE);
        gainE.connect(ctx.destination);
        oscE.start(now);
        oscE.stop(now + 0.23);
        if (navigator.vibrate) navigator.vibrate([80, 50, 80]);
        return;
      }

      if (mode === "new") {
        var oscN = ctx.createOscillator();
        var gainN = ctx.createGain();
        oscN.type = "triangle";
        oscN.frequency.setValueAtTime(1350, now);
        oscN.frequency.setValueAtTime(980, now + 0.08);
        gainN.gain.setValueAtTime(0.32, now);
        gainN.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        oscN.connect(gainN);
        gainN.connect(ctx.destination);
        oscN.start(now);
        oscN.stop(now + 0.2);
        if (navigator.vibrate) navigator.vibrate(60);
        return;
      }

      // Чёткий кассовый «ПИК!» сканера штрихкода
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(1850, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.008);
      gain.gain.setValueAtTime(0.26, now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.13);
      if (navigator.vibrate) navigator.vibrate(50);
    } catch (e) {}
  }

  function showScanStatus(kind, htmlContent) {
    if (!whScanStatusBadge) return;
    whScanStatusBadge.classList.remove("hidden", "is-found", "is-new", "is-error");
    if (kind === "found") whScanStatusBadge.classList.add("is-found");
    else if (kind === "error") whScanStatusBadge.classList.add("is-error");
    else whScanStatusBadge.classList.add("is-new");
    whScanStatusBadge.innerHTML = htmlContent;
  }

  // Сохранение текущего заполненного прихода (используется при переключении товара в режиме потока)
  function commitCurrentIncomingFromForm() {
    if (currentMode !== "in" || editingEntryId) return null;
    var name = String(whNameInput.value || "").trim();
    var boxes = Math.max(0, parseNum(whBoxesInput.value));
    var perBox = Math.max(0, parseNum(whPerBoxInput.value));
    var price = Math.max(0, parseNum(whPriceInput.value));
    if (!name || boxes <= 0 || perBox <= 0) return null;

    var typedI = whBarcodeItemInput ? cleanBarcode(whBarcodeItemInput.value) : "";
    var typedB = whBarcodeBoxInput ? cleanBarcode(whBarcodeBoxInput.value) : "";
    var allI = typedI ? appendUniqueBarcode(formBarcodeItems, typedI) : formBarcodeItems.slice();
    var allB = typedB ? appendUniqueBarcode(formBarcodeBoxes, typedB) : formBarcodeBoxes.slice();
    if (validateProductBarcodes(allI, allB, name)) return null;

    var dateIso = whDateInput.getAttribute("data-iso") || toIsoDate(new Date());
    var supplierName = whSupplierSelect.value || (suppliers[0] || "Не указан");
    var prod = findProductByName(name);
    if (!prod) {
      products.push(normalizeProduct({
        name: name,
        perBox: perBox,
        perBoxDate: dateIso,
        perBoxHistory: [{ value: perBox, date: dateIso }],
        price: price,
        priceDate: dateIso,
        priceHistory: [{ value: price, date: dateIso }],
        barcodeItems: allI,
        barcodeBoxes: allB,
        supplier: supplierName
      }));
      saveProducts();
    } else {
      prod.perBoxHistory = recordHistoryValue(prod.perBoxHistory, perBox, dateIso);
      prod.priceHistory = recordHistoryValue(prod.priceHistory, price, dateIso);
      if (prod.perBoxHistory.length) {
        prod.perBox = prod.perBoxHistory[0].value;
        prod.perBoxDate = prod.perBoxHistory[0].date;
      }
      if (prod.priceHistory.length) {
        prod.price = prod.priceHistory[0].value;
        prod.priceDate = prod.priceHistory[0].date;
      }
      prod.barcodeItems = mergeBarcodeLists(getProductItemBarcodes(prod), allI);
      prod.barcodeBoxes = mergeBarcodeLists(getProductBoxBarcodes(prod), allB);
      prod.barcodeItem = prod.barcodeItems[0] || "";
      prod.barcodeBox = prod.barcodeBoxes[0] || "";
      if (supplierName) prod.supplier = supplierName;
      saveProducts();
    }

    var total = Math.round(boxes * perBox * price);
    var streamPayload = {
      id: "wh_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      type: "in",
      date: dateIso,
      supplier: supplierName,
      name: name,
      boxes: boxes,
      perBox: perBox,
      price: price,
      total: total,
      expense: 0,
      comment: String(whCommentInput.value || "").trim(),
      createdAt: Date.now()
    };
    entries.push(streamPayload);
    saveEntries();
    syncWhEntryToCloud(streamPayload);
    syncWarehouseToGoogleSheets();
    populateDropdowns();
    renderWarehouseTable();
    return { name: name, boxes: boxes };
  }

  function handleScannedBarcode(rawCode, targetMode) {
    var code = cleanBarcode(rawCode);
    if (!code) return { keepOpen: false };

    if (targetMode === "item") {
      if (!addFormBarcode("item", code)) {
        playScanBeep("error");
        return { keepOpen: false };
      }
      playScanBeep("ok");
      showScanStatus("found", "✓ Добавлен ШК товара: " + escapeHtml(code));
      return { keepOpen: false };
    }
    if (targetMode === "box") {
      if (!addFormBarcode("box", code)) {
        playScanBeep("error");
        return { keepOpen: false };
      }
      playScanBeep("ok");
      showScanStatus("found", "✓ Добавлен ШК коробки: " + escapeHtml(code));
      return { keepOpen: false };
    }

    // Режим поиска товара в форме прихода
    if (currentMode !== "in" && !editingEntryId) {
      setFormMode("in");
    }

    var match = findProductByBarcode(code);
    if (match && match.product) {
      playScanBeep("ok");
      var prod = match.product;
      var byText = match.matchedBy === "box" ? "по штрихкоду коробки" : "по штрихкоду товара";
      var currentName = String(whNameInput.value || "").trim().toLowerCase();

      if (streamScanEnabled && !editingEntryId) {
        if (currentName && currentName === prod.name.toLowerCase()) {
          // Тот же товар — прибавляем +1 коробку
          var nextBoxes = Math.max(1, parseNum(whBoxesInput.value)) + 1;
          whBoxesInput.value = String(nextBoxes);
          whBoxesSelect.value = nextBoxes >= 1 && nextBoxes <= 30 ? String(nextBoxes) : "custom";
          updateLiveSum();
          var msgSame = "✓ Поток: " + prod.name + " → " + nextBoxes + " кор. (" + whLivePiecesText.textContent + " · " + whLiveSumText.textContent + ")";
          showScanStatus("found", escapeHtml(msgSame));
          return { keepOpen: true, modalStatus: msgSame };
        }

        // Другой товар в режиме потока: если в форме уже был заполненный товар — автоматически сохраняем его
        var savedPrev = commitCurrentIncomingFromForm();
        whCommentInput.value = "";
        whBoxesInput.value = "1";
        whBoxesSelect.value = "1";
        pickProductFromCatalog(prod.name);
        checkInlineBarcodeDupes();
        var msgNext = savedPrev
          ? "✓ Сохранено «" + savedPrev.name + "» (" + savedPrev.boxes + " кор.) · Открыт «" + prod.name + "» (1 кор.)"
          : "✓ Поток: " + prod.name + " → 1 кор. (" + byText + ")";
        showScanStatus("found", escapeHtml(msgNext));
        return { keepOpen: true, modalStatus: msgNext };
      }

      pickProductFromCatalog(prod.name);
      checkInlineBarcodeDupes();
      showScanStatus("found", "✓ Найдено " + byText + ": " + escapeHtml(prod.name));
      return { keepOpen: false };
    }

    // Новый штрихкод — подставляем в поле ШК товара и предлагаем перекинуть в ШК коробки в 1 клик
    playScanBeep("new");
    whNameInput.value = "";
    whPerBoxInput.value = "";
    whPerBoxUserEdited = false;
    whPriceInput.value = "";
    if (whBarcodeItemInput) whBarcodeItemInput.value = code;
    if (whBarcodeBoxInput) whBarcodeBoxInput.value = "";
    checkInlineBarcodeDupes();
    updateLiveSum();
    showScanStatus(
      "new",
      "Новый ШК " + escapeHtml(code) + " — введите название " +
      '<button type="button" class="wh-swap-bc-btn" data-wh-move-to-box="1">→ Это коробка</button>'
    );
    whNameInput.focus();
    // Фоновый поиск названия: Open Food Facts -> Gemini Edge Function (не блокирует ручной ввод)
    startBarcodeBackgroundLookup(code);
    return { keepOpen: false };
  }

  if (whScanStatusBadge) {
    whScanStatusBadge.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest("[data-wh-move-to-box]");
      if (!btn) return;
      if (whBarcodeItemInput && whBarcodeBoxInput && whBarcodeItemInput.value) {
        whBarcodeBoxInput.value = whBarcodeItemInput.value;
        whBarcodeItemInput.value = "";
        checkInlineBarcodeDupes();
        showScanStatus("new", "ШК перенесён в «ШК коробки» (" + escapeHtml(whBarcodeBoxInput.value) + ") — введите название");
        whNameInput.focus();
      }
    });
  }

  function stopScannerCamera() {
    if (activeHtml5Qr) {
      var inst = activeHtml5Qr;
      activeHtml5Qr = null;
      try {
        inst.stop().then(function () {
          try { inst.clear(); } catch (err) {}
        }).catch(function () {
          try { inst.clear(); } catch (err) {}
        });
      } catch (e) {
        try { inst.clear(); } catch (err) {}
      }
    }
  }

  function closeScannerModal() {
    stopScannerCamera();
    activeScannerCallback = null;
    activeScannerAllowStream = false;
    if (whScannerModal) whScannerModal.classList.add("hidden");
  }

  function openScannerModal(title, onResult, allowStream) {
    if (!whScannerModal) return;
    unlockScanAudio();
    stopScannerCamera();
    activeScannerCallback = onResult;
    activeScannerAllowStream = !!allowStream;
    lastCameraScanTs = 0;
    if (whScannerStreamWrap) {
      whScannerStreamWrap.classList.toggle("hidden", !activeScannerAllowStream);
    }
    if (whScannerStreamToggle) whScannerStreamToggle.checked = streamScanEnabled;
    if (whScannerTitle) whScannerTitle.textContent = title || "Сканер штрихкодов";
    if (whScannerManualInput) whScannerManualInput.value = "";
    if (whScannerFileInput) whScannerFileInput.value = "";
    if (whScannerStatus) whScannerStatus.textContent = "Запускаю камеру... Наведите на штрихкод товара или коробки.";
    whScannerModal.classList.remove("hidden");

    if (typeof window.Html5Qrcode !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        activeHtml5Qr = new window.Html5Qrcode("whScannerReader");
        var cfg = {
          fps: 10,
          qrbox: { width: 260, height: 130 },
          aspectRatio: 1.5
        };
        activeHtml5Qr.start(
          { facingMode: "environment" },
          cfg,
          function (decodedText) {
            var nowTs = Date.now();
            if (activeScannerAllowStream && streamScanEnabled) {
              if (nowTs - lastCameraScanTs < 1300) return;
              lastCameraScanTs = nowTs;
              var res = activeScannerCallback ? activeScannerCallback(decodedText) : null;
              if (res && res.keepOpen) {
                if (whScannerStatus && res.modalStatus) {
                  whScannerStatus.textContent = res.modalStatus;
                }
              } else {
                closeScannerModal();
              }
              return;
            }
            var cb = activeScannerCallback;
            closeScannerModal();
            if (cb) cb(decodedText);
          },
          function () {}
        ).then(function () {
          if (whScannerStatus) {
            whScannerStatus.textContent = "Камера активна — наведите на штрихкод коробки или товара.";
          }
        }).catch(function () {
          stopScannerCamera();
          if (whScannerStatus) {
            whScannerStatus.textContent = "Камера недоступна или нет разрешения — отсканируйте USB-сканером, введите код ниже или выберите «📷 С фото».";
          }
          if (whScannerManualInput) whScannerManualInput.focus();
        });
      } catch (err) {
        stopScannerCamera();
        if (whScannerStatus) {
          whScannerStatus.textContent = "Камера недоступна — введите штрихкод ниже или выберите «📷 С фото».";
        }
        if (whScannerManualInput) whScannerManualInput.focus();
      }
    } else {
      if (whScannerStatus) {
        whScannerStatus.textContent = "Камера недоступна в этом браузере — отсканируйте USB-сканером или введите код ниже.";
      }
      if (whScannerManualInput) whScannerManualInput.focus();
    }
  }

  function applyManualScannerCode() {
    if (!whScannerManualInput) return;
    var val = cleanBarcode(whScannerManualInput.value);
    if (!val) {
      whScannerManualInput.focus();
      return;
    }
    if (activeScannerAllowStream && streamScanEnabled) {
      var res = activeScannerCallback ? activeScannerCallback(val) : null;
      whScannerManualInput.value = "";
      if (res && res.keepOpen) {
        if (whScannerStatus && res.modalStatus) {
          whScannerStatus.textContent = res.modalStatus;
        }
        whScannerManualInput.focus();
      } else {
        closeScannerModal();
      }
      return;
    }
    var cb = activeScannerCallback;
    closeScannerModal();
    if (cb) cb(val);
  }

  if (whScannerCloseBtn) whScannerCloseBtn.addEventListener("click", closeScannerModal);
  if (whScannerCancelBtn) whScannerCancelBtn.addEventListener("click", closeScannerModal);
  if (whScannerModal) {
    whScannerModal.addEventListener("click", function (e) {
      if (e.target === whScannerModal) closeScannerModal();
    });
  }
  if (whScannerManualApplyBtn) whScannerManualApplyBtn.addEventListener("click", applyManualScannerCode);
  if (whScannerManualInput) {
    whScannerManualInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        applyManualScannerCode();
      }
    });
  }

  if (whScannerFileInput) {
    whScannerFileInput.addEventListener("change", function () {
      var file = whScannerFileInput.files && whScannerFileInput.files[0];
      if (!file) return;
      if (typeof window.Html5Qrcode === "undefined") {
        if (whScannerStatus) whScannerStatus.textContent = "Модуль распознавания фото не загружен (проверьте интернет).";
        return;
      }
      stopScannerCamera();
      if (whScannerStatus) whScannerStatus.textContent = "Распознаю штрихкод с фото...";
      var fileQr = new window.Html5Qrcode("whScannerReader");
      fileQr.scanFile(file, true).then(function (decodedText) {
        try { fileQr.clear(); } catch (err) {}
        var cb = activeScannerCallback;
        closeScannerModal();
        if (cb) cb(decodedText);
      }).catch(function () {
        try { fileQr.clear(); } catch (err) {}
        if (whScannerStatus) {
          whScannerStatus.textContent = "Не удалось распознать штрихкод на фото. Попробуйте чётче или введите код вручную.";
        }
      });
    });
  }

  // Кнопки запуска сканера в форме и модалке базы товаров
  if (whOpenScannerBtn) {
    whOpenScannerBtn.addEventListener("click", function () {
      openScannerModal("Сканер штрихкода (поиск товара)", function (code) {
        return handleScannedBarcode(code, "lookup");
      }, true);
    });
  }
  if (whScanItemBtn) {
    whScanItemBtn.addEventListener("click", function () {
      openScannerModal("Сканировать штрихкод товара", function (code) {
        return handleScannedBarcode(code, "item");
      }, false);
    });
  }
  if (whScanBoxBtn) {
    whScanBoxBtn.addEventListener("click", function () {
      openScannerModal("Сканировать штрихкод коробки", function (code) {
        return handleScannedBarcode(code, "box");
      }, false);
    });
  }
  if (whProdAddScanItemBtn) {
    whProdAddScanItemBtn.addEventListener("click", function () {
      openScannerModal("Сканировать штрихкод товара", function (code) {
        if (whProdAddBarcodeItemInput) whProdAddBarcodeItemInput.value = cleanBarcode(code);
      });
    });
  }
  if (whProdAddScanBoxBtn) {
    whProdAddScanBoxBtn.addEventListener("click", function () {
      openScannerModal("Сканировать штрихкод коробки", function (code) {
        if (whProdAddBarcodeBoxInput) whProdAddBarcodeBoxInput.value = cleanBarcode(code);
      });
    });
  }

  // Глобальный перехват USB / Bluetooth HID-сканера штрихкодов (когда открыта вкладка «Склад»)
  var hidBuffer = "";
  var hidLastTs = 0;
  document.addEventListener("keydown", function (e) {
    var whTab = document.getElementById("tab-warehouse");
    if (!whTab || !whTab.classList.contains("active")) return;
    if (whScannerModal && !whScannerModal.classList.contains("hidden")) return;
    if (whProductsModal && !whProductsModal.classList.contains("hidden")) return;
    if (whSuppliersModal && !whSuppliersModal.classList.contains("hidden")) return;

    var tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    var now = Date.now();
    if (now - hidLastTs > 120) {
      hidBuffer = "";
    }
    hidLastTs = now;

    if (e.key === "Enter") {
      if (hidBuffer.length >= 6) {
        e.preventDefault();
        var scanned = hidBuffer;
        hidBuffer = "";
        handleScannedBarcode(scanned, "lookup");
      } else {
        hidBuffer = "";
      }
      return;
    }

    if (e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      hidBuffer += e.key;
    }
  });

  // ==================== ФОНОВЫЙ ПОИСК НАЗВАНИЯ (OPEN FOOD FACTS + GEMINI) ====================
  var activeLookupReqId = 0;
  var draftLookupTimer = null;

  function loadLookupCache() {
    try {
      var raw = localStorage.getItem(STORAGE_WH_LOOKUP_CACHE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveLookupCache(cacheObj) {
    try {
      var keys = Object.keys(cacheObj || {});
      if (keys.length > 40) {
        keys.slice(0, keys.length - 40).forEach(function (k) { delete cacheObj[k]; });
      }
      safeStorageSet(STORAGE_WH_LOOKUP_CACHE_KEY, JSON.stringify(cacheObj));
    } catch (e) {}
  }

  function sanitizeAiTitle(str) {
    return String(str || "")
      .replace(/[\r\n\t]+/g, " ")
      .replace(/\b\d{8,14}\b/g, "") // Никогда не подставляем цифры штрихкода из ИИ
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  function clearAiSuggestions() {
    activeLookupReqId++;
    if (draftLookupTimer) {
      clearTimeout(draftLookupTimer);
      draftLookupTimer = null;
    }
    if (whAiSuggestBar) whAiSuggestBar.classList.add("hidden");
    if (whAiDupWarn) {
      whAiDupWarn.classList.add("hidden");
      whAiDupWarn.innerHTML = "";
    }
    if (whAiSuggestChips) whAiSuggestChips.innerHTML = "";
    if (whAiLookupBtn) whAiLookupBtn.classList.add("hidden");
  }

  function showAiLoading(titleText) {
    if (!whAiSuggestBar || !whAiSuggestChips) return;
    if (whAiSuggestTitle) whAiSuggestTitle.textContent = titleText || "Ищу варианты названия...";
    if (whAiDupWarn) {
      whAiDupWarn.classList.add("hidden");
      whAiDupWarn.innerHTML = "";
    }
    whAiSuggestChips.innerHTML = '<span class="wh-ai-loading">Можно вводить вручную — варианты появятся здесь...</span>';
    whAiSuggestBar.classList.remove("hidden");
  }

  function renderAiDuplicateWarning(suggestions) {
    if (!whAiDupWarn) return;
    var foundMap = {};
    var matchedProds = [];
    for (var i = 0; i < (suggestions || []).length; i++) {
      var similar = findSimilarProductsInCatalog(suggestions[i]);
      for (var j = 0; j < similar.length; j++) {
        var p = similar[j];
        var key = String(p.name || "").trim().toLowerCase();
        if (key && !foundMap[key]) {
          foundMap[key] = true;
          matchedProds.push(p);
          if (matchedProds.length >= 5) break;
        }
      }
      if (matchedProds.length >= 5) break;
    }

    if (!matchedProds.length) {
      whAiDupWarn.classList.add("hidden");
      whAiDupWarn.innerHTML = "";
      return;
    }

    var html =
      '<div class="wh-ai-dup-title">⚠️ Похожий товар уже есть в базе — выберите его, чтобы не создавать дубль:</div>' +
      '<div class="wh-ai-dup-list">';

    for (var k = 0; k < matchedProds.length; k++) {
      var prod = matchedProds[k];
      var stock = getProductStockInfo(prod.name);
      var metaParts = [];
      if (prod.perBox > 0) metaParts.push(prod.perBox + " шт/кор");
      metaParts.push(prod.price > 0 ? formatMoney(prod.price) : "без цены");
      if (stock.pieces > 0) {
        metaParts.push("в базе: " + formatPlain(stock.boxes) + " кор. (" + formatPlain(stock.pieces) + " шт)");
      }
      html +=
        '<button type="button" class="wh-ai-dup-btn" data-wh-dup-pick="' + escapeHtml(prod.name) + '">' +
          '<span class="wh-ai-dup-name">' + escapeHtml(prod.name) + "</span>" +
          '<span class="wh-ai-dup-meta">' + escapeHtml(metaParts.join(" · ")) + "</span>" +
        "</button>";
    }
    html += "</div>";
    whAiDupWarn.innerHTML = html;
    whAiDupWarn.classList.remove("hidden");
  }

  function renderAiChips(items, sourceTag, titleText) {
    if (!whAiSuggestBar || !whAiSuggestChips) return;
    var clean = [];
    var seen = {};
    for (var i = 0; i < (items || []).length; i++) {
      var s = sanitizeAiTitle(items[i]);
      var k = s.toLowerCase();
      if (s.length >= 3 && !seen[k]) {
        seen[k] = true;
        clean.push(s);
        if (clean.length >= 3) break;
      }
    }
    if (!clean.length) {
      whAiSuggestBar.classList.add("hidden");
      if (whAiDupWarn) {
        whAiDupWarn.classList.add("hidden");
        whAiDupWarn.innerHTML = "";
      }
      whAiSuggestChips.innerHTML = "";
      return;
    }
    if (whAiSuggestTitle) whAiSuggestTitle.textContent = titleText || "Нажмите, чтобы подставить название:";
    renderAiDuplicateWarning(clean);
    var isOff = sourceTag === "OFF";
    var html = "";
    for (var j = 0; j < clean.length; j++) {
      html +=
        '<button type="button" class="wh-ai-chip' + (isOff ? " is-off" : "") + '" data-ai-pick="' + escapeHtml(clean[j]) + '">' +
          "<span>" + escapeHtml(clean[j]) + "</span>" +
          '<span class="wh-ai-chip-src">' + escapeHtml(sourceTag || "AI") + "</span>" +
        "</button>";
    }
    whAiSuggestChips.innerHTML = html;
    whAiSuggestBar.classList.remove("hidden");
  }

  if (whAiDupWarn) {
    whAiDupWarn.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest("[data-wh-dup-pick]");
      if (!btn) return;
      var prodName = btn.getAttribute("data-wh-dup-pick") || "";
      if (!prodName) return;
      pickProductFromCatalog(prodName, { preserveNewPhoto: true });
    });
  }

  if (whAiSuggestCloseBtn) {
    whAiSuggestCloseBtn.addEventListener("click", function () {
      activeLookupReqId++;
      if (whAiSuggestBar) whAiSuggestBar.classList.add("hidden");
    });
  }

  if (whAiSuggestChips) {
    whAiSuggestChips.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest("[data-ai-pick]");
      if (!btn) return;
      var chosen = btn.getAttribute("data-ai-pick") || "";
      if (!chosen) return;
      whNameInput.value = chosen;
      if (whAiSuggestBar) whAiSuggestBar.classList.add("hidden");
      if (whAiLookupBtn) whAiLookupBtn.classList.add("hidden");
      updateLiveSum();
      if (!whPerBoxInput.value) {
        whPerBoxInput.focus();
      } else {
        whBoxesInput.focus();
      }
    });
  }

  function fetchOpenFoodFacts(barcode) {
    var url =
      "https://world.openfoodfacts.org/api/v2/product/" +
      encodeURIComponent(barcode) +
      ".json?fields=product_name,product_name_ru,brands,quantity";

    var timeoutPromise = new Promise(function (resolve) {
      setTimeout(function () { resolve([]); }, 3500);
    });

    var fetchPromise = fetch(url)
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .then(function (data) {
        if (!data || data.status !== 1 || !data.product) return [];
        var p = data.product;
        var baseName = String(p.product_name_ru || p.product_name || "").trim();
        var brand = String(p.brands || "").split(",")[0].trim();
        var qty = String(p.quantity || "").trim();
        if (!baseName && !brand) return [];

        var parts = [];
        if (brand && baseName.toLowerCase().indexOf(brand.toLowerCase()) === -1) {
          parts.push(brand);
        }
        if (baseName) parts.push(baseName);
        if (qty && parts.join(" ").toLowerCase().indexOf(qty.toLowerCase()) === -1) {
          parts.push(qty);
        }
        var full = sanitizeAiTitle(parts.join(" "));
        return full.length >= 3 ? [full] : [];
      })
      .catch(function () {
        return [];
      });

    return Promise.race([fetchPromise, timeoutPromise]);
  }

  function fetchGeminiProductLookup(payload) {
    var emptyRes = { suggestions: [], perBox: null, error: null, status: 0 };
    var cfg = loadCloudConfig();
    if (!cfg.url || !cfg.key) return Promise.resolve(emptyRes);
    var getToken =
      window.KASSA_AUTH && window.KASSA_AUTH.ensureValidToken
        ? window.KASSA_AUTH.ensureValidToken()
        : Promise.resolve(cfg.key);

    return getToken
      .then(function (authToken) {
        var fnUrl = cfg.url.replace(/\/+$/, "") + "/functions/v1/lookup-product";
        return fetch(fnUrl, {
          method: "POST",
          headers: {
            apikey: cfg.key,
            Authorization: "Bearer " + authToken,
            "Content-Type": "application/json"
          },
          body: JSON.stringify(payload || {})
        });
      })
      .then(function (res) {
        if (!res) return { suggestions: [], perBox: null, error: "Нет ответа от сервера", status: 0 };
        var httpStatus = res.status || 0;
        return res.json()
          .catch(function () { return {}; })
          .then(function (data) {
            if (!res.ok) {
              var errMsg = (data && data.error) ? String(data.error) : ("HTTP " + httpStatus);
              return { suggestions: [], perBox: null, error: errMsg, status: httpStatus };
            }
            var list = data && Array.isArray(data.suggestions) ? data.suggestions : [];
            var pb = null;
            if (data && data.perBox !== undefined && data.perBox !== null && data.perBox !== "") {
              var n = parseInt(data.perBox, 10);
              if (isFinite(n) && n > 0 && n <= 10000) pb = n;
            }
            return {
              suggestions: list,
              perBox: pb,
              error: data && data.error ? String(data.error) : null,
              status: httpStatus
            };
          });
      })
      .catch(function (err) {
        return {
          suggestions: [],
          perBox: null,
          error: (err && err.message) ? err.message : "Ошибка сети",
          status: 0
        };
      });
  }

  function startBarcodeBackgroundLookup(barcode) {
    var bc = cleanBarcode(barcode);
    if (!bc || bc.length < 6) return;

    var cache = loadLookupCache();
    var cacheKey = "bc:" + bc;
    if (cache[cacheKey] && Array.isArray(cache[cacheKey].items) && cache[cacheKey].items.length) {
      renderAiChips(cache[cacheKey].items, cache[cacheKey].src || "AI", "Найдено по штрихкоду (нажмите для подстановки):");
      return;
    }

    var myReqId = ++activeLookupReqId;
    showAiLoading("🔍 Ищу товар по штрихкоду (Open Food Facts)...");

    fetchOpenFoodFacts(bc).then(function (offItems) {
      if (myReqId !== activeLookupReqId) return;
      if (offItems && offItems.length) {
        cache[cacheKey] = { items: offItems, src: "OFF" };
        saveLookupCache(cache);
        renderAiChips(offItems, "OFF", "Найдено по штрихкоду (нажмите для подстановки):");
        return;
      }

      // Open Food Facts не нашёл — фоновый запрос в Gemini Edge Function
      showAiLoading("✨ Ищу точное название через Gemini + Google...");
      fetchGeminiProductLookup({ barcode: bc }).then(function (aiRes) {
        if (myReqId !== activeLookupReqId) return;
        var aiItems = aiRes && Array.isArray(aiRes.suggestions) ? aiRes.suggestions : [];
        if (aiItems.length) {
          cache[cacheKey] = { items: aiItems, src: "AI" };
          saveLookupCache(cache);
          renderAiChips(aiItems, "AI", "Варианты по штрихкоду (нажмите для подстановки):");
        } else if (aiRes && aiRes.error) {
          showAiLoading("⚠️ ИИ временно перегружен, повторите через пару секунд");
        } else {
          if (whAiSuggestBar) whAiSuggestBar.classList.add("hidden");
        }
      });
    });
  }

  function startQueryBackgroundLookup(queryText) {
    var q = String(queryText || "").trim();
    if (q.length < 4 || findProductByName(q)) return;

    var cache = loadLookupCache();
    var cacheKey = "q:" + q.toLowerCase();
    if (cache[cacheKey] && Array.isArray(cache[cacheKey].items) && cache[cacheKey].items.length) {
      renderAiChips(cache[cacheKey].items, "AI", "Варианты названия (нажмите для подстановки):");
      return;
    }

    var myReqId = ++activeLookupReqId;
    showAiLoading("✨ Подбираю точные варианты названия (Gemini)...");

    fetchGeminiProductLookup({ query: q }).then(function (aiRes) {
      if (myReqId !== activeLookupReqId) return;
      var aiItems = aiRes && Array.isArray(aiRes.suggestions) ? aiRes.suggestions : [];
      if (aiItems.length) {
        cache[cacheKey] = { items: aiItems, src: "AI" };
        saveLookupCache(cache);
        renderAiChips(aiItems, "AI", "Варианты названия (нажмите для подстановки):");
      } else if (aiRes && aiRes.error) {
        showAiLoading("⚠️ ИИ временно перегружен, повторите через пару секунд");
      } else {
        if (whAiSuggestBar) whAiSuggestBar.classList.add("hidden");
      }
    });
  }

  function scheduleDraftAiLookup() {
    if (draftLookupTimer) {
      clearTimeout(draftLookupTimer);
      draftLookupTimer = null;
    }
    var txt = String(whNameInput.value || "").trim();
    var isNew = txt.length >= 4 && !findProductByName(txt);
    if (whAiLookupBtn) {
      whAiLookupBtn.classList.toggle("hidden", !isNew);
    }
    if (!isNew) {
      if (whAiSuggestBar && !cleanBarcode(whBarcodeItemInput ? whBarcodeItemInput.value : "") && !cleanBarcode(whBarcodeBoxInput ? whBarcodeBoxInput.value : "")) {
        whAiSuggestBar.classList.add("hidden");
      }
      return;
    }

    // Автоматически запускаем фоновый подбор, если в черновике есть цифра веса (от 6 симв.)
    // ИЛИ 2+ слова (от 7 симв., напр. «Киндер дед мороз»), и при этом в своей базе ещё нет похожего товара
    var words = txt.split(/\s+/).filter(function (w) { return w.length >= 2; });
    var shouldAutoLookup = (txt.length >= 6 && /\d/.test(txt)) || (txt.length >= 7 && words.length >= 2);
    if (shouldAutoLookup) {
      var hasLocalSimilar = false;
      for (var si = 0; si < products.length; si++) {
        if (matchesSmartSearch(products[si].name, txt)) {
          hasLocalSimilar = true;
          break;
        }
      }
      if (hasLocalSimilar) return;

      draftLookupTimer = setTimeout(function () {
        var latest = String(whNameInput.value || "").trim();
        if (latest === txt && !findProductByName(latest)) {
          startQueryBackgroundLookup(latest);
        }
      }, 950);
    }
  }

  if (whAiLookupBtn) {
    whAiLookupBtn.addEventListener("click", function () {
      var txt = String(whNameInput.value || "").trim();
      if (txt.length >= 4) {
        startQueryBackgroundLookup(txt);
      }
    });
  }

  // ==================== ФОТО ТОВАРА (СЖАТИЕ CANVAS + SUPABASE STORAGE + GEMINI VISION) ====================
  function openPhotoLightbox(url, caption) {
    if (!whPhotoLightbox || !whPhotoLightboxImg || !url) return;
    whPhotoLightboxImg.src = url;
    if (whPhotoLightboxCaption) whPhotoLightboxCaption.textContent = caption || "";
    whPhotoLightbox.classList.remove("hidden");
  }

  function closePhotoLightbox() {
    if (!whPhotoLightbox) return;
    whPhotoLightbox.classList.add("hidden");
    if (whPhotoLightboxImg) whPhotoLightboxImg.src = "";
  }

  if (whPhotoLightboxClose) whPhotoLightboxClose.addEventListener("click", closePhotoLightbox);
  if (whPhotoLightbox) {
    whPhotoLightbox.addEventListener("click", function (e) {
      if (e.target === whPhotoLightbox) closePhotoLightbox();
    });
  }

  function setFormPhotoUI(url, base64, statusMsg) {
    currentPhotoUrl = url || "";
    currentPhotoBase64 = base64 || "";
    if (!currentPhotoUrl && !currentPhotoBase64) {
      lastPhotoBlob = null;
      activePhotoUploadPromise = null;
    }
    photoCleared = false;

    var previewSrc = base64 ? "data:image/jpeg;base64," + base64 : currentPhotoUrl;
    if (previewSrc) {
      if (whPhotoPreviewImg) {
        whPhotoPreviewImg.src = previewSrc;
        whPhotoPreviewImg.classList.remove("hidden");
      }
      if (whPhotoPlaceholder) whPhotoPlaceholder.classList.add("hidden");
      if (whPhotoRemoveBtn) whPhotoRemoveBtn.classList.remove("hidden");
      if (whPhotoIdentifyBtn) whPhotoIdentifyBtn.classList.remove("hidden");
    } else {
      if (whPhotoPreviewImg) {
        whPhotoPreviewImg.src = "";
        whPhotoPreviewImg.classList.add("hidden");
      }
      if (whPhotoPlaceholder) whPhotoPlaceholder.classList.remove("hidden");
      if (whPhotoRemoveBtn) whPhotoRemoveBtn.classList.add("hidden");
      if (whPhotoIdentifyBtn) whPhotoIdentifyBtn.classList.add("hidden");
    }

    if (whPhotoStatusText) {
      whPhotoStatusText.textContent =
        statusMsg || "Фото товара необязательно (сжимается автоматически до ~800px)";
    }
  }

  function dataUrlToBlob(dataUrl) {
    var parts = dataUrl.split(",");
    var mimeMatch = parts[0].match(/:(.*?);/);
    var mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
    var bstr = atob(parts[1]);
    var n = bstr.length;
    var u8 = new Uint8Array(n);
    while (n--) {
      u8[n] = bstr.charCodeAt(n);
    }
    return new Blob([u8], { type: mime });
  }

  function drawSourceToJpeg(source, origW, origH, maxSide, quality) {
    var w = origW;
    var h = origH;
    var limit = maxSide || 800;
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
    canvas.width = Math.max(1, w);
    canvas.height = Math.max(1, h);
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    var q = typeof quality === "number" ? quality : 0.75;
    var dataUrl = canvas.toDataURL("image/jpeg", q);
    var blob = dataUrlToBlob(dataUrl);
    var base64 = dataUrl.split(",")[1] || "";
    return {
      blob: blob,
      dataUrl: dataUrl,
      base64: base64,
      sizeKb: Math.max(1, Math.round(blob.size / 1024)),
      width: canvas.width,
      height: canvas.height
    };
  }

  function compressImageViaObjectUrl(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      var URLApi = window.URL || window.webkitURL;
      if (URLApi && URLApi.createObjectURL) {
        var objUrl = URLApi.createObjectURL(file);
        var img = new Image();
        img.onerror = function () {
          try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
          reject(new Error("objecturl-img-error"));
        };
        img.onload = function () {
          try {
            var res = drawSourceToJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height, maxSide, quality);
            try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
            resolve(res);
          } catch (err) {
            try { URLApi.revokeObjectURL(objUrl); } catch (e) {}
            reject(err);
          }
        };
        img.src = objUrl;
        return;
      }

      // Fallback через FileReader для старых браузеров
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("filereader-error")); };
      reader.onload = function (ev) {
        var img2 = new Image();
        img2.onerror = function () { reject(new Error("dataurl-img-error")); };
        img2.onload = function () {
          try {
            resolve(drawSourceToJpeg(img2, img2.naturalWidth || img2.width, img2.naturalHeight || img2.height, maxSide, quality));
          } catch (err) {
            reject(err);
          }
        };
        img2.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function compressImageFile(file, maxSide, quality) {
    // На смартфонах с камерой 50–200 МП уменьшаем изображение на этапе декодирования,
    // чтобы не перегружать RAM (с fallback на обычный createImageBitmap и ObjectURL для iOS Safari)
    if (typeof window.createImageBitmap === "function") {
      var decodePromise;
      try {
        decodePromise = window.createImageBitmap(file, {
          resizeWidth: 1000,
          resizeQuality: "medium"
        });
      } catch (syncErr) {
        decodePromise = Promise.reject(syncErr);
      }

      return decodePromise
        .catch(function () {
          return window.createImageBitmap(file);
        })
        .then(function (bitmap) {
          try {
            var res = drawSourceToJpeg(bitmap, bitmap.width, bitmap.height, maxSide, quality);
            if (bitmap.close) bitmap.close();
            return res;
          } catch (err) {
            if (bitmap.close) bitmap.close();
            throw err;
          }
        })
        .catch(function () {
          return compressImageViaObjectUrl(file, maxSide, quality);
        });
    }
    return compressImageViaObjectUrl(file, maxSide, quality);
  }

  function uploadProductPhotoToSupabase(blob) {
    var cfg = loadCloudConfig();
    if (!cfg.url || !cfg.key) return Promise.reject(new Error("no-cloud-config"));
    var getToken =
      window.KASSA_AUTH && window.KASSA_AUTH.ensureValidToken
        ? window.KASSA_AUTH.ensureValidToken()
        : Promise.resolve(cfg.key);

    var fileName = "wh_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7) + ".jpg";
    var base = cfg.url.replace(/\/+$/, "");

    return getToken.then(function (authToken) {
      var uploadUrl = base + "/storage/v1/object/product-photos/" + encodeURIComponent(fileName);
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
          return res.text().then(function (txt) {
            throw new Error("HTTP " + res.status + ": " + txt);
          });
        }
        return base + "/storage/v1/object/public/product-photos/" + encodeURIComponent(fileName);
      });
    });
  }

  function handleFormPhotoFile(file) {
    if (!file) return;
    photoUploading = true;
    photoCleared = false;
    lastPhotoBlob = null;
    if (whPhotoStatusText) whPhotoStatusText.textContent = "Сжимаю фото...";

    activePhotoUploadPromise = compressImageFile(file, 800, 0.75)
      .then(function (comp) {
        lastPhotoBlob = comp.blob;
        setFormPhotoUI(currentPhotoUrl, comp.base64, "Сжато до " + comp.sizeKb + " КБ (" + comp.width + "×" + comp.height + ") · Загружаю в облако...");
        return uploadProductPhotoToSupabase(comp.blob).then(function (publicUrl) {
          photoUploading = false;
          activePhotoUploadPromise = null;
          currentPhotoUrl = publicUrl;
          photoCleared = false;
          if (whPhotoStatusText) {
            whPhotoStatusText.textContent = "Сжато до " + comp.sizeKb + " КБ · Загружено в облако ✓";
          }
          // Если в форме уже выбран существующий товар — сразу обновляем его photoUrl в базе
          var existingP = findProductByName(whNameInput.value);
          if (existingP) {
            existingP.photoUrl = publicUrl;
            saveProducts();
            renderWarehouseTable();
          }
        });
      })
      .catch(function (err) {
        photoUploading = false;
        activePhotoUploadPromise = null;
        var msg = err && err.message ? err.message : "неизвестная ошибка";
        if (whPhotoStatusText) {
          whPhotoStatusText.textContent = "Ошибка загрузки фото (" + msg + "). При сохранении будет повторная попытка.";
        }
        throw err;
      });
    // Предотвращаем unhandled rejection при фоновой загрузке
    activePhotoUploadPromise.catch(function () {});
  }

  if (whPhotoCameraInput) {
    whPhotoCameraInput.addEventListener("click", function () {
      whPhotoCameraInput.value = "";
    });
    whPhotoCameraInput.addEventListener("change", function () {
      var f = whPhotoCameraInput.files && whPhotoCameraInput.files[0];
      if (f) handleFormPhotoFile(f);
    });
  }

  if (whPhotoGalleryInput) {
    whPhotoGalleryInput.addEventListener("click", function () {
      whPhotoGalleryInput.value = "";
    });
    whPhotoGalleryInput.addEventListener("change", function () {
      var f = whPhotoGalleryInput.files && whPhotoGalleryInput.files[0];
      if (f) handleFormPhotoFile(f);
    });
  }

  if (whPhotoRemoveBtn) {
    whPhotoRemoveBtn.addEventListener("click", function () {
      setFormPhotoUI("", "", "Фото удалено");
      photoCleared = true;
      var existingP = findProductByName(whNameInput.value);
      if (existingP && existingP.photoUrl) {
        existingP.photoUrl = "";
        saveProducts();
        renderWarehouseTable();
      }
    });
  }

  if (whPhotoThumbBox) {
    whPhotoThumbBox.addEventListener("click", function () {
      var src = currentPhotoBase64 ? "data:image/jpeg;base64," + currentPhotoBase64 : currentPhotoUrl;
      if (src) {
        openPhotoLightbox(src, whNameInput.value || "Фото товара");
      }
    });
  }

  function urlToBase64Jpeg(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onerror = function () { reject(new Error("cors-img-error")); };
      img.onload = function () {
        try {
          var canvas = document.createElement("canvas");
          var w = img.naturalWidth || img.width;
          var h = img.naturalHeight || img.height;
          if (w > 800 || h > 800) {
            if (w >= h) { h = Math.round((h * 800) / w); w = 800; }
            else { w = Math.round((w * 800) / h); h = 800; }
          }
          canvas.width = w;
          canvas.height = h;
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          var dataUrl = canvas.toDataURL("image/jpeg", 0.75);
          resolve(dataUrl.split(",")[1] || "");
        } catch (err) {
          reject(err);
        }
      };
      img.src = url;
    });
  }

  function identifyNameByPhoto() {
    var getB64 = currentPhotoBase64
      ? Promise.resolve(currentPhotoBase64)
      : currentPhotoUrl
      ? urlToBase64Jpeg(currentPhotoUrl)
      : Promise.resolve("");

    var myReqId = ++activeLookupReqId;
    showAiLoading("✨ Анализирую фото коробки через Gemini...");

    getB64
      .then(function (b64) {
        if (myReqId !== activeLookupReqId) return { suggestions: [], perBox: null };
        if (!b64) return { suggestions: [], perBox: null };
        return fetchGeminiProductLookup({ imageBase64: b64, imageMime: "image/jpeg" });
      })
      .then(function (aiRes) {
        if (myReqId !== activeLookupReqId) return;
        var aiItems = aiRes && Array.isArray(aiRes.suggestions) ? aiRes.suggestions : [];
        var detectedPerBox = aiRes && aiRes.perBox > 0 ? aiRes.perBox : null;

        // Автоподстановка штук в коробке с этикетки (если поле пустое или пользователь ещё не вводил своё число)
        var perBoxApplied = false;
        if (detectedPerBox && (!String(whPerBoxInput.value || "").trim() || !whPerBoxUserEdited)) {
          whPerBoxInput.value = String(detectedPerBox);
          perBoxApplied = true;
          updateLiveSum();
        }

        if (aiItems.length) {
          var title = perBoxApplied
            ? "Распознано по фото (в коробке: " + detectedPerBox + " шт. — подставлено):"
            : detectedPerBox
            ? "Распознано по фото (на этикетке: " + detectedPerBox + " шт/кор):"
            : "Распознано по фото (нажмите для подстановки):";
          renderAiChips(aiItems, "AI", title);
        } else if (perBoxApplied) {
          showAiLoading("На этикетке определено " + detectedPerBox + " шт/кор (подставлено). Название введите вручную.");
        } else if (aiRes && aiRes.error) {
          var busyMsg = "⚠️ ИИ временно перегружен, повторите через пару секунд";
          showAiLoading(busyMsg);
          if (whPhotoStatusText) whPhotoStatusText.textContent = busyMsg;
        } else {
          showAiLoading("Не удалось распознать название на фото — введите вручную.");
        }
      })
      .catch(function () {
        if (myReqId !== activeLookupReqId) return;
        var errMsg = "⚠️ ИИ временно перегружен, повторите через пару секунд";
        showAiLoading(errMsg);
        if (whPhotoStatusText) whPhotoStatusText.textContent = errMsg;
      });
  }

  if (whPhotoIdentifyBtn) {
    whPhotoIdentifyBtn.addEventListener("click", identifyNameByPhoto);
  }

  // ==================== ОТЧЁТ EXCEL (.XLSX) / PDF ПО АКТИВНЫМ ФИЛЬТРАМ ====================
  function getFilteredSortedEntries() {
    var q = String(whSearchInput.value || "").trim().toLowerCase();
    var fSups = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(whFilterSupplierSelect)
      : (whFilterSupplierSelect.value && whFilterSupplierSelect.value !== "ALL" ? [whFilterSupplierSelect.value] : []);
    var fProds = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(whFilterProductSelect)
      : (whFilterProductSelect.value && whFilterProductSelect.value !== "ALL" ? [whFilterProductSelect.value] : []);
    var fPerBoxes = whFilterPerBoxSelect
      ? (window.KASSA_MULTISELECT
          ? window.KASSA_MULTISELECT.getValues(whFilterPerBoxSelect)
          : (whFilterPerBoxSelect.value && whFilterPerBoxSelect.value !== "ALL" ? [whFilterPerBoxSelect.value] : []))
      : [];
    var fTypes = getWhFilterTypes();

    if (whMobileFiltersBadge && whMobileFiltersToggleBtn) {
      var whActiveCount = 0;
      if (whFilterDateFromIso || whFilterDateToIso) whActiveCount++;
      if (fSups.length > 0) whActiveCount++;
      if (fProds.length > 0) whActiveCount++;
      if (fPerBoxes.length > 0) whActiveCount++;
      if (fTypes.length > 0) whActiveCount++;
      whMobileFiltersBadge.textContent = String(whActiveCount);
      whMobileFiltersBadge.classList.toggle("hidden", whActiveCount === 0);
      whMobileFiltersToggleBtn.classList.toggle("has-active", whActiveCount > 0);
    }

    var filtered = entries.filter(function (item) {
      if (whFilterDateFromIso && (!item.date || item.date < whFilterDateFromIso)) return false;
      if (whFilterDateToIso && (!item.date || item.date > whFilterDateToIso)) return false;
      if (fSups.length > 0 && fSups.indexOf(item.supplier || "") === -1) return false;
      if (fProds.length > 0 && (item.type !== "in" || fProds.indexOf(item.name || "") === -1)) return false;
      if (fPerBoxes.length > 0 && (item.type !== "in" || fPerBoxes.indexOf(String(parseNum(item.perBox))) === -1)) return false;
      if (!matchesWhTypes(item, fTypes)) return false;
      if (q) {
        var linkedProd = item.type === "in" ? findProductByName(item.name) : null;
        var hay = [
          item.name,
          item.supplier,
          item.comment,
          formatDisplayDate(item.date),
          linkedProd ? getProductItemBarcodes(linkedProd).join(" ") : "",
          linkedProd ? getProductBoxBarcodes(linkedProd).join(" ") : ""
        ].join(" ");
        if (!matchesSmartSearch(hay, q)) return false;
      }
      return true;
    });

    filtered.sort(function (x, y) {
      var vx = getSortVal(x, sortKey);
      var vy = getSortVal(y, sortKey);
      var cmp = 0;
      if (typeof vx === "number" && typeof vy === "number") {
        cmp = vx - vy;
      } else {
        cmp = String(vx).localeCompare(String(vy), "ru");
      }
      if (cmp === 0) cmp = (Number(x.createdAt) || 0) - (Number(y.createdAt) || 0);
      return sortDir === "asc" ? cmp : -cmp;
    });

    return filtered;
  }

  function getActiveFiltersSummary() {
    var parts = [];
    if (whFilterDateFromIso && whFilterDateToIso) {
      parts.push("Период: с " + formatDisplayDate(whFilterDateFromIso) + " по " + formatDisplayDate(whFilterDateToIso));
    } else if (whFilterDateFromIso) {
      parts.push("Период: с " + formatDisplayDate(whFilterDateFromIso));
    } else if (whFilterDateToIso) {
      parts.push("Период: по " + formatDisplayDate(whFilterDateToIso));
    }
    var ms = window.KASSA_MULTISELECT;
    var fSupTxt = ms ? ms.formatSummary(whFilterSupplierSelect) : (whFilterSupplierSelect.value !== "ALL" ? whFilterSupplierSelect.value : "");
    if (fSupTxt) parts.push("Поставщик: " + fSupTxt);
    var fProdTxt = ms ? ms.formatSummary(whFilterProductSelect) : (whFilterProductSelect.value !== "ALL" ? whFilterProductSelect.value : "");
    if (fProdTxt) parts.push("Товар: " + fProdTxt);
    var fPerBoxTxt = whFilterPerBoxSelect ? (ms ? ms.formatSummary(whFilterPerBoxSelect) : (whFilterPerBoxSelect.value !== "ALL" ? whFilterPerBoxSelect.value + " шт/кор" : "")) : "";
    if (fPerBoxTxt) parts.push("Шт/кор: " + fPerBoxTxt);
    var fTypeTxt = ms ? ms.formatSummary(whFilterTypeSelect) : "";
    if (fTypeTxt) parts.push("Операции: " + fTypeTxt);
    var q = String(whSearchInput.value || "").trim();
    if (q) parts.push("Поиск: «" + q + "»");
    return parts.length ? parts.join(" · ") : "Все записи (без фильтров)";
  }

  function buildReportFilename(ext) {
    var today = toIsoDate(new Date());
    var fSups = window.KASSA_MULTISELECT ? window.KASSA_MULTISELECT.getValues(whFilterSupplierSelect) : [];
    var supPart = fSups.length === 1
      ? "_" + fSups[0].replace(/[^\wа-яА-ЯёЁ-]+/g, "_")
      : (fSups.length > 1 ? "_" + fSups.length + "_postavshikov" : "");
    return "Sklad_Sladosty" + supPart + "_" + today + "." + ext;
  }

  function exportWarehouseXlsx() {
    var list = getFilteredSortedEntries();
    if (!list.length) {
      alert("Нет записей для выгрузки по текущим фильтрам.");
      return;
    }

    var filterText = getActiveFiltersSummary();
    var sumIn = 0;
    var sumOut = 0;
    var sumBoxes = 0;

    var headers = [
      "Дата и время",
      "Тип",
      "Поставщик",
      "Название",
      "Коробок",
      "Шт/кор",
      "Цена (₸)",
      "Приход (₸)",
      "Расход (₸)",
      "ШК товара",
      "ШК коробки",
      "Комментарий"
    ];

    var aoa = [
      ["Отчёт по складу — Sladosty Evropa"],
      ["Фильтры: " + filterText],
      [],
      headers
    ];

    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var isOut = it.type === "out";
      var tStr = formatEntryTime(it.createdAt);
      var dateLabel = formatDisplayDate(it.date) + (tStr ? " " + tStr : "");
      var prod = !isOut ? findProductByName(it.name) : null;
      if (isOut) {
        sumOut += parseNum(it.expense);
      } else {
        sumIn += parseNum(it.total);
        sumBoxes += parseNum(it.boxes);
      }
      aoa.push([
        dateLabel,
        isOut ? "Расход" : "Приход",
        it.supplier || "",
        it.name || "",
        isOut ? "" : parseNum(it.boxes),
        isOut ? "" : parseNum(it.perBox),
        isOut ? "" : parseNum(it.price),
        isOut ? "" : Math.round(parseNum(it.total)),
        isOut ? Math.round(parseNum(it.expense)) : "",
        prod ? getProductItemBarcodes(prod).join(", ") : "",
        prod ? getProductBoxBarcodes(prod).join(", ") : "",
        it.comment || ""
      ]);
    }

    var bal = Math.round(sumIn - sumOut);
    aoa.push([
      "ИТОГО (" + list.length + " зап.)",
      "",
      "",
      "",
      sumBoxes,
      "",
      "",
      Math.round(sumIn),
      Math.round(sumOut),
      "",
      "",
      "Баланс: " + (bal < 0 ? "-" : "") + formatPlain(Math.abs(bal)) + " ₸"
    ]);

    if (typeof window.XLSX !== "undefined" && window.XLSX.utils) {
      var ws = window.XLSX.utils.aoa_to_sheet(aoa);
      ws["!cols"] = [
        { wch: 17 },
        { wch: 9 },
        { wch: 18 },
        { wch: 30 },
        { wch: 9 },
        { wch: 8 },
        { wch: 11 },
        { wch: 13 },
        { wch: 13 },
        { wch: 16 },
        { wch: 16 },
        { wch: 24 }
      ];
      var wb = window.XLSX.utils.book_new();
      window.XLSX.utils.book_append_sheet(wb, ws, "Отчёт Склад");
      window.XLSX.writeFile(wb, buildReportFilename("xlsx"));
      return;
    }

    // Резервный CSV (UTF-8 BOM), если офлайн и SheetJS не загрузился
    var csvLines = aoa.map(function (row) {
      return row.map(function (cell) {
        var s = String(cell === undefined || cell === null ? "" : cell).replace(/"/g, '""');
        return '"' + s + '"';
      }).join(";");
    });
    var blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = buildReportFilename("csv");
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function exportWarehousePdf() {
    var list = getFilteredSortedEntries();
    if (!list.length) {
      alert("Нет записей для отчёта по текущим фильтрам.");
      return;
    }

    var includePhotos = !whPdfWithPhotosToggle || whPdfWithPhotosToggle.checked;
    var filterText = getActiveFiltersSummary();
    var sumIn = 0;
    var sumOut = 0;
    var sumBoxes = 0;
    var rowsHtml = "";

    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var isOut = it.type === "out";
      var tStr = formatEntryTime(it.createdAt);
      var dateLabel = formatDisplayDate(it.date) + (tStr ? " " + tStr : "");
      var prod = !isOut ? findProductByName(it.name) : null;
      var pUrl = includePhotos && prod && prod.photoUrl ? prod.photoUrl : "";
      var thumbHtml = pUrl
        ? '<img src="' + escapeHtml(pUrl) + '" crossorigin="anonymous" style="width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #dfd6ca;flex-shrink:0;" alt="">'
        : "";
      if (isOut) {
        sumOut += parseNum(it.expense);
      } else {
        sumIn += parseNum(it.total);
        sumBoxes += parseNum(it.boxes);
      }
      rowsHtml +=
        '<tr class="' + (isOut ? "row-out" : "row-in") + '">' +
          '<td style="white-space:nowrap;">' + escapeHtml(dateLabel) + "</td>" +
          "<td>" + escapeHtml(it.supplier || "—") + "</td>" +
          '<td><div style="display:flex;align-items:center;gap:8px;">' + thumbHtml + "<span><strong>" + escapeHtml(it.name || "") + "</strong>" + (isOut ? ' <span class="sub">(Расход)</span>' : "") + "</span></div></td>" +
          '<td class="num">' + (isOut ? "—" : formatPlain(it.boxes)) + "</td>" +
          '<td class="num">' + (isOut ? "—" : formatPlain(it.perBox)) + "</td>" +
          '<td class="num">' + (isOut ? "—" : formatPlain(it.price) + " ₸") + "</td>" +
          '<td class="num in-val">' + (isOut ? "—" : formatMoney(it.total)) + "</td>" +
          '<td class="num out-val">' + (isOut ? formatMoney(it.expense) : "—") + "</td>" +
          "<td>" + escapeHtml(it.comment || "") + "</td>" +
        "</tr>";
    }

    var bal = Math.round(sumIn - sumOut);
    var nowDate = formatDisplayDate(toIsoDate(new Date())) + " " + formatEntryTime(Date.now());

    var docHtml =
      '<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8">' +
      "<title>Отчёт по складу — Sladosty Evropa</title>" +
      "<style>" +
        "@page { size: A4 landscape; margin: 12mm; }" +
        "body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #2d1e17; margin: 0; padding: 14px; font-size: 12px; }" +
        ".head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1b5e20; padding-bottom: 8px; margin-bottom: 10px; }" +
        "h1 { margin: 0 0 4px 0; font-size: 18px; color: #1b5e20; }" +
        ".meta { font-size: 12px; color: #5c4b41; }" +
        ".kpis { display: flex; gap: 12px; margin-bottom: 12px; flex-wrap: wrap; }" +
        ".kpi { padding: 7px 12px; border-radius: 8px; border: 1px solid #e2d9ce; background: #faf7f3; }" +
        ".kpi span { display: block; font-size: 10px; text-transform: uppercase; color: #7a665a; }" +
        ".kpi strong { font-size: 14px; }" +
        "table { width: 100%; border-collapse: collapse; font-size: 11.5px; }" +
        "th { background: #1b5e20; color: #fff; text-align: left; padding: 6px 7px; font-weight: 700; }" +
        "td { padding: 6px 7px; border-bottom: 1px solid #e5ddd2; vertical-align: top; }" +
        "th.num, td.num { text-align: right; white-space: nowrap; }" +
        "tr.row-in { background: #f3fbf5; }" +
        "tr.row-out { background: #fff7eb; }" +
        ".in-val { color: #1b5e20; font-weight: 700; }" +
        ".out-val { color: #c2410c; font-weight: 700; }" +
        ".sub { color: #8c7668; font-size: 10.5px; }" +
        "tfoot td { font-weight: 800; background: #f3efe6; border-top: 2px solid #1b5e20; }" +
        "@media print { .no-print { display: none; } body { padding: 0; } }" +
      "</style></head><body>" +
      '<div class="head">' +
        "<div><h1>Sladosty Evropa — Отчёт по складу</h1><div class=\"meta\">" + escapeHtml(filterText) + "</div></div>" +
        '<div class="meta" style="text-align:right;">Сформировано: ' + escapeHtml(nowDate) + '<br><button class="no-print" onclick="window.print()" style="margin-top:6px;padding:6px 12px;background:#1b5e20;color:#fff;border:none;border-radius:6px;cursor:pointer;font-weight:700;">Сохранить PDF / Печать</button></div>' +
      "</div>" +
      '<div class="kpis">' +
        '<div class="kpi"><span>Приход товара</span><strong style="color:#1b5e20;">' + formatMoney(sumIn) + "</strong></div>" +
        '<div class="kpi"><span>Оплата / Расход</span><strong style="color:#c2410c;">' + formatMoney(sumOut) + "</strong></div>" +
        '<div class="kpi"><span>Баланс (Итог)</span><strong>' + (bal < 0 ? "−" : "") + formatMoney(Math.abs(bal)) + "</strong></div>" +
        '<div class="kpi"><span>Записей / Коробок</span><strong>' + list.length + " зап. / " + formatPlain(sumBoxes) + " кор.</strong></div>" +
      "</div>" +
      "<table><thead><tr>" +
        "<th>Дата и время</th><th>Поставщик</th><th>Название</th><th class=\"num\">Кор.</th><th class=\"num\">Шт/кор</th><th class=\"num\">Цена</th><th class=\"num\">Приход</th><th class=\"num\">Расход</th><th>Комментарий</th>" +
      "</tr></thead><tbody>" + rowsHtml + "</tbody><tfoot><tr>" +
        '<td colspan="3">ИТОГО (' + list.length + " зап.)</td>" +
        '<td class="num">' + formatPlain(sumBoxes) + " кор.</td>" +
        '<td colspan="2"></td>' +
        '<td class="num in-val">' + formatMoney(sumIn) + "</td>" +
        '<td class="num out-val">' + formatMoney(sumOut) + "</td>" +
        '<td class="num">Баланс: ' + (bal < 0 ? "−" : "") + formatMoney(Math.abs(bal)) + "</td>" +
      "</tr></tfoot></table>" +
      "<script>setTimeout(function(){ window.print(); }, 250);</script>" +
      "</body></html>";

    var win = window.open("", "_blank");
    if (!win) {
      alert("Разрешите всплывающие окна в браузере, чтобы открыть PDF-отчёт.");
      return;
    }
    win.document.open();
    win.document.write(docHtml);
    win.document.close();
  }

  if (whExportXlsxBtn) whExportXlsxBtn.addEventListener("click", exportWarehouseXlsx);
  if (whExportPdfBtn) whExportPdfBtn.addEventListener("click", exportWarehousePdf);

  // ==================== ОТПРАВКА PDF В WHATSAPP (html2pdf.js + Web Share API) ====================
  function resolveReportPeriodDates(list) {
    var todayIso = toIsoDate(new Date());
    var minIso = "";
    var maxIso = "";
    for (var i = 0; i < (list || []).length; i++) {
      var d = String(list[i].date || "").trim();
      if (!d) continue;
      if (!minIso || d < minIso) minIso = d;
      if (!maxIso || d > maxIso) maxIso = d;
    }
    var fromIso = whFilterDateFromIso || minIso || todayIso;
    var toIso = whFilterDateToIso || maxIso || fromIso || todayIso;
    if (fromIso > toIso) {
      var tmp = fromIso;
      fromIso = toIso;
      toIso = tmp;
    }
    var fromDisplay = formatDisplayDate(fromIso);
    var toDisplay = formatDisplayDate(toIso);
    return {
      fromIso: fromIso,
      toIso: toIso,
      fromDisplay: fromDisplay,
      toDisplay: toDisplay,
      fileName: "Отчет_с_" + fromDisplay + "_по_" + toDisplay + ".pdf"
    };
  }

  function downloadPdfBlob(blob, fileName) {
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

  // Предзагрузка и квадратная обрезка (object-fit: cover) фото товаров для PDF с crossOrigin="anonymous"
  function preloadOneThumbForPdf(url) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) {
          done = true;
          resolve({ url: url, src: "" });
        }
      }, 5000);

      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try {
          var size = 88; // 2x retina для 44x44px
          var sw = img.naturalWidth || img.width;
          var sh = img.naturalHeight || img.height;
          var minSide = Math.min(sw, sh);
          var sx = Math.floor((sw - minSide) / 2);
          var sy = Math.floor((sh - minSide) / 2);
          var canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          var ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          resolve({ url: url, src: canvas.toDataURL("image/jpeg", 0.84) });
        } catch (err) {
          resolve({ url: url, src: url });
        }
      };
      img.onerror = function () {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ url: url, src: "" });
      };
      img.src = url;
    });
  }

  function preloadPdfThumbnails(list) {
    var uniqueUrls = [];
    var seen = {};
    for (var i = 0; i < (list || []).length; i++) {
      var it = list[i];
      if (!it || it.type === "out") continue;
      var prod = findProductByName(it.name);
      var url = prod && prod.photoUrl ? String(prod.photoUrl).trim() : "";
      if (url && !seen[url]) {
        seen[url] = true;
        uniqueUrls.push(url);
      }
    }
    if (!uniqueUrls.length) return Promise.resolve({});

    return Promise.all(uniqueUrls.map(preloadOneThumbForPdf)).then(function (results) {
      var map = {};
      for (var r = 0; r < results.length; r++) {
        if (results[r] && results[r].src) {
          map[results[r].url] = results[r].src;
        }
      }
      return map;
    });
  }

  function buildWhatsappPdfNode(list, period, includePhotos, thumbMap) {
    var filterText = getActiveFiltersSummary();
    var sumIn = 0;
    var sumOut = 0;
    var sumBoxes = 0;
    var hasAnyPhoto = false;

    if (includePhotos && thumbMap) {
      for (var k = 0; k < list.length; k++) {
        if (list[k].type !== "out") {
          var kp = findProductByName(list[k].name);
          if (kp && kp.photoUrl && thumbMap[kp.photoUrl]) {
            hasAnyPhoto = true;
            break;
          }
        }
      }
    }

    var rowsHtml = "";
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var isOut = it.type === "out";
      var isNoPrice = !isOut && parseNum(it.price) <= 0;
      var tStr = formatEntryTime(it.createdAt);
      var dateLabel = formatDisplayDate(it.date) + (tStr ? " " + tStr : "");
      if (isOut) {
        sumOut += parseNum(it.expense);
      } else {
        sumIn += parseNum(it.total);
        sumBoxes += parseNum(it.boxes);
      }
      var rowBg = isOut ? "#fff7eb" : isNoPrice ? "#fee2e2" : "#f3fbf5";
      var priceColor = isNoPrice ? "#b91c1c" : "#2d1e17";

      var photoCellHtml = "";
      if (hasAnyPhoto) {
        var pObj = !isOut ? findProductByName(it.name) : null;
        var resolvedSrc = pObj && pObj.photoUrl && thumbMap ? (thumbMap[pObj.photoUrl] || "") : "";
        photoCellHtml =
          '<td style="padding:5px 6px;border-bottom:1px solid #e5ddd2;width:52px;text-align:center;vertical-align:middle;">' +
            (resolvedSrc
              ? '<img src="' + escapeHtml(resolvedSrc) + '" crossorigin="anonymous" width="44" height="44" style="width:44px;height:44px;object-fit:cover;border-radius:6px;border:1px solid #dfd6ca;display:block;margin:0 auto;" alt="">'
              : '<span style="color:#c4b7aa;">—</span>') +
          "</td>";
      }

      rowsHtml +=
        '<tr style="background:' + rowBg + ';page-break-inside:avoid;break-inside:avoid;">' +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;white-space:nowrap;vertical-align:middle;">' + escapeHtml(dateLabel) + "</td>" +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;vertical-align:middle;">' + escapeHtml(it.supplier || "—") + "</td>" +
          photoCellHtml +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;vertical-align:middle;"><strong>' + escapeHtml(it.name || "") + "</strong>" + (isOut ? ' <span style="color:#8c7668;font-size:10px;">(Расход)</span>' : "") + "</td>" +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;text-align:right;white-space:nowrap;vertical-align:middle;">' + (isOut ? "—" : formatPlain(it.boxes)) + "</td>" +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;text-align:right;white-space:nowrap;vertical-align:middle;">' + (isOut ? "—" : formatPlain(it.perBox)) + "</td>" +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;text-align:right;white-space:nowrap;color:' + priceColor + ';font-weight:700;vertical-align:middle;">' + (isOut ? "—" : formatPlain(it.price) + " ₸") + "</td>" +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;text-align:right;white-space:nowrap;color:#1b5e20;font-weight:700;vertical-align:middle;">' + (isOut ? "—" : formatMoney(it.total)) + "</td>" +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;text-align:right;white-space:nowrap;color:#c2410c;font-weight:700;vertical-align:middle;">' + (isOut ? formatMoney(it.expense) : "—") + "</td>" +
          '<td style="padding:6px 7px;border-bottom:1px solid #e5ddd2;vertical-align:middle;">' + escapeHtml(it.comment || "") + "</td>" +
        "</tr>";
    }

    var bal = Math.round(sumIn - sumOut);
    var nowDate = formatDisplayDate(toIsoDate(new Date())) + " " + formatEntryTime(Date.now());
    var leftColspan = hasAnyPhoto ? 4 : 3;

    var root = document.createElement("div");
    root.style.cssText =
      "width:100%;box-sizing:border-box;padding:12px 14px;background:#ffffff;color:#2d1e17;" +
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;font-size:11.5px;line-height:1.35;";

    root.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1b5e20;padding-bottom:8px;margin-bottom:10px;">' +
        "<div>" +
          '<div style="font-size:18px;font-weight:800;color:#1b5e20;margin-bottom:3px;">Sladosty Evropa — Отчёт по складу</div>' +
          '<div style="font-size:12.5px;font-weight:700;color:#2d1e17;margin-bottom:2px;">Период: с ' + escapeHtml(period.fromDisplay) + " по " + escapeHtml(period.toDisplay) + "</div>" +
          '<div style="font-size:11px;color:#5c4b41;">Фильтры: ' + escapeHtml(filterText) + "</div>" +
        "</div>" +
        '<div style="text-align:right;font-size:11px;color:#5c4b41;white-space:nowrap;">Сформировано:<br><strong>' + escapeHtml(nowDate) + "</strong></div>" +
      "</div>" +
      '<div style="display:flex;gap:10px;margin-bottom:12px;flex-wrap:wrap;">' +
        '<div style="flex:1;min-width:160px;padding:7px 11px;border-radius:8px;border:1px solid #c6e6cb;background:#f0faf2;">' +
          '<div style="font-size:10px;text-transform:uppercase;color:#5c4b41;">Приход товара</div>' +
          '<div style="font-size:14px;font-weight:800;color:#1b5e20;white-space:nowrap;">' + formatMoney(sumIn) + "</div>" +
        "</div>" +
        '<div style="flex:1;min-width:160px;padding:7px 11px;border-radius:8px;border:1px solid #fed7aa;background:#fff7eb;">' +
          '<div style="font-size:10px;text-transform:uppercase;color:#5c4b41;">Оплата / Расход</div>' +
          '<div style="font-size:14px;font-weight:800;color:#c2410c;white-space:nowrap;">' + formatMoney(sumOut) + "</div>" +
        "</div>" +
        '<div style="flex:1;min-width:160px;padding:7px 11px;border-radius:8px;border:1px solid #e2d9ce;background:#faf7f3;">' +
          '<div style="font-size:10px;text-transform:uppercase;color:#5c4b41;">Баланс (Итог)</div>' +
          '<div style="font-size:14px;font-weight:800;color:#2d1e17;white-space:nowrap;">' + (bal < 0 ? "−" : "") + formatMoney(Math.abs(bal)) + "</div>" +
        "</div>" +
        '<div style="flex:1;min-width:160px;padding:7px 11px;border-radius:8px;border:1px solid #e2d9ce;background:#faf7f3;">' +
          '<div style="font-size:10px;text-transform:uppercase;color:#5c4b41;">Записей / Коробок</div>' +
          '<div style="font-size:14px;font-weight:800;color:#2d1e17;white-space:nowrap;">' + list.length + " зап. / " + formatPlain(sumBoxes) + " кор.</div>" +
        "</div>" +
      "</div>" +
      '<table style="width:100%;border-collapse:collapse;font-size:11.5px;">' +
        '<thead style="display:table-header-group;">' +
          '<tr style="background:#1b5e20;color:#ffffff;">' +
            '<th style="padding:6px 7px;text-align:left;white-space:nowrap;">Дата и время</th>' +
            '<th style="padding:6px 7px;text-align:left;">Поставщик</th>' +
            (hasAnyPhoto ? '<th style="padding:6px 7px;text-align:center;white-space:nowrap;">Фото</th>' : "") +
            '<th style="padding:6px 7px;text-align:left;">Название</th>' +
            '<th style="padding:6px 7px;text-align:right;white-space:nowrap;">Кор.</th>' +
            '<th style="padding:6px 7px;text-align:right;white-space:nowrap;">Шт/кор</th>' +
            '<th style="padding:6px 7px;text-align:right;white-space:nowrap;">Цена</th>' +
            '<th style="padding:6px 7px;text-align:right;white-space:nowrap;">Приход</th>' +
            '<th style="padding:6px 7px;text-align:right;white-space:nowrap;">Расход</th>' +
            '<th style="padding:6px 7px;text-align:left;">Комментарий</th>' +
          "</tr>" +
        "</thead>" +
        "<tbody>" + rowsHtml + "</tbody>" +
        "<tfoot>" +
          '<tr style="background:#f3efe6;font-weight:800;border-top:2px solid #1b5e20;page-break-inside:avoid;break-inside:avoid;">' +
            '<td colspan="' + leftColspan + '" style="padding:7px;">ИТОГО (' + list.length + " зап.)</td>" +
            '<td style="padding:7px;text-align:right;white-space:nowrap;">' + formatPlain(sumBoxes) + " кор.</td>" +
            '<td colspan="2" style="padding:7px;"></td>' +
            '<td style="padding:7px;text-align:right;white-space:nowrap;color:#1b5e20;">' + formatMoney(sumIn) + "</td>" +
            '<td style="padding:7px;text-align:right;white-space:nowrap;color:#c2410c;">' + formatMoney(sumOut) + "</td>" +
            '<td style="padding:7px;text-align:right;white-space:nowrap;">Баланс: ' + (bal < 0 ? "−" : "") + formatMoney(Math.abs(bal)) + "</td>" +
          "</tr>" +
        "</tfoot>" +
      "</table>";

    return root;
  }

  function shareWarehousePdfToWhatsApp() {
    var list = getFilteredSortedEntries();
    if (!list.length) {
      alert("Нет записей для формирования PDF по текущим фильтрам.");
      return;
    }
    if (typeof window.html2pdf !== "function") {
      alert("Модуль генерации PDF ещё загружается или недоступен офлайн. Попробуйте обычную кнопку «PDF».");
      return;
    }

    var includePhotos = !whPdfWithPhotosToggle || whPdfWithPhotosToggle.checked;
    var period = resolveReportPeriodDates(list);
    var origLabel = whShareWhatsappPdfBtn ? whShareWhatsappPdfBtn.textContent : "";
    if (whShareWhatsappPdfBtn) {
      whShareWhatsappPdfBtn.disabled = true;
      whShareWhatsappPdfBtn.textContent = "Готовлю PDF...";
    }

    var maskEl = document.createElement("div");
    maskEl.style.cssText =
      "position:fixed;inset:0;background:rgba(255,255,255,0.92);z-index:99999;display:flex;align-items:center;justify-content:center;" +
      "font-size:16px;font-weight:700;color:#1b5e20;";
    maskEl.textContent = includePhotos
      ? "Загружаю фото товаров для PDF..."
      : "Готовлю PDF-отчёт (" + list.length + " зап.)...";
    document.body.appendChild(maskEl);

    var opt = {
      margin: [8, 8, 8, 8],
      filename: period.fileName,
      image: { type: "jpeg", quality: 0.96 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        scrollX: 0,
        scrollY: 0
      },
      jsPDF: { unit: "mm", format: "a4", orientation: "landscape" },
      pagebreak: { mode: ["avoid-all", "css", "legacy"] }
    };

    function restoreBtn() {
      if (maskEl && maskEl.parentNode) {
        maskEl.parentNode.removeChild(maskEl);
      }
      if (whShareWhatsappPdfBtn) {
        whShareWhatsappPdfBtn.disabled = false;
        whShareWhatsappPdfBtn.textContent = origLabel || "Отправить в WhatsApp (PDF)";
      }
    }

    var preloadPromise = includePhotos ? preloadPdfThumbnails(list) : Promise.resolve({});

    preloadPromise
      .then(function (thumbMap) {
        if (maskEl) {
          maskEl.textContent = "Формирую PDF-отчёт (" + list.length + " зап.)...";
        }
        var reportEl = buildWhatsappPdfNode(list, period, includePhotos, thumbMap);
        return window.html2pdf()
          .set(opt)
          .from(reportEl)
          .outputPdf("blob");
      })
      .then(function (pdfBlob) {
        restoreBtn();

        var pdfFile = null;
        try {
          pdfFile = new File([pdfBlob], period.fileName, { type: "application/pdf" });
        } catch (e) {
          pdfFile = null;
        }

        var canNativeShare = !!(
          pdfFile &&
          navigator.share &&
          navigator.canShare &&
          navigator.canShare({ files: [pdfFile] })
        );

        if (canNativeShare) {
          return navigator
            .share({
              files: [pdfFile],
              title: "Отчёт по складу — Sladosty Evropa",
              text: "Отчёт по складу (период с " + period.fromDisplay + " по " + period.toDisplay + ")"
            })
            .catch(function (err) {
              if (err && err.name === "AbortError") return;
              downloadPdfBlob(pdfBlob, period.fileName);
            });
        }

        // Фоллбэк для ПК / браузеров без Web Share с файлами: скачиваем PDF и предлагаем открыть WhatsApp Web
        downloadPdfBlob(pdfBlob, period.fileName);
        if (confirm("PDF-файл «" + period.fileName + "» скачан.\n\nОткрыть WhatsApp Web, чтобы прикрепить и отправить его?")) {
          window.open("https://web.whatsapp.com/", "_blank");
        }
      })
      .catch(function () {
        restoreBtn();
        alert("Не удалось сформировать PDF. Попробуйте кнопку «PDF» для печати.");
      });
  }

  if (whShareWhatsappPdfBtn) {
    whShareWhatsappPdfBtn.addEventListener("click", shareWarehousePdfToWhatsApp);
  }

  // ==================== БЫСТРАЯ СМЕНА ЦЕНЫ ПРЯМО В ЯЧЕЙКЕ ТАБЛИЦЫ ====================
  function closeInlinePricePopover() {
    activePriceEditEntryId = null;
    if (whInlinePricePopover) whInlinePricePopover.classList.add("hidden");
  }

  function applyInlinePriceChange(newPriceVal) {
    if (!activePriceEditEntryId) return;
    var newPrice = Math.max(0, parseNum(newPriceVal));
    var targetEntry = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === activePriceEditEntryId) {
        targetEntry = entries[i];
        break;
      }
    }
    if (!targetEntry || targetEntry.type === "out") {
      closeInlinePricePopover();
      return;
    }

    var oldPrice = parseNum(targetEntry.price);
    targetEntry.price = newPrice;
    targetEntry.total = Math.round(parseNum(targetEntry.boxes) * parseNum(targetEntry.perBox) * newPrice);

    // Сохраняем цену в историю товара с датой операции
    var prod = findProductByName(targetEntry.name);
    if (prod) {
      var opDate = targetEntry.date || toIsoDate(new Date());
      prod.priceHistory = recordHistoryValue(prod.priceHistory, newPrice, opDate);
      if (prod.priceHistory.length) {
        prod.price = prod.priceHistory[0].value;
        prod.priceDate = prod.priceHistory[0].date;
      }
      saveProducts();
    }

    saveEntries();
    syncWhEntryToCloud(targetEntry);
    syncWarehouseToGoogleSheets();
    closeInlinePricePopover();
    renderWarehouseTable();

    if (newPrice !== oldPrice) {
      promptBulkPriceUpdateIfNeeded(targetEntry, oldPrice, newPrice);
    }
  }

  function openInlinePricePopover(entryId, anchorCell) {
    if (!whInlinePricePopover || !entryId) return;
    var entry = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === entryId) {
        entry = entries[i];
        break;
      }
    }
    if (!entry || entry.type === "out") return;

    activePriceEditEntryId = entry.id;
    if (whPricePopTitle) whPricePopTitle.textContent = entry.name || "Цена товара";
    if (whPricePopInput) whPricePopInput.value = String(parseNum(entry.price));

    var prod = findProductByName(entry.name);
    var hist = prod && Array.isArray(prod.priceHistory) && prod.priceHistory.length
      ? prod.priceHistory.slice()
      : [{ value: parseNum(entry.price), date: entry.date }];

    var curPrice = parseNum(entry.price);
    var html = "";
    for (var j = 0; j < hist.length; j++) {
      var pv = parseNum(hist[j].value);
      var isCur = pv === curPrice;
      html +=
        '<button type="button" class="wh-price-pop-opt' + (isCur ? " is-current" : "") + '" data-pop-price="' + pv + '">' +
          "<strong>" + formatMoney(pv) + "</strong>" +
          '<span class="wh-price-pop-opt-date">от ' + escapeHtml(formatDisplayDate(hist[j].date)) + "</span>" +
        "</button>";
    }
    if (whPricePopList) whPricePopList.innerHTML = html;

    whInlinePricePopover.classList.remove("hidden");

    // Позиционирование рядом с ячейкой в пределах экрана
    var rect = anchorCell.getBoundingClientRect();
    var popW = whInlinePricePopover.offsetWidth || 268;
    var popH = whInlinePricePopover.offsetHeight || 220;
    var left = Math.min(window.innerWidth - popW - 10, Math.max(10, rect.right - popW));
    var top = rect.bottom + 6;
    if (top + popH > window.innerHeight - 10) {
      top = Math.max(10, rect.top - popH - 6);
    }
    whInlinePricePopover.style.left = left + "px";
    whInlinePricePopover.style.top = top + "px";

    if (whPricePopInput) {
      whPricePopInput.focus();
      whPricePopInput.select();
    }
  }

  if (whPricePopClose) whPricePopClose.addEventListener("click", closeInlinePricePopover);
  if (whPricePopList) {
    whPricePopList.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest ? e.target.closest("[data-pop-price]") : null;
      if (!btn) return;
      applyInlinePriceChange(btn.getAttribute("data-pop-price"));
    });
  }
  if (whPricePopApplyBtn) {
    whPricePopApplyBtn.addEventListener("click", function () {
      if (whPricePopInput) applyInlinePriceChange(whPricePopInput.value);
    });
  }
  if (whPricePopInput) {
    whPricePopInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") {
        e.preventDefault();
        applyInlinePriceChange(whPricePopInput.value);
      } else if (e.key === "Escape") {
        closeInlinePricePopover();
      }
    });
  }
  document.addEventListener("click", function (e) {
    if (!whInlinePricePopover || whInlinePricePopover.classList.contains("hidden")) return;
    if (whInlinePricePopover.contains(e.target)) return;
    if (e.target && e.target.closest && e.target.closest("[data-wh-price-edit]")) return;
    closeInlinePricePopover();
  });

  // ==================== ПРЕДЛОЖЕНИЕ ОБНОВИТЬ ЦЕНУ В ПОСЛЕДУЮЩИХ ЗАПИСЯХ ====================
  function findSubsequentSameProductEntries(sourceEntry, newPrice) {
    if (!sourceEntry || sourceEntry.type === "out") return [];
    var targetName = String(sourceEntry.name || "").trim().toLowerCase();
    if (!targetName) return [];
    var srcDate = String(sourceEntry.date || "");
    var srcCreated = Number(sourceEntry.createdAt) || 0;

    var found = [];
    for (var i = 0; i < entries.length; i++) {
      var item = entries[i];
      if (!item || item.type === "out" || item.id === sourceEntry.id) continue;
      if (String(item.name || "").trim().toLowerCase() !== targetName) continue;
      var itemDate = String(item.date || "");
      var itemCreated = Number(item.createdAt) || 0;
      var isAfter = itemDate > srcDate || (itemDate === srcDate && itemCreated > srcCreated);
      if (!isAfter) continue;
      if (parseNum(item.price) === parseNum(newPrice)) continue;
      found.push(item);
    }

    found.sort(function (a, b) {
      var dc = String(a.date || "").localeCompare(String(b.date || ""));
      if (dc !== 0) return dc;
      return (Number(a.createdAt) || 0) - (Number(b.createdAt) || 0);
    });
    return found;
  }

  function closeBulkPriceModal() {
    pendingBulkPriceContext = null;
    if (whBulkPriceModal) whBulkPriceModal.classList.add("hidden");
  }

  function updateBulkPriceApplyBtnLabel() {
    if (!whBulkPriceApplyBtn || !whBulkPriceList) return;
    var checked = whBulkPriceList.querySelectorAll('input[type="checkbox"]:checked').length;
    whBulkPriceApplyBtn.textContent = "Заменить в выбранных (" + checked + ")";
    whBulkPriceApplyBtn.disabled = checked === 0;
  }

  function promptBulkPriceUpdateIfNeeded(sourceEntry, oldPrice, newPrice) {
    if (!whBulkPriceModal || !whBulkPriceList) return;
    var candidates = findSubsequentSameProductEntries(sourceEntry, newPrice);
    if (!candidates.length) return;

    pendingBulkPriceContext = {
      productName: sourceEntry.name,
      newPrice: newPrice,
      candidateIds: candidates.map(function (c) { return c.id; })
    };

    if (whBulkPriceSubtitle) {
      whBulkPriceSubtitle.innerHTML =
        "Товар: <strong>" + escapeHtml(sourceEntry.name) + "</strong> · " +
        "Новая цена: <strong>" + formatMoney(newPrice) + "</strong><br>" +
        "Найдено последующих записей с этим товаром: <strong>" + candidates.length + "</strong>. " +
        "Отметьте, в каких заменить цену:";
    }

    var html = "";
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      var tStr = formatEntryTime(c.createdAt);
      var newTotal = Math.round(parseNum(c.boxes) * parseNum(c.perBox) * newPrice);
      html +=
        '<label class="wh-bulk-price-row">' +
          '<input type="checkbox" checked data-bulk-entry-id="' + escapeHtml(c.id) + '">' +
          '<span class="wh-bulk-price-info">' +
            "<strong>" + escapeHtml(formatDisplayDate(c.date)) + (tStr ? " " + escapeHtml(tStr) : "") + " · " + escapeHtml(c.supplier || "—") + "</strong>" +
            '<span class="wh-bulk-price-meta">' +
              formatPlain(c.boxes) + " кор. × " + formatPlain(c.perBox) + " шт. · " +
              "было " + formatMoney(c.price) + " → " +
              '<span class="wh-bulk-price-diff">' + formatMoney(newPrice) + " (итого " + formatMoney(newTotal) + ")</span>" +
            "</span>" +
          "</span>" +
        "</label>";
    }
    whBulkPriceList.innerHTML = html;
    updateBulkPriceApplyBtnLabel();
    whBulkPriceModal.classList.remove("hidden");
  }

  if (whBulkPriceList) {
    whBulkPriceList.addEventListener("change", updateBulkPriceApplyBtnLabel);
  }
  if (whBulkPriceCloseBtn) whBulkPriceCloseBtn.addEventListener("click", closeBulkPriceModal);
  if (whBulkPriceCancelBtn) whBulkPriceCancelBtn.addEventListener("click", closeBulkPriceModal);
  if (whBulkPriceModal) {
    whBulkPriceModal.addEventListener("click", function (e) {
      if (e.target === whBulkPriceModal) closeBulkPriceModal();
    });
  }
  if (whBulkPriceApplyBtn) {
    whBulkPriceApplyBtn.addEventListener("click", function () {
      if (!pendingBulkPriceContext || !whBulkPriceList) {
        closeBulkPriceModal();
        return;
      }
      var newPrice = pendingBulkPriceContext.newPrice;
      var boxes = whBulkPriceList.querySelectorAll('input[type="checkbox"]:checked');
      var selectedIds = {};
      for (var b = 0; b < boxes.length; b++) {
        var id = boxes[b].getAttribute("data-bulk-entry-id");
        if (id) selectedIds[id] = true;
      }

      var prod = findProductByName(pendingBulkPriceContext.productName);
      var updatedAny = false;
      for (var i = 0; i < entries.length; i++) {
        var item = entries[i];
        if (!selectedIds[item.id] || item.type === "out") continue;
        item.price = newPrice;
        item.total = Math.round(parseNum(item.boxes) * parseNum(item.perBox) * newPrice);
        syncWhEntryToCloud(item);
        if (prod) {
          prod.priceHistory = recordHistoryValue(prod.priceHistory, newPrice, item.date || toIsoDate(new Date()));
        }
        updatedAny = true;
      }

      if (updatedAny) {
        if (prod && prod.priceHistory.length) {
          prod.price = prod.priceHistory[0].value;
          prod.priceDate = prod.priceHistory[0].date;
          saveProducts();
        }
        saveEntries();
        syncWarehouseToGoogleSheets();
        renderWarehouseTable();
      }
      closeBulkPriceModal();
    });
  }

  // ==================== МОСТ ДАННЫХ ДЛЯ ИИ-ПОМОЩНИКА (KASSA_BRIDGE) ====================
  window.KASSA_BRIDGE = window.KASSA_BRIDGE || {};
  window.KASSA_BRIDGE.warehouse = {
    getContext: function () {
      var stockMap = {};
      var totalIn = 0;
      var totalOut = 0;
      var noPriceCount = 0;
      var sorted = entries.slice().sort(function (a, b) {
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
      var recent = [];

      for (var i = 0; i < sorted.length; i++) {
        var e = sorted[i];
        var isOut = e.type === "out";
        if (isOut) {
          totalOut += parseNum(e.expense);
        } else {
          var tSum = parseNum(e.total);
          totalIn += tSum;
          if (parseNum(e.price) <= 0) noPriceCount++;
          var pKey = String(e.name || "").trim();
          if (pKey) {
            if (!stockMap[pKey]) stockMap[pKey] = { name: pKey, boxes: 0, units: 0, totalSum: 0, lastPrice: 0, supplier: "" };
            var bx = parseNum(e.boxes);
            var pb = parseNum(e.perBox);
            stockMap[pKey].boxes += bx;
            stockMap[pKey].units += bx * pb;
            stockMap[pKey].totalSum += tSum;
            if (!stockMap[pKey].lastPrice && parseNum(e.price) > 0) stockMap[pKey].lastPrice = parseNum(e.price);
            if (!stockMap[pKey].supplier && e.supplier) stockMap[pKey].supplier = e.supplier;
          }
        }
        if (recent.length < 60) {
          recent.push({
            date: e.date || "",
            type: isOut ? "out" : "in",
            supplier: e.supplier || "",
            name: e.name || "",
            boxes: parseNum(e.boxes),
            perBox: parseNum(e.perBox),
            price: parseNum(e.price),
            total: parseNum(e.total),
            expense: parseNum(e.expense),
            comment: String(e.comment || "").slice(0, 60)
          });
        }
      }

      var prodSummary = [];
      for (var pk in stockMap) {
        if (Object.prototype.hasOwnProperty.call(stockMap, pk)) {
          prodSummary.push(stockMap[pk]);
        }
      }
      prodSummary.sort(function (a, b) { return a.units - b.units; });

      var catProds = (products || []).slice(0, 120).map(function (p) {
        return {
          name: p.name,
          supplier: p.supplier || "",
          perBox: parseNum(p.perBox),
          price: parseNum(p.price)
        };
      });

      return {
        suppliers: (suppliers || []).slice(),
        totals: {
          entriesCount: entries.length,
          productsCount: products.length,
          totalIn: Math.round(totalIn),
          totalOut: Math.round(totalOut),
          balance: Math.round(totalIn - totalOut),
          noPriceCount: noPriceCount
        },
        stockSummary: prodSummary.slice(0, 100),
        products: catProds,
        recentEntries: recent
      };
    },
    findSimilarProducts: function (name) {
      if (typeof findSimilarProductsInCatalog === "function") {
        return findSimilarProductsInCatalog(name).map(function (p) {
          return {
            name: p.name,
            supplier: p.supplier || "",
            perBox: parseNum(p.perBox),
            price: parseNum(p.price)
          };
        });
      }
      var exact = findProductByName(name);
      return exact ? [{ name: exact.name, supplier: exact.supplier || "", perBox: parseNum(exact.perBox), price: parseNum(exact.price) }] : [];
    },
    addWarehouseEntries: function (items) {
      if (!Array.isArray(items) || !items.length) return [];
      var todayIso = toIsoDate(new Date());
      var baseTs = Date.now();
      var created = [];

      for (var i = 0; i < items.length; i++) {
        var r = items[i] || {};
        var isOut = String(r.type || "in").toLowerCase() === "out";
        var dateIso = String(r.date || "").trim() || todayIso;
        var sup = String(r.supplier || "").trim() || (suppliers && suppliers[0]) || "Основной склад";
        var name = String(r.name || "").trim();
        if (!name && !isOut) continue;

        if (sup && suppliers.indexOf(sup) === -1) {
          suppliers.push(sup);
          saveSuppliers();
        }

        var entryObj;
        if (isOut) {
          var expAmt = Math.max(0, Math.round(parseNum(r.expense || r.total || r.price)));
          entryObj = {
            id: "wh_" + (baseTs + i) + "_" + Math.floor(Math.random() * 1000),
            type: "out",
            date: dateIso,
            supplier: sup,
            name: name || "Расход",
            boxes: 0,
            perBox: 0,
            price: 0,
            total: 0,
            expense: expAmt,
            comment: String(r.comment || "").trim(),
            createdAt: baseTs + i
          };
        } else {
          var boxes = Math.max(1, parseNum(r.boxes) || 1);
          var perBox = Math.max(1, parseNum(r.perBox) || 1);
          var price = Math.max(0, parseNum(r.price) || 0);
          var total = Math.round(boxes * perBox * price);

          var prod = findProductByName(name);
          if (!prod) {
            prod = {
              name: name,
              supplier: sup,
              perBox: perBox,
              perBoxDate: dateIso,
              perBoxHistory: [{ value: perBox, date: dateIso }],
              price: price,
              priceDate: dateIso,
              priceHistory: price > 0 ? [{ value: price, date: dateIso }] : [],
              barcodeItem: "",
              barcodeBox: "",
              barcodeItems: [],
              barcodeBoxes: [],
              photoUrl: ""
            };
            products.push(prod);
          } else {
            if (sup && !prod.supplier) prod.supplier = sup;
            if (perBox > 0) {
              prod.perBox = perBox;
              prod.perBoxDate = dateIso;
              prod.perBoxHistory = recordHistoryValue(prod.perBoxHistory, perBox, dateIso);
            }
            if (price > 0) {
              prod.price = price;
              prod.priceDate = dateIso;
              prod.priceHistory = recordHistoryValue(prod.priceHistory, price, dateIso);
            }
          }
          saveProducts();

          entryObj = {
            id: "wh_" + (baseTs + i) + "_" + Math.floor(Math.random() * 1000),
            type: "in",
            date: dateIso,
            supplier: sup,
            name: prod.name,
            boxes: boxes,
            perBox: perBox,
            price: price,
            total: total,
            expense: 0,
            comment: String(r.comment || "").trim(),
            createdAt: baseTs + i
          };
        }

        entries.push(entryObj);
        created.push(entryObj);
        syncWhEntryToCloud(entryObj);
      }

      if (created.length) {
        saveEntries();
        syncWarehouseToGoogleSheets();
        populateDropdowns();
        renderWarehouseTable();
      }
      return created;
    }
  };

  // Инициализация и синхронизация с облаком Supabase
  populateBoxesDropdown();
  populateDropdowns();
  if (window.KASSA_MULTISELECT) {
    window.KASSA_MULTISELECT.enhance(whFilterSupplierSelect);
    window.KASSA_MULTISELECT.enhance(whFilterProductSelect);
    window.KASSA_MULTISELECT.enhance(whFilterPerBoxSelect);
    window.KASSA_MULTISELECT.enhance(whFilterTypeSelect);
  }
  resetForm(false);
  updatePendingUI();
  updateTrashCountUI();
  renderWarehouseTable();
  if (window.KASSA_AUTH && window.KASSA_AUTH.whenAuthenticated) {
    window.KASSA_AUTH.whenAuthenticated(function () {
      syncWarehouseFromCloud();
    });
  } else {
    syncWarehouseFromCloud();
  }
})();
