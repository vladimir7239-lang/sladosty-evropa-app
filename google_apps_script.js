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
