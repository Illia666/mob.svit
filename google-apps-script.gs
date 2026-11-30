/**
 * Mobil Svit — прийом замовлень у Google Таблицю.
 *
 * Як підключити:
 * 1) Відкрийте таблицю → Розширення → Apps Script, вставте весь цей код (замість наявного).
 * 2) Розгорнути → Нове розгортання → Тип: Веб-застосунок.
 *      Виконувати від імені: Я      |      Хто має доступ: Усі
 * 3) Скопіюйте адресу веб-застосунку (закінчується на /exec) і вставте в config.js:
 *      export const ORDER_ENDPOINT = 'https://script.google.com/macros/s/.../exec';
 * 4) Після зміни коду: Розгорнути → Керувати розгортаннями → олівець → Нова версія.
 */
var SHEET_ID = '1sZm_J-06Jzpch13sJlKqkSoll71Ge0xP4X5KwTx_lUg';
var SHEET_GID = 0;   // gid=0 з посилання на таблицю

var HEADERS = ['Дата', '№ замовлення', 'ПІБ', 'Телефон', 'Не телефонувати', 'Доставка', 'Місто',
  'Відділення / адреса', 'Оплата', 'Коментар', 'Товари', 'Сума, грн', '', 'Статус', 'ТТН'];
// стовпці (нумерація з 1): N = статус, O = ТТН
var COL_STATUS = 14, COL_TTN = 15;

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var d = JSON.parse(e.postData.contents);
    if (d && d.action === 'review') return out_(addReview_(d));
    if (!d || !d.id || !d.items || !d.items.length || !d.name || !d.phone) return out_({ ok: false, error: 'bad data' });

    var sh = sheet_();
    if (sh.getLastRow() === 0) {
      sh.appendRow(HEADERS);
      sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold').setBackground('#fff0e4');
      sh.setFrozenRows(1);
    }
    // повторна відправка того самого замовлення (повтор запиту браузером) — не дублюємо
    var last = sh.getLastRow();
    if (last > 1) {
      var ids = sh.getRange(2, 2, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) if (ids[i][0] === d.id) return out_({ ok: true, id: d.id, duplicate: true });
    }

    // «Свій дизайн чохла»: зберігаємо макети на Google Диску й дописуємо посилання до назви товару
    try { saveDesigns_(d); } catch (e3) { d.items.forEach(function (it) { if (it.design) it.name += ' [макет не збережено: ' + e3 + ']'; }); }

    var items = d.items.map(function (it, n) {
      return (n + 1) + ') ' + it.name + (it.sku ? ' (арт. ' + it.sku + ')' : '') +
        ' — ' + it.qty + ' × ' + it.price + ' = ' + it.sum + ' грн';
    }).join('\n');

    var row = last + 1;
    sh.appendRow([
      new Date(d.createdAt || new Date()), d.id, d.name, '', d.nocall ? 'Так' : 'Ні', d.carrier, d.city,
      d.branch, d.payment, d.comment || '', items, d.total, '', 'Нове'
    ]);
    sh.getRange(row, 4).setNumberFormat('@').setValue(d.phone);              // телефон як текст
    sh.getRange(row, 1).setNumberFormat('dd.MM.yyyy HH:mm');
    sh.getRange(row, 11).setWrap(true);
    try { notify_(d); } catch (e2) { /* збій Telegram не має ламати замовлення */ }
    return out_({ ok: true, id: d.id });
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

/**
 * Макети «Свій дизайн чохла» → папка «Mobil Svit — дизайни чохлів» на Google Диску
 * (створюється сама). Для кожного макета зберігаємо 2 файли:
 *   «макет» — готове до друку зображення 1080×2160, «оригінал» — фото клієнта.
 * Посилання потрапляють у стовпець «Товари» та в Telegram.
 * ВАЖЛИВО: після додавання цього коду розгорніть скрипт заново й дозвольте доступ до Google Диска.
 */
