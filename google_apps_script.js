// Вставьте этот код в Google Таблице: Расширения -> Apps Script
// Для обновления без смены ссылки: Начать развертывание -> Управление развертываниями -> ✎ (Изменить) -> Версия: Новая версия -> Развернуть

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    var payload = JSON.parse(raw);
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // 1. Выгрузка заказов на отдельный лист "Заказы"
    if (payload.type === "orders" || Array.isArray(payload.orders)) {
      var orders = payload.orders || [];
      var summary = payload.summary || {};
      var ordSheet = ss.getSheetByName("Заказы");
      if (!ordSheet) {
        ordSheet = ss.insertSheet("Заказы");
      }

      ordSheet.clearContents();
      ordSheet.clearFormats();

      var ordHeaders = [
        "№",
        "Дата выдачи",
        "Телефон",
        "Исполнитель",
        "Подарки",
        "Кол-во (шт.)",
        "Цена",
        "Сумма (₸)",
        "Склад",
        "Статус",
        "Комментарий"
      ];

      var ordData = [ordHeaders];
      var rowColors = [];

      for (var j = 0; j < orders.length; j++) {
        var o = orders[j];
        ordData.push([
          Number(o.num) || (j + 1),
          o.deliveryDate || "",
          String(o.phone || ""),
          o.executor || "",
          o.giftsText || "",
          Number(o.qty) || 0,
          o.priceText !== undefined ? o.priceText : (Number(o.price) || 0),
          Number(o.total) || 0,
          o.warehouse || "",
          o.status || "",
          o.comment || ""
        ]);
        var bg = o.rowColor && String(o.rowColor).indexOf("#") === 0 ? o.rowColor : "#ffffff";
        var rowBgArr = [];
        for (var c = 0; c < ordHeaders.length; c++) rowBgArr.push(bg);
        rowColors.push(rowBgArr);
      }

      // Строка ИТОГО внизу таблицы заказов
      if (orders.length > 0) {
        ordData.push([
          "",
          "ИТОГО (" + (summary.activeOrders !== undefined ? summary.activeOrders : orders.length) + " зак.)",
          "",
          "",
          summary.giftsBreakdownText || "",
          Number(summary.totalQty) || 0,
          "",
          Number(summary.totalSum) || 0,
          "",
          "",
          ""
        ]);
      }

      ordSheet.getRange(1, 1, ordData.length, ordHeaders.length).setValues(ordData);

      // Шапка листа "Заказы"
      var ordHeadRange = ordSheet.getRange(1, 1, 1, ordHeaders.length);
      ordHeadRange.setFontWeight("bold");
      ordHeadRange.setBackground("#1b5e20");
      ordHeadRange.setFontColor("#ffffff");
      ordSheet.setFrozenRows(1);

      // Окраска строк заказов по статусам
      if (rowColors.length > 0) {
        ordSheet.getRange(2, 1, rowColors.length, ordHeaders.length).setBackgrounds(rowColors);
        // Формат телефона как текст, чтобы не пропадала первая восьмёрка/ноль
        ordSheet.getRange(2, 3, rowColors.length, 1).setNumberFormat("@");
      }

      // Оформление строки ИТОГО
      if (orders.length > 0) {
        var totalRowIdx = orders.length + 2;
        var totalRange = ordSheet.getRange(totalRowIdx, 1, 1, ordHeaders.length);
        totalRange.setFontWeight("bold");
        totalRange.setBackground("#f3efe6");
      }

      return ContentService
        .createTextOutput(JSON.stringify({ ok: true, sheet: "Заказы", count: orders.length }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 1.5 Выгрузка складского учёта на отдельный лист "Склад"
    if (payload.type === "warehouse" || Array.isArray(payload.entries)) {
      var whEntries = payload.entries || [];
      var whSum = payload.summary || {};
      var whSheet = ss.getSheetByName("Склад");
      if (!whSheet) {
        whSheet = ss.insertSheet("Склад");
      }

      whSheet.clearContents();
      whSheet.clearFormats();

      var whHeaders = [
        "Дата",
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
        "Комментарий",
        "Фото"
      ];

      var whData = [whHeaders];
      var whRowColors = [];
      var whPhotoRows = [];

      for (var w = 0; w < whEntries.length; w++) {
        var it = whEntries[w];
        var isOut = it.type === "Расход" || it.type === "out";
        var photoUrl = String(it.photoUrl || "").trim();
        var photoFormula = "";
        if (photoUrl.indexOf("https://") === 0 || photoUrl.indexOf("http://") === 0) {
          var safeUrl = photoUrl.replace(/"/g, "");
          photoFormula = '=IMAGE("' + safeUrl + '")';
          whPhotoRows.push(w + 2);
        }
        whData.push([
          it.date || "",
          isOut ? "Расход" : "Приход",
          it.supplier || "",
          it.name || "",
          isOut ? "" : (Number(it.boxes) || 0),
          isOut ? "" : (Number(it.perBox) || 0),
          isOut ? "" : (Number(it.price) || 0),
          isOut ? "" : (Number(it.total) || 0),
          isOut ? (Number(it.expense) || 0) : "",
          String(it.barcodeItem || ""),
          String(it.barcodeBox || ""),
          it.comment || "",
          photoFormula
        ]);
        var wBg = isOut ? "#fff4e5" : "#f0faf2";
        var wBgArr = [];
        for (var wc = 0; wc < whHeaders.length; wc++) wBgArr.push(wBg);
        whRowColors.push(wBgArr);
      }

      if (whEntries.length > 0) {
        whData.push([
          "",
          "ИТОГО (" + whEntries.length + " зап.)",
          "",
          "",
          Number(whSum.totalBoxes) || 0,
          "",
          "",
          Number(whSum.totalIncoming) || 0,
          Number(whSum.totalExpense) || 0,
          "",
          "",
          "Баланс: " + (Number(whSum.balance) || 0) + " ₸",
          ""
        ]);
      }

      whSheet.getRange(1, 1, whData.length, whHeaders.length).setValues(whData);

      var whHeadRange = whSheet.getRange(1, 1, 1, whHeaders.length);
      whHeadRange.setFontWeight("bold");
      whHeadRange.setBackground("#1b5e20");
      whHeadRange.setFontColor("#ffffff");
      whSheet.setFrozenRows(1);

      if (whRowColors.length > 0) {
        whSheet.getRange(2, 1, whRowColors.length, whHeaders.length).setBackgrounds(whRowColors);
        // Штрихкоды как текст, чтобы 13-значные коды не превращались в 5.00E+12
        whSheet.getRange(2, 10, whRowColors.length, 2).setNumberFormat("@");
      }

      if (whPhotoRows.length > 0) {
        whSheet.setColumnWidth(13, 84);
        for (var pr = 0; pr < whPhotoRows.length; pr++) {
          whSheet.setRowHeight(whPhotoRows[pr], 58);
        }
      }

      if (whEntries.length > 0) {
        var whTotalRowIdx = whEntries.length + 2;
        var whTotalRange = whSheet.getRange(whTotalRowIdx, 1, 1, whHeaders.length);
        whTotalRange.setFontWeight("bold");
        whTotalRange.setBackground("#f3efe6");
      }

      return ContentService
        .createTextOutput(JSON.stringify({ ok: true, sheet: "Склад", count: whEntries.length }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 1.7 Выгрузка реестра документов на отдельный лист "Документы"
    if (payload.type === "documents" || Array.isArray(payload.documents)) {
      var docsList = payload.documents || [];
      var docsSum = payload.summary || {};
      var docSheet = ss.getSheetByName("Документы");
      if (!docSheet) {
        docSheet = ss.insertSheet("Документы");
      }

      docSheet.clearContents();
      docSheet.clearFormats();

      var docHeaders = [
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
      ];

      var docData = [docHeaders];
      var docRowColors = [];

      for (var d = 0; d < docsList.length; d++) {
        var doc = docsList[d];
        docData.push([
          Number(doc.docNumber) || (d + 1),
          doc.invoiceDate || "",
          doc.waybillDate || "",
          doc.buyerName || "",
          String(doc.buyerBin || ""),
          String(doc.buyerPhone || ""),
          doc.buyerAddress || "",
          doc.itemsText || "",
          Number(doc.totalQty) || 0,
          Number(doc.totalSum) || 0,
          doc.status || "",
          doc.esfStatus || "",
          doc.proxyText || "",
          doc.comment || ""
        ]);

        var dBg = "#ffffff";
        if (doc.status === "Оплачен" || doc.status === "Документы выданы") dBg = "#f0faf2";
        else if (doc.status === "Счёт выставлен") dBg = "#eef8ff";
        else if (doc.status === "Черновик") dBg = "#f8fafc";
        var dBgArr = [];
        for (var dc = 0; dc < docHeaders.length; dc++) dBgArr.push(dBg);
        docRowColors.push(dBgArr);
      }

      if (docsList.length > 0) {
        docData.push([
          "",
          "ИТОГО (" + docsList.length + " док.)",
          "",
          "",
          "",
          "",
          "",
          "",
          Number(docsSum.totalQty) || 0,
          Number(docsSum.totalSum) || 0,
          "",
          "",
          "",
          ""
        ]);
      }

      docSheet.getRange(1, 1, docData.length, docHeaders.length).setValues(docData);

      var docHeadRange = docSheet.getRange(1, 1, 1, docHeaders.length);
      docHeadRange.setFontWeight("bold");
      docHeadRange.setBackground("#1b5e20");
      docHeadRange.setFontColor("#ffffff");
      docSheet.setFrozenRows(1);

      if (docRowColors.length > 0) {
        docSheet.getRange(2, 1, docRowColors.length, docHeaders.length).setBackgrounds(docRowColors);
        // БИН/ИИН и телефон как текст
        docSheet.getRange(2, 5, docRowColors.length, 2).setNumberFormat("@");
      }

      if (docsList.length > 0) {
        var docTotalRowIdx = docsList.length + 2;
        var docTotalRange = docSheet.getRange(docTotalRowIdx, 1, 1, docHeaders.length);
        docTotalRange.setFontWeight("bold");
        docTotalRange.setBackground("#f3efe6");
      }

      return ContentService
        .createTextOutput(JSON.stringify({ ok: true, sheet: "Документы", count: docsList.length }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // 2. Выгрузка кассового журнала на лист "Журнал"
    var rows = payload.rows || [];
    var sheet = ss.getSheetByName("Журнал") || ss.getSheets()[0];
    sheet.setName("Журнал");

    sheet.clearContents();

    var headers = [
      "Дата",
      "Сотрудник",
      "Наличные",
      "Безнал (итого)",
      "Терминалы",
      "Перевод",
      "От кого",
      "Итого",
      "ЗП",
      "ЗП (разбивка)",
      "ЗП из кассы",
      "Доп. расходы",
      "Остаток на конец дня",
      "Комментарий"
    ];

    var data = [headers];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      data.push([
        r.date || "",
        r.cashier || "",
        Number(r.cash) || 0,
        Number(r.cardTotal) || 0,
        r.terminalsText || "",
        Number(r.transfer) || 0,
        r.transferFrom || "",
        Number(r.total) || 0,
        Number(r.salary) || 0,
        r.salaryBreakdownText || "",
        r.salaryFromCash ? "Да" : "Нет",
        Number(r.expense) || 0,
        Number(r.endBalance) || 0,
        r.comment || ""
      ]);
    }

    sheet.getRange(1, 1, data.length, headers.length).setValues(data);

    // Оформление шапки
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#1b5e20");
    headerRange.setFontColor("#ffffff");
    sheet.setFrozenRows(1);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, sheet: "Журнал", count: rows.length }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
