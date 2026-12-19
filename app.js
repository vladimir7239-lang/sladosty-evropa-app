(function () {
  "use strict";

  var STORAGE_ENTRIES_KEY = "ipad_kassa_entries_v2";
  var STORAGE_SETTINGS_KEY = "ipad_kassa_settings_v2";
  var STORAGE_CLOUD_KEY = "ipad_kassa_cloud_v1";
  var STORAGE_PENDING_GS_KEY = "ipad_kassa_pending_gs_v1";

  var DEFAULT_CLOUD = {
    url: "https://gedsyywzqbfuhsppxwkt.supabase.co",
    key: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdlZHN5eXd6cWJmdWhzcHB4d2t0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU1NDg3OTgsImV4cCI6MjExMTEyNDc5OH0.ormZpTy2xAJh6eXxRGIDTGGBEcx1dKiI5Q41Rn7ZLNA"
  };

  var DEFAULT_SETTINGS = {
    currency: "₸",
    initialBalance: 15000,
    cashiers: ["Айгерим", "Мария", "Елена", "Дамир"],
    terminals: ["Kaspi", "Halyk"],
    salaryFixed: 3000,
    salaryPercent: 5,
    salaryDoubleFixed: true,
    salaryPresets: [0, 3000, 5000, 7000, 8000, 10000, 12000, 15000, 20000],
    ownerPin: "",
    googleSheetsUrl: "https://script.google.com/macros/s/AKfycbyNrvnSbqLyyq_i68fckBCd7zeJtfiAcSGoL5zcAh9AKUS9XKIFiM212iSfeuMpe0ya/exec"
  };

  var settings = loadSettings();
  var entries = loadEntries();
  var cloudConfig = loadCloudConfig();

  // Состояние модальных окон и редактирования
  var activeNumpadInput = null;
  var activeNumpadValue = "";
  var activeListType = null; // "cashiers" | "terminals"
  var editingEntryId = null;
  var activeCalendarInput = null;
  var calendarViewYear = new Date().getFullYear();
  var calendarViewMonth = new Date().getMonth();

  // DOM-элементы
  var brandBadge = document.querySelector(".brand-badge");
  var tabButtons = document.querySelectorAll(".tab-btn");
  var tabPanels = document.querySelectorAll(".tab-panel");

  var headerDateText = document.getElementById("headerDateText");
  var refreshPageBtn = document.getElementById("refreshPageBtn");
  var syncStatusBadge = document.getElementById("syncStatusBadge");
  var openingBalanceBadge = document.getElementById("openingBalanceBadge");

  var shiftForm = document.getElementById("shiftForm");
  var entryDateInput = document.getElementById("entryDateInput");
  var todayDateBtn = document.getElementById("todayDateBtn");
  var duplicateDateAlert = document.getElementById("duplicateDateAlert");
  var duplicateDateText = document.getElementById("duplicateDateText");
  var editExistingDateBtn = document.getElementById("editExistingDateBtn");
  var entryCashierSelect = document.getElementById("entryCashierSelect");
  var entryPartnerSelect = document.getElementById("entryPartnerSelect");
  var manageCashiersBtn = document.getElementById("manageCashiersBtn");

  var cashInput = document.getElementById("cashInput");
  var cashPreview = document.getElementById("cashPreview");

  var terminalsInputsContainer = document.getElementById("terminalsInputsContainer");
  var cardTotalPreview = document.getElementById("cardTotalPreview");
  var manageTerminalsBtn = document.getElementById("manageTerminalsBtn");

  var transfersListContainer = document.getElementById("transfersListContainer");
  var addTransferRowBtn = document.getElementById("addTransferRowBtn");
  var transferTotalPreview = document.getElementById("transferTotalPreview");

  var salaryInputsSingle = document.getElementById("salaryInputsSingle");
  var salaryInputsPair = document.getElementById("salaryInputsPair");
  var salaryCashInput = document.getElementById("salaryCashInput");
  var salaryTransferInput = document.getElementById("salaryTransferInput");
  var salary1CashInput = document.getElementById("salary1CashInput");
  var salary1TransferInput = document.getElementById("salary1TransferInput");
  var salary2CashInput = document.getElementById("salary2CashInput");
  var salary2TransferInput = document.getElementById("salary2TransferInput");
  var salaryLabel1 = document.getElementById("salaryLabel1");
  var salaryLabel2 = document.getElementById("salaryLabel2");
  var salaryPreview = document.getElementById("salaryPreview");
  var salaryCalcLabel = document.getElementById("salaryCalcLabel");
  var salaryDiffBanner = document.getElementById("salaryDiffBanner");
  var applyCalcSalaryBtn = document.getElementById("applyCalcSalaryBtn");
  var editSalaryFormulaBtn = document.getElementById("editSalaryFormulaBtn");

  var expensesListContainer = document.getElementById("expensesListContainer");
  var addExpenseRowBtn = document.getElementById("addExpenseRowBtn");
  var expenseTotalPreview = document.getElementById("expenseTotalPreview");
  var commentInput = document.getElementById("commentInput");

  var calcTotalValue = document.getElementById("calcTotalValue");
  var calcEndBalanceValue = document.getElementById("calcEndBalanceValue");
  var calcBalanceFormula = document.getElementById("calcBalanceFormula");
  var sumPrevBalance = document.getElementById("sumPrevBalance");
  var sumCash = document.getElementById("sumCash");
  var sumCard = document.getElementById("sumCard");
  var sumTransfer = document.getElementById("sumTransfer");
  var sumSalary = document.getElementById("sumSalary");
  var sumSalaryDiffRow = document.getElementById("sumSalaryDiffRow");
  var sumSalaryDiffLabel = document.getElementById("sumSalaryDiffLabel");
  var sumSalaryDiffValue = document.getElementById("sumSalaryDiffValue");
  var sumExpense = document.getElementById("sumExpense");
  var saveToast = document.getElementById("saveToast");
  var resetFormBtn = document.getElementById("resetFormBtn");
  var cancelEditBtn = document.getElementById("cancelEditBtn");
  var submitEntryBtn = document.getElementById("submitEntryBtn");

  var filterFromDate = document.getElementById("filterFromDate");
  var filterToDate = document.getElementById("filterToDate");
  var resetDateFilterBtn = document.getElementById("resetDateFilterBtn");
  var filterCashierSelect = document.getElementById("filterCashierSelect");
  var journalTableBody = document.getElementById("journalTableBody");
  var exportCsvBtn = document.getElementById("exportCsvBtn");
  var printBtn = document.getElementById("printBtn");

  var kpiCash = document.getElementById("kpiCash");
  var kpiCard = document.getElementById("kpiCard");
  var kpiTransfer = document.getElementById("kpiTransfer");
  var kpiTotal = document.getElementById("kpiTotal");
  var kpiSalary = document.getElementById("kpiSalary");
  var kpiSalaryBreakdown = document.getElementById("kpiSalaryBreakdown");
  var kpiSalaryDiff = document.getElementById("kpiSalaryDiff");
  var kpiExpense = document.getElementById("kpiExpense");
  var terminalKpiStrip = document.getElementById("terminalKpiStrip");

  var currencySelect = document.getElementById("currencySelect");
  var initialBalanceInput = document.getElementById("initialBalanceInput");
  var salaryFixedInput = document.getElementById("salaryFixedInput");
  var salaryPercentInput = document.getElementById("salaryPercentInput");
  var ownerPinInput = document.getElementById("ownerPinInput");
  var saveSettingsBtn = document.getElementById("saveSettingsBtn");
  var settingsAddCashierBtn = document.getElementById("settingsAddCashierBtn");
  var settingsAddTerminalBtn = document.getElementById("settingsAddTerminalBtn");
  var settingsCashiersList = document.getElementById("settingsCashiersList");
  var settingsTerminalsList = document.getElementById("settingsTerminalsList");
  var loadDemoBtn = document.getElementById("loadDemoBtn");
  var clearAllBtn = document.getElementById("clearAllBtn");
  var supabaseUrlInput = document.getElementById("supabaseUrlInput");
  var supabaseKeyInput = document.getElementById("supabaseKeyInput");
  var syncCloudBtn = document.getElementById("syncCloudBtn");
  var cloudStatusText = document.getElementById("cloudStatusText");
  var googleSheetsUrlInput = document.getElementById("googleSheetsUrlInput");
  var saveGoogleSheetsBtn = document.getElementById("saveGoogleSheetsBtn");
  var googleSheetsStatusText = document.getElementById("googleSheetsStatusText");

  // Модалка цифровой клавиатуры
  var numpadModal = document.getElementById("numpadModal");
  var numpadTitle = document.getElementById("numpadTitle");
  var numpadDisplay = document.getElementById("numpadDisplay");
  var numpadCloseBtn = document.getElementById("numpadCloseBtn");
  var numpadClearBtn = document.getElementById("numpadClearBtn");
  var numpadNextBtn = document.getElementById("numpadNextBtn");
  var numpadDoneBtn = document.getElementById("numpadDoneBtn");

  // Модалка управления списком
  var listModal = document.getElementById("listModal");
  var listModalTitle = document.getElementById("listModalTitle");
  var listModalCloseBtn = document.getElementById("listModalCloseBtn");
  var listModalAddInput = document.getElementById("listModalAddInput");
  var listModalAddBtn = document.getElementById("listModalAddBtn");
  var listModalItems = document.getElementById("listModalItems");

  // Модалка формулы ЗП
  var salaryFormulaModal = document.getElementById("salaryFormulaModal");
  var salaryFormulaCloseBtn = document.getElementById("salaryFormulaCloseBtn");
  var modalSalaryFixed = document.getElementById("modalSalaryFixed");
  var modalSalaryPercent = document.getElementById("modalSalaryPercent");
  var salaryFormulaSaveBtn = document.getElementById("salaryFormulaSaveBtn");

  // Модалка мини-календаря
  var calendarModal = document.getElementById("calendarModal");
  var calendarModalTitle = document.getElementById("calendarModalTitle");
  var calendarCloseBtn = document.getElementById("calendarCloseBtn");
  var calendarPrevMonthBtn = document.getElementById("calendarPrevMonthBtn");
  var calendarNextMonthBtn = document.getElementById("calendarNextMonthBtn");
  var calendarMonthLabel = document.getElementById("calendarMonthLabel");
  var calendarDaysGrid = document.getElementById("calendarDaysGrid");
  var calendarClearBtn = document.getElementById("calendarClearBtn");
  var calendarTodayBtn = document.getElementById("calendarTodayBtn");

  // Утилиты
  function toIsoDate(dateObj) {
    var y = dateObj.getFullYear();
    var m = String(dateObj.getMonth() + 1);
    var d = String(dateObj.getDate());
    if (m.length < 2) m = "0" + m;
    if (d.length < 2) d = "0" + d;
    return y + "-" + m + "-" + d;
  }

  function addDays(isoDate, delta) {
    var parts = isoDate.split("-");
    var dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    dt.setDate(dt.getDate() + delta);
    return toIsoDate(dt);
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return "";
    var parts = isoDate.split("-");
    if (parts.length !== 3) return isoDate;
    return parts[2] + "." + parts[1] + "." + parts[0];
  }

  function formatPlainNumber(num) {
    var n = Math.round(Number(num) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  }

  function formatMoney(num) {
    var n = Math.round(Number(num) || 0);
    var str = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
    return (n < 0 ? "−" : "") + str + "\u00A0" + settings.currency;
  }

  function parseAmount(val) {
    if (typeof val === "number") return isNaN(val) || val < 0 ? 0 : Math.round(val);
    var cleaned = String(val || "").replace(/[^\d]/g, "");
    var n = parseInt(cleaned, 10);
    return isNaN(n) || n < 0 ? 0 : n;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cloneObject(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // Загрузка и сохранение
  function loadSettings() {
    try {
      var raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (!raw) return cloneObject(DEFAULT_SETTINGS);
      var parsed = JSON.parse(raw);
      return {
        currency: parsed.currency || DEFAULT_SETTINGS.currency,
        initialBalance: typeof parsed.initialBalance === "number" ? parsed.initialBalance : DEFAULT_SETTINGS.initialBalance,
        cashiers: Array.isArray(parsed.cashiers) && parsed.cashiers.length ? parsed.cashiers : DEFAULT_SETTINGS.cashiers.slice(),
        terminals: Array.isArray(parsed.terminals) && parsed.terminals.length ? parsed.terminals : DEFAULT_SETTINGS.terminals.slice(),
        salaryFixed: typeof parsed.salaryFixed === "number" ? parsed.salaryFixed : DEFAULT_SETTINGS.salaryFixed,
        salaryPercent: typeof parsed.salaryPercent === "number" ? parsed.salaryPercent : DEFAULT_SETTINGS.salaryPercent,
        salaryDoubleFixed: parsed.salaryDoubleFixed !== false,
        salaryPresets: Array.isArray(parsed.salaryPresets) && parsed.salaryPresets.length ? parsed.salaryPresets : DEFAULT_SETTINGS.salaryPresets.slice(),
        ownerPin: typeof parsed.ownerPin === "string" ? parsed.ownerPin : "",
        googleSheetsUrl: typeof parsed.googleSheetsUrl === "string" && parsed.googleSheetsUrl ? parsed.googleSheetsUrl : DEFAULT_SETTINGS.googleSheetsUrl
      };
    } catch (e) {
      return cloneObject(DEFAULT_SETTINGS);
    }
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
  }

  function createDemoEntries() {
    var today = toIsoDate(new Date());
    return [
      {
        id: "d1",
        date: addDays(today, -4),
        cashier: "Айгерим",
        cash: 42000,
        terminals: { "Kaspi": 65000, "Halyk": 28000 },
        transfer: 12000,
        transferFrom: "Серик К.",
        salary: 8000,
        expense: 2500,
        comment: "Пакеты и чековая лента",
        createdAt: 1
      },
      {
        id: "d2",
        date: addDays(today, -3),
        cashier: "Мария",
        cash: 38500,
        terminals: { "Kaspi": 74000, "Halyk": 19500 },
        transfer: 8500,
        transferFrom: "Алия М.",
        salary: 8000,
        expense: 0,
        comment: "",
        createdAt: 2
      },
      {
        id: "d3",
        date: addDays(today, -2),
        cashier: "Елена",
        cash: 51000,
        terminals: { "Kaspi": 82000, "Halyk": 31000 },
        transfer: 15000,
        transferFrom: "Нурлан",
        salary: 10000,
        expense: 4000,
        comment: "Доставка товара",
        createdAt: 3
      },
      {
        id: "d4",
        date: addDays(today, -1),
        cashier: "Дамир",
        cash: 46500,
        terminals: { "Kaspi": 71000, "Halyk": 24000 },
        transfer: 9000,
        transferFrom: "Ольга С.",
        salary: 8000,
        expense: 1500,
        comment: "Вода в кулер",
        createdAt: 4
      }
    ];
  }

  function loadEntries() {
    try {
      var raw = localStorage.getItem(STORAGE_ENTRIES_KEY);
      if (!raw) {
        var demo = createDemoEntries();
        localStorage.setItem(STORAGE_ENTRIES_KEY, JSON.stringify(demo));
        return demo;
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return createDemoEntries();
    }
  }

  function saveEntries() {
    localStorage.setItem(STORAGE_ENTRIES_KEY, JSON.stringify(entries));
  }

  // Облачная синхронизация (Supabase REST)
  function loadCloudConfig() {
    try {
      var raw = localStorage.getItem(STORAGE_CLOUD_KEY);
      if (!raw) return { url: DEFAULT_CLOUD.url, key: DEFAULT_CLOUD.key };
      var parsed = JSON.parse(raw);
      return {
        url: String(parsed.url || DEFAULT_CLOUD.url).replace(/\/+$/, ""),
        key: String(parsed.key || DEFAULT_CLOUD.key).trim()
      };
    } catch (e) {
      return { url: DEFAULT_CLOUD.url, key: DEFAULT_CLOUD.key };
    }
  }

  function saveCloudConfig() {
    localStorage.setItem(STORAGE_CLOUD_KEY, JSON.stringify(cloudConfig));
  }

  function isCloudConfigured() {
    return Boolean(cloudConfig.url && cloudConfig.key);
  }

  function setSyncStatus(mode, message) {
    syncStatusBadge.classList.remove("is-cloud", "is-error");
    if (mode === "cloud") {
      syncStatusBadge.classList.add("is-cloud");
      syncStatusBadge.textContent = "Облако ✓";
    } else if (mode === "syncing") {
      syncStatusBadge.classList.add("is-cloud");
      syncStatusBadge.textContent = "Синхр...";
    } else if (mode === "error") {
      syncStatusBadge.classList.add("is-error");
      syncStatusBadge.textContent = "Офлайн";
    } else {
      syncStatusBadge.textContent = "Локально";
    }
    if (cloudStatusText && message) {
      cloudStatusText.textContent = message;
    }
  }

  function cloudFetch(path, method, body) {
    var getToken =
      window.KASSA_AUTH && window.KASSA_AUTH.ensureValidToken
        ? window.KASSA_AUTH.ensureValidToken()
        : Promise.resolve(cloudConfig.key);

    return getToken.then(function (authToken) {
      var headers = {
        "apikey": cloudConfig.key,
        "Authorization": "Bearer " + authToken,
        "Content-Type": "application/json"
      };
      if (method === "POST" || method === "PATCH") {
        headers["Prefer"] = "resolution=merge-duplicates,return=representation";
      }
      return fetch(cloudConfig.url + "/rest/v1/" + path, {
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

  function mapEntryToCloud(item) {
    return {
      id: item.id,
      date: item.date,
      cashier: item.cashier,
      cash: parseAmount(item.cash),
      terminals: item.terminals || {},
      transfer: parseAmount(item.transfer),
      transfer_from: item.transferFrom || "",
      salary: parseAmount(item.salary),
      salary_from_cash: item.salaryFromCash !== false,
      salary_breakdown: item.salaryBreakdown || null,
      expense: parseAmount(item.expense),
      comment: item.comment || "",
      created_at: item.createdAt || Date.now()
    };
  }

  function mapCloudToEntry(row) {
    return {
      id: row.id,
      date: row.date,
      cashier: row.cashier,
      cash: parseAmount(row.cash),
      terminals: row.terminals || {},
      transfer: parseAmount(row.transfer),
      transferFrom: row.transfer_from || "",
      salary: parseAmount(row.salary),
      salaryFromCash: row.salary_from_cash !== false,
      salaryBreakdown: row.salary_breakdown || null,
      expense: parseAmount(row.expense),
      comment: row.comment || "",
      createdAt: Number(row.created_at) || 0
    };
  }

  function cloudUpsertEntry(item) {
    if (!isCloudConfigured()) return Promise.resolve();
    setSyncStatus("syncing");
    return cloudFetch("kassa_entries", "POST", mapEntryToCloud(item))
      .then(function () {
        setSyncStatus("cloud", "Синхронизировано с облаком");
      })
      .catch(function (err) {
        setSyncStatus("error", "Ошибка облака: " + err.message);
      });
  }

  function cloudDeleteEntry(id) {
    if (!isCloudConfigured()) return Promise.resolve();
    setSyncStatus("syncing");
    return cloudFetch("kassa_entries?id=eq." + encodeURIComponent(id), "DELETE")
      .then(function () {
        setSyncStatus("cloud", "Удалено в облаке");
      })
      .catch(function (err) {
        setSyncStatus("error", "Ошибка облака: " + err.message);
      });
  }

  function withTimeout(promise, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) {
          done = true;
          resolve();
        }
      }, ms);
      promise.then(
        function (val) {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve(val);
          }
        },
        function () {
          if (!done) {
            done = true;
            clearTimeout(timer);
            resolve();
          }
        }
      );
    });
  }

  function syncToGoogleSheets() {
    var url = String(settings.googleSheetsUrl || "").trim();
    if (!url) return Promise.resolve();

    var ledger = computeLedger();
    var rows = ledger.rows.map(function (r) {
      var expText = formatMultiItemsLines(r.expenses).join("; ");
      var fullComment = [expText, r.comment].filter(Boolean).join(" | ");
      return {
        date: formatDisplayDate(r.date),
        cashier: r.cashier,
        cash: r.cash,
        cardTotal: r.cardTotal,
        terminalsText: formatTerminalsBreakdown(r.terminals),
        transfer: r.transfer,
        transferFrom: formatMultiItemsLines(r.transfers).join("; ") || r.transferFrom,
        total: r.total,
        salary: r.salary,
        salaryBreakdownText: r.salaryBreakdown ? formatTerminalsBreakdown(r.salaryBreakdown) : "",
        salaryFromCash: r.salaryFromCash,
        expense: r.expense,
        endBalance: r.endBalance,
        comment: fullComment
      };
    });

    if (googleSheetsStatusText) {
      googleSheetsStatusText.textContent = "Отправка в Google Таблицу...";
    }

    return fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ rows: rows })
    })
      .then(function () {
        if (googleSheetsStatusText) {
          googleSheetsStatusText.textContent = "Выгружено в Google Таблицу (" + rows.length + " зап.)";
        }
      })
      .catch(function (err) {
        if (googleSheetsStatusText) {
          googleSheetsStatusText.textContent = "Ошибка выгрузки: " + err.message;
        }
      });
  }

  function cloudClearAllEntries() {
    if (!isCloudConfigured()) return Promise.resolve();
    setSyncStatus("syncing");
    return cloudFetch("kassa_entries?id=neq.__none__", "DELETE")
      .then(function () {
        setSyncStatus("cloud", "Журнал очищен в облаке");
      })
      .catch(function (err) {
        setSyncStatus("error", "Ошибка облака: " + err.message);
      });
  }

  function cloudUpsertSettings() {
    if (!isCloudConfigured()) return Promise.resolve();
    setSyncStatus("syncing");
    return cloudFetch("kassa_settings", "POST", {
      id: "main",
      data: settings,
      updated_at: Date.now()
    })
      .then(function () {
        setSyncStatus("cloud", "Настройки сохранены в облаке");
      })
      .catch(function (err) {
        setSyncStatus("error", "Ошибка облака: " + err.message);
      });
  }

  function cloudSyncAll(pushLocalIfEmpty) {
    if (!isCloudConfigured()) {
      setSyncStatus("local", "Режим: только локально на этом устройстве");
      return Promise.resolve();
    }
    setSyncStatus("syncing", "Загрузка данных из облака...");
    return Promise.all([
      cloudFetch("kassa_settings?id=eq.main", "GET"),
      cloudFetch("kassa_entries?order=date.asc,created_at.asc", "GET")
    ])
      .then(function (results) {
        var remoteSettingsRows = results[0] || [];
        var remoteEntryRows = results[1] || [];

        if (remoteSettingsRows.length === 0 && pushLocalIfEmpty) {
          return cloudUpsertSettings().then(function () {
            if (entries.length > 0) {
              var payload = entries.map(mapEntryToCloud);
              return cloudFetch("kassa_entries", "POST", payload);
            }
          }).then(function () {
            setSyncStatus("cloud", "Облако подключено! Локальные данные загружены.");
          });
        }

        if (remoteSettingsRows.length > 0 && remoteSettingsRows[0].data) {
          var sData = remoteSettingsRows[0].data;
          settings = {
            currency: sData.currency || DEFAULT_SETTINGS.currency,
            initialBalance: typeof sData.initialBalance === "number" ? sData.initialBalance : DEFAULT_SETTINGS.initialBalance,
            cashiers: Array.isArray(sData.cashiers) && sData.cashiers.length ? sData.cashiers : DEFAULT_SETTINGS.cashiers.slice(),
            terminals: Array.isArray(sData.terminals) && sData.terminals.length ? sData.terminals : DEFAULT_SETTINGS.terminals.slice(),
            salaryFixed: typeof sData.salaryFixed === "number" ? sData.salaryFixed : DEFAULT_SETTINGS.salaryFixed,
            salaryPercent: typeof sData.salaryPercent === "number" ? sData.salaryPercent : DEFAULT_SETTINGS.salaryPercent,
            salaryDoubleFixed: sData.salaryDoubleFixed !== false,
            salaryPresets: Array.isArray(sData.salaryPresets) && sData.salaryPresets.length ? sData.salaryPresets : DEFAULT_SETTINGS.salaryPresets.slice(),
            ownerPin: typeof sData.ownerPin === "string" ? sData.ownerPin : "",
            googleSheetsUrl: typeof sData.googleSheetsUrl === "string" && sData.googleSheetsUrl ? sData.googleSheetsUrl : DEFAULT_SETTINGS.googleSheetsUrl
          };
          saveSettings();
        }

        if (remoteEntryRows.length > 0 || !pushLocalIfEmpty) {
          entries = remoteEntryRows.map(mapCloudToEntry);
          saveEntries();
        }

        populateCashierSelects();
        renderTerminalInputs();
        checkDuplicateDate();
        updateLiveCalculation();
        renderJournal();
        renderSettingsForm();
        setSyncStatus("cloud", "Синхронизировано (" + entries.length + " зап.)");

        try {
          if (localStorage.getItem(STORAGE_PENDING_GS_KEY) === "1") {
            localStorage.removeItem(STORAGE_PENDING_GS_KEY);
            syncToGoogleSheets();
          }
        } catch (e) {}
      })
      .catch(function (err) {
        setSyncStatus("error", "Не удалось подключиться: " + err.message);
      });
  }

  // Пересчёт суммы безнала по терминалам (игнорируем служебные ключи __*)
  function sumTerminalsObject(terminalsObj) {
    if (!terminalsObj) return 0;
    var sum = 0;
    for (var key in terminalsObj) {
      if (Object.prototype.hasOwnProperty.call(terminalsObj, key) && key.indexOf("__") !== 0) {
        sum += parseAmount(terminalsObj[key]);
      }
    }
    return sum;
  }

  function formatTerminalsBreakdown(terminalsObj) {
    if (!terminalsObj) return "";
    var parts = [];
    for (var key in terminalsObj) {
      if (Object.prototype.hasOwnProperty.call(terminalsObj, key) && key.indexOf("__") !== 0) {
        var val = parseAmount(terminalsObj[key]);
        if (val > 0) {
          parts.push(key + ": " + formatPlainNumber(val));
        }
      }
    }
    return parts.join(", ");
  }

  function sumMultiItems(list) {
    var s = 0;
    for (var i = 0; i < list.length; i++) {
      s += parseAmount(list[i].amount);
    }
    return s;
  }

  function formatMultiItemsLines(list, emptyNotePrefix) {
    if (!list || !list.length) return [];
    var lines = [];
    for (var i = 0; i < list.length; i++) {
      var amt = parseAmount(list[i].amount);
      var note = String(list[i].note || list[i].from || list[i].reason || "").trim();
      if (amt > 0 || note) {
        var label = formatPlainNumber(amt);
        if (note) {
          label += " (" + note + ")";
        } else if (emptyNotePrefix) {
          label = emptyNotePrefix + label;
        }
        lines.push(label);
      }
    }
    return lines;
  }

  // Пересчет цепочки остатков в хронологическом порядке
  function computeLedger() {
    var sorted = entries.slice().sort(function (a, b) {
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });

    var runningBalance = settings.initialBalance;
    var rows = [];

    for (var i = 0; i < sorted.length; i++) {
      var item = sorted[i];
      var cash = parseAmount(item.cash);
      var cardTotal = item.terminals ? sumTerminalsObject(item.terminals) : parseAmount(item.card);

      var transfersArr = null;
      if (Array.isArray(item.transfers) && item.transfers.length) {
        transfersArr = item.transfers;
      } else if (item.terminals && Array.isArray(item.terminals.__transfers) && item.terminals.__transfers.length) {
        transfersArr = item.terminals.__transfers;
      } else if (parseAmount(item.transfer) > 0 || item.transferFrom) {
        transfersArr = [{ amount: parseAmount(item.transfer), note: item.transferFrom || "" }];
      } else {
        transfersArr = [];
      }

      var expensesArr = null;
      if (Array.isArray(item.expenses) && item.expenses.length) {
        expensesArr = item.expenses;
      } else if (item.terminals && Array.isArray(item.terminals.__expenses) && item.terminals.__expenses.length) {
        expensesArr = item.terminals.__expenses;
      } else if (parseAmount(item.expense) > 0) {
        expensesArr = [{ amount: parseAmount(item.expense), note: "" }];
      } else {
        expensesArr = [];
      }

      var transfer = transfersArr.length ? sumMultiItems(transfersArr) : parseAmount(item.transfer);
      var salary = parseAmount(item.salary);
      var salarySplit = item.salarySplit || (item.terminals && item.terminals.__salarySplit) || null;
      var salaryCalculated = (salarySplit && typeof salarySplit.calculated === "number") ? parseAmount(salarySplit.calculated) : null;
      var salaryDiff = salaryCalculated !== null ? (salaryCalculated - salary) : 0;
      var salaryCash = salarySplit ? parseAmount(salarySplit.cashTotal) : (item.salaryFromCash !== false ? salary : 0);
      var salaryTransfer = salarySplit ? parseAmount(salarySplit.transferTotal) : (salary - salaryCash);
      var salaryDeducted = salaryCash;
      var salaryFromCash = salaryCash > 0;
      var expense = expensesArr.length ? sumMultiItems(expensesArr) : parseAmount(item.expense);
      var total = cash + cardTotal + transfer;
      var endBalance = runningBalance + cash - salaryDeducted - expense;

      rows.push({
        id: item.id,
        date: item.date,
        cashier: item.cashier,
        cash: cash,
        terminals: item.terminals || {},
        cardTotal: cardTotal,
        transfer: transfer,
        transferFrom: item.transferFrom || "",
        transfers: transfersArr,
        total: total,
        salary: salary,
        salaryCalculated: salaryCalculated,
        salaryDiff: salaryDiff,
        salaryCash: salaryCash,
        salaryTransfer: salaryTransfer,
        salaryFromCash: salaryFromCash,
        salaryBreakdown: item.salaryBreakdown || null,
        salarySplit: salarySplit,
        expense: expense,
        expenses: expensesArr,
        endBalance: endBalance,
        comment: item.comment || ""
      });

      runningBalance = endBalance;
    }

    return {
      rows: rows,
      latestBalance: runningBalance
    };
  }

  function getDateValue(inputEl) {
    return inputEl.getAttribute("data-iso") || "";
  }

  function setDateValue(inputEl, isoDate) {
    if (!isoDate) {
      inputEl.setAttribute("data-iso", "");
      inputEl.value = "";
      return;
    }
    inputEl.setAttribute("data-iso", isoDate);
    inputEl.value = formatDisplayDate(isoDate);
  }

  // Инициализация даты (по умолчанию сегодня)
  function initDatePicker() {
    var today = toIsoDate(new Date());
    setDateValue(entryDateInput, today);
    headerDateText.textContent = formatDisplayDate(today);
  }

  // Сотрудники
  function populateCashierSelects() {
    var prevEntryVal = entryCashierSelect.value;
    var prevPartnerVal = entryPartnerSelect.value;
    var prevFilterVal = filterCashierSelect.value;

    entryCashierSelect.innerHTML = "";
    entryPartnerSelect.innerHTML = "";
    filterCashierSelect.innerHTML = "";

    var nonePartnerOpt = document.createElement("option");
    nonePartnerOpt.value = "";
    nonePartnerOpt.textContent = "Один";
    entryPartnerSelect.appendChild(nonePartnerOpt);

    var allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "Все сотрудники";
    filterCashierSelect.appendChild(allOpt);

    for (var i = 0; i < settings.cashiers.length; i++) {
      var name = settings.cashiers[i];

      var opt1 = document.createElement("option");
      opt1.value = name;
      opt1.textContent = name;
      entryCashierSelect.appendChild(opt1);

      var optP = document.createElement("option");
      optP.value = name;
      optP.textContent = "+ " + name;
      entryPartnerSelect.appendChild(optP);

      var opt2 = document.createElement("option");
      opt2.value = name;
      opt2.textContent = name;
      filterCashierSelect.appendChild(opt2);
    }

    if (prevEntryVal && settings.cashiers.indexOf(prevEntryVal) !== -1) {
      entryCashierSelect.value = prevEntryVal;
    }
    if (prevPartnerVal && settings.cashiers.indexOf(prevPartnerVal) !== -1) {
      entryPartnerSelect.value = prevPartnerVal;
    }
    if (prevFilterVal && (prevFilterVal === "all" || settings.cashiers.indexOf(prevFilterVal) !== -1)) {
      filterCashierSelect.value = prevFilterVal;
    }
  }

  // Поля терминалов
  function renderTerminalInputs() {
    var oldValues = {};
    var existingInputs = terminalsInputsContainer.querySelectorAll(".terminal-amount-input");
    for (var i = 0; i < existingInputs.length; i++) {
      oldValues[existingInputs[i].getAttribute("data-terminal")] = existingInputs[i].getAttribute("data-raw") || "";
    }

    terminalsInputsContainer.innerHTML = "";
    for (var j = 0; j < settings.terminals.length; j++) {
      var termName = settings.terminals[j];
      var wrap = document.createElement("div");
      wrap.className = "terminal-field";

      var lbl = document.createElement("label");
      lbl.textContent = termName;

      var fieldWrap = document.createElement("div");
      fieldWrap.className = "currency-field";

      var inp = document.createElement("input");
      inp.type = "text";
      inp.readOnly = true;
      inp.className = "ui-input ui-input-amount has-currency numpad-trigger terminal-amount-input";
      inp.setAttribute("data-terminal", termName);
      inp.setAttribute("data-label", "Безнал: " + termName);
      inp.placeholder = "0";

      if (oldValues[termName]) {
        inp.setAttribute("data-raw", oldValues[termName]);
        inp.value = formatPlainNumber(oldValues[termName]);
        inp.classList.add("is-filled");
      }

      var suffix = document.createElement("span");
      suffix.className = "currency-suffix";
      suffix.textContent = settings.currency;

      fieldWrap.appendChild(inp);
      fieldWrap.appendChild(suffix);

      wrap.appendChild(lbl);
      wrap.appendChild(fieldWrap);
      terminalsInputsContainer.appendChild(wrap);
    }
  }

  // Множественные строки для Переводов и Расходов
  function createMultiRow(containerEl, kind, amount, note) {
    var row = document.createElement("div");
    row.className = "multi-row-item";

    var amtField = document.createElement("div");
    amtField.className = "currency-field";

    var amtInput = document.createElement("input");
    amtInput.type = "text";
    amtInput.readOnly = true;
    amtInput.className = "ui-input ui-input-amount has-currency numpad-trigger multi-amount-input";
    amtInput.setAttribute("data-label", kind === "transfer" ? "Перевод / Перечисление" : "Доп. расход");
    amtInput.placeholder = "0";
    if (parseAmount(amount) > 0) {
      amtInput.setAttribute("data-raw", String(parseAmount(amount)));
      amtInput.value = formatPlainNumber(amount);
      amtInput.classList.add("is-filled");
    }

    var suffix = document.createElement("span");
    suffix.className = "currency-suffix";
    suffix.textContent = settings.currency;

    amtField.appendChild(amtInput);
    amtField.appendChild(suffix);

    var noteInput = document.createElement("input");
    noteInput.type = "text";
    noteInput.className = "ui-input multi-note-input";
    noteInput.placeholder = kind === "transfer" ? "От кого (имя / организация)" : "За что (причина расхода)";
    noteInput.value = note || "";

    var removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn-remove-row";
    removeBtn.title = "Удалить строку";
    removeBtn.textContent = "✕";
    removeBtn.addEventListener("click", function () {
      if (containerEl.children.length <= 1) {
        amtInput.value = "";
        amtInput.setAttribute("data-raw", "");
        amtInput.classList.remove("is-filled");
        noteInput.value = "";
      } else {
        containerEl.removeChild(row);
      }
      updateLiveCalculation();
    });

    row.appendChild(amtField);
    row.appendChild(noteInput);
    row.appendChild(removeBtn);
    containerEl.appendChild(row);
  }

  function readMultiRows(containerEl) {
    var list = [];
    var rows = containerEl.querySelectorAll(".multi-row-item");
    for (var i = 0; i < rows.length; i++) {
      var amtEl = rows[i].querySelector(".multi-amount-input");
      var noteEl = rows[i].querySelector(".multi-note-input");
      var amt = parseAmount(amtEl.getAttribute("data-raw") || amtEl.value);
      var note = String(noteEl.value || "").trim();
      if (amt > 0 || note) {
        list.push({ amount: amt, note: note });
      }
    }
    return list;
  }

  function initMultiRowLists() {
    if (transfersListContainer.children.length === 0) {
      createMultiRow(transfersListContainer, "transfer", 0, "");
    }
    if (expensesListContainer.children.length === 0) {
      createMultiRow(expensesListContainer, "expense", 0, "");
    }
  }

  function getTerminalsValues() {
    var result = {};
    var inputs = terminalsInputsContainer.querySelectorAll(".terminal-amount-input");
    for (var i = 0; i < inputs.length; i++) {
      var name = inputs[i].getAttribute("data-terminal");
      result[name] = parseAmount(inputs[i].getAttribute("data-raw") || inputs[i].value);
    }
    return result;
  }

  function isPairShift() {
    return Boolean(entryPartnerSelect.value && entryPartnerSelect.value !== entryCashierSelect.value);
  }

  function computeSalaryFromFormula(totalRevenue) {
    var fix = parseAmount(settings.salaryFixed);
    var pct = Number(settings.salaryPercent) || 0;
    return Math.round(fix + (totalRevenue * pct) / 100);
  }

  // Живой расчёт
  function getOpeningBalanceForForm() {
    var ledger = computeLedger();
    if (!editingEntryId) return ledger.latestBalance;

    var prevBal = settings.initialBalance;
    for (var i = 0; i < ledger.rows.length; i++) {
      if (ledger.rows[i].id === editingEntryId) {
        return prevBal;
      }
      prevBal = ledger.rows[i].endBalance;
    }
    return ledger.latestBalance;
  }

  function syncSalaryModeUI() {
    if (isPairShift()) {
      var n1 = entryCashierSelect.value || "Сотрудник 1";
      var n2 = entryPartnerSelect.value || "Сотрудник 2";
      salaryInputsSingle.classList.add("hidden");
      salaryInputsPair.classList.remove("hidden");
      salaryLabel1.textContent = n1;
      salaryLabel2.textContent = n2;
      salary1CashInput.setAttribute("data-label", n1 + " — ЗП наличными");
      salary1TransferInput.setAttribute("data-label", n1 + " — ЗП переводом");
      salary2CashInput.setAttribute("data-label", n2 + " — ЗП наличными");
      salary2TransferInput.setAttribute("data-label", n2 + " — ЗП переводом");
    } else {
      salaryInputsSingle.classList.remove("hidden");
      salaryInputsPair.classList.add("hidden");
    }
  }

  function getFormSalaryValues() {
    var pair = isPairShift();
    if (pair) {
      var n1 = entryCashierSelect.value || "Сотрудник 1";
      var n2 = entryPartnerSelect.value || "Сотрудник 2";
      var c1 = parseAmount(salary1CashInput.getAttribute("data-raw") || salary1CashInput.value);
      var t1 = parseAmount(salary1TransferInput.getAttribute("data-raw") || salary1TransferInput.value);
      var c2 = parseAmount(salary2CashInput.getAttribute("data-raw") || salary2CashInput.value);
      var t2 = parseAmount(salary2TransferInput.getAttribute("data-raw") || salary2TransferInput.value);
      var breakdown = {};
      breakdown[n1] = c1 + t1;
      breakdown[n2] = c2 + t2;
      var byPerson = {};
      byPerson[n1] = { cash: c1, transfer: t1 };
      byPerson[n2] = { cash: c2, transfer: t2 };
      return {
        total: c1 + t1 + c2 + t2,
        cashTotal: c1 + c2,
        transferTotal: t1 + t2,
        breakdown: breakdown,
        split: { cashTotal: c1 + c2, transferTotal: t1 + t2, byPerson: byPerson }
      };
    }
    var sc = parseAmount(salaryCashInput.getAttribute("data-raw") || salaryCashInput.value);
    var st = parseAmount(salaryTransferInput.getAttribute("data-raw") || salaryTransferInput.value);
    return {
      total: sc + st,
      cashTotal: sc,
      transferTotal: st,
      breakdown: null,
      split: { cashTotal: sc, transferTotal: st, byPerson: null }
    };
  }

  function updateLiveCalculation() {
    syncSalaryModeUI();
    var prevBalance = getOpeningBalanceForForm();

    var cash = parseAmount(cashInput.getAttribute("data-raw") || cashInput.value);
    var terminalsObj = getTerminalsValues();
    var cardTotal = sumTerminalsObject(terminalsObj);
    var transfersList = readMultiRows(transfersListContainer);
    var transfer = sumMultiItems(transfersList);
    var total = cash + cardTotal + transfer;

    var pair = isPairShift();
    var calculatedSalary = computeSalaryFromFormula(total);
    var sal = getFormSalaryValues();
    var salary = sal.total;
    var salaryDeducted = sal.cashTotal;
    var expensesList = readMultiRows(expensesListContainer);
    var expense = sumMultiItems(expensesList);

    var endBalance = prevBalance + cash - salaryDeducted - expense;

    if (pair) {
      salaryCalcLabel.textContent = "На двоих: " + formatMoney(calculatedSalary) + " (по " + formatMoney(Math.round(calculatedSalary / 2)) + ")";
      applyCalcSalaryBtn.textContent = "Забрали (" + formatMoney(calculatedSalary) + ")";
    } else {
      salaryCalcLabel.textContent = "Расчёт: " + formatMoney(calculatedSalary);
      applyCalcSalaryBtn.textContent = "Забрала (" + formatMoney(calculatedSalary) + ")";
    }

    if (brandBadge) brandBadge.textContent = settings.currency;
    var suffixes = document.querySelectorAll(".currency-suffix");
    for (var s = 0; s < suffixes.length; s++) {
      suffixes[s].textContent = settings.currency;
    }
    var amountFields = document.querySelectorAll(".ui-input-amount");
    for (var af = 0; af < amountFields.length; af++) {
      var hasVal = parseAmount(amountFields[af].getAttribute("data-raw") || amountFields[af].value) > 0;
      amountFields[af].classList.toggle("is-filled", hasVal);
    }
    openingBalanceBadge.textContent = formatMoney(prevBalance);

    cashPreview.textContent = formatMoney(cash);
    cardTotalPreview.textContent = "Итого: " + formatMoney(cardTotal);
    transferTotalPreview.textContent = "Итого: " + formatMoney(transfer);
    salaryPreview.textContent = formatMoney(salary);
    expenseTotalPreview.textContent = "Итого: " + formatMoney(expense);

    calcTotalValue.textContent = formatMoney(total);
    calcEndBalanceValue.textContent = formatMoney(endBalance);
    calcBalanceFormula.textContent =
      formatPlainNumber(prevBalance) +
      " + " +
      formatPlainNumber(cash) +
      " − " +
      formatPlainNumber(salaryDeducted) +
      " − " +
      formatPlainNumber(expense);

    sumPrevBalance.textContent = formatMoney(prevBalance);
    sumCash.textContent = formatMoney(cash);
    sumCard.textContent = formatMoney(cardTotal);
    sumTransfer.textContent = formatMoney(transfer);
    if (sal.transferTotal > 0 && sal.cashTotal > 0) {
      sumSalary.textContent = formatMoney(salary) + " (нал " + formatPlainNumber(sal.cashTotal) + ")";
    } else if (sal.transferTotal > 0 && sal.cashTotal === 0) {
      sumSalary.textContent = formatMoney(salary) + " (перевод)";
    } else {
      sumSalary.textContent = formatMoney(salary);
    }

    var diff = calculatedSalary - salary;
    salaryDiffBanner.classList.remove("hidden", "is-debt", "is-overpay", "is-exact");
    sumSalaryDiffRow.classList.remove("hidden");
    if (salary === 0) {
      salaryDiffBanner.classList.add("hidden");
      sumSalaryDiffRow.classList.add("hidden");
    } else if (diff > 0) {
      salaryDiffBanner.classList.add("is-debt");
      salaryDiffBanner.textContent = "Долг за нами: " + formatMoney(diff) + " (расчёт " + formatMoney(calculatedSalary) + ")";
      sumSalaryDiffLabel.textContent = "Долг по ЗП (за нами)";
      sumSalaryDiffValue.textContent = formatMoney(diff);
      sumSalaryDiffValue.style.color = "#dc2626";
    } else if (diff < 0) {
      var over = Math.abs(diff);
      salaryDiffBanner.classList.add("is-overpay");
      salaryDiffBanner.textContent = "Взяли больше расчётной на " + formatMoney(over);
      sumSalaryDiffLabel.textContent = "Переплата по ЗП";
      sumSalaryDiffValue.textContent = "+" + formatMoney(over);
      sumSalaryDiffValue.style.color = "#0c4a6e";
    } else {
      salaryDiffBanner.classList.add("is-exact");
      salaryDiffBanner.textContent = "Выдано ровно по расчёту ✓";
      sumSalaryDiffRow.classList.add("hidden");
    }

    sumExpense.textContent = formatMoney(expense);
  }

  // Фильтрация строк журнала
  function getFilteredLedgerRows() {
    var ledger = computeLedger();
    var fromDate = getDateValue(filterFromDate);
    var toDate = getDateValue(filterToDate);
    var selectedCashiers = window.KASSA_MULTISELECT
      ? window.KASSA_MULTISELECT.getValues(filterCashierSelect)
      : (filterCashierSelect.value && filterCashierSelect.value !== "all" ? [filterCashierSelect.value] : []);

    var filtered = [];
    for (var i = ledger.rows.length - 1; i >= 0; i--) {
      var row = ledger.rows[i];
      if (fromDate && row.date < fromDate) continue;
      if (toDate && row.date > toDate) continue;
      if (selectedCashiers.length > 0) {
        var names = String(row.cashier || "").split(" + ");
        var matchedCashier = false;
        for (var ci = 0; ci < selectedCashiers.length; ci++) {
          if (names.indexOf(selectedCashiers[ci]) !== -1) {
            matchedCashier = true;
            break;
          }
        }
        if (!matchedCashier) continue;
      }
      filtered.push(row);
    }
    return filtered;
  }

  // Таблица журнала
  function renderJournal() {
    var filtered = getFilteredLedgerRows();

    var sumCashVal = 0;
    var sumCardVal = 0;
    var sumTransferVal = 0;
    var sumTotalVal = 0;
    var sumSalaryVal = 0;
    var sumSalaryDiffVal = 0;
    var hasSalaryDiff = false;
    var sumExpenseVal = 0;
    var salaryByPerson = {};
    var terminalTotals = {};
    for (var tIdx = 0; tIdx < settings.terminals.length; tIdx++) {
      terminalTotals[settings.terminals[tIdx]] = 0;
    }

    journalTableBody.innerHTML = "";

    if (filtered.length === 0) {
      var emptyTr = document.createElement("tr");
      var emptyTd = document.createElement("td");
      emptyTd.colSpan = 10;
      emptyTd.className = "empty-state";
      emptyTd.textContent = "Записей за выбранный период пока нет.";
      emptyTr.appendChild(emptyTd);
      journalTableBody.appendChild(emptyTr);
    } else {
      for (var j = 0; j < filtered.length; j++) {
        var r = filtered[j];
        sumCashVal += r.cash;
        sumCardVal += r.cardTotal;
        sumTransferVal += r.transfer;
        sumTotalVal += r.total;
        sumSalaryVal += r.salary;
        if (r.salaryCalculated !== null) {
          sumSalaryDiffVal += r.salaryDiff;
          hasSalaryDiff = true;
        }
        sumExpenseVal += r.expense;

        if (r.terminals) {
          for (var tKey in r.terminals) {
            if (Object.prototype.hasOwnProperty.call(r.terminals, tKey) && tKey.indexOf("__") !== 0) {
              if (!Object.prototype.hasOwnProperty.call(terminalTotals, tKey)) {
                terminalTotals[tKey] = 0;
              }
              terminalTotals[tKey] += parseAmount(r.terminals[tKey]);
            }
          }
        }

        if (r.salaryBreakdown) {
          for (var sPerson in r.salaryBreakdown) {
            if (Object.prototype.hasOwnProperty.call(r.salaryBreakdown, sPerson)) {
              salaryByPerson[sPerson] = (salaryByPerson[sPerson] || 0) + parseAmount(r.salaryBreakdown[sPerson]);
            }
          }
        } else if (r.salary > 0) {
          var singleName = String(r.cashier || "").split(" + ")[0] || "Сотрудник";
          salaryByPerson[singleName] = (salaryByPerson[singleName] || 0) + parseAmount(r.salary);
        }

        var terminalsSub = formatTerminalsBreakdown(r.terminals);
        var terminalParts = terminalsSub ? terminalsSub.split(", ") : [];
        var cardSubHtml = terminalParts.length
          ? '<span class="cell-sub">' + terminalParts.map(function (p) { return '<span class="sub-line">' + escapeHtml(p) + "</span>"; }).join("") + "</span>"
          : "";
        var cardCellHtml = formatMoney(r.cardTotal) + cardSubHtml;

        var transferLines = formatMultiItemsLines(r.transfers);
        var transferSubHtml = transferLines.length
          ? '<span class="cell-sub">' + transferLines.map(function (p) { return '<span class="sub-line">' + escapeHtml(p) + "</span>"; }).join("") + "</span>"
          : "";
        var transferCellHtml = formatMoney(r.transfer) + transferSubHtml;

        var expenseLines = formatMultiItemsLines(r.expenses);
        var expenseSubHtml = expenseLines.length
          ? '<span class="cell-sub">' + expenseLines.map(function (p) { return '<span class="sub-line">' + escapeHtml(p) + "</span>"; }).join("") + "</span>"
          : "";
        var expenseCellHtml = formatMoney(r.expense) + expenseSubHtml;

        var salarySub = r.salaryBreakdown ? formatTerminalsBreakdown(r.salaryBreakdown) : "";
        var salaryParts = salarySub ? salarySub.split(", ") : [];
        if (r.salaryTransfer > 0 && r.salaryCash > 0) {
          salaryParts.push("нал: " + formatPlainNumber(r.salaryCash) + " / пер: " + formatPlainNumber(r.salaryTransfer));
        } else if (r.salaryTransfer > 0 && r.salaryCash === 0) {
          salaryParts.push("переводом");
        }
        if (r.salaryDiff > 0) {
          salaryParts.push("долг: " + formatPlainNumber(r.salaryDiff));
        } else if (r.salaryDiff < 0) {
          salaryParts.push("переплата: " + formatPlainNumber(Math.abs(r.salaryDiff)));
        }
        var salarySubHtml = salaryParts.length
          ? '<span class="cell-sub">' + salaryParts.map(function (p) {
              var extraCls = "";
              if (p.indexOf("долг:") === 0) extraCls = " is-debt";
              else if (p.indexOf("переплата:") === 0) extraCls = " is-overpay";
              return '<span class="sub-line' + extraCls + '">' + escapeHtml(p) + "</span>";
            }).join("") + "</span>"
          : "";
        var salaryCellHtml = formatMoney(r.salary) + salarySubHtml;
        var cashierCellHtml =
          '<span class="cashier-pill">' + escapeHtml(r.cashier) + "</span>" +
          (r.comment ? '<span class="cell-sub cell-comment">' + escapeHtml(r.comment) + "</span>" : "");

        var tr = document.createElement("tr");
        tr.innerHTML =
          "<td>" + formatDisplayDate(r.date) + "</td>" +
          "<td>" + cashierCellHtml + "</td>" +
          '<td class="num">' + formatMoney(r.cash) + "</td>" +
          '<td class="num">' + cardCellHtml + "</td>" +
          '<td class="num">' + transferCellHtml + "</td>" +
          '<td class="num col-total">' + formatMoney(r.total) + "</td>" +
          '<td class="num">' + salaryCellHtml + "</td>" +
          '<td class="num col-expense">' + expenseCellHtml + "</td>" +
          '<td class="num col-balance">' + formatMoney(r.endBalance) + "</td>" +
          '<td class="actions-col"><div class="row-actions-group"><button type="button" class="row-edit-btn" data-id="' + escapeHtml(r.id) + '">Изм.</button><button type="button" class="row-delete-btn" data-id="' + escapeHtml(r.id) + '">Удал.</button></div></td>';

        journalTableBody.appendChild(tr);
      }
    }

    kpiCash.textContent = formatMoney(sumCashVal);
    kpiCard.textContent = formatMoney(sumCardVal);
    kpiTransfer.textContent = formatMoney(sumTransferVal);
    kpiTotal.textContent = formatMoney(sumTotalVal);
    kpiSalary.textContent = formatMoney(sumSalaryVal);
    if (kpiSalaryBreakdown) {
      var salParts = [];
      for (var pName in salaryByPerson) {
        if (Object.prototype.hasOwnProperty.call(salaryByPerson, pName) && salaryByPerson[pName] > 0) {
          salParts.push(escapeHtml(pName) + ": " + formatMoney(salaryByPerson[pName]));
        }
      }
      kpiSalaryBreakdown.innerHTML = salParts.join("<br>");
    }
    if (kpiSalaryDiff) {
      kpiSalaryDiff.classList.remove("is-debt", "is-overpay");
      if (hasSalaryDiff && sumSalaryDiffVal > 0) {
        kpiSalaryDiff.classList.add("is-debt");
        kpiSalaryDiff.textContent = "Долг за нами: " + formatMoney(sumSalaryDiffVal);
      } else if (hasSalaryDiff && sumSalaryDiffVal < 0) {
        kpiSalaryDiff.classList.add("is-overpay");
        kpiSalaryDiff.textContent = "Переплата: " + formatMoney(Math.abs(sumSalaryDiffVal));
      } else {
        kpiSalaryDiff.textContent = "";
      }
    }
    kpiExpense.textContent = formatMoney(sumExpenseVal);

    if (terminalKpiStrip) {
      terminalKpiStrip.innerHTML = "";
      for (var termKey in terminalTotals) {
        if (Object.prototype.hasOwnProperty.call(terminalTotals, termKey)) {
          var chip = document.createElement("div");
          chip.className = "terminal-kpi-chip";
          chip.innerHTML = "<span>" + escapeHtml(termKey) + ":</span><strong>" + formatMoney(terminalTotals[termKey]) + "</strong>";
          terminalKpiStrip.appendChild(chip);
        }
      }
    }
  }

  // Виртуальная цифровая клавиатура
  function openNumpad(inputEl) {
    activeNumpadInput = inputEl;
    activeNumpadValue = inputEl.getAttribute("data-raw") || "";
    if (activeNumpadValue === "0") activeNumpadValue = "";
    numpadTitle.textContent = inputEl.getAttribute("data-label") || "Введите сумму";
    refreshNumpadDisplay();
    numpadModal.classList.remove("hidden");
  }

  function refreshNumpadDisplay() {
    var num = parseAmount(activeNumpadValue);
    numpadDisplay.textContent = formatMoney(num);
  }

  function closeNumpad(apply) {
    if (apply && activeNumpadInput) {
      var val = parseAmount(activeNumpadValue);
      activeNumpadInput.setAttribute("data-raw", val > 0 ? String(val) : "");
      activeNumpadInput.value = val > 0 ? formatPlainNumber(val) : "";
      updateLiveCalculation();
    }
    activeNumpadInput = null;
    numpadModal.classList.add("hidden");
  }

  document.addEventListener("click", function (e) {
    var target = e.target;
    if (target && target.classList && target.classList.contains("numpad-trigger")) {
      openNumpad(target);
    }
  });

  numpadModal.addEventListener("click", function (e) {
    if (e.target === numpadModal) {
      closeNumpad(true);
      return;
    }
    var btn = e.target;
    if (!btn || !btn.classList) return;

    if (btn.classList.contains("numpad-key")) {
      var action = btn.getAttribute("data-action");
      var key = btn.getAttribute("data-key");
      if (action === "backspace") {
        activeNumpadValue = activeNumpadValue.slice(0, -1);
      } else if (key !== null) {
        if (activeNumpadValue.length + key.length <= 9) {
          if (activeNumpadValue === "" && (key === "0" || key === "000")) {
            activeNumpadValue = "";
          } else {
            activeNumpadValue += key;
          }
        }
      }
      refreshNumpadDisplay();
    }
  });

  numpadCloseBtn.addEventListener("click", function () {
    closeNumpad(false);
  });

  numpadClearBtn.addEventListener("click", function () {
    activeNumpadValue = "";
    refreshNumpadDisplay();
  });

  numpadNextBtn.addEventListener("click", function () {
    var currentInput = activeNumpadInput;
    closeNumpad(true);
    var allTriggers = document.querySelectorAll(".numpad-trigger");
    var foundCurrent = false;
    for (var i = 0; i < allTriggers.length; i++) {
      if (allTriggers[i] === currentInput) {
        foundCurrent = true;
        continue;
      }
      if (foundCurrent && allTriggers[i].offsetParent !== null) {
        openNumpad(allTriggers[i]);
        break;
      }
    }
  });

  numpadDoneBtn.addEventListener("click", function () {
    closeNumpad(true);
  });

  // Управление списками (Сотрудники / Терминалы)
  function renderCrudList(containerEl, listType) {
    var arr = listType === "cashiers" ? settings.cashiers : settings.terminals;
    containerEl.innerHTML = "";

    for (var i = 0; i < arr.length; i++) {
      var itemName = arr[i];
      var row = document.createElement("div");
      row.className = "crud-item";

      var nameSpan = document.createElement("span");
      nameSpan.className = "crud-name";
      nameSpan.textContent = itemName;

      var btns = document.createElement("div");
      btns.className = "crud-btns";

      var editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "crud-btn";
      editBtn.textContent = "Изменить";
      editBtn.setAttribute("data-list", listType);
      editBtn.setAttribute("data-index", String(i));
      editBtn.setAttribute("data-action", "edit");

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "crud-btn crud-btn-del";
      delBtn.textContent = "Удалить";
      delBtn.setAttribute("data-list", listType);
      delBtn.setAttribute("data-index", String(i));
      delBtn.setAttribute("data-action", "delete");

      btns.appendChild(editBtn);
      btns.appendChild(delBtn);

      row.appendChild(nameSpan);
      row.appendChild(btns);
      containerEl.appendChild(row);
    }
  }

  function handleCrudClick(e) {
    var btn = e.target;
    if (!btn || !btn.getAttribute("data-action")) return;

    var listType = btn.getAttribute("data-list");
    var idx = parseInt(btn.getAttribute("data-index"), 10);
    var action = btn.getAttribute("data-action");
    var arr = listType === "cashiers" ? settings.cashiers : settings.terminals;

    if (action === "edit") {
      var nextName = prompt("Введите новое название / имя:", arr[idx]);
      if (nextName !== null) {
        var trimmed = nextName.trim();
        if (trimmed) {
          arr[idx] = trimmed;
          syncListChanges();
        }
      }
    } else if (action === "delete") {
      if (arr.length <= 1) {
        alert("Должен остаться хотя бы один элемент.");
        return;
      }
      if (confirm("Удалить «" + arr[idx] + "»?")) {
        arr.splice(idx, 1);
        syncListChanges();
      }
    }
  }

  function addItemToList(listType, rawName) {
    var name = String(rawName || "").trim();
    if (!name) return;
    var arr = listType === "cashiers" ? settings.cashiers : settings.terminals;
    if (arr.indexOf(name) !== -1) {
      alert("Такой элемент уже есть в списке.");
      return;
    }
    arr.push(name);
    syncListChanges();
  }

  function syncListChanges() {
    saveSettings();
    cloudUpsertSettings();
    populateCashierSelects();
    renderTerminalInputs();
    updateLiveCalculation();
    renderSettingsLists();
    if (activeListType && !listModal.classList.contains("hidden")) {
      renderCrudList(listModalItems, activeListType);
    }
  }

  function openListModal(listType) {
    activeListType = listType;
    listModalTitle.textContent = listType === "cashiers" ? "Сотрудники (добавить / изменить)" : "Терминалы (добавить / изменить)";
    listModalAddInput.placeholder = listType === "cashiers" ? "Имя сотрудника" : "Название терминала (напр. Kaspi)";
    listModalAddInput.value = "";
    renderCrudList(listModalItems, listType);
    listModal.classList.remove("hidden");
  }

  function renderSettingsLists() {
    renderCrudList(settingsCashiersList, "cashiers");
    renderCrudList(settingsTerminalsList, "terminals");
  }

  manageCashiersBtn.addEventListener("click", function () {
    openListModal("cashiers");
  });

  manageTerminalsBtn.addEventListener("click", function () {
    openListModal("terminals");
  });

  listModalCloseBtn.addEventListener("click", function () {
    listModal.classList.add("hidden");
  });

  listModal.addEventListener("click", function (e) {
    if (e.target === listModal) {
      listModal.classList.add("hidden");
    }
  });

  listModalAddBtn.addEventListener("click", function () {
    if (!activeListType) return;
    addItemToList(activeListType, listModalAddInput.value);
    listModalAddInput.value = "";
  });

  listModalItems.addEventListener("click", handleCrudClick);
  settingsCashiersList.addEventListener("click", handleCrudClick);
  settingsTerminalsList.addEventListener("click", handleCrudClick);

  settingsAddCashierBtn.addEventListener("click", function () {
    var name = prompt("Имя нового сотрудника:");
    if (name) addItemToList("cashiers", name);
  });

  settingsAddTerminalBtn.addEventListener("click", function () {
    var name = prompt("Название нового терминала (например, Jusan):");
    if (name) addItemToList("terminals", name);
  });

  function verifyOwnerPin() {
    if (!settings.ownerPin) return true;
    var entered = prompt("Введите PIN-код владельца:");
    if (entered === null) return false;
    if (entered.trim() !== settings.ownerPin) {
      alert("Неверный PIN-код");
      return false;
    }
    return true;
  }

  function switchTab(target) {
    if (target === "settings" && !verifyOwnerPin()) {
      return;
    }
    for (var i = 0; i < tabButtons.length; i++) {
      var active = tabButtons[i].getAttribute("data-tab") === target;
      tabButtons[i].classList.toggle("active", active);
      tabButtons[i].setAttribute("aria-selected", active ? "true" : "false");
    }
    for (var j = 0; j < tabPanels.length; j++) {
      tabPanels[j].classList.toggle("active", tabPanels[j].id === "tab-" + target);
    }
    if (target === "journal") {
      renderJournal();
    } else if (target === "entry") {
      checkDuplicateDate();
      updateLiveCalculation();
    } else if (target === "settings") {
      renderSettingsForm();
    }
  }

  // События вкладок
  for (var t = 0; t < tabButtons.length; t++) {
    tabButtons[t].addEventListener("click", function () {
      switchTab(this.getAttribute("data-tab"));
    });
  }

  function checkDuplicateDate() {
    var dateVal = getDateValue(entryDateInput);
    if (!dateVal) {
      duplicateDateAlert.classList.add("hidden");
      return;
    }
    var existing = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].date === dateVal && entries[i].id !== editingEntryId) {
        existing = entries[i];
        break;
      }
    }
    if (existing) {
      duplicateDateText.textContent = "За " + formatDisplayDate(dateVal) + " уже есть запись (" + existing.cashier + ").";
      editExistingDateBtn.setAttribute("data-id", existing.id);
      duplicateDateAlert.classList.remove("hidden");
    } else {
      duplicateDateAlert.classList.add("hidden");
    }
  }

  todayDateBtn.addEventListener("click", function () {
    setDateValue(entryDateInput, toIsoDate(new Date()));
    checkDuplicateDate();
  });

  editExistingDateBtn.addEventListener("click", function () {
    var id = this.getAttribute("data-id");
    if (id) startEditEntry(id);
  });

  entryCashierSelect.addEventListener("change", updateLiveCalculation);
  entryPartnerSelect.addEventListener("change", updateLiveCalculation);

  addTransferRowBtn.addEventListener("click", function () {
    createMultiRow(transfersListContainer, "transfer", 0, "");
  });

  addExpenseRowBtn.addEventListener("click", function () {
    createMultiRow(expensesListContainer, "expense", 0, "");
  });

  applyCalcSalaryBtn.addEventListener("click", function () {
    var cashVal = parseAmount(cashInput.getAttribute("data-raw") || cashInput.value);
    var cardTotalVal = sumTerminalsObject(getTerminalsValues());
    var transferVal = sumMultiItems(readMultiRows(transfersListContainer));
    var totalVal = cashVal + cardTotalVal + transferVal;
    var pair = isPairShift();
    var calculatedSalary = computeSalaryFromFormula(totalVal);

    if (pair) {
      var half1 = Math.floor(calculatedSalary / 2);
      var half2 = calculatedSalary - half1;
      setNumpadFieldValue(salary1CashInput, half1);
      setNumpadFieldValue(salary1TransferInput, 0);
      setNumpadFieldValue(salary2CashInput, half2);
      setNumpadFieldValue(salary2TransferInput, 0);
    } else {
      setNumpadFieldValue(salaryCashInput, calculatedSalary);
      setNumpadFieldValue(salaryTransferInput, 0);
    }
    updateLiveCalculation();
  });

  function setNumpadFieldValue(inputEl, amount) {
    var val = parseAmount(amount);
    inputEl.setAttribute("data-raw", val > 0 ? String(val) : "");
    inputEl.value = val > 0 ? formatPlainNumber(val) : "";
  }

  function startEditEntry(id) {
    var found = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].id === id) {
        found = entries[i];
        break;
      }
    }
    if (!found) return;

    editingEntryId = found.id;
    setDateValue(entryDateInput, found.date);
    var cashierParts = String(found.cashier || "").split(" + ");
    if (settings.cashiers.indexOf(cashierParts[0]) !== -1) {
      entryCashierSelect.value = cashierParts[0];
    }
    if (cashierParts[1] && settings.cashiers.indexOf(cashierParts[1]) !== -1) {
      entryPartnerSelect.value = cashierParts[1];
    } else {
      entryPartnerSelect.value = "";
    }
    setNumpadFieldValue(cashInput, found.cash);

    var termInputs = terminalsInputsContainer.querySelectorAll(".terminal-amount-input");
    for (var j = 0; j < termInputs.length; j++) {
      var termName = termInputs[j].getAttribute("data-terminal");
      var termVal = found.terminals && found.terminals[termName] ? found.terminals[termName] : 0;
      setNumpadFieldValue(termInputs[j], termVal);
    }

    transfersListContainer.innerHTML = "";
    var transfersToLoad = [];
    if (Array.isArray(found.transfers) && found.transfers.length) {
      transfersToLoad = found.transfers;
    } else if (found.terminals && Array.isArray(found.terminals.__transfers) && found.terminals.__transfers.length) {
      transfersToLoad = found.terminals.__transfers;
    } else if (parseAmount(found.transfer) > 0 || found.transferFrom) {
      transfersToLoad = [{ amount: parseAmount(found.transfer), note: found.transferFrom || "" }];
    }
    if (transfersToLoad.length) {
      for (var ti = 0; ti < transfersToLoad.length; ti++) {
        createMultiRow(transfersListContainer, "transfer", transfersToLoad[ti].amount, transfersToLoad[ti].note || transfersToLoad[ti].from || "");
      }
    } else {
      createMultiRow(transfersListContainer, "transfer", 0, "");
    }

    var savedSplit = found.salarySplit || (found.terminals && found.terminals.__salarySplit) || null;
    if (cashierParts[1]) {
      if (savedSplit && savedSplit.byPerson) {
        var p1 = savedSplit.byPerson[cashierParts[0]] || { cash: 0, transfer: 0 };
        var p2 = savedSplit.byPerson[cashierParts[1]] || { cash: 0, transfer: 0 };
        setNumpadFieldValue(salary1CashInput, p1.cash);
        setNumpadFieldValue(salary1TransferInput, p1.transfer);
        setNumpadFieldValue(salary2CashInput, p2.cash);
        setNumpadFieldValue(salary2TransferInput, p2.transfer);
      } else {
        var v1 = found.salaryBreakdown ? (found.salaryBreakdown[cashierParts[0]] || 0) : Math.floor(parseAmount(found.salary) / 2);
        var v2 = found.salaryBreakdown ? (found.salaryBreakdown[cashierParts[1]] || 0) : (parseAmount(found.salary) - v1);
        var fromCashFlag = found.salaryFromCash !== false;
        setNumpadFieldValue(salary1CashInput, fromCashFlag ? v1 : 0);
        setNumpadFieldValue(salary1TransferInput, fromCashFlag ? 0 : v1);
        setNumpadFieldValue(salary2CashInput, fromCashFlag ? v2 : 0);
        setNumpadFieldValue(salary2TransferInput, fromCashFlag ? 0 : v2);
      }
    } else {
      if (savedSplit) {
        setNumpadFieldValue(salaryCashInput, savedSplit.cashTotal);
        setNumpadFieldValue(salaryTransferInput, savedSplit.transferTotal);
      } else {
        var isCashSal = found.salaryFromCash !== false;
        setNumpadFieldValue(salaryCashInput, isCashSal ? found.salary : 0);
        setNumpadFieldValue(salaryTransferInput, isCashSal ? 0 : found.salary);
      }
    }

    expensesListContainer.innerHTML = "";
    var expensesToLoad = [];
    if (Array.isArray(found.expenses) && found.expenses.length) {
      expensesToLoad = found.expenses;
    } else if (found.terminals && Array.isArray(found.terminals.__expenses) && found.terminals.__expenses.length) {
      expensesToLoad = found.terminals.__expenses;
    } else if (parseAmount(found.expense) > 0) {
      expensesToLoad = [{ amount: parseAmount(found.expense), note: "" }];
    }
    if (expensesToLoad.length) {
      for (var ei = 0; ei < expensesToLoad.length; ei++) {
        createMultiRow(expensesListContainer, "expense", expensesToLoad[ei].amount, expensesToLoad[ei].note || expensesToLoad[ei].reason || "");
      }
    } else {
      createMultiRow(expensesListContainer, "expense", 0, "");
    }

    commentInput.value = found.comment || "";

    submitEntryBtn.textContent = "Сохранить изменения";
    cancelEditBtn.classList.remove("hidden");
    switchTab("entry");
  }

  function cancelEditMode() {
    editingEntryId = null;
    submitEntryBtn.textContent = "Сохранить смену";
    cancelEditBtn.classList.add("hidden");
    resetEntryForm();
    checkDuplicateDate();
  }

  cancelEditBtn.addEventListener("click", cancelEditMode);

  function resetEntryForm() {
    cashInput.value = "";
    cashInput.setAttribute("data-raw", "");
    transfersListContainer.innerHTML = "";
    createMultiRow(transfersListContainer, "transfer", 0, "");
    expensesListContainer.innerHTML = "";
    createMultiRow(expensesListContainer, "expense", 0, "");
    commentInput.value = "";
    setNumpadFieldValue(salaryCashInput, 0);
    setNumpadFieldValue(salaryTransferInput, 0);
    setNumpadFieldValue(salary1CashInput, 0);
    setNumpadFieldValue(salary1TransferInput, 0);
    setNumpadFieldValue(salary2CashInput, 0);
    setNumpadFieldValue(salary2TransferInput, 0);
    entryPartnerSelect.value = "";

    var termInputs = terminalsInputsContainer.querySelectorAll(".terminal-amount-input");
    for (var i = 0; i < termInputs.length; i++) {
      termInputs[i].value = "";
      termInputs[i].setAttribute("data-raw", "");
    }

    updateLiveCalculation();
  }

  resetFormBtn.addEventListener("click", resetEntryForm);

  // Сохранение смены (новая или редактирование)
  shiftForm.addEventListener("submit", function (e) {
    e.preventDefault();

    var dateVal = getDateValue(entryDateInput) || toIsoDate(new Date());
    var terminalsObj = getTerminalsValues();

    var cashVal = parseAmount(cashInput.getAttribute("data-raw") || cashInput.value);
    var cardTotalVal = sumTerminalsObject(terminalsObj);
    var transfersList = readMultiRows(transfersListContainer);
    var transferVal = sumMultiItems(transfersList);
    var transferSummaryText = formatMultiItemsLines(transfersList).join("; ");
    var expensesList = readMultiRows(expensesListContainer);
    var expenseVal = sumMultiItems(expensesList);

    if (transfersList.length) terminalsObj.__transfers = transfersList;
    if (expensesList.length) terminalsObj.__expenses = expensesList;

    var totalVal = cashVal + cardTotalVal + transferVal;

    var primaryCashier = entryCashierSelect.value || settings.cashiers[0] || "Сотрудник";
    var pair = isPairShift();
    var cashierDisplay = pair ? primaryCashier + " + " + entryPartnerSelect.value : primaryCashier;

    var sal = getFormSalaryValues();
    sal.split.calculated = computeSalaryFromFormula(totalVal);
    terminalsObj.__salarySplit = sal.split;

    var payload = {
      date: dateVal,
      cashier: cashierDisplay,
      cash: cashVal,
      terminals: terminalsObj,
      transfer: transferVal,
      transferFrom: transferSummaryText,
      transfers: transfersList,
      salary: sal.total,
      salaryFromCash: sal.cashTotal > 0,
      salaryBreakdown: sal.breakdown,
      salarySplit: sal.split,
      expense: expenseVal,
      expenses: expensesList,
      comment: commentInput.value.trim()
    };

    if (editingEntryId) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].id === editingEntryId) {
          payload.id = entries[i].id;
          payload.createdAt = entries[i].createdAt;
          entries[i] = payload;
          break;
        }
      }
      saveToast.textContent = "Изменения сохранены";
      editingEntryId = null;
      submitEntryBtn.textContent = "Сохранить смену";
      cancelEditBtn.classList.add("hidden");
    } else {
      payload.id = "e_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
      payload.createdAt = Date.now();
      entries.push(payload);
      saveToast.textContent = "Смена сохранена";
    }

    submitEntryBtn.disabled = true;
    submitEntryBtn.textContent = "Сохранение...";

    saveEntries();
    try {
      localStorage.setItem(STORAGE_PENDING_GS_KEY, "1");
    } catch (err) {}

    withTimeout(cloudUpsertEntry(payload), 3000).then(function () {
      window.location.reload();
    });
  });

  if (refreshPageBtn) {
    refreshPageBtn.addEventListener("click", function () {
      window.location.reload();
    });
  }

  // Редактирование и удаление строки
  journalTableBody.addEventListener("click", function (e) {
    var btn = e.target;
    if (!btn) return;
    var id = btn.getAttribute("data-id");
    if (!id) return;

    if (btn.classList.contains("row-edit-btn")) {
      startEditEntry(id);
      return;
    }

    if (btn.classList.contains("row-delete-btn")) {
      if (!verifyOwnerPin()) return;
      var removedItem = null;
      for (var ri = 0; ri < entries.length; ri++) {
        if (entries[ri].id === id) {
          removedItem = entries[ri];
          break;
        }
      }
      if (!removedItem) return;

      if (journalTrashStore) {
        journalTrashStore.push(removedItem);
      }

      entries = entries.filter(function (item) {
        return item.id !== id;
      });
      if (editingEntryId === id) {
        cancelEditMode();
      }
      saveEntries();
      cloudDeleteEntry(id);
      syncToGoogleSheets();
      renderJournal();
      updateLiveCalculation();
      checkDuplicateDate();
    }
  });

  resetDateFilterBtn.addEventListener("click", function () {
    setDateValue(filterFromDate, "");
    setDateValue(filterToDate, "");
    renderJournal();
  });
  filterCashierSelect.addEventListener("change", renderJournal);

  // Визуальный мини-календарь
  var MONTH_NAMES_RU = [
    "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
    "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"
  ];

  function openCalendarModal(inputEl) {
    activeCalendarInput = inputEl;
    calendarModalTitle.textContent = inputEl.getAttribute("data-label") || "Выберите дату";
    var iso = getDateValue(inputEl);
    if (iso) {
      var parts = iso.split("-");
      calendarViewYear = Number(parts[0]);
      calendarViewMonth = Number(parts[1]) - 1;
    } else {
      var now = new Date();
      calendarViewYear = now.getFullYear();
      calendarViewMonth = now.getMonth();
    }
    calendarClearBtn.style.display = inputEl === entryDateInput ? "none" : "inline-flex";
    renderCalendarGrid();
    calendarModal.classList.remove("hidden");
  }

  function renderCalendarGrid() {
    calendarMonthLabel.textContent = MONTH_NAMES_RU[calendarViewMonth] + " " + calendarViewYear;
    calendarDaysGrid.innerHTML = "";

    var firstDay = new Date(calendarViewYear, calendarViewMonth, 1).getDay();
    var startOffset = firstDay === 0 ? 6 : firstDay - 1; // Пн = 0 ... Вс = 6
    var daysInMonth = new Date(calendarViewYear, calendarViewMonth + 1, 0).getDate();

    var todayIso = toIsoDate(new Date());
    var selectedIso = activeCalendarInput ? getDateValue(activeCalendarInput) : "";

    for (var empty = 0; empty < startOffset; empty++) {
      var emptyCell = document.createElement("button");
      emptyCell.type = "button";
      emptyCell.className = "calendar-day empty";
      emptyCell.disabled = true;
      calendarDaysGrid.appendChild(emptyCell);
    }

    for (var day = 1; day <= daysInMonth; day++) {
      var mStr = String(calendarViewMonth + 1);
      var dStr = String(day);
      if (mStr.length < 2) mStr = "0" + mStr;
      if (dStr.length < 2) dStr = "0" + dStr;
      var iso = calendarViewYear + "-" + mStr + "-" + dStr;

      var dayBtn = document.createElement("button");
      dayBtn.type = "button";
      dayBtn.className = "calendar-day";
      dayBtn.textContent = String(day);
      dayBtn.setAttribute("data-iso", iso);

      if (iso === todayIso) dayBtn.classList.add("today");
      if (iso === selectedIso) dayBtn.classList.add("selected");

      calendarDaysGrid.appendChild(dayBtn);
    }
  }

  function applyCalendarSelection(isoDate) {
    if (!activeCalendarInput) return;
    setDateValue(activeCalendarInput, isoDate);
    if (activeCalendarInput === entryDateInput) {
      checkDuplicateDate();
    } else if (activeCalendarInput === filterFromDate || activeCalendarInput === filterToDate) {
      renderJournal();
    }
    calendarModal.classList.add("hidden");
    activeCalendarInput = null;
  }

  document.addEventListener("click", function (e) {
    var target = e.target;
    if (target && target.classList && target.classList.contains("calendar-trigger")) {
      openCalendarModal(target);
    }
  });

  calendarPrevMonthBtn.addEventListener("click", function () {
    calendarViewMonth--;
    if (calendarViewMonth < 0) {
      calendarViewMonth = 11;
      calendarViewYear--;
    }
    renderCalendarGrid();
  });

  calendarNextMonthBtn.addEventListener("click", function () {
    calendarViewMonth++;
    if (calendarViewMonth > 11) {
      calendarViewMonth = 0;
      calendarViewYear++;
    }
    renderCalendarGrid();
  });

  calendarDaysGrid.addEventListener("click", function (e) {
    var btn = e.target;
    if (!btn || !btn.classList.contains("calendar-day") || btn.classList.contains("empty")) return;
    var iso = btn.getAttribute("data-iso");
    if (iso) applyCalendarSelection(iso);
  });

  calendarTodayBtn.addEventListener("click", function () {
    applyCalendarSelection(toIsoDate(new Date()));
  });

  calendarClearBtn.addEventListener("click", function () {
    applyCalendarSelection("");
  });

  calendarCloseBtn.addEventListener("click", function () {
    calendarModal.classList.add("hidden");
    activeCalendarInput = null;
  });

  calendarModal.addEventListener("click", function (e) {
    if (e.target === calendarModal) {
      calendarModal.classList.add("hidden");
      activeCalendarInput = null;
    }
  });

  // Экспорт CSV для Excel (учитывает выбранный период и сотрудника)
  exportCsvBtn.addEventListener("click", function () {
    var rowsToExport = getFilteredLedgerRows().slice().reverse();
    var lines = [
      [
        "Дата",
        "Сотрудник",
        "Наличные",
        "Безналичные (итого)",
        "Терминалы",
        "Перевод / Перечисление",
        "От кого перевод",
        "Итого",
        "ЗП",
        "Доп. расходы",
        "Остаток на конец дня",
        "Комментарий"
      ].join(";")
    ];

    for (var i = 0; i < rowsToExport.length; i++) {
      var r = rowsToExport[i];
      var expCsv = formatMultiItemsLines(r.expenses).join("; ");
      var commentCsv = [expCsv, r.comment].filter(Boolean).join(" | ");
      lines.push([
        formatDisplayDate(r.date),
        r.cashier,
        r.cash,
        r.cardTotal,
        formatTerminalsBreakdown(r.terminals),
        r.transfer,
        formatMultiItemsLines(r.transfers).join("; ") || r.transferFrom,
        r.total,
        r.salary,
        r.expense,
        r.endBalance,
        commentCsv
      ].join(";"));
    }

    var csvContent = "\uFEFF" + lines.join("\r\n");
    var blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "kassa_" + toIsoDate(new Date()) + ".csv";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  });

  printBtn.addEventListener("click", function () {
    window.print();
  });

  // Настройки
  function renderSettingsForm() {
    currencySelect.value = settings.currency;
    initialBalanceInput.value = String(settings.initialBalance);
    salaryFixedInput.value = String(settings.salaryFixed);
    salaryPercentInput.value = String(settings.salaryPercent);
    ownerPinInput.value = settings.ownerPin || "";
    if (supabaseUrlInput) supabaseUrlInput.value = cloudConfig.url || "";
    if (supabaseKeyInput) supabaseKeyInput.value = cloudConfig.key || "";
    if (googleSheetsUrlInput) googleSheetsUrlInput.value = settings.googleSheetsUrl || "";
    if (googleSheetsStatusText) {
      googleSheetsStatusText.textContent = settings.googleSheetsUrl ? "Подключено (автовыгрузка активна)" : "Не подключено";
    }
    renderSettingsLists();
  }

  saveSettingsBtn.addEventListener("click", function () {
    settings.currency = currencySelect.value || "₸";
    settings.initialBalance = parseAmount(initialBalanceInput.value);
    settings.salaryFixed = parseAmount(salaryFixedInput.value);
    var pct = parseFloat(salaryPercentInput.value);
    settings.salaryPercent = isNaN(pct) || pct < 0 ? 0 : Math.min(pct, 100);
    settings.ownerPin = ownerPinInput.value.trim();

    saveSettings();
    cloudUpsertSettings();
    renderTerminalInputs();
    updateLiveCalculation();
    renderJournal();
    alert("Настройки сохранены");
  });

  syncCloudBtn.addEventListener("click", function () {
    cloudConfig.url = String(supabaseUrlInput.value || "").trim().replace(/\/+$/, "");
    cloudConfig.key = String(supabaseKeyInput.value || "").trim();
    saveCloudConfig();
    cloudSyncAll(true);
  });

  if (saveGoogleSheetsBtn) {
    saveGoogleSheetsBtn.addEventListener("click", function () {
      settings.googleSheetsUrl = String(googleSheetsUrlInput.value || "").trim();
      saveSettings();
      cloudUpsertSettings().then(function () {
        return syncToGoogleSheets();
      });
    });
  }

  // Модалка быстрой настройки формулы ЗП
  editSalaryFormulaBtn.addEventListener("click", function () {
    if (!verifyOwnerPin()) return;
    modalSalaryFixed.value = String(settings.salaryFixed);
    modalSalaryPercent.value = String(settings.salaryPercent);
    salaryFormulaModal.classList.remove("hidden");
  });

  salaryFormulaCloseBtn.addEventListener("click", function () {
    salaryFormulaModal.classList.add("hidden");
  });

  salaryFormulaModal.addEventListener("click", function (e) {
    if (e.target === salaryFormulaModal) {
      salaryFormulaModal.classList.add("hidden");
    }
  });

  salaryFormulaSaveBtn.addEventListener("click", function () {
    settings.salaryFixed = parseAmount(modalSalaryFixed.value);
    var pct = parseFloat(modalSalaryPercent.value);
    settings.salaryPercent = isNaN(pct) || pct < 0 ? 0 : Math.min(pct, 100);
    saveSettings();
    cloudUpsertSettings();
    updateLiveCalculation();
    salaryFormulaModal.classList.add("hidden");
  });

  loadDemoBtn.addEventListener("click", function () {
    if (!confirm("Загрузить тестовые записи за последние 4 дня?")) return;
    entries = createDemoEntries();
    saveEntries();
    renderJournal();
    updateLiveCalculation();
  });

  clearAllBtn.addEventListener("click", function () {
    if (!confirm("Удалить все записи из журнала? Это действие нельзя отменить.")) return;
    entries = [];
    saveEntries();
    cloudClearAllEntries();
    renderJournal();
    updateLiveCalculation();
  });

  // Переключатель режима отображения экрана (Авто / Телефон / Планшет Fold / iPad и ПК)
  (function initViewModeController() {
    var VIEW_MODE_KEY = "ipad_kassa_view_mode_v1";
    var VIEW_MODE_NARROW_KEY = "ipad_kassa_view_mode_narrow_v1";
    var sel = document.getElementById("viewModeSelect");

    function getViewportWidth() {
      return window.innerWidth || document.documentElement.clientWidth || 1024;
    }

    function isNarrowViewport() {
      return getViewportWidth() <= 520;
    }

    function loadViewModeForCurrentScreen() {
      var key = isNarrowViewport() ? VIEW_MODE_NARROW_KEY : VIEW_MODE_KEY;
      try {
        var v = localStorage.getItem(key);
        if (v === "mobile" || v === "tablet" || v === "desktop" || v === "auto") return v;
      } catch (e) {}
      return "auto";
    }

    function applyViewMode(mode) {
      var w = getViewportWidth();
      var resolved = mode;
      // На узком экране (<= 520px, сложенный Fold или смартфон) всегда включаем view-mobile,
      // чтобы интерфейс никогда не обрезался по правому краю (даже если на широком экране был выбран desktop)
      if (w <= 520) {
        resolved = "mobile";
      } else if (resolved === "auto") {
        if (w <= 640) resolved = "mobile";
        else if (w <= 960) resolved = "tablet";
        else resolved = "desktop";
      }
      document.body.classList.remove("view-mobile", "view-tablet", "view-desktop");
      document.body.classList.add("view-" + resolved);
    }

    var currentMode = loadViewModeForCurrentScreen();
    if (sel) {
      sel.value = currentMode;
      sel.addEventListener("change", function () {
        currentMode = sel.value || "auto";
        var key = isNarrowViewport() ? VIEW_MODE_NARROW_KEY : VIEW_MODE_KEY;
        try { localStorage.setItem(key, currentMode); } catch (e) {}
        applyViewMode(currentMode);
      });
    }

    var resizeTimer = null;
    function onViewportChange() {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        currentMode = loadViewModeForCurrentScreen();
        if (sel) sel.value = currentMode;
        applyViewMode(currentMode);
      }, 60);
    }

    window.addEventListener("resize", onViewportChange);
    window.addEventListener("orientationchange", onViewportChange);
    applyViewMode(currentMode);
  })();

  // Плавающая кнопка «↑ Наверх / Ввод» при прокрутке (> 300px)
  (function initScrollTopFab() {
    var fab = document.getElementById("scrollToTopBtn");
    if (!fab) return;

    function updateFabVisibility() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      fab.classList.toggle("hidden", y <= 300);
    }

    fab.addEventListener("click", function () {
      var activePanel = document.querySelector(".tab-panel.active");
      if (activePanel && typeof activePanel.scrollIntoView === "function") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        window.scrollTo(0, 0);
      }
    });

    window.addEventListener("scroll", updateFabVisibility, { passive: true });
    updateFabVisibility();
  })();

  // ==================== МУЛЬТИВЫБОР ДЛЯ ВЫПАДАЮЩИХ СПИСКОВ (ES5) ====================
  window.KASSA_MULTISELECT = (function () {
    var instances = [];
    var activeCtrl = null;

    function escMs(str) {
      return String(str === undefined || str === null ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function isAllVal(v) {
      var s = String(v === undefined || v === null ? "" : v);
      return s === "" || s === "ALL" || s === "all";
    }

    function dispatchChange(el) {
      try {
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } catch (e) {
        var evt = document.createEvent("Event");
        evt.initEvent("change", true, true);
        el.dispatchEvent(evt);
      }
    }

    function findCtrl(selectEl) {
      if (!selectEl) return null;
      for (var i = 0; i < instances.length; i++) {
        if (instances[i].el === selectEl) return instances[i].ctrl;
      }
      return null;
    }

    function closeActiveMenu() {
      if (!activeCtrl) return;
      activeCtrl.close();
    }

    document.addEventListener("click", function (e) {
      if (!activeCtrl) return;
      var t = e.target;
      if (activeCtrl.wrap.contains(t) || activeCtrl.menu.contains(t)) return;
      closeActiveMenu();
    });

    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && activeCtrl) {
        closeActiveMenu();
      }
    });

    window.addEventListener("resize", function () {
      if (activeCtrl) activeCtrl.positionMenu();
    });

    function enhance(selectEl, opts) {
      if (!selectEl) return null;
      var existing = findCtrl(selectEl);
      if (existing) return existing;

      opts = opts || {};
      var selected = [];
      var isOpen = false;
      var searchText = "";

      var wrap = document.createElement("div");
      wrap.className = "ms-wrap";
      if (selectEl.classList.contains("doc-col-filter")) {
        wrap.classList.add("ms-wrap-col");
      }
      if (selectEl.style && selectEl.style.width) {
        wrap.style.width = selectEl.style.width;
      }

      var trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "ui-select compact-select ms-trigger" + (selectEl.classList.contains("doc-col-filter") ? " doc-col-filter" : "");
      trigger.innerHTML = '<span class="ms-trigger-text"></span><span class="ms-trigger-caret">▾</span>';

      var menu = document.createElement("div");
      menu.className = "ms-menu hidden";
      document.body.appendChild(menu);

      var parent = selectEl.parentNode;
      if (parent) {
        parent.insertBefore(wrap, selectEl);
      }
      selectEl.classList.add("ms-native-select");
      wrap.appendChild(selectEl);
      wrap.appendChild(trigger);

      function readOptions() {
        var allLabel = opts.allLabel || "Все";
        var items = [];
        var optNodes = selectEl.options || [];
        for (var i = 0; i < optNodes.length; i++) {
          var o = optNodes[i];
          var val = String(o.value === undefined ? "" : o.value);
          var label = String(o.textContent || o.innerText || val).trim();
          if (isAllVal(val)) {
            if (!opts.allLabel && label) allLabel = label;
          } else {
            items.push({ value: val, label: label });
          }
        }
        return { allLabel: allLabel, items: items };
      }

      function pruneSelected(items) {
        var validMap = {};
        for (var i = 0; i < items.length; i++) validMap[items[i].value] = true;
        var next = [];
        for (var j = 0; j < selected.length; j++) {
          if (validMap[selected[j]] && next.indexOf(selected[j]) === -1) {
            next.push(selected[j]);
          }
        }
        selected = next;
      }

      function syncNativeValue() {
        if (selected.length === 1) {
          selectEl.value = selected[0];
        } else {
          var optNodes = selectEl.options || [];
          for (var i = 0; i < optNodes.length; i++) {
            if (isAllVal(optNodes[i].value)) {
              selectEl.value = optNodes[i].value;
              break;
            }
          }
        }
      }

      function updateTrigger() {
        var info = readOptions();
        pruneSelected(info.items);
        var textEl = trigger.querySelector(".ms-trigger-text");
        if (!textEl) return;

        if (!selected.length) {
          textEl.textContent = info.allLabel;
          trigger.classList.remove("is-filtered");
          trigger.title = info.allLabel;
        } else {
          var labels = [];
          for (var i = 0; i < info.items.length; i++) {
            if (selected.indexOf(info.items[i].value) !== -1) {
              labels.push(info.items[i].label);
            }
          }
          if (labels.length === 1) {
            textEl.textContent = labels[0];
          } else {
            textEl.textContent = labels[0] + " (+" + (labels.length - 1) + ")";
          }
          trigger.classList.add("is-filtered");
          trigger.title = labels.join(", ");
        }
      }

      function renderMenu() {
        var info = readOptions();
        pruneSelected(info.items);
        var showSearch = info.items.length >= 8;
        var q = searchText.trim().toLowerCase();

        var html = "";
        if (showSearch) {
          html +=
            '<div class="ms-search-wrap">' +
              '<input type="search" class="ms-search-input" placeholder="Поиск..." value="' + escMs(searchText) + '">' +
            "</div>";
        }
        html += '<div class="ms-list">';
        if (!q) {
          html +=
            '<label class="ms-item ms-item-all">' +
              '<input type="checkbox" data-ms-all="1"' + (selected.length === 0 ? " checked" : "") + ">" +
              "<span>" + escMs(info.allLabel) + "</span>" +
            "</label>";
        }
        var shownCount = 0;
        for (var i = 0; i < info.items.length; i++) {
          var it = info.items[i];
          if (q && it.label.toLowerCase().indexOf(q) === -1) continue;
          shownCount++;
          var isChk = selected.indexOf(it.value) !== -1;
          html +=
            '<label class="ms-item' + (isChk ? " is-checked" : "") + '">' +
              '<input type="checkbox" data-ms-val="' + escMs(it.value) + '"' + (isChk ? " checked" : "") + ">" +
              "<span>" + escMs(it.label) + "</span>" +
            "</label>";
        }
        if (shownCount === 0) {
          html += '<div class="ms-empty">Ничего не найдено</div>';
        }
        html += "</div>";
        html +=
          '<div class="ms-footer">' +
            '<button type="button" class="ms-footer-btn ms-reset-btn"' + (selected.length === 0 ? " disabled" : "") + ">Сбросить</button>" +
            '<button type="button" class="ms-footer-btn ms-done-btn">Готово</button>' +
          "</div>";

        menu.innerHTML = html;
      }

      function positionMenu() {
        var rect = trigger.getBoundingClientRect();
        var vw = window.innerWidth || document.documentElement.clientWidth;
        var vh = window.innerHeight || document.documentElement.clientHeight;
        var menuW = Math.max(rect.width, 220);
        if (menuW > vw - 16) menuW = vw - 16;

        var left = rect.left;
        if (left + menuW > vw - 8) {
          left = Math.max(8, vw - menuW - 8);
        }
        menu.style.width = menuW + "px";
        menu.style.left = Math.round(left) + "px";

        var spaceBelow = vh - rect.bottom - 10;
        var spaceAbove = rect.top - 10;
        if (spaceBelow < 210 && spaceAbove > spaceBelow) {
          menu.style.top = "auto";
          menu.style.bottom = Math.round(vh - rect.top + 4) + "px";
        } else {
          menu.style.bottom = "auto";
          menu.style.top = Math.round(rect.bottom + 4) + "px";
        }
      }

      function open() {
        if (activeCtrl && activeCtrl !== ctrl) {
          activeCtrl.close();
        }
        searchText = "";
        renderMenu();
        menu.classList.remove("hidden");
        positionMenu();
        isOpen = true;
        trigger.classList.add("is-open");
        activeCtrl = ctrl;
        var sInp = menu.querySelector(".ms-search-input");
        if (sInp) {
          setTimeout(function () { sInp.focus(); }, 30);
        }
      }

      function close() {
        menu.classList.add("hidden");
        isOpen = false;
        trigger.classList.remove("is-open");
        if (activeCtrl === ctrl) activeCtrl = null;
      }

      trigger.addEventListener("click", function (e) {
        e.stopPropagation();
        if (isOpen) close();
        else open();
      });

      menu.addEventListener("click", function (e) {
        e.stopPropagation();
        var t = e.target;
        if (!t) return;
        if (t.classList.contains("ms-done-btn")) {
          close();
          return;
        }
        if (t.classList.contains("ms-reset-btn")) {
          selected = [];
          syncNativeValue();
          updateTrigger();
          renderMenu();
          dispatchChange(selectEl);
          return;
        }
      });

      menu.addEventListener("change", function (e) {
        var cb = e.target;
        if (!cb || cb.type !== "checkbox") return;
        if (cb.getAttribute("data-ms-all") === "1") {
          selected = [];
        } else {
          var val = cb.getAttribute("data-ms-val");
          var idx = selected.indexOf(val);
          if (cb.checked) {
            if (idx === -1) selected.push(val);
          } else {
            if (idx !== -1) selected.splice(idx, 1);
          }
        }
        syncNativeValue();
        updateTrigger();
        renderMenu();
        dispatchChange(selectEl);
      });

      menu.addEventListener("input", function (e) {
        if (e.target && e.target.classList.contains("ms-search-input")) {
          searchText = e.target.value || "";
          var curPos = e.target.selectionStart || searchText.length;
          renderMenu();
          var nextInp = menu.querySelector(".ms-search-input");
          if (nextInp) {
            nextInp.focus();
            try { nextInp.setSelectionRange(curPos, curPos); } catch (err) {}
          }
        }
      });

      if (typeof window.MutationObserver === "function") {
        var obs = new MutationObserver(function () {
          updateTrigger();
          if (isOpen) renderMenu();
        });
        obs.observe(selectEl, { childList: true, subtree: true });
      }

      var ctrl = {
        wrap: wrap,
        menu: menu,
        open: open,
        close: close,
        positionMenu: positionMenu,
        refresh: function () {
          updateTrigger();
          if (isOpen) renderMenu();
        },
        getValues: function () {
          return selected.slice();
        },
        setValues: function (arr, silent) {
          var next = [];
          if (Array.isArray(arr)) {
            for (var i = 0; i < arr.length; i++) {
              var s = String(arr[i] === undefined || arr[i] === null ? "" : arr[i]);
              if (!isAllVal(s) && next.indexOf(s) === -1) next.push(s);
            }
          }
          selected = next;
          syncNativeValue();
          updateTrigger();
          if (isOpen) renderMenu();
          if (!silent) dispatchChange(selectEl);
        },
        reset: function (silent) {
          selected = [];
          syncNativeValue();
          updateTrigger();
          if (isOpen) renderMenu();
          if (!silent) dispatchChange(selectEl);
        }
      };

      instances.push({ el: selectEl, ctrl: ctrl });
      updateTrigger();
      return ctrl;
    }

    function getValues(selectEl) {
      var ctrl = findCtrl(selectEl);
      if (ctrl) return ctrl.getValues();
      if (!selectEl) return [];
      var v = String(selectEl.value || "");
      return isAllVal(v) ? [] : [v];
    }

    function setValues(selectEl, arr, silent) {
      var ctrl = findCtrl(selectEl);
      if (ctrl) {
        ctrl.setValues(arr, silent);
      } else if (selectEl) {
        selectEl.value = (Array.isArray(arr) && arr.length === 1) ? arr[0] : "ALL";
      }
    }

    function reset(selectEl, silent) {
      var ctrl = findCtrl(selectEl);
      if (ctrl) {
        ctrl.reset(silent);
      } else if (selectEl) {
        selectEl.value = "ALL";
      }
    }

    function formatSummary(selectEl) {
      var vals = getValues(selectEl);
      if (!vals.length) return "";
      var labels = [];
      var optNodes = (selectEl && selectEl.options) || [];
      for (var i = 0; i < optNodes.length; i++) {
        if (vals.indexOf(String(optNodes[i].value)) !== -1) {
          labels.push(String(optNodes[i].textContent || optNodes[i].value).trim());
        }
      }
      return labels.length ? labels.join(", ") : vals.join(", ");
    }

    return {
      enhance: enhance,
      getValues: getValues,
      setValues: setValues,
      reset: reset,
      formatSummary: formatSummary
    };
  })();

  // Единый менеджер «Корзины» и 7-секундной Undo-плашки для Журнала, Заказов и Документов
  window.KASSA_TRASH = (function () {
    var modal = document.getElementById("globalTrashModal");
    var titleEl = document.getElementById("globalTrashTitle");
    var listEl = document.getElementById("globalTrashList");
    var closeBtn = document.getElementById("globalTrashCloseBtn");
    var doneBtn = document.getElementById("globalTrashDoneBtn");
    var clearBtn = document.getElementById("globalTrashClearBtn");

    var toast = document.getElementById("globalUndoToast");
    var toastText = document.getElementById("globalUndoToastText");
    var toastBtn = document.getElementById("globalUndoToastBtn");
    var toastCloseBtn = document.getElementById("globalUndoToastCloseBtn");

    var activeStore = null;
    var activeToastStore = null;
    var activeToastId = null;
    var toastTimer = null;

    function esc(str) {
      return String(str === undefined || str === null ? "" : str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function fmtTs(ts) {
      var d = new Date(Number(ts) || Date.now());
      var dd = d.getDate() < 10 ? "0" + d.getDate() : String(d.getDate());
      var mm = d.getMonth() + 1 < 10 ? "0" + (d.getMonth() + 1) : String(d.getMonth() + 1);
      var hh = d.getHours() < 10 ? "0" + d.getHours() : String(d.getHours());
      var mi = d.getMinutes() < 10 ? "0" + d.getMinutes() : String(d.getMinutes());
      return dd + "." + mm + "." + d.getFullYear() + " " + hh + ":" + mi;
    }

    function hideToast() {
      if (toastTimer) {
        clearTimeout(toastTimer);
        toastTimer = null;
      }
      activeToastStore = null;
      activeToastId = null;
      if (toast) toast.classList.add("hidden");
    }

    function showToast(store, itemId, label) {
      if (!toast || !toastText) return;
      if (toastTimer) clearTimeout(toastTimer);
      activeToastStore = store;
      activeToastId = itemId;
      var txt = String(label || "Запись");
      if (txt.length > 42) txt = txt.slice(0, 42) + "…";
      toastText.textContent = "Удалено: «" + txt + "»";
      toast.classList.remove("hidden");
      toastTimer = setTimeout(hideToast, 7000);
    }

    function closeModal() {
      if (modal) modal.classList.add("hidden");
      activeStore = null;
    }

    function renderModalForStore(store) {
      if (!listEl || !store) return;
      if (titleEl) titleEl.textContent = store.title || "🗑 Корзина удалённых записей";
      var items = store.getItems();
      if (!items.length) {
        listEl.innerHTML = '<div class="muted-text" style="padding: 16px 4px; text-align: center;">Корзина пуста.</div>';
        if (clearBtn) clearBtn.disabled = true;
        return;
      }
      if (clearBtn) clearBtn.disabled = false;
      var html = "";
      for (var i = 0; i < items.length; i++) {
        var rec = items[i];
        if (!rec || !rec.data) continue;
        var itemId = String(rec.id || "");
        var lbl = store.getLabel ? store.getLabel(rec.data) : itemId;
        var meta = store.getMetaHtml ? store.getMetaHtml(rec.data) : "";
        html +=
          '<div class="wh-trash-item">' +
            '<div class="wh-trash-item-info">' +
              '<div class="wh-trash-item-title">' + esc(lbl) + "</div>" +
              '<div class="wh-trash-item-meta">' +
                (meta ? meta + "<br>" : "") +
                "Удалено: " + esc(fmtTs(rec.deletedAt)) +
              "</div>" +
            "</div>" +
            '<button type="button" class="btn btn-secondary btn-compact" data-global-trash-restore="' + esc(itemId) + '">Восстановить</button>' +
          "</div>";
      }
      listEl.innerHTML = html;
    }

    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    if (doneBtn) doneBtn.addEventListener("click", closeModal);
    if (modal) {
      modal.addEventListener("click", function (e) {
        if (e.target === modal) closeModal();
      });
    }
    if (listEl) {
      listEl.addEventListener("click", function (e) {
        var btn = e.target && e.target.closest("[data-global-trash-restore]");
        if (!btn || !activeStore) return;
        activeStore.restore(btn.getAttribute("data-global-trash-restore"));
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        if (!activeStore) return;
        if (!activeStore.getItems().length) return;
        if (!confirm("Очистить корзину? Удалённые записи больше нельзя будет восстановить.")) return;
        activeStore.clear();
        renderModalForStore(activeStore);
      });
    }
    if (toastBtn) {
      toastBtn.addEventListener("click", function () {
        if (activeToastStore && activeToastId) {
          activeToastStore.restore(activeToastId);
        }
      });
    }
    if (toastCloseBtn) toastCloseBtn.addEventListener("click", hideToast);

    function createStore(cfg) {
      var storageKey = cfg.storageKey;
      var maxItems = cfg.maxItems || 25;
      var countEl = cfg.countElId ? document.getElementById(cfg.countElId) : null;
      var openBtn = cfg.openBtnId ? document.getElementById(cfg.openBtnId) : null;
      var items = [];

      try {
        var raw = localStorage.getItem(storageKey);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) items = parsed;
        }
      } catch (e) {}

      function persist() {
        if (items.length > maxItems) items = items.slice(0, maxItems);
        try { localStorage.setItem(storageKey, JSON.stringify(items)); } catch (e) {}
        if (countEl) countEl.textContent = String(items.length);
      }

      if (countEl) countEl.textContent = String(items.length);

      var store = {
        title: cfg.title || "🗑 Корзина",
        getLabel: cfg.getLabel,
        getMetaHtml: cfg.getMetaHtml,
        getItems: function () { return items; },
        push: function (entryObj) {
          if (!entryObj) return;
          var copy = JSON.parse(JSON.stringify(entryObj));
          var recId = String(copy.id || ("tr_" + Date.now()));
          items.unshift({ id: recId, deletedAt: Date.now(), data: copy });
          persist();
          showToast(store, recId, cfg.getLabel ? cfg.getLabel(copy) : recId);
        },
        restore: function (recId) {
          var idx = -1;
          for (var i = 0; i < items.length; i++) {
            if (items[i] && String(items[i].id) === String(recId)) { idx = i; break; }
          }
          if (idx === -1) return;
          var rec = items[idx];
          items.splice(idx, 1);
          persist();
          if (cfg.onRestore) cfg.onRestore(rec.data);
          if (activeToastStore === store && String(activeToastId) === String(recId)) {
            hideToast();
          }
          if (activeStore === store && modal && !modal.classList.contains("hidden")) {
            renderModalForStore(store);
          }
        },
        clear: function () {
          items = [];
          persist();
          if (activeToastStore === store) hideToast();
        },
        open: function () {
          activeStore = store;
          renderModalForStore(store);
          if (modal) modal.classList.remove("hidden");
        }
      };

      if (openBtn) {
        openBtn.addEventListener("click", function () {
          store.open();
        });
      }

      return store;
    }

    return { createStore: createStore };
  })();

  var journalTrashStore = window.KASSA_TRASH.createStore({
    storageKey: "ipad_kassa_journal_trash_v1",
    maxItems: 25,
    title: "🗑 Корзина удалённых смен (Журнал)",
    countElId: "journalTrashCount",
    openBtnId: "journalOpenTrashBtn",
    getLabel: function (item) {
      return "Смена " + formatDisplayDate(item.date) + " · " + (item.cashier || "Кассир");
    },
    getMetaHtml: function (item) {
      return "Выручка: <strong>" + formatMoney(item.total) + "</strong> · Нал: " + formatMoney(item.cash) + " · Безнал: " + formatMoney(item.cardTotal);
    },
    onRestore: function (restored) {
      if (!restored || !restored.id) return;
      var exists = false;
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].id === restored.id) { exists = true; break; }
      }
      if (!exists) {
        entries.push(restored);
      }
      saveEntries();
      cloudUpsertEntry(restored);
      syncToGoogleSheets();
      renderJournal();
      updateLiveCalculation();
      checkDuplicateDate();
    }
  });

  // ==================== МОСТ ДАННЫХ ДЛЯ ИИ-ПОМОЩНИКА (KASSA_BRIDGE) ====================
  window.KASSA_BRIDGE = window.KASSA_BRIDGE || {};
  window.KASSA_BRIDGE.journal = {
    getContext: function () {
      var list = entries.slice().sort(function (a, b) {
        return String(b.date || "").localeCompare(String(a.date || ""));
      });
      var sumRev = 0, sumCash = 0, sumCard = 0, sumTr = 0, sumExp = 0, sumSal = 0;
      var byMonth = {};
      var compact = [];
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        var cardT = sumTerminalsObject(e.terminals || {});
        var cashV = parseAmount(e.cash);
        var trV = parseAmount(e.transfer);
        var totV = cashV + cardT + trV;
        var expV = parseAmount(e.expense);
        var salV = parseAmount(e.salary);
        sumRev += totV;
        sumCash += cashV;
        sumCard += cardT;
        sumTr += trV;
        sumExp += expV;
        sumSal += salV;

        var ym = String(e.date || "").slice(0, 7) || "unknown";
        if (!byMonth[ym]) {
          byMonth[ym] = { shifts: 0, revenue: 0, cash: 0, card: 0, transfer: 0, expense: 0, salary: 0 };
        }
        byMonth[ym].shifts += 1;
        byMonth[ym].revenue += totV;
        byMonth[ym].cash += cashV;
        byMonth[ym].card += cardT;
        byMonth[ym].transfer += trV;
        byMonth[ym].expense += expV;
        byMonth[ym].salary += salV;

        if (compact.length < 60) {
          compact.push({
            date: e.date || "",
            cashier: e.cashier || "",
            cash: cashV,
            card: cardT,
            transfer: trV,
            total: totV,
            expense: expV,
            salary: salV,
            comment: String(e.comment || "").slice(0, 80)
          });
        }
      }
      return {
        today: toIsoDate(new Date()),
        cashiers: (settings && settings.cashiers) ? settings.cashiers.slice() : [],
        terminals: (settings && settings.terminals) ? settings.terminals.slice() : [],
        openingBalance: parseAmount(settings && settings.openingBalance),
        totals: {
          shifts: list.length,
          revenue: sumRev,
          cash: sumCash,
          card: sumCard,
          transfer: sumTr,
          expense: sumExp,
          salary: sumSal
        },
        byMonth: byMonth,
        recentShifts: compact
      };
    },
    checkDuplicateDate: function (dateIso) {
      var d = String(dateIso || "").trim();
      if (!d) return null;
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].date === d) {
          return {
            id: entries[i].id,
            date: entries[i].date,
            cashier: entries[i].cashier || "",
            total: parseAmount(entries[i].cash) + sumTerminalsObject(entries[i].terminals || {}) + parseAmount(entries[i].transfer)
          };
        }
      }
      return null;
    },
    addShift: function (item) {
      if (!item) return null;
      var dateVal = String(item.date || "").trim() || toIsoDate(new Date());
      var staffArr = Array.isArray(item.staff) ? item.staff : (item.cashier ? [item.cashier] : []);
      var cashierDisplay = staffArr.length ? staffArr.join(" + ") : (settings.cashiers[0] || "Сотрудник");

      var cashVal = parseAmount(item.cash);
      var terminalsObj = {};
      var termNames = (settings && settings.terminals && settings.terminals.length) ? settings.terminals : ["Kaspi QR", "Терминал"];
      if (Array.isArray(item.terminals) && item.terminals.length) {
        for (var t = 0; t < item.terminals.length; t++) {
          var tn = String(item.terminals[t].name || termNames[0]).trim();
          var ta = parseAmount(item.terminals[t].amount);
          if (tn && ta > 0) terminalsObj[tn] = ta;
        }
      } else {
        var qrVal = parseAmount(item.kaspiQr);
        var cardVal = parseAmount(item.card);
        if (qrVal > 0) terminalsObj[termNames[0] || "Kaspi QR"] = qrVal;
        if (cardVal > 0) {
          var secondTerm = termNames[1] || termNames[0] || "Терминал";
          terminalsObj[secondTerm] = (terminalsObj[secondTerm] || 0) + cardVal;
        }
      }

      var transferVal = parseAmount(item.transfer);
      var transfersList = transferVal > 0 ? [{ amount: transferVal, note: "" }] : [];

      var expensesList = [];
      var expenseVal = 0;
      if (Array.isArray(item.expenses) && item.expenses.length) {
        for (var ei = 0; ei < item.expenses.length; ei++) {
          var ea = parseAmount(item.expenses[ei].amount);
          var en = String(item.expenses[ei].label || item.expenses[ei].note || "").trim();
          if (ea > 0) {
            expensesList.push({ amount: ea, note: en });
            expenseVal += ea;
          }
        }
      } else if (parseAmount(item.expense) > 0) {
        expenseVal = parseAmount(item.expense);
        expensesList.push({ amount: expenseVal, note: "" });
      }

      var salVal = 0;
      if (Array.isArray(item.salaryPaid) && item.salaryPaid.length) {
        for (var si = 0; si < item.salaryPaid.length; si++) {
          salVal += parseAmount(item.salaryPaid[si].amount);
        }
      } else {
        salVal = parseAmount(item.salary);
      }

      if (transfersList.length) terminalsObj.__transfers = transfersList;
      if (expensesList.length) terminalsObj.__expenses = expensesList;

      var cardTotalVal = sumTerminalsObject(terminalsObj);
      var totalVal = cashVal + cardTotalVal + transferVal;

      var payload = {
        id: "e_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
        createdAt: Date.now(),
        date: dateVal,
        cashier: cashierDisplay,
        cash: cashVal,
        terminals: terminalsObj,
        transfer: transferVal,
        transferFrom: "",
        transfers: transfersList,
        salary: salVal,
        salaryFromCash: salVal > 0,
        salaryBreakdown: "",
        salarySplit: { calculated: computeSalaryFromFormula(totalVal), cashTotal: salVal, transferTotal: 0 },
        expense: expenseVal,
        expenses: expensesList,
        comment: String(item.comment || "").trim()
      };

      entries.push(payload);
      saveEntries();
      cloudUpsertEntry(payload);
      syncToGoogleSheets();
      renderJournal();
      updateLiveCalculation();
      checkDuplicateDate();
      return payload;
    }
  };

  // Инициализация
  initDatePicker();
  populateCashierSelects();
  if (window.KASSA_MULTISELECT && filterCashierSelect) {
    window.KASSA_MULTISELECT.enhance(filterCashierSelect);
  }
  renderTerminalInputs();
  initMultiRowLists();
  checkDuplicateDate();
  updateLiveCalculation();
  renderJournal();
  if (window.KASSA_AUTH && window.KASSA_AUTH.whenAuthenticated) {
    window.KASSA_AUTH.whenAuthenticated(function () {
      cloudSyncAll(true);
    });
  } else {
    cloudSyncAll(true);
  }
})();
