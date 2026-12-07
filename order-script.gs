/**
 * M2K — ملف واحد: طلبات + كتالوج المنتجات + لوحة التحكم
 * ------------------------------------------------------
 * إيه اللي جوه:
 *  1) استقبال الطلبات من الموقع (زي الأول بالظبط) + يكتبها في تاب Orders ويبعت إيميل.
 *  2) كتالوج المنتجات: الموقع بيقرأه من تاب Products (رابط عام للقراءة بس).
 *  3) لوحة التحكم: صفحة خاصة بيك، بتعدّل منها المنتجات والأسعار وحالة الطلبات،
 *     وبترفع منها صور المنتجات من الموبايل أو اللابتوب (بتتحفظ في فولدر "M2K Products" على الدرايف).
 *  4) الأقسام: تاب "الأقسام" في الشيت — تضيف وتعدّل وتخفي وترتّب وتحذف منه،
 *     والموقع بيبني كروت الأقسام وصفحاتها من نفس التاب.
 *
 *  علامة النسخة: M2K-CATS-V1
 *
 * طريقة النشر (مرة واحدة):
 *  1) الصق الكود كله مكان القديم في Apps Script.
 *  2) Deploy > Manage deployments > ✏️ على النشر اللي شغال > Version: New version > Deploy
 *     (نفس الرابط، طلبات الموقع هتفضل شغالة زي ما هي)
 *  3) أول مرة بس: جوجل هيطلب Authorize لصلاحية الدرايف (رفع صور المنتجات).
 *     اضغط Authorize واختار حساب المتجر ووافق.
 */

var SHEET_ID = '1-N5rifI57iFdyDenwZoWkjfi6NcyUbDK1b3gZbC7aXk';
var T_ORDERS = 'Orders';
var T_PRODUCTS = 'Products';
var T_CATS = 'الأقسام';
var T_PRICE = 'PriceLog';
var T_DASH = 'Dashboard';
var OWNER_EMAIL = 'arandesmahmoud@gmail.com';

/* الأقسام بقت في تاب "الأقسام" في الشيت. القايمة دي احتياطي بس لو التاب مش موجود. */
var DEFAULT_CATS = [
  { id: 'sweatshirt', name: 'سويت شيرت', image: 'https://arandesmahmoud-byte.github.io/m2k/sweatshirt.jpg' },
  { id: 'jackets', name: 'جواكت', image: 'https://arandesmahmoud-byte.github.io/m2k/jacket.jpg' },
  { id: 'shoes', name: 'كوتشات وأحذية', image: 'https://arandesmahmoud-byte.github.io/m2k/shoes.jpg' },
  { id: 'pants', name: 'بنطالون مالتون', image: 'https://arandesmahmoud-byte.github.io/m2k/pants.jpg' },
  { id: 'jeans', name: 'بنطالون جينس', image: 'https://arandesmahmoud-byte.github.io/m2k/jeans-pistachio-2.jpg' }
];
var CATEGORIES = DEFAULT_CATS.map(function (c) { return c.name; });
var STATUSES = ['جديد', 'اتأكد', 'اتسلّم', 'اتلغى'];

var MAX_ITEMS = 20;
var MAX_PER_PHONE_PER_HOUR = 3;
var MAX_PER_HOUR = 20;
var MIN_FILL_MS = 2500;
var PRODUCTS_CACHE_SEC = 60;

/* صور المنتجات المرفوعة من اللوحة */
var PHOTO_FOLDER = 'M2K Products';
var PHOTO_MAX_BYTES = 3 * 1024 * 1024; /* 3 ميجا بعد التصغير في المتصفح */
var PHOTO_URL_SIDE = 1600;

/* ===================== الويب ===================== */

function doGet(e) {
  var p = (e && e.parameter) || {};
  var action = String(p.action || '');

  /* ---- روابط عامة: الطلبات والكتالوج بس ---- */
  if (action === 'products') return productsResponse_();
  if (action === 'categories') return categoriesResponse_();
  if (action === 'ping') return json({ ok: true, service: 'm2k-orders', products: productsPublic_().length });

  /* ---- لوحة التحكم: لصاحب الحساب بس ---- */
  if (action === 'dashboard' || p.page === 'dashboard') {
    return isOwner_() ? dashboardPage_() : forbiddenPage_();
  }
  if (isOwner_()) return dashboardPage_();
  return json({ ok: true, service: 'm2k-orders' });
}

function doPost(e) {
  try {
    var raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > 20000) return json({ ok: false, error: 'too_large' });

    var data;
    try { data = JSON.parse(raw); } catch (err) { return json({ ok: false, error: 'bad_json' }); }

    if (data.hp) return json({ ok: false, error: 'spam' });
    if (!data.t || (Date.now() - Number(data.t)) < MIN_FILL_MS) return json({ ok: false, error: 'too_fast' });

    var order = clean(data);
    var problem = validate(order);
    if (problem) return json({ ok: false, error: problem });

    if (rateLimited(order.phone)) return json({ ok: false, error: 'rate_limited' });

    var orderId = appendRow(order);
    sendMail(order, orderId);

    return json({ ok: true, id: orderId });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

/* ===================== الطلبات ===================== */

function clean(data) {
  var items = Array.isArray(data.items) ? data.items.slice(0, MAX_ITEMS).map(function (it) {
    return {
      id: str(it.id, 40),
      name: str(it.name, 120),
      colour: str(it.colour, 60),
      size: str(it.size, 20),
      qty: Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1)),
      price: typeof it.price === 'number' ? it.price : null,
      image: str(it.image, 500)
    };
  }) : [];
  return {
    name: str(data.name, 120),
    phone: str(data.phone, 30),
    city: str(data.city, 120),
    address: str(data.address, 500),
    notes: str(data.notes, 500),
    total: typeof data.total === 'number' ? data.total : null,
    items: items
  };
}

function str(v, max) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
}

function validate(o) {
  if (o.name.length < 3) return 'name';
  if (!/^01[0125][0-9]{8}$/.test(o.phone.replace(/[\s\-()]/g, ''))) return 'phone';
  if (o.city.length < 2) return 'city';
  if (o.address.length < 10) return 'address';
  if (!o.items.length) return 'items';
  return null;
}

function rateLimited(phone) {
  var cache = CacheService.getScriptCache();
  var phoneKey = 'p:' + phone;
  var hourKey = 'h:' + Math.floor(Date.now() / 3600000);
  var phoneHits = Number(cache.get(phoneKey) || 0);
  var hourHits = Number(cache.get(hourKey) || 0);
  if (phoneHits >= MAX_PER_PHONE_PER_HOUR) return true;
  if (hourHits >= MAX_PER_HOUR) return true;
  cache.put(phoneKey, String(phoneHits + 1), 3600);
  cache.put(hourKey, String(hourHits + 1), 3600);
  return false;
}

function itemsText(o) {
  return o.items.map(function (it) {
    var bits = [it.name];
    if (it.colour) bits.push(it.colour);
    if (it.size) bits.push('مقاس ' + it.size);
    bits.push('عدد ' + it.qty);
    if (it.price != null) bits.push((it.price * it.qty) + ' جنيه');
    return bits.join(' — ');
  }).join('\n');
}

function appendRow(o) {
  var sheet = sheet_(T_ORDERS);
  var now = new Date();
  var id = 'M2K-' + Utilities.formatDate(now, 'Africa/Cairo', 'yyMMdd-HHmmss');
  sheet.appendRow([
    now,
    o.name,
    o.phone,
    o.city,
    o.address,
    o.notes,
    itemsText(o),
    o.total == null ? 'بيتحدد على واتساب' : o.total,
    o.items.map(function (it) { return it.image; }).filter(String).join(' '),
    id,
    STATUSES[0],
    o.items.map(function (it) { return it.id; }).filter(String).join(',')
  ]);
  return id;
}

function sendMail(o, orderId) {
  var photos = {};
  var photoHtml = '';
  var used = 0;

  o.items.forEach(function (it) {
    if (!it.image || used >= 3) return;
    var key = 'photo' + used;
    try {
      var res = UrlFetchApp.fetch(it.image, { muteHttpExceptions: true });
      if (res.getResponseCode() === 200) {
        photos[key] = res.getBlob();
        photoHtml += '<div style="margin:10px 0"><img src="cid:' + key + '" style="max-width:240px;border:1px solid #eee"></div>';
        used++;
      }
    } catch (err) {}
  });

  var rows = o.items.map(function (it) {
    var meta = [it.colour, it.size ? ('مقاس ' + it.size) : '', 'عدد ' + it.qty].filter(String).join(' · ');
    return '<tr><td style="padding:8px 10px;border-bottom:1px solid #eee">' + escapeHtml(it.name) +
      '<div style="color:#777;font-size:12px">' + escapeHtml(meta) + '</div></td>' +
      '<td style="padding:8px 10px;border-bottom:1px solid #eee;white-space:nowrap">' +
      (it.price != null ? (it.price * it.qty) + ' جنيه' : '—') + '</td></tr>';
  }).join('');

  var html =
    '<div style="font-family:Arial,sans-serif;direction:rtl;text-align:right;color:#111">' +
    '<h2 style="margin:0 0 4px">طلب جديد من M2K</h2>' +
    '<p style="margin:0 0 2px;color:#666">' + new Date().toLocaleString('ar-EG') + '</p>' +
    (orderId ? '<p style="margin:0 0 14px;color:#666">رقم الطلب: ' + escapeHtml(orderId) + '</p>' : '') +
    '<table style="border-collapse:collapse;width:100%;max-width:520px">' + rows +
    '<tr><td style="padding:10px;font-weight:bold">الإجمالي</td>' +
    '<td style="padding:10px;font-weight:bold">' + (o.total == null ? 'بيتحدد على واتساب' : o.total + ' جنيه') + '</td></tr></table>' +
    photoHtml +
    '<h3 style="margin:18px 0 6px">التوصيل</h3>' +
    '<p style="margin:0;line-height:1.8">الاسم: ' + escapeHtml(o.name) + '<br>' +
    'الموبايل: ' + escapeHtml(o.phone) + '<br>' +
    'المحافظة/المدينة: ' + escapeHtml(o.city) + '<br>' +
    'العنوان: ' + escapeHtml(o.address) + '</p>' +
    (o.notes ? '<p style="margin:8px 0 0;color:#555">ملاحظات: ' + escapeHtml(o.notes) + '</p>' : '') +
    '</div>';

  MailApp.sendEmail({
    to: OWNER_EMAIL,
    subject: 'طلب جديد من M2K — ' + o.name + ' — ' + (o.total == null ? '' : o.total + ' جنيه'),
    htmlBody: html,
    inlineImages: photos,
    name: 'M2K Orders'
  });
}

