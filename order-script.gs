/**
 * M2K — مستقبل الطلبات (Google Apps Script Web App)
 *
 * طريقة النشر:
 * 1) Deploy > New deployment > Web app
 * 2) Execute as: Me        Who has access: Anyone
 * 3) Deploy، وبعدين انسخ الرابط اللي بيخلص بـ /exec
 */

var SHEET_ID = '1-N5rifI57iFdyDenwZoWkjfi6NcyUbDK1b3gZbC7aXk';
var SHEET_NAME = 'Orders';
var OWNER_EMAIL = 'arandesmahmoud@gmail.com';
var MAX_ITEMS = 20;
var MAX_PER_PHONE_PER_HOUR = 3;
var MAX_PER_HOUR = 20;
var MIN_FILL_MS = 2500;

function doGet() {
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

    appendRow(order);
    sendMail(order);

    return json({ ok: true });
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

function clean(data) {
  var items = Array.isArray(data.items) ? data.items.slice(0, MAX_ITEMS).map(function (it) {
    return {
      name: str(it.name, 120),
      colour: str(it.colour, 60),
      size: str(it.size, 20),
      qty: Math.max(1, Math.min(99, parseInt(it.qty, 10) || 1)),
      price: typeof it.price === 'number' ? it.price : null,
      image: str(it.image, 300)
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
  var sheet = SpreadsheetApp.openById(SHEET_ID).getSheetByName(SHEET_NAME);
  sheet.appendRow([
    new Date(),
    o.name,
    o.phone,
    o.city,
    o.address,
    o.notes,
    itemsText(o),
    o.total == null ? 'بيتحدد على واتساب' : o.total,
    o.items.map(function (it) { return it.image; }).filter(String).join(' ')
  ]);
}

function sendMail(o) {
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
    '<p style="margin:0 0 14px;color:#666">' + new Date().toLocaleString('ar-EG') + '</p>' +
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

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