function designsFolder_() {
  var name = 'Mobil Svit — дизайни чохлів';
  var it = DriveApp.getFoldersByName(name);
  return it.hasNext() ? it.next() : DriveApp.createFolder(name);
}
function saveDesigns_(d) {
  if (!d.designs || !d.designs.length) return;
  var folder = designsFolder_();
  var byId = {};
  d.designs.forEach(function (g) { byId[g.id] = g; });
  d.items.forEach(function (it) {
    var g = it.design && byId[it.design];
    if (!g) return;
    var base = d.id + '_' + it.design;
    var pv = folder.createFile(Utilities.newBlob(Utilities.base64Decode(g.preview), 'image/jpeg', base + '_макет.jpg'));
    var og = folder.createFile(Utilities.newBlob(Utilities.base64Decode(g.original), 'image/jpeg', base + '_оригінал.jpg'));
    [pv, og].forEach(function (f) { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); });
    it.name += ' | макет: ' + pv.getUrl() + ' | оригінал: ' + og.getUrl() +
      ' | фон: ' + (g.color || '') + ', матеріал: ' + (g.material || '');
  });
}

/**
 * Сповіщення в Telegram про нове замовлення.
 * Налаштування (токен НЕ вставляємо в код): Apps Script → ⚙ Налаштування проєкту →
 * Властивості скрипта → додайте:  TG_TOKEN = токен бота від @BotFather,
 *                                  TG_CHAT  = ваш chat id (або id групи, зазвичай з мінусом).
 * Перевірка: виберіть функцію testTelegram → Виконати (перший раз дозвольте доступ).
 */
function h_(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

function notify_(d) {
  var pr = PropertiesService.getScriptProperties();
  var token = pr.getProperty('TG_TOKEN'), chat = pr.getProperty('TG_CHAT');
  if (!token || !chat) return;
  var lines = d.items.map(function (it, n) {
    return (n + 1) + ') ' + h_(it.name) + (it.sku ? ' (арт. ' + h_(it.sku) + ')' : '') + ' — ' + h_(it.qty) + ' × ' + h_(it.price) + ' = ' + h_(it.sum) + ' грн';
  });
  var text = '🛒 <b>Нове замовлення ' + h_(d.id) + '</b>\n\n' +
    '👤 ' + h_(d.name) + '\n📞 ' + h_(d.phone) + (d.nocall ? '  (не телефонувати)' : '') + '\n' +
    '🚚 ' + h_(d.carrier) + ', ' + h_(d.city) + '\n📍 ' + h_(d.branch) + '\n💳 ' + h_(d.payment) + '\n' +
    (d.comment ? '💬 ' + h_(d.comment) + '\n' : '') +
    '\n' + lines.join('\n') + '\n\n<b>Сума: ' + h_(d.total) + ' грн</b>';
  if (text.length > 4000) text = text.slice(0, 3990) + '…';
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ chat_id: chat, text: text, parse_mode: 'HTML', disable_web_page_preview: true })
  });
}

/**
 * ОДНОРАЗОВЕ НАЛАШТУВАННЯ TELEGRAM
 * 1) Напишіть своєму боту будь-яке повідомлення (наприклад «привіт»).
 * 2) Вставте токен нового бота нижче, виберіть функцію setupTelegram → Виконати.
 * 3) Скрипт збереже токен і chat id у «Властивостях скрипта» та надішле тестове повідомлення.
 * 4) ОДРАЗУ після цього поверніть значення 'ВСТАВТЕ_ТОКЕН' — у репозиторій токен потрапляти не має.
 */