function escapeHtml(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ===================== الأقسام ===================== */

function slugify_(v) {
  return String(v == null ? '' : v).trim().toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
}

function newSlug_(taken) {
  var base = 'c' + Date.now().toString(36);
  var id = base, n = 1;
  while (taken.indexOf(id) >= 0) { id = base + '-' + (++n); }
  return id;
}

/* أول مرة (أو لو التاب اتمسح): نعمل تاب الأقسام ونزرعه بالخمسة الحاليين */
function ensureCategoriesTab_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(T_CATS);
  if (sh && sh.getLastRow() >= 2) return sh;
  if (!sh) sh = ss.insertSheet(T_CATS);
  var rows = [['id', 'الاسم', 'صورة القسم', 'الترتيب', 'ظاهر']];
  DEFAULT_CATS.forEach(function (c, i) { rows.push([c.id, c.name, c.image, i + 1, 'TRUE']); });
  sh.getRange(1, 1, rows.length, 5).setValues(rows);
  SpreadsheetApp.flush();
  return sh;
}

/* الأقسام بترتيبها. includeHidden=false يرجّع الظاهر بس. */
function readCategories_(includeHidden) {
  var sh = sheet_(T_CATS);
  var out = [];
  if (!sh) {
    DEFAULT_CATS.forEach(function (c, i) {
      out.push({ id: c.id, name: c.name, image: c.image, sort: i + 1, visible: true, row: 0 });
    });
    return out;
  }
  var last = sh.getLastRow();
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, 5).getValues();
    var seen = {};
    for (var i = 0; i < values.length; i++) {
      var r = values[i];
      var name = str(r[1], 40);
      if (!name) continue;
      var id = slugify_(r[0]) || ('c' + (i + 2));
      if (seen[id]) continue;
      seen[id] = 1;
      var visible = truthy(r[4]);
      if (!includeHidden && !visible) continue;
      out.push({
        id: id, name: name,
        image: photosOf(r[2])[0] || '',
        sort: numOrNull(r[3]) || 0,
        visible: visible,
        row: i + 2
      });
    }
  }
  if (!out.length) {
    DEFAULT_CATS.forEach(function (c, i) {
      out.push({ id: c.id, name: c.name, image: c.image, sort: i + 1, visible: true, row: 0 });
    });
    return out;
  }
  out.sort(function (a, b) {
    if (a.sort !== b.sort) return a.sort - b.sort;
    return String(a.name).localeCompare(String(b.name), 'ar');
  });
  return out;
}

function catsPublic_() {
  return readCategories_(true).map(function (c) {
    return { id: c.id, name: c.name, image: c.image, sort: c.sort, visible: c.visible };
  });
}

function renameProductsCategory_(from, to) {
  var sh = sheet_(T_PRODUCTS);
  if (!sh) return 0;
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var range = sh.getRange(2, 2, last - 1, 1);
  var values = range.getValues();
  var n = 0;
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === String(from).trim()) { values[i][0] = to; n++; }
  }
  if (n) range.setValues(values);
  return n;
}

/* ===================== المنتجات ===================== */

function productsResponse_() {
  var cache = CacheService.getScriptCache();
  var key = 'catalog:v2';
  var body = cache.get(key);
  if (!body) {
    body = JSON.stringify({ ok: true, updated: new Date().toISOString(), products: productsPublic_(), categories: catsPublic_() });
    try { cache.put(key, body, PRODUCTS_CACHE_SEC); } catch (err) {}
  }
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

function categoriesResponse_() {
  var body = JSON.stringify({ ok: true, updated: new Date().toISOString(), categories: catsPublic_() });
  return ContentService.createTextOutput(body).setMimeType(ContentService.MimeType.JSON);
}

function clearCatalogCache_() {
  try { CacheService.getScriptCache().remove('catalog:v2'); } catch (err) {}
}

function productsPublic_() {
  return readProducts_(true).map(function (p) {
    return {
      id: p.id, category: p.category, name: p.name,
      price: p.price, oldPrice: p.oldPrice,
      colours: p.colours, sizes: p.sizes, photos: p.photos,
      inStock: p.inStock, note: p.note
    };
  });
}

function readProducts_(publicOnly) {
  var sh = sheet_(T_PRODUCTS);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, 12).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var id = str(r[0], 40);
    if (!id) continue;
    var visible = truthy(r[9]);
    if (publicOnly && !visible) continue;
    out.push({
      id: id,
      category: str(r[1], 40) || CATEGORIES[0],
      name: str(r[2], 120),
      price: numOrNull(r[3]),
      oldPrice: numOrNull(r[4]),
      colours: listOf(r[5]),
      sizes: listOf(r[6]),
      photos: photosOf(r[7]),
      inStock: truthy(r[8]),
      visible: visible,
      note: str(r[10], 120),
      sort: numOrNull(r[11]) || 0,
      row: i + 2
    });
  }
  out.sort(function (a, b) {
    if (a.sort !== b.sort) return a.sort - b.sort;
    return String(a.name).localeCompare(String(b.name), 'ar');
  });
  return out;
}

function listOf(v) {
  if (Array.isArray(v)) v = v.join(',');
  return String(v == null ? '' : v).split(/[,،\/|\n]+/).map(function (s) { return str(s, 40); }).filter(String);
}

function photosOf(v) {
  if (Array.isArray(v)) v = v.join(',');
  return String(v == null ? '' : v).split(/[,،\n]+/).map(function (s) { return normalisePhoto_(s); }).filter(String);
}

function normalisePhoto_(u) {
  var s = String(u == null ? '' : u).trim();
  if (!s) return '';
  var m = /lh3\.googleusercontent\.com\/d\/([A-Za-z0-9_-]{10,})/.exec(s);
  if (m) return 'https://lh3.googleusercontent.com/d/' + m[1] + '=w' + PHOTO_URL_SIDE;
  m = /drive\.usercontent\.google\.com\/download\?id=([A-Za-z0-9_-]{10,})/.exec(s);
  if (m) return 'https://lh3.googleusercontent.com/d/' + m[1] + '=w' + PHOTO_URL_SIDE;
  m = /drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=view&)?id=)([A-Za-z0-9_-]{10,})/.exec(s);
  if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1200';
  m = /^[A-Za-z0-9_-]{20,}$/.exec(s);
  if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1200';
  return s;
}

function numOrNull(v) {
  if (v === '' || v == null) return null;
  var n = Number(String(v).replace(/[^\d.\-]/g, ''));
  return isNaN(n) ? null : n;
}

function truthy(v) {
  var s = String(v == null ? '' : v).trim().toLowerCase();
  if (s === '') return false;
  return !(s === 'false' || s === '0' || s === 'no' || s === 'لا' || s === 'مخفي' || s === 'off');
}

function listText(v) {
  if (Array.isArray(v)) return v.map(function (s) { return str(s, 40); }).filter(String).join(',');
  return String(v == null ? '' : v).trim();
}

/* ===================== سجل الأسعار ===================== */

function onEdit(e) {
  try {
    if (!e || !e.range) return;
    var sh = e.range.getSheet();
    if (sh.getName() !== T_PRODUCTS) return;
    var row = e.range.getRow();
    var col = e.range.getColumn();
    if (row < 2 || col !== 4) return;
    var oldV = e.oldValue == null ? '' : e.oldValue;
    var newV = e.value == null ? '' : e.value;
    if (String(oldV) === String(newV)) return;
    logPrice_(str(sh.getRange(row, 1).getValue(), 40), str(sh.getRange(row, 3).getValue(), 120), oldV, newV);
  } catch (err) {}
}

function logPrice_(id, name, oldV, newV) {
  var sh = sheet_(T_PRICE);
  if (!sh) return;
  sh.appendRow([new Date(), id, name, oldV, newV]);
}

function readPriceLog_() {
  var sh = sheet_(T_PRICE);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var v = sh.getRange(2, 1, last - 1, 5).getValues();
  var out = [];
  for (var i = 0; i < v.length; i++) {
    var r = v[i];
    out.push({
      date: r[0] instanceof Date ? Utilities.formatDate(r[0], 'Africa/Cairo', 'yyyy-MM-dd HH:mm') : String(r[0] || ''),
      id: str(r[1], 40),
      name: str(r[2], 120),
      oldPrice: str(r[3], 20),
      newPrice: str(r[4], 20)
    });
  }
  out.reverse();
  return out;
}

/* ===================== الطلبات: قراءة وتحليل ===================== */

function readOrders_() {
  var sh = sheet_(T_ORDERS);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var v = sh.getRange(2, 1, last - 1, 12).getValues();
  var out = [];
  for (var i = 0; i < v.length; i++) {
    var r = v[i];
    var d = r[0];
    out.push({
      row: i + 2,
      date: d instanceof Date ? Utilities.formatDate(d, 'Africa/Cairo', 'yyyy-MM-dd HH:mm') : String(d || ''),
      ts: d instanceof Date ? d.getTime() : 0,
      name: str(r[1], 120),
      phone: str(r[2], 30),
      city: str(r[3], 120),
      address: str(r[4], 300),
      notes: str(r[5], 300),
      itemsText: String(r[6] || ''),
      total: numOrNull(r[7]),
      totalText: str(r[7], 40),
      orderId: str(r[9], 40),
      status: str(r[10], 20) || STATUSES[0],
      itemIds: str(r[11], 400),
      lines: parseItems_(String(r[6] || ''), str(r[11], 400))
    });
  }
  out.reverse();
  return out;
}

function parseItems_(text, idsCsv) {
  var ids = String(idsCsv || '').split(',').map(function (x) { return String(x).trim(); });
  return String(text || '').split('\n').map(function (line, index) {
    var s = line.trim();
    if (!s) return null;
    var parts = s.split(' — ');
    var item = { id: ids[index] || '', name: parts[0] || '', colour: '', size: '', qty: 1, lineTotal: null };
    for (var i = 1; i < parts.length; i++) {
      var p = parts[i];
      var m = /^عدد\s+(\d+)/.exec(p);
      if (m) { item.qty = parseInt(m[1], 10) || 1; continue; }
      m = /^(\d+(?:\.\d+)?)\s*جنيه/.exec(p);
      if (m) { item.lineTotal = parseFloat(m[1]); continue; }
      m = /^مقاس\s+(.+)$/.exec(p);
      if (m) { item.size = m[1]; continue; }
      if (p) item.colour = p;
    }
    return item;
  }).filter(Boolean);
}

function summary_(products, orders) {
  var SOLD = ['اتأكد', 'اتسلّم'];
  var byStatus = {};
  STATUSES.forEach(function (s) { byStatus[s] = 0; });

  var soldOrders = [];
  var pendingOrders = [];
  orders.forEach(function (o) {
    byStatus[o.status] = (byStatus[o.status] || 0) + 1;
    if (SOLD.indexOf(o.status) >= 0) soldOrders.push(o);
    else if (o.status === STATUSES[0]) pendingOrders.push(o);
  });

  function totals(list) {
    var t = 0, known = 0;
    list.forEach(function (o) {
      if (typeof o.total === 'number') { t += o.total; known++; }
    });
    return { total: t, counted: known, orders: list.length };
  }

  function norm(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().toLowerCase();
  }

  var byId = {};
  var nameToId = {};
  products.forEach(function (p) {
    byId[p.id] = p;
    nameToId[norm(p.name)] = p.id;
  });

  var sold = {};
  soldOrders.forEach(function (o) {
    o.lines.forEach(function (l) {
      var key = l.id && byId[l.id] ? l.id : (nameToId[norm(l.name)] || ('name:' + norm(l.name)));
      if (!sold[key]) sold[key] = { units: 0, revenue: 0, name: l.name };
      sold[key].units += l.qty;
      if (l.lineTotal != null) sold[key].revenue += l.lineTotal;
    });
  });

  var perProduct = products.map(function (p) {
    var s = sold[p.id] || { units: 0, revenue: 0 };
    return { id: p.id, name: p.name, units: s.units, revenue: s.revenue, visible: p.visible, inStock: p.inStock };
  });
  Object.keys(sold).forEach(function (key) {
    if (byId[key]) return;
    perProduct.push({
      id: key.indexOf('name:') === 0 ? '' : key,
      name: sold[key].name,
      units: sold[key].units,
      revenue: sold[key].revenue,
      visible: false,
      inStock: false,
      orphan: true
    });
  });
  perProduct.sort(function (a, b) { return b.units - a.units; });

  var neverSold = perProduct.filter(function (p) { return !p.orphan && p.units === 0; }).map(function (p) { return p.name; });

  return {
    orders: orders.length,
    byStatus: byStatus,
    sold: totals(soldOrders),
    delivered: totals(orders.filter(function (o) { return o.status === 'اتسلّم'; })),
    pending: totals(pendingOrders),
    cancelled: totals(orders.filter(function (o) { return o.status === 'اتلغى'; })),
    perProduct: perProduct,
    neverSold: neverSold
  };
}

/* ===================== صلاحية الدخول ===================== */

/* مفيش كود ولا باسورد مشترك: الهوية بتاعة جوجل نفسها هي البوابة.
   لو الزائر مش داخل بحساب صاحب المتجر، مفيش أي بيانات ولا أي تعديل. */
function ownerEmail_() {
  try { return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase(); }
  catch (err) { return ''; }
}

function isOwner_() {
  var email = ownerEmail_();
  return !!email && email === String(OWNER_EMAIL || '').trim().toLowerCase();
}

function forbiddenPage_() {
  var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><title>لوحة M2K</title>' +
    '<style>body{font-family:system-ui,Arial,sans-serif;background:#f6f4f0;color:#111;margin:0;padding:40px 22px;text-align:center}' +
    'h1{font-size:22px;margin:24px 0 10px}p{color:#666;line-height:1.8;font-size:15px}</style></head><body>' +
    '<div style="font-size:30px;font-weight:900;letter-spacing:-1px">M<span style="color:#c9182a">2</span>K</div>' +
    '<h1>الصفحة دي لصاحب المتجر بس</h1>' +
    '<p>افتح اللينك من المتصفح اللي داخل عليه بحساب جوجل بتاع المتجر.</p>' +
    '</body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('لوحة M2K');
}

/* ===================== API للوحة ===================== */

function catsWithCounts_(products) {
  var counts = {};
  (products || []).forEach(function (p) { counts[p.category] = (counts[p.category] || 0) + 1; });
  return readCategories_(true).map(function (c) {
    return { id: c.id, name: c.name, image: c.image, sort: c.sort, visible: c.visible, count: counts[c.name] || 0, row: c.row };
  });
}

function api_data() {
  if (!isOwner_()) return { ok: false, error: 'auth' };
  try { ensureCategoriesTab_(); } catch (err) {}
  var products = readProducts_(false);
  var orders = readOrders_();
  return {
    ok: true,
    products: products,
    orders: orders,
    summary: summary_(products, orders),
    priceLog: readPriceLog_(),
    categories: catsWithCounts_(products),
    statuses: STATUSES
  };
}

function api_save_product(p) {
  if (!isOwner_()) return { ok: false, error: 'auth' };
  p = p || {};
  var sh = sheet_(T_PRODUCTS);
  if (!sh) return { ok: false, error: 'no_sheet' };

  var name = str(p.name, 120);
  if (name.length < 2) return { ok: false, error: 'name', message: 'اكتب اسم المنتج.' };

  var price = numOrNull(p.price);
  if (p.price !== '' && p.price != null && price === null) return { ok: false, error: 'price', message: 'السعر لازم يكون رقم.' };
  var oldPrice = numOrNull(p.oldPrice);

  var id = str(p.id, 40) || ('p' + Date.now().toString(36));
  var row = findProductRow_(sh, id);
  var before = null;
  if (row) before = sh.getRange(row, 4).getValue();

  var values = [[
    id,
    str(p.category, 40) || CATEGORIES[0],
    name,
    price === null ? '' : price,
    oldPrice === null ? '' : oldPrice,
    listText(p.colours),
    listText(p.sizes),
    photosText_(p.photos),
    p.inStock ? 'TRUE' : 'FALSE',
    p.visible === false ? 'FALSE' : 'TRUE',
    str(p.note, 120),
    numOrNull(p.sort) || 0
  ]];

  if (row) sh.getRange(row, 1, 1, 12).setValues(values);
  else { sh.appendRow(values[0]); row = sh.getLastRow(); }

  var beforeNum = numOrNull(before);
  if (beforeNum !== null && price !== null && beforeNum !== price) {
    logPrice_(id, name, beforeNum, price);
  }
  SpreadsheetApp.flush();
  clearCatalogCache_();
  return { ok: true, id: id, row: row };
}

function photosText_(v) {
  if (Array.isArray(v)) return v.map(function (s) { return String(s == null ? '' : s).trim(); }).filter(String).join(',');
  return String(v == null ? '' : v).trim();
}

function findProductRow_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === id) return i + 2;
  }
  return 0;
}

function api_delete_product(id) {
  if (!isOwner_()) return { ok: false, error: 'auth' };
  var sh = sheet_(T_PRODUCTS);
  var row = findProductRow_(sh, String(id || '').trim());
  if (!row) return { ok: false, error: 'not_found' };
  sh.deleteRow(row);
  SpreadsheetApp.flush();
  clearCatalogCache_();
  return { ok: true };
}

function api_save_category(p) {
  if (!isOwner_()) return { ok: false, error: 'auth' };
  p = p || {};
  var sh = sheet_(T_CATS);
  if (!sh) return { ok: false, error: 'no_sheet', message: 'تاب الأقسام مش موجود في الشيت.' };

  var name = str(p.name, 40);
  if (name.length < 2) return { ok: false, error: 'name', message: 'اكتب اسم القسم.' };

  var cats = readCategories_(true);
  var row = Number(p.row) || 0;
  var old = null;
  cats.forEach(function (c) { if (c.row === row) old = c; });

  var ids = cats.map(function (c) { return c.id; });
  var id = slugify_(p.id) || (old ? old.id : newSlug_(ids));
  var clash = null;
  cats.forEach(function (c) { if (c.id === id && c.row !== row) clash = c; });
  if (clash) return { ok: false, error: 'slug_taken', message: 'اللينك "' + id + '" مستخدم لقسم تاني. غيّره لحاجة زي "shirts".' };

  var values = [[
    id,
    name,
    photosText_(p.image ? [p.image] : []),
    numOrNull(p.sort) || 0,
    p.visible === false ? 'FALSE' : 'TRUE'
  ]];

  if (row) sh.getRange(row, 1, 1, 5).setValues(values);
  else { sh.appendRow(values[0]); row = sh.getLastRow(); }

  /* لو الاسم اتغير، منتجات القسم تتنقل مع الاسم الجديد عشان مايتوهوش */
  var moved = 0;
  if (old && old.name !== name) moved = renameProductsCategory_(old.name, name);

  SpreadsheetApp.flush();
  clearCatalogCache_();
  return { ok: true, id: id, row: row, moved: moved };
}