function setupTelegram() {
  var TOKEN = 'ВСТАВТЕ_ТОКЕН';
  var CHAT = '';                      // можна лишити порожнім — знайдемо автоматично
  if (!TOKEN || TOKEN === 'ВСТАВТЕ_ТОКЕН') throw new Error('Вставте токен бота у змінну TOKEN');

  if (!CHAT) {
    var r = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + TOKEN + '/getUpdates', { muteHttpExceptions: true }).getContentText());
    if (!r.ok) throw new Error('Telegram: ' + r.description + ' (перевірте токен)');
    for (var i = r.result.length - 1; i >= 0; i--) {
      var m = r.result[i].message || r.result[i].channel_post || (r.result[i].my_chat_member || {});
      if (m.chat && m.chat.id) { CHAT = String(m.chat.id); break; }
    }
    if (!CHAT) throw new Error('Не знайшов чат: напишіть боту повідомлення і запустіть ще раз');
  }
  var pr = PropertiesService.getScriptProperties();
  pr.setProperty('TG_TOKEN', TOKEN);
  pr.setProperty('TG_CHAT', CHAT);
  Logger.log('Збережено. chat id = ' + CHAT);
  testTelegram();
}

// Запустіть вручну, щоб перевірити, що Telegram налаштований правильно
function testTelegram() {
  notify_({ id: 'MS-TEST', name: 'Тест Тестович', phone: '+380000000000', nocall: false, carrier: 'Нова пошта',
    city: 'Київ', branch: 'Відділення №1', payment: 'Післяплата', comment: 'Перевірка сповіщень',
    items: [{ name: 'Тестовий товар', sku: '0000', qty: 1, price: 100, sum: 100 }], total: 100 });
}

// Перевірка в браузері: відкрийте адресу /exec — має показати {"ok":true}
// Відстеження: /exec?action=track&q=<номер замовлення або телефон>
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'reviews') {
    try { return out_(reviews_(+p.offset || 0, Math.min(+p.limit || 5, 20))); }
    catch (err) { return out_({ ok: false, error: String(err) }); }
  }
  if (p.action === 'track') {
    try { return out_(track_(String(p.q || ''))); }
    catch (err) { return out_({ ok: false, error: String(err) }); }
  }
  return out_({ ok: true, service: 'mobsvit-orders' });
}

// Пошук замовлень за номером (MS-XXXX) або телефоном. Віддаємо лише безпечні поля:
// без ПІБ, телефону та точної адреси.
function track_(q) {
  q = q.trim();
  var isPhone = !/[A-Za-zА-Яа-яІіЇїЄєҐґ]/.test(q);
  var phone = q.replace(/\D/g, '').slice(-9);
  var id = q.toUpperCase().replace(/\s+/g, '');
  if (id && id.indexOf('MS-') !== 0) id = 'MS-' + id;
  if (isPhone ? phone.length < 9 : id.length < 5) return { ok: true, orders: [] };

  var sh = sheet_(), last = sh.getLastRow();
  if (last < 2) return { ok: true, orders: [] };
  var rows = sh.getRange(2, 1, last - 1, HEADERS.length).getDisplayValues();
  var res = [];
  for (var i = rows.length - 1; i >= 0 && res.length < 10; i--) {
    var r = rows[i];
    var match = isPhone
      ? String(r[3]).replace(/\D/g, '').slice(-9) === phone
      : String(r[1]).toUpperCase() === id;
    if (!match) continue;
    res.push({
      id: r[1], date: r[0], status: r[COL_STATUS - 1] || 'Нове',
      items: String(r[10]).split('\n'), total: r[11], carrier: r[5], city: r[6],
      ttn: String(r[COL_TTN - 1] || '').replace(/\s+/g, '')
    });
  }
  return { ok: true, orders: res };
}

/**
 * ВІДГУКИ — вкладка «Відгуки» у цій же таблиці (створюється сама).
 * Нові відгуки з сайту потрапляють зі статусом «На модерації» і НЕ показуються на сайті.
 * Щоб опублікувати — у стовпці «Статус» виберіть «Опубліковано»; щоб сховати — «Приховано».
 * Після додавання цього коду: Розгорнути → Керувати розгортаннями → олівець → Нова версія.
 */
var REV_SHEET = 'Відгуки';
var REV_HEADERS = ['Дата', 'Оцінка', 'Імʼя', 'Переваги', 'Недоліки', 'Коментар', 'Статус'];
var REV_STATUSES = ['На модерації', 'Опубліковано', 'Приховано'];

function revSheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(REV_SHEET);
  if (!sh) {
    sh = ss.insertSheet(REV_SHEET);
    sh.appendRow(REV_HEADERS);
    sh.getRange(1, 1, 1, REV_HEADERS.length).setFontWeight('bold').setBackground('#fff0e4');
    sh.setFrozenRows(1);
    sh.setColumnWidths(4, 3, 260);
    sh.getRange(2, 7, 1000, 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(REV_STATUSES, true).setAllowInvalid(false).build());
  }
  return sh;
}

function clean_(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, max);
}

function addReview_(d) {
  if (d.website) return { ok: true };                       // пастка для ботів
  var rating = Math.round(+d.rating);
  var pros = clean_(d.pros, 300), cons = clean_(d.cons, 300), comment = clean_(d.comment, 1000);
  if (!(rating >= 1 && rating <= 5) || !(pros || cons || comment)) return { ok: false, error: 'bad data' };
  var name = clean_(d.name, 40) || 'Покупець';

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sh = revSheet_();
    var row = sh.getLastRow() + 1;
    sh.appendRow([new Date(), rating, name, pros, cons, comment, 'На модерації']);
    sh.getRange(row, 1).setNumberFormat('dd.MM.yyyy HH:mm');
    sh.getRange(row, 4, 1, 3).setWrap(true);
    // захист від формул: текст, що починається з = + - @, зберігаємо як текст
    sh.getRange(row, 3, 1, 4).setNumberFormat('@');
    sh.getRange(row, 3, 1, 4).setValues([[name, pros, cons, comment]]);
  } finally {
    lock.releaseLock();
  }
  try { notifyReview_(rating, name, pros, cons, comment); } catch (e) { /* Telegram не має ламати відгук */ }
  return { ok: true };
}

function reviews_(offset, limit) {
  var sh = revSheet_(), last = sh.getLastRow();
  var empty = { ok: true, reviews: [], total: 0, stats: { count: 0, avg: 0, dist: [0, 0, 0, 0, 0] } };
  if (last < 2) return empty;
  var rows = sh.getRange(2, 1, last - 1, REV_HEADERS.length).getValues();
  var pub = [], dist = [0, 0, 0, 0, 0], sum = 0;
  for (var i = rows.length - 1; i >= 0; i--) {            // від нових до старих
    var r = rows[i];
    if (String(r[6]).trim() !== 'Опубліковано') continue;
    var n = Math.round(+r[1]);
    if (!(n >= 1 && n <= 5)) continue;
    dist[n - 1]++; sum += n;
    pub.push({
      date: r[0] instanceof Date ? r[0].toISOString() : String(r[0]),
      rating: n, name: String(r[2] || ''), pros: String(r[3] || ''), cons: String(r[4] || ''), comment: String(r[5] || '')
    });
  }
  if (!pub.length) return empty;
  return {
    ok: true, total: pub.length, reviews: pub.slice(offset, offset + limit),
    stats: { count: pub.length, avg: Math.round(sum / pub.length * 100) / 100, dist: dist }
  };
}

function notifyReview_(rating, name, pros, cons, comment) {
  var pr = PropertiesService.getScriptProperties();
  var token = pr.getProperty('TG_TOKEN'), chat = pr.getProperty('TG_CHAT');
  if (!token || !chat) return;
  var stars = new Array(rating + 1).join('★') + new Array(6 - rating).join('☆');
  var text = '⭐ <b>Новий відгук (на модерації)</b>\n' + stars + '\n👤 ' + h_(name) +
    (pros ? '\n➕ ' + h_(pros) : '') + (cons ? '\n➖ ' + h_(cons) : '') + (comment ? '\n💬 ' + h_(comment) : '') +
    '\n\nОпублікувати: у вкладці «Відгуки» змініть статус на «Опубліковано».';
  UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    payload: JSON.stringify({ chat_id: chat, text: text.slice(0, 4000), parse_mode: 'HTML', disable_web_page_preview: true })
  });
}

function sheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) if (sheets[i].getSheetId() === SHEET_GID) return sheets[i];
  return sheets[0];
}
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