function api_delete_category(row) {
  if (!isOwner_()) return { ok: false, error: 'auth' };
  var sh = sheet_(T_CATS);
  if (!sh) return { ok: false, error: 'no_sheet' };
  row = Number(row) || 0;

  var cat = null;
  readCategories_(true).forEach(function (c) { if (c.row === row) cat = c; });
  if (!cat) return { ok: false, error: 'not_found', message: 'القسم مش موجود.' };

  var count = 0;
  readProducts_(false).forEach(function (p) { if (p.category === cat.name) count++; });
  if (count > 0) {
    return {
      ok: false, error: 'not_empty', count: count,
      message: 'مش هينفع نحذف "' + cat.name + '" وفيه ' + count + ' منتج. ' +
        'انقل المنتجات دي لقسم تاني من تاب المنتجات، أو احذفها، وبعد كده احذف القسم. ' +
        'ولو عايز تخفيه من الصفحة من غير حذف، شيل علامة "ظاهر".'
    };
  }

  sh.deleteRow(row);
  SpreadsheetApp.flush();
  clearCatalogCache_();
  return { ok: true };
}

function api_move_category(row, dir) {
  if (!isOwner_()) return { ok: false, error: 'auth' };
  var sh = sheet_(T_CATS);
  if (!sh) return { ok: false, error: 'no_sheet' };
  row = Number(row) || 0;

  var cats = readCategories_(true);
  var idx = -1;
  cats.forEach(function (c, i) { if (c.row === row) idx = i; });
  if (idx < 0) return { ok: false, error: 'not_found' };
  var j = idx + (Number(dir) < 0 ? -1 : 1);
  if (j < 0 || j >= cats.length) return { ok: false, error: 'edge' };

  var order = cats.slice();
  var tmp = order[idx]; order[idx] = order[j]; order[j] = tmp;
  order.forEach(function (c, i) { if (c.row) sh.getRange(c.row, 4).setValue(i + 1); });
  SpreadsheetApp.flush();
  clearCatalogCache_();
  return { ok: true };
}

function api_set_status(orderId, row, status) {
  if (!isOwner_()) return { ok: false, error: 'auth' };
  status = String(status || '');
  if (STATUSES.indexOf(status) < 0) return { ok: false, error: 'status' };
  var sh = sheet_(T_ORDERS);
  var target = 0;
  var last = sh.getLastRow();
  if (orderId) {
    var ids = sh.getRange(2, 10, Math.max(last - 1, 1), 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() === String(orderId).trim()) { target = i + 2; break; }
    }
  }
  if (!target && row) target = Number(row);
  if (!target) return { ok: false, error: 'not_found' };
  sh.getRange(target, 11).setValue(status);
  SpreadsheetApp.flush();
  return { ok: true, row: target };
}

/* ===================== صور المنتجات (رفع من جهازك) ===================== */

/* الفولدر بيتعمل أول مرة لوحده، وبعد كده بنفتكره في خصائص السكربت */
function photoFolder_() {
  var props = PropertiesService.getScriptProperties();
  var cached = '';
  try { cached = props.getProperty('M2K_PHOTO_FOLDER') || ''; } catch (err) {}
  if (cached) {
    try { return DriveApp.getFolderById(cached); } catch (err) {}
  }
  var it = DriveApp.getFoldersByName(PHOTO_FOLDER);
  var folder = it.hasNext() ? it.next() : DriveApp.createFolder(PHOTO_FOLDER);
  try { props.setProperty('M2K_PHOTO_FOLDER', folder.getId()); } catch (err) {}
  return folder;
}

/* الرابط ده هو اللي بيتخزن في تاب Products وبيتعرض في <img> على الموقع.
   اتجرب من بره جوجل: بيرجع image/jpeg مباشرة (مش صفحة HTML). */
function photoUrl_(id) {
  return 'https://lh3.googleusercontent.com/d/' + id + '=w' + PHOTO_URL_SIDE;
}

/* الرفع من لوحة التحكم بس — نفس بوابة isOwner_ بتاعة باقي api_ */
function api_upload_photo(payload) {
  if (!isOwner_()) return { ok: false, error: 'auth' };
  try {
    payload = payload || {};

    var data = String(payload.data || '').replace(/^data:[^;]*;base64,/, '');
    if (!data) return { ok: false, error: 'empty', message: 'مفيش صورة.' };

    var mime = String(payload.type || 'image/jpeg').toLowerCase();
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) {
      return { ok: false, error: 'type', message: 'الصور المسموحة: JPG أو PNG أو WEBP.' };
    }

    var bytes;
    try { bytes = Utilities.base64Decode(data); } catch (err) {
      return { ok: false, error: 'decode', message: 'الصورة مش مقروءة، جرّب صورة تانية.' };
    }
    if (!bytes.length) return { ok: false, error: 'empty', message: 'مفيش صورة.' };
    if (bytes.length > PHOTO_MAX_BYTES) {
      return {
        ok: false, error: 'too_large',
        message: 'الصورة كبيرة (' + Math.round(bytes.length / 1024) + ' كيلو). جرّب صورة تانية.'
      };
    }

    var ext = mime === 'image/png' ? '.png' : (mime === 'image/webp' ? '.webp' : '.jpg');
    var stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyyMMdd-HHmmss');
    var base = String(payload.name || '')
      .replace(/\.[a-z0-9]+$/i, '')
      .replace(/[^\w\u0600-\u06FF-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 30);
    var fileName = 'm2k-' + (base ? base + '-' : '') + stamp + ext;

    var file = photoFolder_().createFile(Utilities.newBlob(bytes, mime, fileName));
    var id = file.getId();

    /* لازم الملف يكون متاح لأي حد عنده اللينك، وإلا الصورة مش هتظهر على الموقع */
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (err) {
      try { file.setTrashed(true); } catch (e2) {}
      return {
        ok: false, error: 'share',
        message: 'الصورة اترفعت بس مش عارف أخليها تظهر للزوار. اتأكد إن مشاركة الملفات مفعّلة على الحساب.'
      };
    }

    return { ok: true, id: id, url: photoUrl_(id), size: bytes.length, name: fileName };
  } catch (err) {
    return { ok: false, error: String(err), message: 'الرفع فشل: ' + String(err) };
  }
}

/* ===================== أدوات ===================== */

function sheet_(name) {
  return SpreadsheetApp.openById(SHEET_ID).getSheetByName(name);
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function dashboardPage_() {
  return HtmlService.createHtmlOutput(DASHBOARD_HTML)
    .setTitle('لوحة M2K')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ===================== صفحة اللوحة (HTML) ===================== */

var DASHBOARD_HTML = "<!doctype html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<title>لوحة M2K</title>\n<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n<link href=\"https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap\" rel=\"stylesheet\">\n<style>\n:root{--red:#c9182a;--ink:#111;--gray:#6b6b6b;--line:#e6e3dd;--soft:#f6f4f0;--ok:#1a7f4b;--warn:#b26a00}\n*{box-sizing:border-box}\nhtml,body{margin:0;padding:0}\nbody{font-family:'Cairo',system-ui,-apple-system,'Segoe UI',sans-serif;background:var(--soft);color:var(--ink);-webkit-text-size-adjust:100%}\na{color:inherit}\nbutton,input,select,textarea{font-family:inherit;font-size:16px}\n.hd{position:sticky;top:0;z-index:20;background:#fff;border-bottom:1px solid var(--line);padding:12px 16px;display:flex;align-items:center;gap:10px}\n.logo{font-weight:900;font-size:22px;letter-spacing:-1px;margin:0}\n.logo span{color:var(--red)}\n.hd .ttl{font-size:13px;color:var(--gray);margin:0}\n.hd .sp{flex:1}\n.rf{border:1px solid var(--line);background:#fff;border-radius:10px;padding:8px 12px;font-size:13px;font-weight:700;cursor:pointer}\n.tabs{position:sticky;top:57px;z-index:19;display:flex;gap:6px;background:#fff;border-bottom:1px solid var(--line);padding:8px 12px;overflow-x:auto}\n.tab{border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font-size:14px;font-weight:700;white-space:nowrap;cursor:pointer;color:var(--gray)}\n.tab.on{background:var(--ink);color:#fff;border-color:var(--ink)}\nmain{padding:14px 12px 90px;max-width:760px;margin:0 auto}\n.sec{display:none}\n.sec.on{display:block}\n.row{display:flex;align-items:center;gap:8px}\n.grow{flex:1}\n.add{width:100%;border:0;background:var(--red);color:#fff;border-radius:12px;padding:14px;font-weight:900;font-size:16px;cursor:pointer;margin-bottom:12px}\n.pcard,.ocard{background:#fff;border:1px solid var(--line);border-radius:14px;padding:10px;margin-bottom:10px;display:flex;gap:10px;align-items:center}\n.pimg{width:62px;height:78px;border-radius:10px;object-fit:cover;background:var(--soft);flex:0 0 auto}\n.pinfo{flex:1;min-width:0}\n.pname{margin:0;font-weight:900;font-size:15px;line-height:1.35}\n.pmeta{margin:2px 0 0;font-size:12px;color:var(--gray)}\n.pprice{margin:4px 0 0;font-weight:900;font-size:14px}\n.pprice s{color:var(--gray);font-weight:600;margin-inline-start:6px;font-size:12px}\n.flags{display:flex;gap:6px;margin-top:6px;flex-wrap:wrap}\n.flag{font-size:11px;font-weight:700;border-radius:999px;padding:2px 8px;background:#fdeaea;color:var(--red)}\n.flag.out{background:#fff4e0;color:var(--warn)}\n.flag.live{background:#e9f7ef;color:var(--ok)}\n.pedit{border:1px solid var(--line);background:#fff;border-radius:10px;padding:9px 12px;font-size:13px;font-weight:700;cursor:pointer;flex:0 0 auto}\n.stat{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px}\n.st{background:#fff;border:1px solid var(--line);border-radius:14px;padding:12px}\n.st b{display:block;font-size:22px;font-weight:900}\n.st span{font-size:12px;color:var(--gray)}\nh3.h{margin:18px 0 8px;font-size:14px;color:var(--gray);font-weight:700}\ntable.t{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:14px;overflow:hidden}\ntable.t th,table.t td{padding:10px;font-size:13px;text-align:right;border-bottom:1px solid var(--line)}\ntable.t th{background:#faf9f6;color:var(--gray);font-weight:700}\ntable.t tr:last-child td{border-bottom:0}\n.chips{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:12px}\n.chip{border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 12px;font-size:13px;font-weight:700;cursor:pointer;color:var(--gray)}\n.chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}\n.ocard{display:block}\n.ohead{display:flex;justify-content:space-between;font-size:11px;color:var(--gray);font-weight:700}\n.oname{margin:6px 0 0;font-weight:900;font-size:15px}\n.oname a{color:var(--red);text-decoration:none;font-weight:700;font-size:13px;margin-inline-start:6px}\n.oaddr{margin:2px 0 0;font-size:12px;color:var(--gray)}\n.oitems{margin:8px 0 0;padding:0;list-style:none;font-size:13px}\n.oitems li{padding:4px 0;border-bottom:1px dashed var(--line)}\n.oitems li:last-child{border-bottom:0}\n.ofoot{display:flex;align-items:center;gap:8px;margin-top:10px}\n.ototal{font-weight:900;font-size:15px}\n.ostatus{margin-inline-start:auto;border:1px solid var(--line);border-radius:10px;padding:8px 10px;background:#fff;font-weight:700}\n.empty{background:#fff;border:1px dashed var(--line);border-radius:14px;padding:24px;text-align:center;color:var(--gray);font-size:14px}\n.sheet{position:fixed;inset:0;z-index:50;display:none}\n.sheet.on{display:block}\n.sheet .bg{position:absolute;inset:0;background:rgba(0,0,0,.45)}\n.sheet .panel{position:absolute;inset-inline:0;bottom:0;background:#fff;border-radius:18px 18px 0 0;padding:16px 16px 22px;max-height:92vh;overflow:auto}\n.sheet h2{margin:0 0 12px;font-size:17px;font-weight:900}\nlabel.f{display:block;margin:0 0 10px}\nlabel.f span{display:block;font-size:12px;color:var(--gray);font-weight:700;margin-bottom:4px}\nlabel.f input,label.f select,label.f textarea{width:100%;border:1px solid var(--line);border-radius:10px;padding:11px;background:#fff}\nlabel.f textarea{min-height:64px;resize:vertical;line-height:1.5}\nlabel.f input[type=checkbox]{width:auto;transform:scale(1.2);margin-inline-end:6px}\n.two{display:grid;grid-template-columns:1fr 1fr;gap:10px}\n.btns{display:flex;gap:8px;margin-top:8px}\n.btns button{flex:1;border-radius:12px;padding:13px;font-weight:900;font-size:15px;cursor:pointer;border:0}\n.save{background:var(--red);color:#fff}\n.cancel{background:#f1efea;color:var(--ink)}\n.del{background:#fff;color:var(--red);border:1px solid var(--red)!important}\n.gate{position:fixed;inset:0;z-index:99;background:#fff;display:none;padding:28px 20px;text-align:center}\n.gate.on{display:block}\n.gate h1{font-size:24px;font-weight:900;margin:20px 0 6px}\n.gate p{color:var(--gray);font-size:14px;margin:0 0 18px;line-height:1.7}\n.gate input{width:100%;max-width:320px;border:1px solid var(--line);border-radius:12px;padding:13px;text-align:center;font-weight:700;letter-spacing:2px}\n.gate button{margin-top:10px;width:100%;max-width:320px;border:0;background:var(--red);color:#fff;border-radius:12px;padding:13px;font-weight:900}\n.toast{position:fixed;inset-inline:0;bottom:18px;margin:auto;width:max-content;max-width:90%;background:var(--ink);color:#fff;padding:10px 16px;border-radius:999px;font-size:13px;font-weight:700;opacity:0;transition:.2s;pointer-events:none;z-index:80}\n.toast.on{opacity:1}\n.skel{color:var(--gray);text-align:center;padding:30px;font-size:14px}\n.lbl{display:block;font-size:12px;color:var(--gray);font-weight:700;margin-bottom:4px}\n.photos{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 8px}\n.photo{position:relative;width:74px;height:92px;border-radius:10px;overflow:hidden;border:1px solid var(--line);background:var(--soft);flex:0 0 auto}\n.photo img{width:100%;height:100%;object-fit:cover;display:block}\n.photo b{position:absolute;top:3px;inset-inline-start:3px;background:var(--red);color:#fff;font-size:9px;padding:1px 6px;border-radius:6px;font-weight:700}\n.photo button{position:absolute;top:3px;inset-inline-end:3px;border:0;background:rgba(0,0,0,.65);color:#fff;width:20px;height:20px;border-radius:50%;font-size:13px;line-height:18px;cursor:pointer;padding:0}\n.up{width:100%;border:1px dashed #cfc9bf;background:#fff;border-radius:10px;padding:12px;font-size:14px;font-weight:800;color:var(--ink);cursor:pointer}\n.up.busy{opacity:.55;pointer-events:none}\n.photo.bad{outline:2px solid var(--red);outline-offset:-2px}\n.photo.bad::after{content:\"مش بتفتح\";position:absolute;bottom:0;inset-inline:0;background:var(--red);color:#fff;font-size:9px;font-weight:700;text-align:center;padding:1px 0}\n.pwarn{margin:6px 0 0;font-size:12px;font-weight:700;color:var(--red)}\n.cbtns{display:flex;gap:6px;flex:0 0 auto;flex-wrap:wrap;justify-content:flex-end;max-width:120px}\n.cbtns .pedit{padding:7px 9px;font-size:12px}\n.pedit[disabled]{opacity:.35;cursor:default}\n.hint{margin:0 0 12px;font-size:12px;color:var(--gray);line-height:1.7}\n.pimg.bad{display:flex;align-items:center;justify-content:center;color:var(--red);font-weight:900;font-size:18px;border:1px dashed var(--red);background:#fff}\n</style>\n</head>\n<body>\n\n<div class=\"gate\" id=\"gate\">\n  <p class=\"logo\" style=\"font-size:30px\">M<span>2</span>K</p>\n  <h1>لوحة التحكم</h1>\n  <p>اللينك ده بيفتح من حسابك بس.<br>افتحه من المتصفح اللي داخل عليه بحساب جوجل بتاع المتجر.</p>\n  <button id=\"codego\">حاول تاني</button>\n</div>\n\n<header class=\"hd\">\n  <p class=\"logo\">M<span>2</span>K</p>\n  <p class=\"ttl\">لوحة التحكم</p>\n  <span class=\"sp\"></span>\n  <button class=\"rf\" id=\"refresh\">تحديث</button>\n</header>\n\n<nav class=\"tabs\" id=\"tabs\">\n  <button class=\"tab on\" data-tab=\"products\">المنتجات</button>\n  <button class=\"tab\" data-tab=\"cats\">الأقسام</button>\n  <button class=\"tab\" data-tab=\"orders\">الطلبات</button>\n  <button class=\"tab\" data-tab=\"sales\">المبيعات</button>\n  <button class=\"tab\" data-tab=\"prices\">الأسعار</button>\n</nav>\n\n<main>\n  <section class=\"sec on\" id=\"sec-products\"></section>\n  <section class=\"sec\" id=\"sec-cats\"></section>\n  <section class=\"sec\" id=\"sec-orders\"></section>\n  <section class=\"sec\" id=\"sec-sales\"></section>\n  <section class=\"sec\" id=\"sec-prices\"></section>\n</main>\n\n<div class=\"sheet\" id=\"sheet\"><div class=\"bg\" id=\"sheetbg\"></div><div class=\"panel\" id=\"sheetpanel\"></div></div>\n<div class=\"toast\" id=\"toast\"></div>\n\n<script>\nvar state={data:null,tab:'products',filter:'الكل',editing:null,editingCat:null,formPhotos:[],formCatImage:''};\n\nfunction el(id){return document.getElementById(id);}\nfunction esc(v){return String(v==null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\"/g,'&quot;').replace(/'/g,'&#39;');}\nfunction money(n){return (n==null?'—':n+' جنيه');}\nfunction toast(m){var t=el('toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(function(){t.classList.remove('on');},2200);}\n\nfunction api(fn){\n  var args=[].slice.call(arguments,1);\n  return new Promise(function(resolve,reject){\n    google.script.run.withSuccessHandler(resolve).withFailureHandler(reject)[fn].apply(null,args);\n  });\n}\n\nfunction boot(){\n  load();\n}\n\nfunction load(){\n  el('gate').classList.remove('on');\n  renderLoading();\n  api('api_data').then(function(r){\n    if(!r||!r.ok){\n      if(r&&r.error==='auth'){el('gate').classList.add('on');}\n      else toast('مش عارف أجيب البيانات');\n      return;\n    }\n    state.data=r;\n    renderAll();\n  }).catch(function(e){toast('حصلت مشكلة في الاتصال');});\n}\n\nfunction renderLoading(){\n  ['products','cats','orders','sales','prices'].forEach(function(k){\n    var s=el('sec-'+k); if(s&&!s.dataset.ready) s.innerHTML='<p class=\"skel\">بتحميل…</p>';\n  });\n}\n\nfunction renderAll(){renderProducts();renderCats();renderOrders();renderSales();renderPrices();}\n\n/* ---------- المنتجات ---------- */\nfunction renderProducts(){\n  var d=state.data,list=d.products||[];\n  var html='<button class=\"add\" id=\"addp\">＋ منتج جديد</button>';\n  if(!list.length){html+='<div class=\"empty\">مفيش منتجات لسه. اضغط \"منتج جديد\".</div>';}\n  list.forEach(function(p){\n    var img=(p.photos&&p.photos[0])||'';\n    var flags='';\n    if(!p.visible) flags+='<span class=\"flag\">مخفي من الموقع</span>';\n    if(!p.inStock) flags+='<span class=\"flag out\">خلص</span>';\n    if(p.visible&&p.inStock) flags+='<span class=\"flag live\">معروض</span>';\n    html+='<div class=\"pcard\">'+\n      (img?'<img class=\"pimg\" src=\"'+esc(img)+'\" alt=\"\">':'<div class=\"pimg\"></div>')+\n      '<div class=\"pinfo\"><p class=\"pname\">'+esc(p.name)+'</p>'+\n      '<p class=\"pmeta\">'+esc(p.category)+((p.sizes&&p.sizes.length)?' · مقاسات '+esc(p.sizes.join(' ')):'')+'</p>'+\n      '<p class=\"pprice\">'+money(p.price)+(p.oldPrice?'<s>'+money(p.oldPrice)+'</s>':'')+'</p>'+\n      '<div class=\"flags\">'+flags+'</div></div>'+\n      '<button class=\"pedit\" data-edit=\"'+esc(p.id)+'\">تعديل</button></div>';\n  });\n  var s=el('sec-products');s.innerHTML=html;s.dataset.ready='1';\n  Array.prototype.forEach.call(s.querySelectorAll('.pimg'),function(im){\n    im.addEventListener('error',function(){\n      var ph=document.createElement('div');\n      ph.className='pimg bad';\n      ph.textContent='!';\n      ph.title='الصورة مش بتفتح';\n      if(im.parentNode) im.parentNode.replaceChild(ph,im);\n    });\n  });\n  el('addp').onclick=function(){openForm(null);};\n  Array.prototype.forEach.call(s.querySelectorAll('[data-edit]'),function(b){\n    b.onclick=function(){var id=b.getAttribute('data-edit');openForm(state.data.products.filter(function(x){return x.id===id;})[0]);};\n  });\n}\n\nfunction openForm(p){\n  state.editing=p;\n  var catList=state.data.categories||[];\n  var catNames=catList.map(function(c){return c.name;});\n  var isNew=!p;\n  p=p||{id:'',name:'',category:(catNames[0]||''),price:'',oldPrice:'',colours:[],sizes:[],photos:[],note:'',inStock:true,visible:true,sort:0};\n  /* قسم قديم مش موجود في تاب الأقسام يفضل زي ما هو — ما نغيّرش بياناته من غير ما يختار */\n  if(p.category && catNames.indexOf(p.category)<0) catNames=catNames.concat([p.category]);\n  var panel=el('sheetpanel');\n  panel.innerHTML='<h2>'+(isNew?'منتج جديد':'تعديل المنتج')+'</h2>'+\n    '<label class=\"f\"><span>اسم المنتج</span><input id=\"f-name\" value=\"'+esc(p.name)+'\" placeholder=\"بنطالون جينس وايد ليج\"></label>'+\n    '<label class=\"f\"><span>القسم</span><select id=\"f-cat\">'+catNames.map(function(c){var known=catList.some(function(x){return x.name===c;});return '<option value=\"'+esc(c)+'\"'+(c===p.category?' selected':'')+'>'+esc(c)+(known?'':' (مش في الأقسام)')+'</option>';}).join('')+'</select></label>'+\n    '<div class=\"two\">'+\n    '<label class=\"f\"><span>السعر (جنيه)</span><input id=\"f-price\" inputmode=\"numeric\" value=\"'+(p.price==null?'':p.price)+'\"></label>'+\n    '<label class=\"f\"><span>السعر القديم (اختياري)</span><input id=\"f-old\" inputmode=\"numeric\" value=\"'+(p.oldPrice==null?'':p.oldPrice)+'\"></label>'+\n    '</div>'+\n    '<label class=\"f\"><span>الألوان — افصل بين كل لون والتاني بفاصلة</span><input id=\"f-colours\" placeholder=\"فستقي، دنيم أزرق\" value=\"'+esc((p.colours||[]).join('، '))+'\"></label>'+\n    '<label class=\"f\"><span>المقاسات — افصل بفاصلة، أو اكتب مدى زي 31-36 أو M to 2XL</span><input id=\"f-sizes\" dir=\"ltr\" style=\"text-align:right\" placeholder=\"M، L، XL، 2XL\" value=\"'+esc((p.sizes||[]).join('، '))+'\"></label>'+\n    '<div class=\"f\"><span class=\"lbl\">صور المنتج (أول صورة هي الأساسية)</span>'+\n    '<div class=\"photos\" id=\"f-photolist\"></div>'+\n    '<input type=\"file\" id=\"f-file\" accept=\"image/*\" multiple style=\"display:none\">'+\n    '<button type=\"button\" class=\"up\" id=\"f-upload\">＋ ارفع صورة من جهازك</button>'+\n    '<p class=\"pwarn\" id=\"f-photowarn\" hidden>الصور اللي عليها علامة حمرا مش بتفتح على الموقع — شيلها أو ارفع غيرها.</p>'+\n    '<label class=\"f\" style=\"margin-top:8px\"><span>أو الصق لينك صورة في كل سطر</span><textarea id=\"f-photos\" placeholder=\"https://arandesmahmoud-byte.github.io/m2k/jeans-pistachio-2.jpg\">'+esc((p.photos||[]).join('\\n'))+'</textarea></label></div>'+\n    '<label class=\"f\"><span>ملاحظة صغيرة تظهر فوق الاسم (اختياري)</span><input id=\"f-note\" value=\"'+esc(p.note||'')+'\" placeholder=\"موديل حقيقي\"></label>'+\n    '<label class=\"f\"><input type=\"checkbox\" id=\"f-stock\"'+(p.inStock?' checked':'')+'> موجود في المخزن</label>'+\n    '<label class=\"f\"><input type=\"checkbox\" id=\"f-visible\"'+(p.visible?' checked':'')+'> ظاهر على الموقع</label>'+\n    '<div class=\"btns\"><button class=\"save\" id=\"f-save\">حفظ</button><button class=\"cancel\" id=\"f-cancel\">إلغاء</button></div>'+\n    (isNew?'':'<div class=\"btns\"><button class=\"del\" id=\"f-del\">حذف المنتج</button></div>');\n  el('sheet').classList.add('on');\n  state.formPhotos=(p.photos||[]).slice();\n  renderPhotoList();\n  el('f-upload').onclick=function(){el('f-file').click();};\n  el('f-file').onchange=onFilesPicked;\n  el('f-cancel').onclick=closeSheet;\n  el('f-save').onclick=saveProduct;\n  if(!isNew) el('f-del').onclick=deleteProduct;\n}\nfunction closeSheet(){el('sheet').classList.remove('on');state.editing=null;}\n\nfunction renderPhotoList(){\n  var box=el('f-photolist'); if(!box) return;\n  box.innerHTML=state.formPhotos.map(function(u,i){\n    return '<div class=\"photo\">'+(i===0?'<b>الأساسية</b>':'')+'<img src=\"'+esc(u)+'\" alt=\"\">'+\n      '<button type=\"button\" data-rm=\"'+i+'\" aria-label=\"حذف الصورة\">&times;</button></div>';\n  }).join('');\n  Array.prototype.forEach.call(box.querySelectorAll('[data-rm]'),function(b){\n    b.onclick=function(){state.formPhotos.splice(Number(b.getAttribute('data-rm')),1);renderPhotoList();};\n  });\n  Array.prototype.forEach.call(box.querySelectorAll('img'),function(im){\n    var w=im.parentNode;\n    im.addEventListener('error',function(){ if(w) w.classList.add('bad'); updatePhotoWarn(); });\n    im.addEventListener('load',function(){ if(w) w.classList.remove('bad'); updatePhotoWarn(); });\n  });\n  updatePhotoWarn();\n}\n\n/* تصغير الصورة جوه المتصفح قبل الرفع: أطول ضلع 1600px و JPEG بجودة 0.85 */\nfunction shrinkImage(file){\n  return new Promise(function(resolve,reject){\n    var url=URL.createObjectURL(file),img=new Image();\n    img.onload=function(){\n      try{\n        var w=img.naturalWidth||img.width,h=img.naturalHeight||img.height,max=1600;\n        if(w>max||h>max){ if(w>=h){h=Math.round(h*max/w);w=max;} else {w=Math.round(w*max/h);h=max;} }\n        var c=document.createElement('canvas');c.width=w;c.height=h;\n        var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,w,h);x.drawImage(img,0,0,w,h);\n        var data=c.toDataURL('image/jpeg',0.85);\n        URL.revokeObjectURL(url);\n        resolve({data:data,type:'image/jpeg'});\n      }catch(e){URL.revokeObjectURL(url);reject(e);}\n    };\n    img.onerror=function(){URL.revokeObjectURL(url);reject(new Error('bad'));};\n    img.src=url;\n  });\n}\n\nfunction uploadOne(file){\n  if(!/^image\\//.test(file.type||'')){toast('الملف ده مش صورة');return Promise.resolve();}\n  return shrinkImage(file).then(function(img){\n    return api('api_upload_photo',{data:img.data,type:img.type,name:file.name}).then(function(r){\n      if(!r||!r.ok){toast((r&&r.message)||'الصورة مش اترفعت');return;}\n      state.formPhotos.push(r.url);\n      renderPhotoList();\n      toast('الصورة اترفعت');\n    });\n  }).catch(function(){toast('الصورة دي مش مدعومة، جرّب صورة JPG');});\n}\n\nfunction onFilesPicked(){\n  var inp=el('f-file');\n  var files=[].slice.call(inp.files||[]);\n  if(!files.length) return;\n  var btn=el('f-upload'),label=btn.textContent;\n  btn.classList.add('busy');btn.textContent='بيرفع…';\n  var chain=Promise.resolve();\n  files.forEach(function(f){chain=chain.then(function(){return uploadOne(f);});});\n  var done=function(){btn.classList.remove('busy');btn.textContent=label;inp.value='';};\n  chain.then(done).catch(done);\n}\n\nfunction splitWords(v){return String(v||'').split(/[,،\\/|\\n]+/).map(function(s){return s.trim();}).filter(Boolean);}\n\nfunction updatePhotoWarn(){\n  var box=el('f-photolist'); if(!box) return;\n  var bad=box.querySelectorAll('.photo.bad').length;\n  var w=el('f-photowarn'); if(w) w.hidden = !bad;\n}\n\nfunction splitList(v){return String(v||'').split(/[,،\\n]/).map(function(s){return s.trim();}).filter(Boolean);}\n\nfunction saveProduct(){\n  var p=state.editing||{};\n  var payload={\n    id:p.id||'',\n    name:el('f-name').value.trim(),\n    category:el('f-cat').value,\n    price:el('f-price').value.trim(),\n    oldPrice:el('f-old').value.trim(),\n    colours:splitWords(el('f-colours').value),\n    sizes:splitWords(el('f-sizes').value),\n    photos:state.formPhotos.concat(splitList(el('f-photos').value)).filter(function(v,i,a){return a.indexOf(v)===i;}),\n    note:el('f-note').value.trim(),\n    inStock:el('f-stock').checked,\n    visible:el('f-visible').checked,\n    sort:p.sort||0\n  };\n  if(payload.name.length<2){toast('اكتب اسم المنتج');return;}\n  toast('بيتحفظ…');\n  api('api_save_product',payload).then(function(r){\n    if(!r||!r.ok){toast((r&&r.message)||'مش اتحفظ');return;}\n    closeSheet();toast('اتحفظ');load();\n  }).catch(function(){toast('مش اتحفظ');});\n}\n\nfunction deleteProduct(){\n  if(!state.editing) return;\n  if(!confirm('تحذف \"'+state.editing.name+'\" نهائي؟')) return;\n  api('api_delete_product',state.editing.id).then(function(r){\n    if(!r||!r.ok){toast('مش اتحذف');return;}\n    closeSheet();toast('اتحذف');load();\n  }).catch(function(){toast('مش اتحذف');});\n}\n\n/* ---------- الأقسام ---------- */\nfunction renderCats(){\n  var list=(state.data.categories||[]).slice();\n  var html='<button class=\"add\" id=\"addc\">＋ قسم جديد</button>';\n  html+='<p class=\"hint\">ترتيب الأقسام هنا هو ترتيب ظهورها على الصفحة. القسم اللي فيه منتجات مش هينفع يتحذف — لو عايز تخفيه من غير حذف شيل علامة \"ظاهر\".</p>';\n  if(!list.length){html+='<div class=\"empty\">مفيش أقسام لسه. اضغط \"قسم جديد\".</div>';}\n  list.forEach(function(c,i){\n    var flags='';\n    if(!c.visible) flags+='<span class=\"flag\">مخفي</span>';\n    else flags+='<span class=\"flag live\">ظاهر</span>';\n    if(!c.count) flags+='<span class=\"flag out\">فاضي</span>';\n    html+='<div class=\"pcard\">'+\n      (c.image?'<img class=\"pimg\" src=\"'+esc(c.image)+'\" alt=\"\">':'<div class=\"pimg\"></div>')+\n      '<div class=\"pinfo\"><p class=\"pname\">'+esc(c.name)+'</p>'+\n      '<p class=\"pmeta\">'+esc(c.id)+' · '+(c.count?c.count+' منتج':'مفيش منتجات')+'</p>'+\n      '<div class=\"flags\">'+flags+'</div></div>'+\n      '<div class=\"cbtns\">'+\n      '<button class=\"pedit\" data-up=\"'+i+'\"'+(i===0?' disabled':'')+' title=\"فوق\">▲</button>'+\n      '<button class=\"pedit\" data-down=\"'+i+'\"'+(i===list.length-1?' disabled':'')+' title=\"تحت\">▼</button>'+\n      '<button class=\"pedit\" data-cat=\"'+c.row+'\">تعديل</button></div></div>';\n  });\n  var s=el('sec-cats');s.innerHTML=html;s.dataset.ready='1';\n  el('addc').onclick=function(){openCatForm(null);};\n  Array.prototype.forEach.call(s.querySelectorAll('[data-cat]'),function(b){\n    b.onclick=function(){\n      var row=Number(b.getAttribute('data-cat'));\n      openCatForm((state.data.categories||[]).filter(function(x){return x.row===row;})[0]);\n    };\n  });\n  Array.prototype.forEach.call(s.querySelectorAll('[data-up]'),function(b){\n    b.onclick=function(){moveCat(list[Number(b.getAttribute('data-up'))],-1);};\n  });\n  Array.prototype.forEach.call(s.querySelectorAll('[data-down]'),function(b){\n    b.onclick=function(){moveCat(list[Number(b.getAttribute('data-down'))],1);};\n  });\n}\n\nfunction moveCat(c,dir){\n  if(!c||!c.row){toast('مش هينفع ترتب القسم ده');return;}\n  api('api_move_category',c.row,dir).then(function(r){\n    if(!r||!r.ok){toast((r&&r.message)||'مش اتحفظ الترتيب');return;}\n    load();\n  }).catch(function(){toast('مش اتحفظ الترتيب');});\n}\n\nfunction openCatForm(c){\n  state.editingCat=c||null;\n  var isNew=!c;\n  c=c||{id:'',name:'',image:'',sort:((state.data.categories||[]).length+1),visible:true,count:0};\n  var panel=el('sheetpanel');\n  panel.innerHTML='<h2>'+(isNew?'قسم جديد':'تعديل القسم')+'</h2>'+\n    '<label class=\"f\"><span>اسم القسم (زي ما يظهر على الصفحة)</span><input id=\"c-name\" value=\"'+esc(c.name)+'\" placeholder=\"قمصان\"></label>'+\n    '<label class=\"f\"><span>اللينك (حروف إنجليزي صغيرة وأرقام وشرطة)</span><input id=\"c-id\" dir=\"ltr\" style=\"text-align:right\" value=\"'+esc(c.id)+'\" placeholder=\"shirts\"></label>'+\n    '<div class=\"f\"><span class=\"lbl\">صورة القسم</span>'+\n      '<div class=\"photos\" id=\"c-imgbox\"></div>'+\n      '<input type=\"file\" id=\"c-file\" accept=\"image/*\" style=\"display:none\">'+\n      '<button type=\"button\" class=\"up\" id=\"c-upload\">＋ ارفع صورة من جهازك</button>'+\n      '<label class=\"f\" style=\"margin-top:8px\"><span>أو الصق لينك صورة</span><input id=\"c-image\" dir=\"ltr\" style=\"text-align:right\" value=\"'+esc(c.image||'')+'\" placeholder=\"https://...\"></label>'+\n    '</div>'+\n    '<div class=\"two\">'+\n      '<label class=\"f\"><span>الترتيب</span><input id=\"c-sort\" inputmode=\"numeric\" value=\"'+(c.sort||'')+'\"></label>'+\n      '<label class=\"f\"><span>الظهور</span><span style=\"display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;padding:11px 0\"><input type=\"checkbox\" id=\"c-visible\"'+(c.visible!==false?' checked':'')+'> ظاهر على الموقع</span></label>'+\n    '</div>'+\n    '<div class=\"btns\"><button class=\"save\" id=\"c-save\">حفظ</button><button class=\"cancel\" id=\"c-cancel\">إلغاء</button></div>'+\n    (isNew?'':'<div class=\"btns\"><button class=\"del\" id=\"c-del\">حذف القسم</button></div>');\n  el('sheet').classList.add('on');\n  state.formCatImage=c.image||'';\n  renderCatImage();\n  el('c-upload').onclick=function(){el('c-file').click();};\n  el('c-file').onchange=onCatFilePicked;\n  el('c-cancel').onclick=closeSheet;\n  el('c-save').onclick=saveCat;\n  if(!isNew) el('c-del').onclick=deleteCat;\n}\n\nfunction renderCatImage(){\n  var box=el('c-imgbox'); if(!box) return;\n  box.innerHTML=state.formCatImage?'<div class=\"photo\"><img src=\"'+esc(state.formCatImage)+'\" alt=\"\"></div>':'';\n  Array.prototype.forEach.call(box.querySelectorAll('img'),function(im){\n    var w=im.parentNode;\n    im.addEventListener('error',function(){ if(w) w.classList.add('bad'); });\n  });\n}\n\nfunction onCatFilePicked(){\n  var inp=el('c-file');\n  var f=(inp.files||[])[0];\n  if(!f) return;\n  var btn=el('c-upload'),label=btn.textContent;\n  btn.classList.add('busy');btn.textContent='بيرفع…';\n  shrinkImage(f).then(function(img){\n    return api('api_upload_photo',{data:img.data,type:img.type,name:f.name}).then(function(r){\n      if(!r||!r.ok){toast((r&&r.message)||'الصورة مش اترفعت');return;}\n      state.formCatImage=r.url;\n      var fld=el('c-image'); if(fld) fld.value=r.url;\n      renderCatImage();\n      toast('الصورة اترفعت');\n    });\n  }).catch(function(){toast('الصورة دي مش مدعومة، جرّب صورة JPG');})\n   .then(function(){btn.classList.remove('busy');btn.textContent=label;inp.value='';});\n}\n\nfunction saveCat(){\n  var c=state.editingCat||{};\n  var payload={\n    row:c.row||0,\n    id:(el('c-id').value||'').trim(),\n    name:(el('c-name').value||'').trim(),\n    image:((el('c-image').value||'').trim()||state.formCatImage||''),\n    sort:el('c-sort').value,\n    visible:el('c-visible').checked\n  };\n  if(payload.name.length<2){toast('اكتب اسم القسم');return;}\n  toast('بيتحفظ…');\n  api('api_save_category',payload).then(function(r){\n    if(!r||!r.ok){toast((r&&r.message)||'مش اتحفظ');return;}\n    closeSheet();\n    toast(r.moved?('اتحفظ — واتنقل '+r.moved+' منتج للاسم الجديد'):'اتحفظ');\n    load();\n  }).catch(function(){toast('مش اتحفظ');});\n}\n\nfunction deleteCat(){\n  var c=state.editingCat;\n  if(!c||!c.row) return;\n  api('api_delete_category',c.row).then(function(r){\n    if(!r||!r.ok){\n      var msg=(r&&r.message)||'مش اتحذف';\n      closeSheet();\n      toast(msg);\n      alert(msg);\n      return;\n    }\n    closeSheet();toast('اتحذف');load();\n  }).catch(function(){toast('مش اتحذف');});\n}\n\n/* ---------- الطلبات ---------- */\nfunction renderOrders(){\n  var d=state.data,orders=d.orders||[],statuses=d.statuses||[];\n  var chips=['الكل'].concat(statuses);\n  var html='<div class=\"chips\">'+chips.map(function(c){\n    return '<button class=\"chip'+(state.filter===c?' on':'')+'\" data-filter=\"'+esc(c)+'\">'+esc(c)+(c==='الكل'?' ('+orders.length+')':' ('+(d.summary.byStatus[c]||0)+')')+'</button>';\n  }).join('')+'</div>';\n  var list=orders.filter(function(o){return state.filter==='الكل'||o.status===state.filter;});\n  if(!list.length) html+='<div class=\"empty\">مفيش طلبات هنا.</div>';\n  list.forEach(function(o){\n    html+='<div class=\"ocard\"><div class=\"ohead\"><span>'+esc(o.orderId||('#'+o.row))+'</span><span>'+esc(o.date)+'</span></div>'+\n      '<p class=\"oname\">'+esc(o.name)+' <a dir=\"ltr\" href=\"tel:'+esc(o.phone)+'\">'+esc(o.phone)+'</a></p>'+\n      '<p class=\"oaddr\">'+esc(o.city)+' — '+esc(o.address)+'</p>'+\n      '<ul class=\"oitems\">'+(o.lines||[]).map(function(l){\n        return '<li>'+esc(l.name)+(l.colour?' · '+esc(l.colour):'')+(l.size?' · مقاس '+esc(l.size):'')+' · عدد '+l.qty+(l.lineTotal!=null?' — '+l.lineTotal+' جنيه':'')+'</li>';\n      }).join('')+'</ul>'+\n      (o.notes?'<p class=\"oaddr\">ملاحظات: '+esc(o.notes)+'</p>':'')+\n      '<div class=\"ofoot\"><span class=\"ototal\">'+esc(o.totalText||'—')+'</span>'+\n      '<select class=\"ostatus\" data-order=\"'+esc(o.orderId||'')+'\" data-row=\"'+o.row+'\">'+\n      statuses.map(function(s){return '<option'+(s===o.status?' selected':'')+'>'+esc(s)+'</option>';}).join('')+\n      '</select></div></div>';\n  });\n  var s=el('sec-orders');s.innerHTML=html;s.dataset.ready='1';\n  Array.prototype.forEach.call(s.querySelectorAll('[data-filter]'),function(b){\n    b.onclick=function(){state.filter=b.getAttribute('data-filter');renderOrders();};\n  });\n  Array.prototype.forEach.call(s.querySelectorAll('.ostatus'),function(sel){\n    sel.onchange=function(){\n      var oid=sel.getAttribute('data-order'),row=sel.getAttribute('data-row');\n      api('api_set_status',oid,Number(row),sel.value).then(function(r){\n        if(!r||!r.ok){toast('مش اتحفظت الحالة');return;}\n        toast('الحالة اتغيرت: '+sel.value);\n        load();\n      }).catch(function(){toast('مش اتحفظت الحالة');});\n    };\n  });\n}\n\n/* ---------- المبيعات ---------- */\nfunction renderSales(){\n  var s=state.data.summary||{};\n  var html='<div class=\"stat\">'+\n    '<div class=\"st\"><b>'+(s.orders||0)+'</b><span>إجمالي الطلبات</span></div>'+\n    '<div class=\"st\"><b>'+money((s.sold||{}).total||0)+'</b><span>مبيعات مؤكدة ومسلّمة</span></div>'+\n    '<div class=\"st\"><b>'+money((s.delivered||{}).total||0)+'</b><span>مبيعات اتسلّمت</span></div>'+\n    '<div class=\"st\"><b>'+((s.byStatus||{})['جديد']||0)+'</b><span>طلبات جديدة (مش محسوبة)</span></div>'+\n    '</div>';\n  html+='<h3 class=\"h\">المنتجات الأكثر بيعًا</h3>';\n  var rows=(s.perProduct||[]).filter(function(p){return p.units>0;});\n  if(rows.length){\n    html+='<table class=\"t\"><tr><th>المنتج</th><th>اتبيع</th><th>قيمة</th></tr>'+rows.map(function(p){\n      return '<tr><td>'+esc(p.name)+(p.orphan?' (مش في المنتجات)':'')+'</td><td>'+p.units+'</td><td>'+money(p.revenue)+'</td></tr>';\n    }).join('')+'</table>';\n  } else html+='<div class=\"empty\">مفيش مبيعات مسجّلة لسه.</div>';\n  html+='<h3 class=\"h\">منتجات لسه مبتاعتش</h3>';\n  var never=s.neverSold||[];\n  html+= never.length?'<div class=\"chips\">'+never.map(function(n){return '<span class=\"chip\">'+esc(n)+'</span>';}).join('')+'</div>':'<div class=\"empty\">كل المنتجات باعت.</div>';\n  html+='<h3 class=\"h\">حالة الطلبات</h3><table class=\"t\"><tr><th>الحالة</th><th>عدد</th></tr>'+\n    Object.keys(s.byStatus||{}).map(function(k){return '<tr><td>'+esc(k)+'</td><td>'+s.byStatus[k]+'</td></tr>';}).join('')+'</table>';\n  var sec=el('sec-sales');sec.innerHTML=html;sec.dataset.ready='1';\n}\n\n/* ---------- الأسعار ---------- */\nfunction renderPrices(){\n  var log=state.data.priceLog||[];\n  var html='<h3 class=\"h\">تغيّر الأسعار</h3>';\n  if(!log.length) html+='<div class=\"empty\">مفيش تغيير في الأسعار لسه. أي تغيير في سعر أي منتج هيتسجل هنا بالتاريخ.</div>';\n  else html+='<table class=\"t\"><tr><th>التاريخ</th><th>المنتج</th><th>السعر</th></tr>'+log.map(function(r){\n    return '<tr><td style=\"white-space:nowrap;font-size:12px\">'+esc(r.date)+'</td><td>'+esc(r.name)+'</td><td style=\"white-space:nowrap\">'+esc(r.oldPrice)+' ← <b>'+esc(r.newPrice)+'</b></td></tr>';\n  }).join('')+'</table>';\n  var sec=el('sec-prices');sec.innerHTML=html;sec.dataset.ready='1';\n}\n\n/* ---------- تحكم ---------- */\nArray.prototype.forEach.call(document.querySelectorAll('.tab'),function(t){\n  t.onclick=function(){\n    state.tab=t.getAttribute('data-tab');\n    Array.prototype.forEach.call(document.querySelectorAll('.tab'),function(x){x.classList.toggle('on',x===t);});\n    Array.prototype.forEach.call(document.querySelectorAll('.sec'),function(x){x.classList.remove('on');});\n    el('sec-'+state.tab).classList.add('on');\n  };\n});\nel('refresh').onclick=function(){load();};\nel('sheetbg').onclick=closeSheet;\nel('codego').onclick=function(){load();};\nboot();\n</script>\n</body>\n</html>\n";
