(function () {
  'use strict';

  var PRODUCTS = window.M2K_PRODUCTS || {};
  var CART_KEY = 'm2k_cart_v1';
  var CUST_KEY = 'm2k_customer_v1';
  var WA_PHONE = '201202431926';
  var PAGE_T = Date.now();

  /* ---------- ألوان ومقاسات: بتتظبط لأي منتج في أي قسم ---------- */

  var COLOUR_HEX = [
    ['سماوي', '#7ec8e3'], ['لبني', '#9cc9e8'], ['تركواز', '#2bb3b1'], ['فيروزي', '#2bb3b1'],
    ['اخضر فاتح', '#9ccc65'], ['اخضر غامق', '#2e7d32'], ['اخضر', '#43a047'], ['زيتي', '#6b7f3a'],
    ['فستقي', '#93c572'], ['فسدقي', '#93c572'], ['فسدقى', '#93c572'], ['بستاج', '#a8c98a'], ['مينت', '#a7e0c0'],
    ['دنيم ازرق', '#3b5f8a'], ['ازرق فاتح', '#6fa8dc'], ['ازرق غامق', '#173f6b'], ['ازرق', '#1e5aa8'],
    ['كحلي', '#1b2a4a'], ['بيج', '#e3d5b8'], ['كريمي', '#f2e8d5'], ['اوف وايت', '#f4f1e8'],
    ['ابيض', '#ffffff'], ['تبيض', '#ffffff'], ['اسود', '#111111'], ['رمادي فاتح', '#c9c9c9'], ['رمادي', '#8a8a8a'],
    ['جرافيت', '#4a4a4a'], ['بني غامق', '#4a3220'], ['بني', '#6b4a2f'], ['كستنائي', '#7b3f2a'],
    ['نبيتي', '#7a1f2b'], ['خمري', '#7a1f2b'], ['احمر', '#c9182a'], ['وردي', '#e88aa8'],
    ['بينك', '#e88aa8'], ['موف', '#b39ddb'], ['بنفسجي', '#7e57c2'], ['اصفر', '#f2c94c'],
    ['مسترده', '#d4a017'], ['برتقالي', '#e07a2f'], ['ذهبي', '#c9a227'], ['فضي', '#c0c0c0'],
    ['نحاسي', '#b87333'], ['سيمون', '#d98c8c'], ['لبني غامق', '#4f81bd']
  ];

  function normAr(v) {
    return String(v == null ? '' : v)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }

  var COLOUR_MAP = (function () {
    var m = {};
    COLOUR_HEX.forEach(function (pair) { var k = normAr(pair[0]); if (k && !m[k]) m[k] = pair[1]; });
    return m;
  })();
  var COLOUR_KEYS = Object.keys(COLOUR_MAP).sort(function (a, b) { return b.length - a.length; });

  /* بيقسّم أي قايمة على فاصلة عربية أو إنجليزيزة أو / أو | أو سطر جديد */
  function listSplit(raw) {
    var out = [];
    (Array.isArray(raw) ? raw : [raw]).forEach(function (entry) {
      String(entry == null ? '' : entry).split(/[,،\/|\n]+/).forEach(function (part) {
        part = String(part).trim();
        if (part && out.indexOf(part) < 0) out.push(part);
      });
    });
    return out;
  }

  /* بيرجّع لون أو أكتر من نص حر زي "سماوي واخضر فاتح" أو "أزرق / أسود" */
  function colourHexes(name) {
    var n = normAr(name);
    if (!n) return [];
    if (COLOUR_MAP[n]) return [COLOUR_MAP[n]];
    var hits = [];
    COLOUR_KEYS.forEach(function (k) {
      var i = n.indexOf(k);
      if (i >= 0) hits.push({ i: i, len: k.length, hex: COLOUR_MAP[k] });
    });
    hits.sort(function (a, b) { return a.i - b.i; });
    var out = [], end = -1;
    hits.forEach(function (h) {
      if (h.i >= end) { out.push(h.hex); end = h.i + h.len; }
    });
    return out.slice(0, 3);
  }

  /* "اللون" أو "لون" اللي بتتكتب قبل اللون مش جزء من اسم اللون */
  function stripColourPrefix(v) {
    var s = String(v == null ? '' : v).trim(), prev;
    do {
      prev = s;
      s = s.replace(/^(?:ال)?الوان\s*[:：]?\s*/, '').replace(/^(?:ال)?لون\s*[:：]?\s*/, '').trim();
    } while (s !== prev);
    return s;
  }

  /* "الابيض" تبقى "ابيض" لو أبيض لون معروف، عشان خيارات اللون تبقى زي بعض */
  function tidyColour(v) {
    var s = stripColourPrefix(v);
    if (!s) return '';
    if (!COLOUR_MAP[normAr(s)]) {
      var bare = s.replace(/^ال/, '');
      if (bare !== s && COLOUR_MAP[normAr(bare)]) s = bare;
    }
    return s;
  }

  /* "رمادي في اسود" = لونين، بس لما الاتنين معروفين */
  function splitColourOnFi(token) {
    var parts = token.split(/\s+في\s+/);
    if (parts.length === 2 && colourHexes(parts[0]).length && colourHexes(parts[1]).length) return parts;
    return [token];
  }

  /* تقسيم نص الألوان الحر: فاصلة أو "،" أو "/" أو "|" أو ";" أو سطر جديد، وكمان "و" كحرف عطف.
     "و" بتفصل بس لو اللي قبلها لون معروف، عشان "لون وردي" و"اوف وايت" يفضلوا لون واحد. */
  function splitColourText(raw) {
    var out = [];
    (Array.isArray(raw) ? raw : [raw]).forEach(function (entry) {
      String(entry == null ? '' : entry).split(/[,،\/|\n;]+/).forEach(function (chunk) {
        chunk = String(chunk).trim();
        var tg = /^(.*?)\s*[:\uFF1A]\s*\d[\d+\-]*$/.exec(chunk);
        if (tg) chunk = tg[1].trim();
        if (!chunk) return;
        var groups = [], cur = '';
        chunk.split(/\s+/).forEach(function (w) {
          if (!w) return;
          /* "و" لوحدها = فاصل، بس لو اللي قبلها لون معروف */
          if (w === 'و') {
            if (cur && colourHexes(cur).length) { groups.push(cur); cur = ''; }
            else if (cur) cur += ' و';
            return;
          }
          /* "ووردي" = و + وردي، وبرضه بشرط إن اللي قبلها لون معروف */
          if (cur && w.length > 1 && w.charAt(0) === 'و' && colourHexes(cur).length) {
            groups.push(cur);
            cur = w.slice(1);
            return;
          }
          cur = cur ? cur + ' ' + w : w;
        });
        if (cur) groups.push(cur);
        groups.forEach(function (g) {
          splitColourOnFi(g).forEach(function (p) { out.push(p); });
        });
      });
    });
    return out;
  }

  /* ربط اللون بصوره: اكتب في خانة الألوان "بنفسجي:1-2، رمادي:3+4" (أرقام الصور من 1). من غير كده: لو عدد الصور = عدد الألوان كل لون ليه صورة بالترتيب. */
  function parsePhotoIdx(txt, n) {
    var r = [];
    String(txt).split('+').forEach(function (part) {
      var m = /^(\d+)(?:-(\d+))?$/.exec(part);
      if (!m) return;
      var from = +m[1], to = m[2] ? +m[2] : from;
      for (var k = from; k <= to && k <= n; k++) if (k >= 1 && r.indexOf(k - 1) < 0) r.push(k - 1);
    });
    return r;
  }
  function colourPhotoMap(raw, n) {
    var map = {}, any = false;
    (Array.isArray(raw) ? raw : [raw]).forEach(function (entry) {
      String(entry == null ? '' : entry).split(/[,\u060C\/|\n;]+/).forEach(function (chunk) {
        var m = /^(.*?)\s*[:\uFF1A]\s*(\d[\d+\-]*)$/.exec(String(chunk).trim());
        if (!m) return;
        var name = tidyColour(m[1].trim());
        var ix = parsePhotoIdx(m[2], n);
        if (name && ix.length) { map[name] = ix; any = true; }
      });
    });
    return any ? map : null;
  }
  /* لكل لون: أرقام صوره (من صفر) أو null */
  function colourPhotoIdx(p, cols) {
    var n = (p.photos || []).filter(Boolean).length;
    var tagged = colourPhotoMap(p.colours, n);
    return cols.map(function (c, i) {
      if (tagged) return tagged[c] || null;
      return (n === cols.length && n > 1) ? [i] : null;
    });
  }

  /* كل لون لوحده: "اسود و وردي وبنفسجي فاتح" = ٣ ألوان، مش لون واحد */
  function colourList(raw) {
    var out = [];
    splitColourText(raw).forEach(function (part) {
      var name = tidyColour(part);
      if (name && out.indexOf(name) < 0) out.push(name);
    });
    return out;
  }

  /* كل سواتش بياخد لون باين؛ لو الاسم مش معروف بنحط رمادي محايد بدل دايرة فاضية */
  function swatchStyle(name) {
    var hexes = colourHexes(name);
    if (!hexes.length) return 'background:#cfcfcf';
    if (hexes.length === 1) return 'background:' + hexes[0];
    var stops = hexes.map(function (h, i) {
      var a = Math.round((i / hexes.length) * 100), b = Math.round(((i + 1) / hexes.length) * 100);
      return h + ' ' + a + '% ' + b + '%';
    });
    return 'background:linear-gradient(135deg,' + stops.join(',') + ')';
  }

  function photoPlaceholderHtml(text) {
    return '<div class="photo-ph">' + esc(text || 'الصورة مش متاحة') + '</div>';
  }

  var SIZE_LADDER = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL'];

  function rangeBetween(a, b) {
    var A = String(a == null ? '' : a).trim(), B = String(b == null ? '' : b).trim();
    var na = parseInt(A, 10), nb = parseInt(B, 10);
    if (!isNaN(na) && !isNaN(nb) && nb >= na && nb - na <= 14) {
      var out = [];
      for (var i = na; i <= nb; i++) out.push(String(i));
      return out;
    }
    var ia = SIZE_LADDER.indexOf(A.toUpperCase()), ib = SIZE_LADDER.indexOf(B.toUpperCase());
    if (ia >= 0 && ib >= 0 && ib >= ia) return SIZE_LADDER.slice(ia, ib + 1);
    return [A + ' - ' + B];
  }

  /* مقاس واحد بس: m / L / Xl / 2xl -> M / L / XL / 2XL، والأرقام زي 42 بتفضل زي ما هي */
  function normSize(v) {
    var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (!s) return '';
    if (/^[0-9]{1,3}$/.test(s)) return s;
    if (/^[a-z]{1,4}$/i.test(s)) return s.toUpperCase();
    if (/^[0-9]{1,2} ?[a-z]{1,3}$/i.test(s)) return s.toUpperCase();
    return s;
  }

  /* "m and L and Xl" / "L XL" / "31 32 33" -> مقاسات منفصلة لو كل كلمة مقاس لوحدها */
  function splitSizesBySpace(s) {
    var parts = s.split(/\s+/).filter(Boolean);
    if (parts.length < 2) return null;
    var allSizes = parts.every(function (x) { return /^(?:[0-9]{1,3}|[0-9]{0,2}[a-z]{1,3})$/i.test(x); });
    return allSizes ? parts : null;
  }

  /* "من 31 الي 36" / "31-36" / "m to 2xl" -> مقاسات منفصلة، وأي نص تاني بيفضل زي ما هو */
  function splitSizes(entry) {
    var s = String(entry == null ? '' : entry).trim();
    if (!s) return [];
    /* "and" و "&" بيفصلوا مقاسات زي الفاصلة */
    s = s.replace(/&/g, ',').replace(/\s+and\s+/gi, ',');
    if (/[,،\/|\n]/.test(s)) {
      var parts = [];
      s.split(/[,،\/|\n]+/).forEach(function (part) {
        splitSizes(part).forEach(function (x) { if (x && parts.indexOf(x) < 0) parts.push(x); });
      });
      return parts;
    }
    var m = /^من\s+(.+?)\s+(?:الي|إلى|ل|حتي|حتى)\s+(.+)$/.exec(s);
    if (m) return rangeBetween(m[1], m[2]);
    m = /^(.+?)\s+(?:to|till|until|through)\s+(.+)$/i.exec(s);
    if (m) return rangeBetween(m[1], m[2]);
    m = /^(.+?)\s*[-–—]\s*(.+)$/.exec(s);
    if (m) return rangeBetween(m[1], m[2]);
    var bySpace = splitSizesBySpace(s);
    if (bySpace) return bySpace;
    return [s];
  }

  function sizeList(raw) {
    var out = [], seen = {};
    (Array.isArray(raw) ? raw : []).forEach(function (entry) {
      splitSizes(entry).forEach(function (s) {
        var v = normSize(s);
        if (!v) return;
        var k = v.toLowerCase();
        if (seen[k]) return;
        seen[k] = 1;
        out.push(v);
      });
    });
    return out;
  }

  function orderEndpoint() {
    return String(window.M2K_ORDER_ENDPOINT || '').trim();
  }

  /* ---------------- product gallery ---------------- */
  var photo = document.querySelector('.product-photo');
  var colourLabel = document.querySelector('.option-value');
  var thumbs = Array.prototype.slice.call(document.querySelectorAll('.thumb'));
  var swatches = Array.prototype.slice.call(document.querySelectorAll('.swatch'));
  var selectedColour = null;

  function activate(list, el) {
    list.forEach(function (x) { x.classList.toggle('is-active', x === el); });
  }

  function showPhoto(src, alt) {
    if (!photo || !src) return;
    photo.src = src;
    if (alt) photo.alt = alt;
  }

  function pickColour(colour, swatch) {
    selectedColour = colour;
    if (colourLabel) { colourLabel.textContent = colour; if (window.M2K) M2K.translate(colourLabel); }
    if (swatch) activate(swatches, swatch);
    var box = document.querySelector('[data-option="colour"]');
    if (box) box.classList.remove('is-invalid');
  }

  thumbs.forEach(function (t) {
    t.addEventListener('click', function () {
      activate(thumbs, t);
      showPhoto(t.dataset.photo, t.dataset.alt);
      var colour = t.dataset.colour;
      var sw = swatches.filter(function (s) { return s.dataset.colour === colour; })[0];
      pickColour(colour, sw);
    });
  });

  swatches.forEach(function (s) {
    s.addEventListener('click', function () {
      pickColour(s.dataset.colour, s);
      var first = (s.dataset.photos || '').split('|')[0];
      showPhoto(first, s.dataset.alt);
      var th = thumbs.filter(function (t) { return t.dataset.photo === first; })[0];
      if (th) activate(thumbs, th);
    });
  });

  /* ---------------- storage ---------------- */
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      var val = raw ? JSON.parse(raw) : fallback;
      return val === null || val === undefined ? fallback : val;
    } catch (e) { return fallback; }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
  }

  var cart = readJSON(CART_KEY, []);
  if (!Array.isArray(cart)) cart = [];
  var customer = readJSON(CUST_KEY, {});

  /* ---------------- elements ---------------- */
  var drawer = document.getElementById('cart');
  var overlay = document.getElementById('cart-overlay');
  var body = document.getElementById('cart-body');
  var foot = document.getElementById('cart-foot');
  var stepsBar = document.getElementById('cart-steps');
  var countEl = document.getElementById('cart-count');
  var openBtn = document.getElementById('cart-open');
  var closeBtn = document.getElementById('cart-close');
  var toastEl = document.getElementById('toast');
  var toastTimer = null;

  var STEP = { CART: 'cart', DETAILS: 'details', CONFIRM: 'confirm', DONE: 'done' };
  var step = STEP.CART;
  var errors = {};
  var doneMode = 'fallback';
  var orderNumber = '';
  var submitting = false;

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    if (window.M2K) M2K.translate(toastEl);
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2200);
  }

  function isEn() { return !!(window.M2K && M2K.lang === 'en'); }
  function money(n) { return isEn() ? n + ' EGP' : n + ' جنيه'; }

  /* ---------------- shipping ---------------- */
  /* السعر الحقيقي بيتحسب في السيرفر وقت الطلب. اللي هنا للعرض بس،
     ولو السكربت مش راجع لأي سبب بنكمل بالأسعار الافتراضية دي. */
  var FALLBACK_SHIPPING = {
    cairo_giza: 80,
    other: 150,
    governorates: [
      { name: 'القاهرة', band: 'cairo_giza' },
      { name: 'الجيزة', band: 'cairo_giza' },
      { name: 'الإسكندرية', band: 'other' },
      { name: 'الدقهلية', band: 'other' },
      { name: 'الشرقية', band: 'other' },
      { name: 'القليوبية', band: 'other' },
      { name: 'كفر الشيخ', band: 'other' },
      { name: 'الغربية', band: 'other' },
      { name: 'المنوفية', band: 'other' },
      { name: 'البحيرة', band: 'other' },
      { name: 'الإسماعيلية', band: 'other' },
      { name: 'بورسعيد', band: 'other' },
      { name: 'السويس', band: 'other' },
      { name: 'دمياط', band: 'other' },
      { name: 'شمال سيناء', band: 'other' },
      { name: 'جنوب سيناء', band: 'other' },
      { name: 'الفيوم', band: 'other' },
      { name: 'بني سويف', band: 'other' },
      { name: 'المنيا', band: 'other' },
      { name: 'أسيوط', band: 'other' },
      { name: 'سوهاج', band: 'other' },
      { name: 'قنا', band: 'other' },
      { name: 'الأقصر', band: 'other' },
      { name: 'أسوان', band: 'other' },
      { name: 'البحر الأحمر', band: 'other' },
      { name: 'الوادي الجديد', band: 'other' },
      { name: 'مطروح', band: 'other' }
    ]
  };

  function shipData() {
    var s = window.M2K_SHIPPING;
    if (s && Array.isArray(s.governorates) && s.governorates.length) return s;
    return FALLBACK_SHIPPING;
  }
  function govList() { return shipData().governorates || []; }
  function govEntry(name) {
    var list = govList();
    for (var i = 0; i < list.length; i++) { if (list[i].name === name) return list[i]; }
    return null;
  }
  function bandFee(band) {
    var s = shipData();
    return band === 'cairo_giza' ? s.cairo_giza : s.other;
  }
  function shipFeeFor(name) {
    var g = govEntry(name);
    if (!g) return null;
    if (typeof g.fee === 'number') return g.fee;
    return bandFee(g.band);
  }
  function currentShipFee() { return customer.gov ? shipFeeFor(customer.gov) : null; }
  function grandTotal() {
    var t = cartTotal();
    var f = currentShipFee();
    if (t === null || f === null) return null;
    return t + f;
  }

  function esc(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function cartCount() {
    return cart.reduce(function (sum, it) { return sum + it.qty; }, 0);
  }

  function cartTotal() {
    var total = 0;
    for (var i = 0; i < cart.length; i++) {
      var p = PRODUCTS[cart[i].id];
      if (!p || typeof p.price !== 'number') return null;
      total += p.price * cart[i].qty;
    }
    return total;
  }

  function keyOf(it) { return it.id + '|' + it.colour + '|' + it.size; }

  function addItem(id, colour, size) {
    var key = id + '|' + colour + '|' + size;
    var found = cart.filter(function (it) { return keyOf(it) === key; })[0];
    if (found) found.qty += 1;
    else cart.push({ id: id, colour: colour, size: size, qty: 1 });
    writeJSON(CART_KEY, cart);
    render();
  }

  function setQty(key, delta) {
    cart.forEach(function (it) {
      if (keyOf(it) === key) {
        it.qty += delta;
        if (it.qty < 1) it.qty = 1;
      }
    });
    writeJSON(CART_KEY, cart);
    render();
  }

  function removeItem(key) {
    cart = cart.filter(function (it) { return keyOf(it) !== key; });
    writeJSON(CART_KEY, cart);
    if (!cart.length) step = STEP.CART;
    render();
  }

  /* ---------------- validation ---------------- */
  function cleanPhone(v) { return String(v || '').replace(/[\s\-()]/g, ''); }

  function validateCustomer(data) {
    var e = {};
    if (!data.name || data.name.trim().length < 3) e.name = 'اكتب الاسم بالكامل.';
    if (!/^01[0125][0-9]{8}$/.test(cleanPhone(data.phone))) e.phone = 'اكتب رقم موبايل مصري صح: 11 رقم بيبدأ بـ 01.';
    if (!data.gov || !govEntry(data.gov)) e.gov = 'اختار المحافظة عشان نحسب الشحن.';
    if (!data.address || data.address.trim().length < 10) e.address = 'اكتب العنوان بالتفصيل: الشارع ورقم العمارة.';
    return e;
  }

  /* ---------------- order message ---------------- */
  function orderLines() {
    var en = isEn();
    return cart.map(function (it) {
      var p = PRODUCTS[it.id] || {};
      var nm = p.name || it.id;
      if (en && window.M2K) nm = M2K.nameEn(nm);
      var parts = [nm];
      if (it.colour) parts.push(en && window.M2K ? M2K.colour(it.colour) : it.colour);
      if (it.size) parts.push((en ? 'Size ' : 'مقاس ') + it.size);
      parts.push((en ? 'Qty ' : 'عدد ') + it.qty);
      if (typeof p.price === 'number') parts.push(money(p.price * it.qty));
      return '• ' + parts.join(' — ');
    });
  }

  function buildMessage() {
    var en = isEn();
    var govName = customer.gov || '';
    if (en && window.M2K && govName) govName = M2K.govEn(govName);
    var lines = [(en ? 'Hello, I would like to order from M2K:' : 'السلام عليكم، عايز أطلب من M2K:')].concat(orderLines());
    var total = cartTotal();
    var fee = currentShipFee();
    var grand = grandTotal();
    lines.push((en ? 'Items: ' : 'المنتجات: ') + (total === null ? (en ? 'to be set on WhatsApp' : 'بيتحدد على واتساب') : money(total)));
    lines.push((en ? 'Shipping (' : 'الشحن (') + (govName || (en ? 'not set yet' : 'لسه مش متحدد')) + '): ' + (fee === null ? (en ? 'to be set' : 'بيتحدد') : money(fee)));
    lines.push((en ? 'Total: ' : 'الإجمالي: ') + (grand === null ? (en ? 'to be set on WhatsApp' : 'بيتحدد على واتساب') : money(grand)));
    lines.push((en ? 'Name: ' : 'الاسم: ') + (customer.name || '').trim());
    lines.push((en ? 'Mobile: ' : 'الموبايل: ') + cleanPhone(customer.phone));
    lines.push((en ? 'Governorate: ' : 'المحافظة: ') + govName);
    lines.push((en ? 'Address: ' : 'العنوان: ') + (customer.address || '').trim());
    if (customer.notes && customer.notes.trim()) lines.push((en ? 'Notes: ' : 'ملاحظات: ') + customer.notes.trim());
    lines.push(en ? 'Payment and delivery will be confirmed on WhatsApp.' : 'الدفع والتوصيل بيتأكدوا على واتساب.');
    return lines.join('\n');
  }

  /* ---------------- render ---------------- */
  function renderStepsBar() {
    if (!stepsBar) return;
    var n = step === STEP.CART ? 1 : (step === STEP.DETAILS ? 2 : 3);
    if (step === STEP.DONE) n = 3;
    Array.prototype.slice.call(stepsBar.children).forEach(function (li) {
      var i = Number(li.getAttribute('data-step'));
      li.classList.toggle('is-active', i === n);
      li.classList.toggle('is-done', i < n || step === STEP.DONE);
    });
    stepsBar.hidden = step === STEP.DONE;
  }

  function renderCartStep() {
    if (!cart.length) {
      body.innerHTML =
        '<div class="cart-empty">' +
          '<p>السلة فاضية.</p>' +
          '<p class="cart-empty-sub">اختار من الأقسام اللي تحت وابدأ طلبك.</p>' +
          '<button type="button" class="btn btn-red" data-cart-close>اتفرج على الأقسام</button>' +
        '</div>';
      foot.hidden = true;
      return;
    }
    var html = '';
    cart.forEach(function (it) {
      var p = PRODUCTS[it.id] || {};
      var key = keyOf(it);
      var meta = [it.colour, it.size ? ('مقاس ' + it.size) : ''].filter(Boolean).join(' · ');
      html += '<div class="cart-item" data-key="' + esc(key) + '">' +
        '<div class="ci-main">' +
          '<p class="ci-name">' + esc(p.name || it.id) + '</p>' +
          '<p class="ci-meta">' + esc(meta) + '</p>' +
          '<p class="ci-price">' + (typeof p.price === 'number' ? money(p.price * it.qty) : 'السعر على واتساب') + '</p>' +
        '</div>' +
        '<div class="ci-controls">' +
          '<button type="button" class="ci-btn" data-act="minus" aria-label="قلل الكمية">−</button>' +
          '<span class="ci-qty">' + it.qty + '</span>' +
          '<button type="button" class="ci-btn" data-act="plus" aria-label="زود الكمية">+</button>' +
          '<button type="button" class="ci-remove" data-act="remove" aria-label="امسح من السلة">✕</button>' +
        '</div>' +
      '</div>';
    });
    body.innerHTML = html;

    var total = cartTotal();
    foot.hidden = false;
    foot.innerHTML =
      '<p class="cart-total"><span>الإجمالي</span> <span>' + (total === null ? 'بيتحدد على واتساب' : money(total)) + '</span></p>' +
      '<p class="cart-note">الشحن بيتحسب بعد ما تختار المحافظة في الخطوة الجاية.</p>' +
      '<button type="button" class="btn btn-red btn-block" id="to-details">كمّل الطلب</button>';
  }

  function field(name, label, type, value, error, placeholder, extra) {
    return '<div class="field' + (error ? ' is-invalid' : '') + '">' +
      '<label for="f-' + name + '">' + label + '</label>' +
      '<input id="f-' + name + '" name="' + name + '" type="' + type + '" value="' + esc(value) + '"' +
        ' placeholder="' + esc(placeholder || '') + '" ' + (extra || '') + '>' +
      (error ? '<p class="field-error">' + esc(error) + '</p>' : '') +
    '</div>';
  }

  function fieldArea(name, label, value, error, placeholder) {
    return '<div class="field' + (error ? ' is-invalid' : '') + '">' +
      '<label for="f-' + name + '">' + label + '</label>' +
      '<textarea id="f-' + name + '" name="' + name + '" rows="2" placeholder="' + esc(placeholder || '') + '">' + esc(value) + '</textarea>' +
      (error ? '<p class="field-error">' + esc(error) + '</p>' : '') +
    '</div>';
  }

  function zoneBtn(zone, label) {
    var on = customer.zone === zone;
    return '<button type="button" class="zone' + (on ? ' is-on' : '') + '" data-zone="' + zone + '">' +
      '<span class="zone-name">' + label + '</span>' +
      '<span class="zone-fee">الشحن ' + bandFee(zone) + ' جنيه</span>' +
    '</button>';
  }

  function govOptions() {
    var zone = customer.zone;
    var list = govList().filter(function (g) { return !zone || g.band === zone; });
    var html = '<option value="">اختار المحافظة</option>';
    list.forEach(function (g) {
      html += '<option value="' + esc(g.name) + '"' + (customer.gov === g.name ? ' selected' : '') + '>' + esc(g.name) + '</option>';
    });
    return html;
  }

  function shipLineText() {
    if (!customer.gov) return 'اختار المحافظة عشان نعرف سعر الشحن.';
    var fee = shipFeeFor(customer.gov);
    return 'الشحن لـ ' + customer.gov + ': ' + (fee === null ? 'بيتحدد' : fee + ' جنيه');
  }

  function renderDetailsStep() {
    /* لو الشاشة اتعادت وهو بيكتب (وصول المنتجات، تغيير اللغة، تغيير المحافظة)
       بنقرا اللي في الخانات الأول عشان مايتشالش */
    if (body.querySelector('#details-form')) readForm();
    body.innerHTML =
      '<form id="details-form" class="form" novalidate>' +
        '<input type="text" id="f-hp" name="hp" class="hp-field" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<p class="form-intro">بيانات التوصيل</p>' +
        field('name', 'الاسم بالكامل', 'text', customer.name, errors.name, 'مثال: أحمد محمد', 'autocomplete="name"') +
        field('phone', 'رقم الموبايل', 'tel', customer.phone, errors.phone, '01xxxxxxxxx', 'inputmode="numeric" autocomplete="tel"') +
        '<div class="field' + (errors.gov ? ' is-invalid' : '') + '">' +
          '<label>انت فين؟</label>' +
          '<div class="zones">' +
            zoneBtn('cairo_giza', 'القاهرة أو الجيزة') +
            zoneBtn('other', 'محافظة تانية') +
          '</div>' +
          '<select id="f-gov" name="gov" class="gov-select">' + govOptions() + '</select>' +
          '<p class="ship-line">' + shipLineText() + '</p>' +
          (errors.gov ? '<p class="field-error">' + esc(errors.gov) + '</p>' : '') +
        '</div>' +
        fieldArea('address', 'العنوان بالتفصيل', customer.address, errors.address, 'الشارع، رقم العمارة، الدور، علامة مميزة') +
        fieldArea('notes', 'ملاحظات (اختياري)', customer.notes, null, 'أي حاجة تحب تقولها عن الطلب') +
        '<p class="form-note">بياناتك بتستخدم بس لتوصيل الطلب.</p>' +
      '</form>';
    Array.prototype.forEach.call(body.querySelectorAll('[data-zone]'), function (b) {
      b.onclick = function () {
        var zone = b.getAttribute('data-zone');
        customer.zone = zone;
        var list = govList().filter(function (g) { return g.band === zone; });
        if (!list.length) return;
        var keep = govEntry(customer.gov);
        customer.gov = (keep && keep.band === zone) ? keep.name : '';
        errors = {};
        writeJSON(CUST_KEY, customer);
        renderDetailsStep();
      };
    });
    var govSel = body.querySelector('#f-gov');
    if (govSel) {
      govSel.onchange = function () {
        customer.gov = govSel.value;
        var g = govEntry(customer.gov);
        customer.zone = g ? g.band : customer.zone;
        if (errors.gov) delete errors.gov;
        writeJSON(CUST_KEY, customer);
        renderDetailsStep();
      };
    }

    /* أول ما يكتب في خانة، الخطأ اللي تحتها بيتشال من غير ما الشاشة تتعاد */
    var form = body.querySelector('#details-form');
    if (form) {
      form.addEventListener('input', function (e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var wrap = t.closest('.field');
        if (!wrap) return;
        var key = t.getAttribute ? t.getAttribute('name') : '';
        if (key && errors[key]) delete errors[key];
        wrap.classList.remove('is-invalid');
        var msg = wrap.querySelector('.field-error');
        if (msg && msg.parentNode) msg.parentNode.removeChild(msg);
      });
    }
    foot.hidden = false;
    foot.innerHTML =
      '<button type="button" class="btn btn-ghost-dark btn-block" id="back-to-cart">رجوع للسلة</button>' +
      '<button type="button" class="btn btn-red btn-block" id="to-confirm">كمّل للتأكيد</button>';
    if (window.M2K) M2K.translate(document.body);
  }

  function renderConfirmStep() {
    var rows = cart.map(function (it) {
      var p = PRODUCTS[it.id] || {};
      var meta = [it.colour, it.size ? ('مقاس ' + it.size) : '', 'عدد ' + it.qty].filter(Boolean).join(' · ');
      return '<div class="sum-row">' +
        '<div><p class="sum-name">' + esc(p.name || it.id) + '</p><p class="sum-meta">' + esc(meta) + '</p></div>' +
        '<p class="sum-price">' + (typeof p.price === 'number' ? money(p.price * it.qty) : '—') + '</p>' +
      '</div>';
    }).join('');
    var total = cartTotal();
    var fee = currentShipFee();
    var grand = grandTotal();
    body.innerHTML =
      '<div class="sum-block">' + rows +
        '<div class="sum-row"><span>المنتجات</span><span>' + (total === null ? 'بيتحدد على واتساب' : money(total)) + '</span></div>' +
        '<div class="sum-row"><span>الشحن' + (customer.gov ? ' — ' + esc(customer.gov) : '') + '</span><span>' + (fee === null ? 'بيتحدد' : money(fee)) + '</span></div>' +
        '<div class="sum-row sum-total"><span>الإجمالي</span><span>' + (grand === null ? 'بيتحدد على واتساب' : money(grand)) + '</span></div>' +
      '</div>' +
      '<div class="sum-block">' +
        '<p class="sum-title">التوصيل</p>' +
        '<p class="sum-line">' + esc((customer.name || '').trim()) + '</p>' +
        '<p class="sum-line"><bdi>' + esc(cleanPhone(customer.phone)) + '</bdi></p>' +
        '<p class="sum-line">' + esc((customer.gov || '').trim()) + '</p>' +
        '<p class="sum-line">' + esc((customer.address || '').trim()) + '</p>' +
        (customer.notes && customer.notes.trim() ? '<p class="sum-line sum-note">ملاحظات: ' + esc(customer.notes.trim()) + '</p>' : '') +
        '<button type="button" class="link-btn" id="edit-details">تعديل البيانات</button>' +
      '</div>' +
      '<p class="cart-note">الدفع والتوصيل بيتأكدوا بعد ما تبعت الطلب.</p>';
    foot.hidden = false;
    foot.innerHTML =
      (submitting
        ? '<span class="btn btn-red btn-block" id="cart-confirm" aria-disabled="true" aria-busy="true" style="opacity:.7;pointer-events:none;cursor:default">بنبعت الطلب...</span>'
        : '<a class="btn btn-red btn-block" id="cart-confirm" href="https://wa.me/' + WA_PHONE + '?text=' +
            encodeURIComponent(buildMessage()) + '" target="_blank" rel="noopener">' +
            (orderEndpoint() ? 'تأكيد الطلب' : 'تأكيد الطلب على واتساب') + '</a>') +
      '<button type="button" class="btn btn-ghost-dark btn-block" id="back-to-details">رجوع</button>';
  }

  function renderDoneStep() {
    var waHref = 'https://wa.me/' + WA_PHONE + '?text=' + encodeURIComponent(buildMessage());
    var title, text, hint, actions;

    if (doneMode === 'sent') {
      title = 'طلبك وصل';
      text = orderNumber
        ? 'احتفظ برقم طلبك، وتقدر تتابع حالته في أي وقت.'
        : 'استلمنا طلبك وهنتواصل معاك على نفس الرقم لتأكيد التوصيل والدفع.';
      hint = '';
      actions = '<button type="button" class="btn btn-ghost-dark btn-block" id="done-close">تم</button>';
    } else if (doneMode === 'error') {
      title = 'الطلب مابعتش';
      text = 'حصلت مشكلة في الإرسال. ابعت الطلب على واتساب من الزرار اللي تحت وهنأكده معاك.';
      hint = '';
      actions = '<a class="btn btn-red btn-block" href="' + waHref + '" target="_blank" rel="noopener">ابعت الطلب على واتساب</a>' +
        '<button type="button" class="btn btn-ghost-dark btn-block" id="done-close">اقفل</button>';
    } else {
      title = 'طلبك جاهز';
      text = 'فتحنا واتساب برسالة فيها الطلب كله وبيانات التوصيل. ابعت الرسالة من عندك وهنأكد الطلب معاك على نفس الرقم.';
      hint = 'لو واتساب مفتحش، اضغط الزرار اللي تحت.';
      actions = '<a class="btn btn-red btn-block" href="' + waHref + '" target="_blank" rel="noopener">افتح واتساب تاني</a>' +
        '<button type="button" class="btn btn-ghost-dark btn-block" id="done-close">اقفل</button>';
    }

    body.innerHTML =
      '<div class="done">' +
        '<div class="done-mark">✓</div>' +
        '<p class="done-title">' + title + '</p>' +
        '<p class="done-text">' + text + '</p>' +
        (hint ? '<p class="done-text done-hint">' + hint + '</p>' : '') +
      '</div>' +
      (doneMode === 'sent' && orderNumber
        ? '<div class="ord-done">' +
            '<p class="od-label">رقم طلبك</p>' +
            '<p class="od-id" dir="ltr">' + esc(orderNumber) + '</p>' +
            '<a class="btn btn-red btn-block" id="done-track" href="#/track?o=' +
              encodeURIComponent(orderNumber) + '&p=' + encodeURIComponent(cleanPhone(customer.phone)) +
              '">تابع طلبك</a>' +
          '</div>'
        : '');
    foot.hidden = false;
    foot.innerHTML = actions;
  }

  function submitOrder(endpoint) {
    var payload = {
      t: PAGE_T,
      hp: (document.getElementById('f-hp') || {}).value || '',
      name: (customer.name || '').trim(),
      phone: cleanPhone(customer.phone),
      gov: customer.gov || '',
      city: customer.gov || '',
      address: (customer.address || '').trim(),
      notes: (customer.notes || '').trim(),
      total: cartTotal(),
      shipping: currentShipFee(),
      items: cart.map(function (it) {
        var p = PRODUCTS[it.id] || {};
        return {
          id: it.id,
          name: p.name || it.id,
          colour: it.colour,
          size: it.size,
          qty: it.qty,
          price: typeof p.price === 'number' ? p.price : null,
          image: p.image ? new URL(p.image, location.href).href : ''
        };
      })
    };
    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); })
      .then(function (res) {
        if (res && res.ok === true) return { ok: true, id: String(res.id || '') };
        return { ok: false };
      })
      .catch(function () { return { ok: false }; });
  }

  function render() {
    renderStepsBar();
    if (countEl) {
      var n = cartCount();
      countEl.textContent = String(n);
      if (n > 0) countEl.removeAttribute('hidden');
      else countEl.setAttribute('hidden', '');
    }
    if (!cart.length && step !== STEP.DONE) step = STEP.CART;
    body.classList.toggle('is-center', step === STEP.DONE && doneMode === 'sent' && !!orderNumber);
    if (step === STEP.CART) renderCartStep();
    else if (step === STEP.DETAILS) renderDetailsStep();
    else if (step === STEP.CONFIRM) renderConfirmStep();
    else renderDoneStep();
    if (window.M2K) M2K.translate(document.body);
  }

  /* ---------------- interactions ---------------- */
  function readForm() {
    var get = function (n) {
      var el = document.getElementById('f-' + n);
      return el ? el.value : '';
    };
    customer = {
      name: get('name'),
      phone: get('phone'),
      gov: customer.gov || '',
      zone: customer.zone || '',
      address: get('address'),
      notes: get('notes')
    };
    writeJSON(CUST_KEY, customer);
    return customer;
  }

  if (drawer) {
    drawer.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act], [data-cart-close], #to-details, #back-to-cart, #to-confirm, #edit-details, #back-to-details, #done-close, #done-track, #cart-confirm');
      if (!btn) return;

      if (btn.id === 'cart-confirm') {
        // قفل ضد الضغط مرتين: الطلب بيتبعت مرة واحدة بس حتى لو حد دوس كذا مرة
        if (submitting) { e.preventDefault(); return; }
        var endpoint = orderEndpoint();
        if (!endpoint) {
          submitting = true;
          doneMode = 'fallback';
          setTimeout(function () { submitting = false; step = STEP.DONE; render(); }, 500);
          return;
        }
        e.preventDefault();
        submitting = true;
        btn.textContent = 'بنبعت الطلب...';
        if (window.M2K) M2K.translate(btn);
        btn.style.opacity = '.7';
        btn.style.pointerEvents = 'none';
        btn.style.cursor = 'default';
        btn.setAttribute('aria-disabled', 'true');
        btn.setAttribute('aria-busy', 'true');
        if (btn.removeAttribute) btn.removeAttribute('href');
        submitOrder(endpoint).then(function (res) {
          submitting = false;
          doneMode = res && res.ok ? 'sent' : 'error';
          orderNumber = res && res.ok ? res.id : '';
          step = STEP.DONE;
          render();
        });
        return;
      }
      if (btn.hasAttribute('data-cart-close')) {
        closeCart();
        var target = document.getElementById('categories');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (btn.id === 'to-details') { step = STEP.DETAILS; render(); body.scrollTop = 0; return; }
      if (btn.id === 'back-to-cart') { readForm(); step = STEP.CART; render(); body.scrollTop = 0; return; }
      if (btn.id === 'to-confirm') {
        readForm();
        errors = validateCustomer(customer);
        if (Object.keys(errors).length) { render(); body.scrollTop = 0; return; }
        step = STEP.CONFIRM; render(); body.scrollTop = 0; return;
      }
      if (btn.id === 'edit-details') { step = STEP.DETAILS; render(); body.scrollTop = 0; return; }
      if (btn.id === 'back-to-details') { step = STEP.DETAILS; render(); body.scrollTop = 0; return; }
      if (btn.id === 'done-track') { closeCart(); return; }
      if (btn.id === 'done-close') { closeCart(); return; }

      var row = btn.closest('.cart-item');
      if (!row) return;
      var key = row.getAttribute('data-key');
      var act = btn.getAttribute('data-act');
      if (act === 'plus') setQty(key, 1);
      else if (act === 'minus') setQty(key, -1);
      else if (act === 'remove') removeItem(key);
    });
  }

  /* ---------------- drawer ---------------- */
  function openCart() {
    if (!drawer) return;
    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    if (overlay) { overlay.hidden = false; requestAnimationFrame(function () { overlay.classList.add('is-open'); }); }
    document.body.classList.add('cart-open');
    if (closeBtn) closeBtn.focus();
  }

  function closeCart() {
    if (!drawer) return;
    // بعد ما الطلب يتبعت، نقفل السلة ونرجع للخطوة الأولى بسلة فاضية
    if (step === STEP.DONE) {
      if (doneMode === 'sent') {
        cart = [];
        writeJSON(CART_KEY, cart);
      }
      doneMode = 'fallback';
      step = STEP.CART;
      render();
    } else if (step !== STEP.CART) {
      step = STEP.CART;
      render();
    }
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    if (overlay) {
      overlay.classList.remove('is-open');
      setTimeout(function () { overlay.hidden = true; }, 220);
    }
    document.body.classList.remove('cart-open');
  }

  if (openBtn) openBtn.addEventListener('click', openCart);
  if (closeBtn) closeBtn.addEventListener('click', closeCart);
  if (overlay) overlay.addEventListener('click', closeCart);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && drawer && drawer.classList.contains('is-open')) closeCart();
  });

  /* ---------------- add to cart ---------------- */
  Array.prototype.slice.call(document.querySelectorAll('[data-add]')).forEach(function (btn) {
    var id = btn.getAttribute('data-add');
    var product = PRODUCTS[id];
    if (!product) return;

    var card = btn.closest('.product') || document;
    var sizeWrap = card.querySelector('[data-sizes-for="' + id + '"]');
    var sizeBox = sizeWrap ? sizeWrap.closest('.option') : null;
    var colourBox = card.querySelector('[data-option="colour"]');
    var hint = card.querySelector('[data-hint="' + id + '"]');
    var chosen = { size: null };

    var staticSizes = sizeList(product.sizes);
    if (sizeWrap && staticSizes.length) {
      staticSizes.forEach(function (size) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'size';
        b.textContent = size;
        b.setAttribute('data-size', size);
        b.addEventListener('click', function () {
          chosen.size = size;
          var sizeLabel = card.querySelector('.size-value');
          if (sizeLabel) sizeLabel.textContent = size;
          Array.prototype.slice.call(sizeWrap.children).forEach(function (c) {
            c.classList.toggle('is-active', c === b);
          });
          if (sizeBox) sizeBox.classList.remove('is-invalid');
          if (hint && selectedColour) hint.classList.remove('is-visible');
        });
        sizeWrap.appendChild(b);
      });
    }

    btn.addEventListener('click', function () {
      var needsSize = staticSizes.length;
      var missing = false;
      if (!selectedColour) { if (colourBox) colourBox.classList.add('is-invalid'); missing = true; }
      if (needsSize && !chosen.size) { if (sizeBox) sizeBox.classList.add('is-invalid'); missing = true; }
      if (missing) {
        if (hint) hint.classList.add('is-visible');
        if (!selectedColour && colourBox) colourBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        else if (sizeWrap) sizeWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      addItem(id, selectedColour, chosen.size || '');
      toast('اتضاف للسلة');
      step = STEP.CART;
      openCart();
    });
  });


  /* ---------------- الأقسام والراوتنج ---------------- */
  /* الأقسام بقت جاية من تاب "الأقسام" في الشيت. دي نسخة احتياطية لو الفيد مش راضي يجيبها. */
  var FALLBACK_CATS = [
    { id: 'sweatshirt', name: 'سويت شيرت', image: 'sweatshirt.jpg', visible: true },
    { id: 'jackets', name: 'جواكت', image: 'jacket.jpg', visible: true },
    { id: 'shoes', name: 'كوتشات وأحذية', image: 'shoes.jpg', visible: true },
    { id: 'pants', name: 'بنطالون مالتون', image: 'pants.jpg', visible: true },
    { id: 'jeans', name: 'بنطالون جينس', image: 'jeans-pistachio-2.jpg', visible: true }
  ];
  function catList() {
    var list = (Array.isArray(window.M2K_CATEGORIES) ? window.M2K_CATEGORIES : []).filter(function (c) {
      return c && c.id && c.name;
    });
    return list.length ? list : FALLBACK_CATS;
  }
  function catBySlug(slug) {
    var found = null;
    catList().forEach(function (c) { if (c.id === slug && c.visible !== false) found = c; });
    return found;
  }
  function slugForName(name) {
    var slug = '';
    catList().forEach(function (c) { if (c.name === name) slug = c.id; });
    return slug;
  }

  /* كروت الأقسام بتتبني من نفس القايمة — قسم جديد أو مخفي بيتغير هنا على طول */
  /* أول صورة منتج جوه القسم — بنستخدمها لو القسم نفسه ملوش صورة في الشيت */
  function firstProductPhoto(catName) {
    var list = productsOf(catName);
    for (var i = 0; i < list.length; i++) {
      var ph = (list[i].photos || []).filter(Boolean);
      if (ph.length) return ph[0];
    }
    return '';
  }

  /* اسم القسم للعرض بس. مفتاح الربط بالمنتجات يفضل اللي في الشيت. */
  var CAT_LABEL_AR = { jeans: 'بنطالون جينس' };
  function catLabel(c) {
    if (!c) return '';
    /* الاسم اللي في الشيت هو الأصل. الماب ده بس لو الشيت فيه اسم لاتيني أو فاضي. */
    if (/[\u0600-\u06FF]/.test(c.name || '')) return c.name;
    return CAT_LABEL_AR[c.id] || c.name;
  }

  function renderTiles() {
    var host = document.querySelector('.tiles');
    if (!host) return;
    var cats = catList().filter(function (c) { return c.visible !== false; });
    if (!cats.length) return; /* نسيب الخمسة اللي في الـ HTML زي ما هم */
    host.innerHTML = cats.map(function (c) {
      var src = c.image || firstProductPhoto(c.name);
      var img = src
        ? '<img src="' + esc(src) + '" alt="' + esc(catLabel(c)) + '" loading="lazy">'
        : '<span class="tile-blank" aria-hidden="true"></span>';
      return '<a class="tile" href="#/c/' + esc(c.id) + '" data-cat-slug="' + esc(c.id) + '">' + img +
        '<span class="tile-bar"><span class="tile-name">' + esc(catLabel(c)) + '</span>' +
        '<span class="tile-count"></span><span class="tile-arw">←</span></span></a>';
    }).join('');

    /* صورة القسم لو باظت (لينك ميت) نرجع لأول صورة منتج بدل ما الكارت يفضل فاضي */
    Array.prototype.slice.call(host.querySelectorAll('.tile img')).forEach(function (im) {
      im.addEventListener('error', function () {
        if (im.getAttribute('data-fallback') === '1') return;
        var tile = im.parentNode;
        var cat = tile && catBySlug(tile.getAttribute('data-cat-slug'));
        var alt = cat ? firstProductPhoto(cat.name) : '';
        if (alt && alt !== im.getAttribute('src')) { im.setAttribute('data-fallback', '1'); im.src = alt; }
      });
    });

    /* لينكات القسم اللي في الهيدر والفوتر: لو القسم اتشال أو اتخفي ترجع لكل الأقسام */
    var jeans = catBySlug('jeans');
    Array.prototype.slice.call(document.querySelectorAll('[data-nav-cat]')).forEach(function (a) {
      if (jeans && jeans.visible !== false) { a.href = '#/c/jeans'; a.textContent = jeans.name; }
      else { a.href = '#categories'; a.textContent = 'كل الأقسام'; }
    });
  }

  function waLink(text) {
    return 'https://wa.me/' + WA_PHONE + '?text=' + encodeURIComponent(text);
  }
  function waAsk(name) { return window.M2K ? M2K.waAsk(name) : waLink('السلام عليكم، عايز أسأل عن ' + name + ' من M2K'); }

  function currentList() { return Array.isArray(window.M2K_CATALOG) ? window.M2K_CATALOG : []; }
  function productsOf(cat) {
    return currentList().filter(function (p) { return (p.category || '') === cat; });
  }
  function countText(n) { return n === 1 ? 'منتج واحد' : n + ' منتجات'; }

  /* كارت مضغوط للجريد جوه صفحة القسم */
  function gridCardHtml(p) {
    var photos = (p.photos || []).filter(Boolean);
    var main = photos[0] || '';
    var hasDiscount = typeof p.price === 'number' && typeof p.oldPrice === 'number' && p.oldPrice > p.price;
    var out = p.inStock === false;
    var noPrice = typeof p.price !== 'number';
    var cols = colourList(p.colours);
    var href = '#/p/' + esc(p.id);
    var h = '<article class="gcard" data-card="' + esc(p.id) + '">';
    h += '<div class="gcard-media">';
    if (hasDiscount) h += '<span class="badge">خصم <bdi dir="ltr">' + Math.round((1 - p.price / p.oldPrice) * 100) + '%</bdi></span>';
    if (out) h += '<span class="badge badge-out">خلص</span>';
    h += '<div class="gslides" data-slides="' + photos.length + '">';
    h += main ? '<img class="product-photo gslide is-on" src="' + esc(main) + '" alt="' + esc(p.name) + '">' : photoPlaceholderHtml('الصورة مش متاحة');
    if (photos.length > 1) {
      h += photos.slice(1).map(function (src) {
        return '<img class="gslide" data-src="' + esc(src) + '" alt="" loading="lazy" decoding="async">';
      }).join('');
    }
    h += '</div>';
    if (photos.length > 1) {
      h += '<div class="gdots" role="group" aria-label="صور المنتج">' + photos.map(function (src, i) {
        return '<button type="button" class="gdot' + (i === 0 ? ' is-on' : '') + '" data-i="' + i + '" aria-label="صورة ' + (i + 1) + '"></button>';
      }).join('') + '</div>';
    }
    h += '<button type="button" class="gplus" data-quick="' + esc(p.id) + '" aria-label="اطلب بسرعة"' + (out || noPrice ? ' disabled' : '') + '><span aria-hidden="true">+</span></button>';
    h += '</div><div class="gcard-body">';
    h += '<h3 class="gcard-name"><a class="gcard-link" href="' + href + '">' + esc(p.name) + '</a></h3>';
    if (cols.length) {
      h += '<p class="gcard-colour">' + esc(cols[0]) + '</p>';
      var ixs = colourPhotoIdx(p, cols);
      h += '<div class="gsws" role="group" aria-label="اللون">' + cols.map(function (c, i) {
        return '<button type="button" class="gsw' + (i === 0 ? ' is-on' : '') + '" data-colour="' + esc(c) + '"' + (ixs[i] ? ' data-ix="' + ixs[i].join(',') + '"' : '') +
          ' aria-label="' + esc(c) + '" title="' + esc(c) + '"><span class="gsw-dot" style="' + esc(swatchStyle(c)) + '"></span></button>';
      }).join('') + '</div>';
    }
    h += '<p class="gcard-price">' + (noPrice ? '<span class="now">السعر قريب</span>'
      : (hasDiscount ? '<s class="was">' + money(p.oldPrice) + '</s>' : '') + '<span class="now">' + money(p.price) + '</span>') + '</p>';
    h += '</div></article>';
    return h;
  }

  /* صور الكارت: بتتبدل لوحدها كل ثانيتين مع fade، ونقط وسحب بالإيد. بتقف مع اللمس أو الماوس، ومش بتتحرك لو الجهاز مطفي الحركة */
  var SLIDE_MS = 2000;
  var reduceMotion = false;
  try { reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}

  function initCardSlides(card) {
    var imgs = Array.prototype.slice.call(card.querySelectorAll('.gslide'));
    var dots = Array.prototype.slice.call(card.querySelectorAll('.gdot'));
    if (imgs.length < 2) return;
    var cur = 0, timer = null, visible = false, held = false, resumeT = null, colourSel = null;

    function load(i) {
      var im = imgs[i];
      if (im && !im.getAttribute('src') && im.getAttribute('data-src')) im.setAttribute('src', im.getAttribute('data-src'));
    }
    function go(i) {
      i = (i + imgs.length) % imgs.length;
      load(i); load((i + 1) % imgs.length);
      imgs.forEach(function (im, k) { im.classList.toggle('is-on', k === i); });
      dots.forEach(function (d, k) { d.classList.toggle('is-on', k === i); });
      cur = i;
      syncColour(i);
    }
    /* لو كل لون له صورة، اللون المعلّم بيتبع الصورة الظاهرة */
    var sws = Array.prototype.slice.call(card.querySelectorAll('.gsw[data-ix]'));
    var colourLine = card.querySelector('.gcard-colour');
    function ixOf(s) { return (s.getAttribute('data-ix') || '').split(',').map(function (x) { return parseInt(x, 10); }).filter(function (x) { return !isNaN(x); }); }
    function nextIdx() {
      if (colourSel && colourSel.length > 1) {
        var k = colourSel.indexOf(cur);
        return colourSel[(k + 1) % colourSel.length];
      }
      return cur + 1;
    }
    function syncColour(i) {
      if (!sws.length) return;
      var on = sws.filter(function (s) { return s.classList.contains('is-on') && ixOf(s).indexOf(i) >= 0; })[0] ||
               sws.filter(function (s) { return ixOf(s).indexOf(i) >= 0; })[0];
      if (!on) return;
      sws.forEach(function (s) { s.classList.toggle('is-on', s === on); });
      if (colourLine) { colourLine.textContent = on.getAttribute('data-colour'); if (window.M2K) M2K.translate(colourLine); }
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function start() {
      stop();
      if (reduceMotion || held || !visible || document.hidden) return;
      timer = setInterval(function () { go(nextIdx()); }, SLIDE_MS);
    }
    function hold() { held = true; stop(); if (resumeT) { clearTimeout(resumeT); resumeT = null; } }
    function release(delay) {
      if (resumeT) clearTimeout(resumeT);
      resumeT = setTimeout(function () { held = false; start(); }, delay || 0);
    }

    dots.forEach(function (d) {
      d.addEventListener('click', function (e) {
        e.preventDefault();
        colourSel = null;
        go(parseInt(d.getAttribute('data-i'), 10) || 0);
        hold(); release(4000);
      });
    });

    sws.forEach(function (s) {
      s.addEventListener('click', function (e) {
        e.preventDefault();
        colourSel = ixOf(s);
        go(colourSel[0] || 0);
        hold(); release(6000);
      });
    });
    card.addEventListener('mouseenter', hold);
    card.addEventListener('mouseleave', function () { release(0); });
    card.addEventListener('focusin', hold);
    card.addEventListener('focusout', function () { release(0); });

    var sx = null, sy = null;
    card.addEventListener('touchstart', function (e) {
      var t = e.touches && e.touches[0];
      if (!t) return;
      sx = t.clientX; sy = t.clientY;
      hold();
    }, { passive: true });
    card.addEventListener('touchend', function (e) {
      var t = e.changedTouches && e.changedTouches[0];
      if (t && sx !== null) {
        var dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          /* RTL: السحب لليسار = اللي بعده في الإنجليزي، والعكس في العربي */
          var rtl = document.documentElement.getAttribute('dir') === 'rtl';
          colourSel = null;
          go(cur + ((dx < 0) === rtl ? -1 : 1));
        }
      }
      sx = sy = null;
      release(4000);
    }, { passive: true });
    card.addEventListener('touchcancel', function () { sx = sy = null; release(4000); }, { passive: true });

    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          visible = en.isIntersecting;
          if (visible) { load(1); start(); } else stop();
        });
      }, { threshold: 0.35 });
      io.observe(card);
    } else {
      visible = true; load(1); start();
    }
  }

  /* طلب سريع من الكارت: شيت فيه اللون والمقاس وزرار أضف للسلة، بنفس منطق السلة */
  var qaEl = null, qaOpener = null, qaKey = null;
  function closeQuickAdd() {
    if (!qaEl) return;
    qaEl.hidden = true;
    qaEl.innerHTML = '';
    document.body.classList.remove('qa-open');
    if (qaKey) { document.removeEventListener('keydown', qaKey); qaKey = null; }
    if (qaOpener && qaOpener.focus) { try { qaOpener.focus(); } catch (e) {} }
    qaOpener = null;
  }
  function openQuickAdd(p, colour, opener) {
    if (!p || p.inStock === false || typeof p.price !== 'number') return;
    if (!qaEl) {
      qaEl = document.createElement('div');
      qaEl.className = 'qa-root';
      qaEl.hidden = true;
      document.body.appendChild(qaEl);
    }
    qaOpener = opener || null;
    var cols = colourList(p.colours), sizes = sizeList(p.sizes);
    var photos = (p.photos || []).filter(Boolean);
    var chosenColour = colour && cols.indexOf(colour) >= 0 ? colour : null;
    var chosenSize = null;
    var qIdx = colourPhotoIdx(p, cols);
    var photoOf = function (c) { var i = cols.indexOf(c); return i >= 0 && qIdx[i] ? (photos[qIdx[i][0]] || photos[0] || '') : (photos[0] || ''); };

    var h = '<div class="qa-overlay" data-qa-close></div>' +
      '<div class="qa" role="dialog" aria-modal="true" aria-label="' + esc(p.name) + '" tabindex="-1">' +
      '<button type="button" class="qa-x" data-qa-close aria-label="إغلاق">&times;</button>' +
      '<div class="qa-head">' +
        '<span class="qa-img">' + (photos[0] ? '<img src="' + esc(photoOf(chosenColour)) + '" alt="">' : '') + '</span>' +
        '<span class="qa-info"><span class="qa-name">' + esc(p.name) + '</span><span class="qa-price">' + money(p.price) + '</span></span>' +
      '</div>';
    if (cols.length) {
      h += '<div class="option" data-option="colour"><p class="option-label">اللون: <span class="option-value" data-qa-cv>' + (chosenColour ? esc(chosenColour) : 'اختار') + '</span></p>' +
        '<div class="swatches" role="group" aria-label="اللون">' + cols.map(function (c) {
          return '<button type="button" class="swatch' + (c === chosenColour ? ' is-active' : '') + '" data-colour="' + esc(c) + '" aria-label="' + esc(c) + '" title="' + esc(c) + '" style="' + esc(swatchStyle(c)) + '"></button>';
        }).join('') + '</div></div>';
    }
    if (sizes.length) {
      h += '<div class="option" data-option="size"><p class="option-label">المقاس: <span class="option-value size-value" data-qa-sv>اختار</span></p>' +
        '<div class="sizes" role="group" aria-label="المقاس">' + sizes.map(function (s) {
          return '<button type="button" class="size" data-size="' + esc(s) + '">' + esc(s) + '</button>';
        }).join('') + '</div></div>';
    }
    h += '<div class="buy-row"><button type="button" class="btn btn-red btn-block" data-qa-add>أضف للسلة</button>' +
      '<p class="add-hint" data-qa-hint>اختار اللون والمقاس الأول.</p></div></div>';
    qaEl.innerHTML = h;
    qaEl.hidden = false;
    document.body.classList.add('qa-open');
    if (window.M2K) M2K.translate(qaEl);

    var box = qaEl.querySelector('.qa');
    var hint = qaEl.querySelector('[data-qa-hint]');
    var colourBox = qaEl.querySelector('[data-option="colour"]');
    var sizeBox = qaEl.querySelector('[data-option="size"]');
    var cv = qaEl.querySelector('[data-qa-cv]');
    var sv = qaEl.querySelector('[data-qa-sv]');
    var thumb = qaEl.querySelector('.qa-img img');

    qaEl.onclick = function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      if (t.closest('[data-qa-close]')) { closeQuickAdd(); return; }
      var sw = t.closest('.swatch');
      if (sw && qaEl.contains(sw)) {
        chosenColour = sw.getAttribute('data-colour');
        Array.prototype.forEach.call(qaEl.querySelectorAll('.swatch'), function (x) { x.classList.toggle('is-active', x === sw); });
        if (cv) { cv.textContent = chosenColour; if (window.M2K) M2K.translate(cv); }
        if (thumb) thumb.src = photoOf(chosenColour);
        if (colourBox) colourBox.classList.remove('is-invalid');
        if (hint) hint.classList.remove('is-visible');
        return;
      }
      var sz = t.closest('.size');
      if (sz && qaEl.contains(sz)) {
        chosenSize = sz.getAttribute('data-size');
        Array.prototype.forEach.call(qaEl.querySelectorAll('.size'), function (x) { x.classList.toggle('is-active', x === sz); });
        if (sv) sv.textContent = chosenSize;
        if (sizeBox) sizeBox.classList.remove('is-invalid');
        if (hint) hint.classList.remove('is-visible');
        return;
      }
      if (t.closest('[data-qa-add]')) {
        var missing = false;
        if (cols.length && !chosenColour) { if (colourBox) colourBox.classList.add('is-invalid'); missing = true; }
        if (sizes.length && !chosenSize) { if (sizeBox) sizeBox.classList.add('is-invalid'); missing = true; }
        if (missing) { if (hint) hint.classList.add('is-visible'); return; }
        addItem(p.id, chosenColour || '', chosenSize || '');
        qaOpener = null;
        closeQuickAdd();
        toast('اتضاف للسلة');
        step = STEP.CART;
        openCart();
      }
    };
    qaKey = function (e) {
      if (e.key === 'Escape') { closeQuickAdd(); return; }
      if (e.key === 'Tab' && box) {
        var f = box.querySelectorAll('button:not([disabled])');
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', qaKey);
    if (box && box.focus) box.focus();
  }

  function bindCard(card, p) {
    /* الضغط في أي حتة في كارت الجريد بيفتح صفحة المنتج، إلا لو الضغط على زرار */
    if (card.classList && card.classList.contains('gcard') && p && p.id) {
      card.classList.add('is-clickable');
      card.addEventListener('click', function (e) {
        var t = e.target;
        if (t && t.closest && t.closest('button, a, input, select, label')) return;
        location.hash = '#/p/' + encodeURIComponent(p.id);
      });
    }
    if (card.querySelector && card.querySelector('.gdots')) initCardSlides(card);
    if (card.classList && card.classList.contains('gcard')) {
      var quick = card.querySelector('[data-quick]');
      if (quick && p) quick.addEventListener('click', function (e) {
        e.preventDefault();
        var on = card.querySelector('.gsw.is-on');
        openQuickAdd(p, on ? on.getAttribute('data-colour') : null, quick);
      });
    }
    if (card.classList && card.classList.contains('gcard')) {
      var plainSw = Array.prototype.slice.call(card.querySelectorAll('.gsw:not([data-ix])'));
      var line = card.querySelector('.gcard-colour');
      plainSw.forEach(function (s) {
        s.addEventListener('click', function (e) {
          e.preventDefault();
          plainSw.forEach(function (x) { x.classList.toggle('is-on', x === s); });
          if (line) { line.textContent = s.getAttribute('data-colour'); if (window.M2K) M2K.translate(line); }
        });
      });
    }
    var img = card.querySelector('.product-photo');
    var thumbs = Array.prototype.slice.call(card.querySelectorAll('.thumb'));
    var swatches = Array.prototype.slice.call(card.querySelectorAll('.swatch'));
    var colourLabel = card.querySelector('[data-option="colour"] .option-value');
    var sizeLabel = card.querySelector('.size-value');
    var sizeWrap = card.querySelector('[data-sizes-for]');
    var cardSizes = sizeList(p.sizes);
    var colourBox = card.querySelector('[data-option="colour"]');
    var sizeBox = card.querySelector('[data-option="size"]');
    var hint = card.querySelector('[data-hint]');
    var addBtn = card.querySelector('[data-add]');
    var chosenColour = null;
    var chosenSize = null;

    function onPhotoError() {
      var cur = card.querySelector('.product-photo');
      if (!cur || !cur.parentNode) return;
      var ph = document.createElement('div');
      ph.className = 'photo-ph';
      ph.textContent = 'الصورة مش متاحة';
      if (window.M2K) M2K.translate(ph);
      cur.parentNode.replaceChild(ph, cur);
    }

    function setImg(src) {
      if (!src) return;
      var cur = card.querySelector('.product-photo');
      if (cur) { cur.src = src; return; }
      var ph = card.querySelector('.photo-ph');
      var ni = document.createElement('img');
      ni.className = 'product-photo';
      ni.alt = (p && p.name) || '';
      ni.addEventListener('error', onPhotoError);
      ni.src = src;
      if (ph && ph.parentNode) ph.parentNode.replaceChild(ni, ph);
      else {
        var media = card.querySelector('.product-media');
        if (media) media.appendChild(ni);
      }
    }

    if (img) img.addEventListener('error', onPhotoError);
    Array.prototype.slice.call(card.querySelectorAll('.thumb img')).forEach(function (ti) {
      ti.addEventListener('error', function () {
        var b = ti.parentNode;
        if (b && b.classList) { b.classList.add('is-broken'); b.title = 'الصورة مش متاحة'; if (window.M2K) M2K.translate(b); }
      });
    });
    function mark(list, el) { list.forEach(function (x) { x.classList.toggle('is-active', x === el); }); }

    thumbs.forEach(function (t) {
      t.addEventListener('click', function () {
        mark(thumbs, t);
        setImg(t.getAttribute('data-photo'));
      });
    });

    swatches.forEach(function (s) {
      s.addEventListener('click', function () {
        chosenColour = s.getAttribute('data-colour');
        if (colourLabel) { colourLabel.textContent = chosenColour; if (window.M2K) M2K.translate(colourLabel); }
        var pill = card.querySelector('.gcard-pill');
        if (pill) { pill.textContent = chosenColour; if (window.M2K) M2K.translate(pill); }
        mark(swatches, s);
        if (colourBox) colourBox.classList.remove('is-invalid');
        if (hint) hint.classList.remove('is-visible');
        var src = s.getAttribute('data-photo');
        if (src) {
          setImg(src);
          var tm = thumbs.filter(function (t) { return t.getAttribute('data-photo') === src; })[0];
          if (tm) mark(thumbs, tm);
        }
      });
    });

    if (sizeWrap && cardSizes.length) {
      cardSizes.forEach(function (size) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'size';
        b.textContent = size;
        b.addEventListener('click', function () {
          chosenSize = size;
          if (sizeLabel) sizeLabel.textContent = size;
          Array.prototype.slice.call(sizeWrap.children).forEach(function (c) { c.classList.toggle('is-active', c === b); });
          if (sizeBox) sizeBox.classList.remove('is-invalid');
          if (hint) hint.classList.remove('is-visible');
        });
        sizeWrap.appendChild(b);
      });
    }

    if (addBtn && !addBtn.disabled) {
      addBtn.addEventListener('click', function () {
        var missing = false;
        if (swatches.length && !chosenColour) { if (colourBox) colourBox.classList.add('is-invalid'); missing = true; }
        if (cardSizes.length && !chosenSize) { if (sizeBox) sizeBox.classList.add('is-invalid'); missing = true; }
        if (missing) {
          if (hint) hint.classList.add('is-visible');
          if (colourBox && !chosenColour) colourBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          else if (sizeBox) sizeBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        addItem(p.id, chosenColour || '', chosenSize || '');
        toast('اتضاف للسلة');
        step = STEP.CART;
        openCart();
      });
    }
  }


  function syncCartWithCatalog() {
    var before = cart.length;
    cart = cart.filter(function (it) {
      var p = PRODUCTS[it.id];
      return !!p && p.inStock !== false;
    });
    if (cart.length !== before) {
      writeJSON(CART_KEY, cart);
      if (!cart.length && step !== STEP.DONE) step = STEP.CART;
      toast('شيلنا من السلة منتجات خلصت أو مش معروضة');
    }
  }

  function fillTileCounts() {
    Array.prototype.slice.call(document.querySelectorAll('[data-cat-slug]')).forEach(function (tile) {
      var slug = tile.getAttribute('data-cat-slug');
      var cat = catBySlug(slug);
      var el = tile.querySelector('.tile-count');
      if (!el || !cat) return;
      var n = productsOf(cat.name).length;
      el.textContent = n ? countText(n) : 'قريبًا';
      el.classList.toggle('is-empty', !n);
    });
  }

  function renderNewStrip() {
    var host = document.getElementById('new-strip');
    if (!host) return;
    var list = currentList();
    if (!list.length) { host.hidden = true; host.innerHTML = ''; return; }
    var newest = list.slice(0, 4);
    host.hidden = false;
    host.innerHTML = '<section class="section strip-sec"><div class="wrap">' +
      '<h2 class="sec-title"><span>وصل حديثًا</span></h2>' +
      '<div class="strip' + (newest.length === 1 ? ' strip-single' : '') + '">' + newest.map(function (p) {
        var photo = (p.photos || [])[0] || '';
        return '<a class="scard" href="#/p/' + esc(p.id) + '">' +
          '<span class="scard-media">' + (photo
            ? '<img src="' + esc(photo) + '" alt="' + esc(p.name) + '" loading="lazy">'
            : photoPlaceholderHtml('الصورة مش متاحة')) + '</span>' +
          '<span class="scard-body"><span class="scard-name">' + esc(p.name) + '</span>' +
          (typeof p.price === 'number' ? '<span class="scard-price">' + money(p.price) + '</span>' : '') +
          '</span></a>';
      }).join('') + '</div></div></section>';
  }

  /* ---------------- صور تتحرك في كروت الأقسام ---------------- */
  var TILE_MS = 3500;
  var tileObserver = null;

  function reducedMotion() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
    catch (e) { return false; }
  }

  function categoryPhotos(cat) {
    var prods = productsOf(cat);
    var firsts = [], all = [];
    prods.forEach(function (p) {
      var ph = (p.photos || []).filter(Boolean);
      ph.forEach(function (u) { if (all.indexOf(u) < 0) all.push(u); });
      if (ph.length && firsts.indexOf(ph[0]) < 0) firsts.push(ph[0]);
    });
    /* كل منتج يبقى له صورة، ولو المنتجات قليلة نضيف باقي صورها */
    var list = firsts.length >= 4 ? firsts.slice(0, 6)
      : firsts.concat(all.filter(function (u) { return firsts.indexOf(u) < 0; })).slice(0, 6);
    return list;
  }

  function startTileCycle(tile) {
    if (tile._m2kStart) return;
    var base = tile.querySelector('img');
    if (!base) {
      /* قسم من غير صورة خالص: نعمل <img> من أول صورة منتج بدل ما نستسلم */
      var first = (tile._m2kPhotos || [])[0];
      if (!first) return;
      base = document.createElement('img');
      base.alt = '';
      base.loading = 'lazy';
      base.src = first;
      var bar0 = tile.querySelector('.tile-bar');
      if (bar0) tile.insertBefore(base, bar0); else tile.appendChild(base);
    }
    var bar = tile.querySelector('.tile-bar');
    var a = document.createElement('img'), b = document.createElement('img');
    [a, b].forEach(function (l) {
      l.className = 'tile-fade';
      l.alt = '';
      l.decoding = 'async';
      l.setAttribute('aria-hidden', 'true');
    });
    if (bar) { tile.insertBefore(a, bar); tile.insertBefore(b, bar); }
    else { tile.appendChild(a); tile.appendChild(b); }

    var idx = 0, active = a, other = b, timer = null, running = false;

    function list() { return tile._m2kPhotos || []; }
    function preload(src) { if (!src) return; var im = new Image(); im.src = src; }
    function paint(el, src, done) {
      if (!src) return;
      var fired = false;
      var fire = function () {
        if (fired) return;
        fired = true;
        el.onload = null; el.onerror = null;
        done();
      };
      el.onload = fire;
      el.onerror = fire;            /* صورة مش راضية تفتح: نكمل عادي ومش نعلّق الشريط */
      el.src = src;
      if (el.complete && el.naturalWidth) fire();
      setTimeout(fire, 1500);       /* أمان: لو مفيش load ولا error */
    }
    function step() {
      if (document.hidden) return;
      var l = list();
      if (l.length < 2) return;
      idx = (idx + 1) % l.length;
      var src = l[idx];
      paint(other, src, function () {
        other.classList.add('on');
        active.classList.remove('on');
        var t = active; active = other; other = t;
        preload(l[(idx + 1) % l.length]);
      });
    }

    tile._m2kStart = function () {
      if (running) return;
      var l = list();
      if (l.length < 2) return;
      if (!active.classList.contains('on') && !other.classList.contains('on')) {
        paint(active, l[0], function () { active.classList.add('on'); });
        preload(l[1]);
      }
      running = true;
      timer = setInterval(step, TILE_MS);
    };
    tile._m2kStop = function () {
      running = false;
      if (timer) { clearInterval(timer); timer = null; }
    };
  }

  function initTileSlides() {
    var reduce = reducedMotion();
    var tiles = Array.prototype.slice.call(document.querySelectorAll('[data-cat-slug]'));
    tiles.forEach(function (tile) {
      var cat = catBySlug(tile.getAttribute('data-cat-slug'));
      if (!cat) return;
      var photos = categoryPhotos(cat.name);
      if (reduce || photos.length < 2) {
        /* سيب الصورة التوضيحية زي ما هي */
        tile._m2kPhotos = [];
        if (tile._m2kStop) tile._m2kStop();
        return;
      }
      tile._m2kPhotos = photos;
      startTileCycle(tile);
    });

    if (!('IntersectionObserver' in window)) {
      tiles.forEach(function (t) { if (t._m2kStart) t._m2kStart(); });
      return;
    }
    if (!tileObserver) {
      tileObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          var t = en.target;
          if (!t._m2kStart) return;
          if (en.isIntersecting) t._m2kStart(); else t._m2kStop();
        });
      }, { threshold: 0.25 });
    }
    tiles.forEach(function (t) { if (t._m2kStart) tileObserver.observe(t); });
  }

  document.addEventListener('visibilitychange', function () {
    Array.prototype.slice.call(document.querySelectorAll('[data-cat-slug]')).forEach(function (t) {
      if (!t._m2kStart) return;
      if (document.hidden) t._m2kStop();
    });
  });

  /* منيو الهيدر بتتبني من نفس الأقسام.
     أول NAV_PRIMARY أقسام بيظهروا في الشريط، والباقي كله جوه منيو «كل الأقسام».
     عشان أي قسم جديد تضيفه من اللوحة ينزل في المنيو لوحده من غير كود. */
  var NAV_PRIMARY = 3;
  var navBucket = null;
  function navPrimaryCount() {
    var w = window.innerWidth || document.documentElement.clientWidth || 1200;
    if (w >= 1240) return NAV_PRIMARY;
    if (w >= 1060) return 2;
    if (w >= 900) return 1;
    return 0;
  }
  function renderNav() {
    var host = document.getElementById('main-nav');
    if (!host) return;
    var cats = catList().filter(function (c) { return c.visible !== false; });
    if (!cats.length) return;
    window.M2K_NAV_CATS = cats;   /* منيو «كل الأقسام» بيقرا من هنا */
    var en = isEn();
    var n = Math.min(navPrimaryCount(), cats.length);
    navBucket = navPrimaryCount();
    var h = '<button class="nav-more" id="cat-menu-btn" type="button" aria-expanded="false" aria-controls="catmenu" data-noi18n>' +
      '<span>' + (en ? 'All categories' : 'كل الأقسام') + '</span>' +
      '<span class="nm-chev" aria-hidden="true"></span></button>';
    h += cats.slice(0, n).map(function (c) {
      var label = (en && window.M2K && M2K.catEn) ? M2K.catEn(c.id, c.name) : catLabel(c);
      return '<a href="#/c/' + esc(c.id) + '">' + esc(label) + '</a>';
    }).join('');
    h += '<a href="#/track">' + (en ? 'Track your order' : 'تتبع طلبك') + '</a>';
    host.innerHTML = h;
  }
  window.addEventListener('resize', function () {
    if (navPrimaryCount() === navBucket) return;
    renderNav();
  });

  function renderHome() {
    renderNav();
    renderTiles();
    fillTileCounts();
    renderNewStrip();
    initTileSlides();
  }

  function renderCategory(slug) {
    renderNav();
    var host = document.getElementById('view-cat');
    if (!host) return;
    var catObj = catBySlug(slug);
    var cat = catObj ? catObj.name : null;
    var label = catObj ? catLabel(catObj) : '';
    var list = currentList();
    if (!cat) {
      document.title = M2K.title('notfound');
      host.innerHTML = '<section class="section"><div class="wrap cat-page">' +
        '<nav class="crumbs"><a href="#/">الرئيسية</a><span class="crumb-sep">›</span><span>قسم مش موجود</span></nav>' +
        '<h1 class="cat-title">القسم ده مش موجود</h1>' +
        '<p class="empty-cat">يمكن اللينك قديم أو اسم القسم اتغير.</p>' +
        '<a class="btn btn-red btn-block" href="#/">رجّعني للرئيسية</a></div></section>';
      window.scrollTo(0, 0);
      return;
    }
    var items = productsOf(cat);
    var h = '<section class="section"><div class="wrap cat-page">';
    h += '<nav class="crumbs"><a href="#/">الرئيسية</a><span class="crumb-sep">›</span><span>' + esc(label) + '</span></nav>';
    h += '<header class="cat-head"><h1 class="cat-title">' + esc(label) + '</h1>';
    if (items.length) h += '<p class="cat-sub">' + countText(items.length) + '</p>';
    h += '</header>';
    if (!list.length) {
      h += '<p class="cat-loading">بنجهّز المنتجات…</p>';
    } else if (!items.length) {
      h += '<div class="cat-empty"><p class="empty-cat">مفيش منتجات في القسم ده دلوقتي.</p>' +
        '<p class="cat-empty-sub">تابعنا، أول ما ينزل جديد هنعرضه هنا.</p>' +
        '<a class="btn btn-red btn-block" href="' + esc(waAsk(label)) + '">اسأل عن ' + esc(label) + ' على واتساب</a></div>';
    } else {
      h += '<div class="cat-grid">' + items.map(gridCardHtml).join('') + '</div>';
    }
    h += '<div class="cat-foot"><a class="btn btn-ghost-dark btn-block" href="' + esc(waAsk(label)) + '">محتاج مساعدة؟ كلّمنا على واتساب</a></div>';
    h += '</div></section>';
    host.innerHTML = h;
    Array.prototype.slice.call(host.querySelectorAll('[data-card]')).forEach(function (card) {
      var p = PRODUCTS[card.getAttribute('data-card')];
      if (p) bindCard(card, p);
    });
    revealCards(host.querySelectorAll('.cat-grid .gcard'));
    window.scrollTo(0, 0);
  }

  /* ظهور ناعم للكروت: opacity و transform بس. لو أي حاجة فشلت الكروت تفضل ظاهرة. */
  var revealIO = null, revealTimer = 0;
  function revealCards(nodes) {
    try {
      var cards = Array.prototype.slice.call(nodes || []);
      if (revealIO) { revealIO.disconnect(); revealIO = null; }
      clearTimeout(revealTimer);
      if (!cards.length || !('IntersectionObserver' in window)) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var done = function (c) { c.classList.remove('rv', 'rv-in'); c.style.removeProperty('--rvd'); };
      var show = function (c, d) {
        if (!c.classList.contains('rv') || c.classList.contains('rv-in')) return;
        c.style.setProperty('--rvd', d + 'ms');
        c.classList.add('rv-in');
        setTimeout(function () { done(c); }, 400 + d + 120);
      };
      cards.forEach(function (c) { c.classList.add('rv'); });
      revealIO = new IntersectionObserver(function (entries) {
        var vis = entries.filter(function (e) { return e.isIntersecting; });
        vis.sort(function (x, y) {
          var a = x.boundingClientRect, b = y.boundingClientRect;
          return (Math.round(a.top / 8) - Math.round(b.top / 8)) || (b.left - a.left);
        });
        vis.forEach(function (e, i) {
          show(e.target, Math.min(i, 5) * 60);
          revealIO.unobserve(e.target);
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
      cards.forEach(function (c) { revealIO.observe(c); });
      revealTimer = setTimeout(function () {
        cards.forEach(function (c) { if (c.classList.contains('rv')) { c.classList.add('rv-in'); c.style.setProperty('--rvd', '0ms'); done(c); } });
      }, 2500);
    } catch (e) {
      Array.prototype.slice.call(nodes || []).forEach(function (c) { c.classList.remove('rv', 'rv-in'); });
    }
  }

  /* ---------- صفحة المنتج ---------- */
  function findProduct(id) {
    var list = currentList();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return PRODUCTS[id] || null;
  }

  function productCrumbs(p) {
    var slug = slugForName(p.category);
    var h = '<nav class="crumbs"><a href="#/">الرئيسية</a><span class="crumb-sep">›</span>';
    if (slug) h += '<a href="#/c/' + esc(slug) + '">' + esc(p.category) + '</a><span class="crumb-sep">›</span>';
    h += '<span>' + esc(p.name) + '</span></nav>';
    return h;
  }

  function renderProduct(id) {
    renderNav();
    var host = document.getElementById('view-cat');
    if (!host) return;
    var p = findProduct(id);
    if (!p) {
      host.innerHTML = '<section class="section"><div class="wrap cat-page">' +
        '<nav class="crumbs"><a href="#/">الرئيسية</a><span class="crumb-sep">›</span><span>المنتج ده مش موجود</span></nav>' +
        '<h1 class="cat-title">المنتج ده مش موجود</h1>' +
        '<p class="empty-cat">يمكن اللينك قديم أو المنتج اتشال من التشكيلة.</p>' +
        '<a class="btn btn-red btn-block" href="#/">رجّعني للرئيسية</a></div></section>';
      document.title = 'M2K';
      window.scrollTo(0, 0);
      return;
    }
    var photos = (p.photos || []).filter(Boolean);
    var main = photos[0] || '';
    var hasDiscount = typeof p.price === 'number' && typeof p.oldPrice === 'number' && p.oldPrice > p.price;
    var out = p.inStock === false;
    var noPrice = typeof p.price !== 'number';
    var colours = colourList(p.colours);
    var pIdx = colourPhotoIdx(p, colours);
    var sizes = sizeList(p.sizes);
    var wa = waAsk(p.name);

    var h = '<section class="section pdp-page"><div class="wrap">';
    h += productCrumbs(p);
    h += '<div class="pdp" data-card="' + esc(p.id) + '">';
    /* الجزء الأول: الصورة */
    h += '<div class="pdp-media"><div class="pdp-photo">';
    if (hasDiscount) h += '<span class="badge">خصم <bdi dir="ltr">' + Math.round((1 - p.price / p.oldPrice) * 100) + '%</bdi></span>';
    if (out) h += '<span class="badge badge-out">خلص</span>';
    h += main ? '<img class="product-photo" src="' + esc(main) + '" alt="' + esc(p.name) + '">' : photoPlaceholderHtml('الصورة مش متاحة');
    h += '</div>';
    if (photos.length > 1) {
      h += '<div class="thumbs pdp-thumbs" role="group" aria-label="صور الموديل">' + photos.map(function (src, i) {
        return '<button type="button" class="thumb' + (i === 0 ? ' is-active' : '') + '" data-photo="' + esc(src) + '" aria-label="صورة ' + (i + 1) + '"><img src="' + esc(src) + '" alt=""></button>';
      }).join('') + '</div>';
    }
    h += '</div>';
    /* الجزء التاني: البيانات والاختيار والطلب */
    h += '<div class="pdp-info">';
    h += '<h1 class="pdp-name">' + esc(p.name) + '</h1>';
    if (colours.length) h += '<span class="gcard-pill">' + esc(colours[0]) + '</span>';
    h += '<p class="pdp-price">' + (noPrice ? '<span class="now">السعر قريب</span>'
      : '<span class="now">' + money(p.price) + '</span>' + (hasDiscount ? '<s class="was">' + money(p.oldPrice) + '</s>' : '')) + '</p>';
    if (colours.length) {
      h += '<div class="option pdp-opt" data-option="colour"><p class="option-label">اللون: <span class="option-value">اختار</span></p>' +
        '<div class="swatches pdp-swatches" role="group" aria-label="اللون">' + colours.map(function (c, i) {
          var ph = pIdx[i] ? (photos[pIdx[i][0]] || '') : '';
          return '<button type="button" class="swatch pdp-swatch" data-colour="' + esc(c) + '"' + (ph ? ' data-photo="' + esc(ph) + '"' : '') +
            ' aria-label="' + esc(c) + '" title="' + esc(c) + '"><i class="pdp-dot" style="' + esc(swatchStyle(c)) + '"></i><span>' + esc(c) + '</span></button>';
        }).join('') + '</div></div>';
    }
    if (sizes.length) {
      h += '<div class="option pdp-opt" data-option="size"><p class="option-label">المقاس: <span class="option-value size-value">اختار</span></p>' +
        '<div class="sizes" data-sizes-for="' + esc(p.id) + '" role="group" aria-label="المقاس"></div></div>';
    }
    h += '<div class="buy-row"><button class="btn btn-red btn-block" type="button" data-add="' + esc(p.id) + '"' + (out || noPrice ? ' disabled' : '') + '>' +
      (out ? 'خلص دلوقتي' : 'أضف للسلة') + '</button><p class="add-hint" data-hint="' + esc(p.id) + '">اختار اللون والمقاس الأول.</p>' +
      '<a class="btn btn-ghost-dark btn-block pdp-wa" href="' + esc(wa) + '">محتاج مساعدة؟ كلّمنا على واتساب</a></div>';
    h += '</div></div></div></section>';
    host.innerHTML = h;
    bindCard(host.querySelector('.pdp'), p);
    document.title = p.name + ' | M2K';
    window.scrollTo(0, 0);
  }

  function setCatTitle(slug) {
    var rc = catBySlug(slug);
    document.title = rc ? M2K.title('cat', rc.name, rc.id) : M2K.title('notfound');
  }

  /* ---------- عدّاد الزوار ----------
     نبضة واحدة للزائر لكل صفحة في اليوم. لو الإرسال فشل، مفيش أي حاجة بتتعطل:
     كل حاجة جوه try/catch والسلة والطلب مش متأثرين. */
  var VISIT_URL = String(window.M2K_ORDER_ENDPOINT || '').trim();
  var VISIT_ID_KEY = 'm2k_vid_v1';
  var VISIT_SEEN_KEY = 'm2k_seen_v1';

  function visitId() {
    var v = '';
    try { v = localStorage.getItem(VISIT_ID_KEY) || ''; } catch (e) {}
    if (/^[a-z0-9]{8,40}$/i.test(v)) return v;
    v = '';
    try {
      var arr = new Uint8Array(8);
      (window.crypto || window.msCrypto).getRandomValues(arr);
      for (var i = 0; i < arr.length; i++) v += ('0' + arr[i].toString(16)).slice(-2);
    } catch (e) { v = ''; }
    if (!v) v = Date.now().toString(16) + Math.random().toString(16).slice(2, 10);
    try { localStorage.setItem(VISIT_ID_KEY, v); } catch (e) {}
    return v;
  }

  function visitDay() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function trackVisit(page, label, type) {
    try {
      if (!VISIT_URL || !page) return;
      var day = visitDay();
      var seen = { d: day, p: [] };
      try {
        var raw = localStorage.getItem(VISIT_SEEN_KEY);
        var got = raw ? JSON.parse(raw) : null;
        if (got && got.d === day && Array.isArray(got.p)) seen = got;
      } catch (e) {}
      if (seen.p.indexOf(page) >= 0) return;
      seen.p.push(page);
      if (seen.p.length > 80) seen.p = seen.p.slice(-80);
      try { localStorage.setItem(VISIT_SEEN_KEY, JSON.stringify(seen)); } catch (e) {}
      var body = JSON.stringify({
        action: 'visit',
        v: visitId(),
        p: page,
        l: String(label == null ? '' : label).slice(0, 80),
        t: type || 'other'
      });
      try {
        if (navigator.sendBeacon && navigator.sendBeacon(VISIT_URL, new Blob([body], { type: 'text/plain;charset=UTF-8' }))) return;
      } catch (e) {}
      try {
        fetch(VISIT_URL, {
          method: 'POST',
          mode: 'no-cors',
          keepalive: true,
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: body
        }).catch(function () {});
      } catch (e) {}
    } catch (e) {}
  }

  var currentRoute = 'home';
  function route() {
    var hash = location.hash || '';
    var m = /^#\/c\/([^\/?&]+)/.exec(hash);
    var pm = /^#\/p\/([^\/?&]+)/.exec(hash);
    var home = document.getElementById('view-home');
    var catView = document.getElementById('view-cat');
    if (pm) {
      var pid = decodeURIComponent(pm[1]);
      currentRoute = 'p:' + pid;
      if (home) home.hidden = true;
      if (catView) catView.hidden = false;
      renderProduct(pid);
      trackVisit('p:' + pid, (PRODUCTS[pid] || {}).name || pid, 'product');
    } else if (m) {
      var slug = decodeURIComponent(m[1]);
      currentRoute = 'c:' + slug;
      if (home) home.hidden = true;
      if (catView) catView.hidden = false;
      renderCategory(slug);
      setCatTitle(slug);
      trackVisit('c:' + slug, (catBySlug(slug) || {}).name || slug, 'cat');
    } else {
      currentRoute = 'home';
      if (catView) { catView.hidden = true; catView.innerHTML = ''; }
      if (home) home.hidden = false;
      document.title = M2K.title('home');
      renderHome();
      if (/^#\/track\b/.test(hash)) trackVisit('track', 'تتبع الطلب', 'other');
      else if (/^#\/policies\b/.test(hash)) trackVisit('policies', 'السياسات', 'other');
      else trackVisit('home', 'الرئيسية', 'home');
      if (/^#(how|contact|categories)$/.test(hash)) {
        var target = document.getElementById(hash.slice(1));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }
    if (window.M2K) M2K.translate(document.body);
  }

  window.addEventListener('hashchange', route);

  /* لو الصفحة رجعت من الـ back-forward cache أو السلة اتغيرت من تاب تاني */
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    cart = readJSON(CART_KEY, []);
    PRODUCTS = window.M2K_PRODUCTS || {};
    route();
    render();
  });
  window.addEventListener('storage', function (e) {
    if (e && e.key === CART_KEY) { cart = readJSON(CART_KEY, []); render(); }
  });

  document.addEventListener('m2k:lang', function () {
    route();
    render();
  });

  document.addEventListener('m2k:products', function () {
    PRODUCTS = window.M2K_PRODUCTS || {};
    syncCartWithCatalog();
    if (currentRoute.indexOf('c:') === 0) {
      var slug = currentRoute.slice(2);
      renderCategory(slug);
      setCatTitle(slug);   /* العنوان كان بيفضل "القسم مش موجود" لو اللينك اتفتح مباشرة */
    } else if (currentRoute.indexOf('p:') === 0) {
      renderProduct(currentRoute.slice(2));
    } else renderHome();
    render();
  });

  /* أدوات بيستخدمها جزء تتبع الطلب تحت */
  window.M2K_HELP = {
    govList: govList,
    shipFeeFor: shipFeeFor,
    money: money,
    toast: toast,
    isEn: isEn
  };

  route();
  render();
})();
/* ---------------- تتبع الطلب (من ناحية العميل) ---------------- */
(function () {
  'use strict';

  var view = document.getElementById('view-track');
  if (!view) return;

  var H = window.M2K_HELP || {};
  var PHONE_KEY = 'm2k_track_phone_v1';
  var STEPS = ['جديد', 'اتأكد', 'مع شركة الشحن', 'اتسلّم'];

  var MSG = {
    not_found: 'مفيش طلب بالرقم ده على الموبايل ده. راجع رقم الطلب والرقم اللي طلبت بيه.',
    locked: 'الطلب اتأكد خلاص، مش هينفع تعدّل. تقدر تلغيه من تحت.',
    delivered: 'الطلب اتسلّم، مش هينفع يتلغى.',
    shipped: 'الطلب مع شركة الشحن، مش هينفع يتلغى.',
    phone: 'اكتب رقم الموبايل اللي طلبت بيه.',
    id: 'اكتب رقم الطلب.',
    name: 'اكتب الاسم.',
    gov: 'اختار المحافظة.',
    address: 'اكتب العنوان بالتفصيل.',
    items: 'سيب منتج واحد على الأقل في الطلب.',
    price: 'سعر منتج من اللي في الطلب مش متحدد. كلمنا على واتساب.',
    net: 'النت مش واصل. جرّب تاني.',
    offline: 'الطلب مش موصول بالموقع دلوقتي. كلمنا على واتساب.',
    other: 'حصلت مشكلة. جرّب تاني.'
  };

  var state = { mode: 'id', order: null, list: null, busy: false, err: '', note: '', confirmCancel: false, edit: false, fromLink: false };

  function endpoint() { return String(window.M2K_ORDER_ENDPOINT || '').trim(); }
  function t(s) { return window.M2K ? window.M2K.t(s) : s; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return H.money ? H.money(Number(n) || 0) : (Number(n) || 0) + ' جنيه'; }
  function cleanPhone(v) { return String(v || '').replace(/[\s\-()]/g, ''); }
  function savedPhone() {
    try { return localStorage.getItem(PHONE_KEY) || ''; } catch (e) { return ''; }
  }
  function rememberPhone(v) {
    try { localStorage.setItem(PHONE_KEY, String(v || '')); } catch (e) {}
  }
  function govOptions(sel) {
    var list = (H.govList && H.govList()) || [];
    return list.map(function (g) {
      var name = g.name || g;
      return '<option value="' + esc(name) + '"' + (name === sel ? ' selected' : '') + '>' + esc(name) + '</option>';
    }).join('');
  }
  function statusClass(s) {
    if (s === 'جديد') return 'new';
    if (s === 'اتأكد') return 'confirmed';
    if (s === 'مع شركة الشحن') return 'shipping';
    if (s === 'اتسلّم') return 'delivered';
    if (s === 'اتلغى') return 'cancelled';
    return 'new';
  }
  /* الإلغاء مسموح بس والطلب جديد أو اتأكد. بعد ما يروح لشركة الشحن مفيش إلغاء. */
  function canCancelNow(order) {
    if (!order) return false;
    return order.status === 'جديد' || order.status === 'اتأكد';
  }
  function post(payload) {
    var url = endpoint();
    if (!url) return Promise.resolve({ ok: false, error: 'offline' });
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); })
      .catch(function () { return { ok: false, error: 'net' }; });
  }

  /* ---------------- الرسم ---------------- */
  function shell(inner) {
    view.innerHTML = '<div class="wrap track-wrap">' + inner + '</div>';
    if (window.M2K) window.M2K.translate(view);
  }

  function searchHtml() {
    var phone = savedPhone();
    var isPhone = state.mode === 'phone';
    return '' +
      '<h1 class="sec-title track-title"><span>تتبع طلبك</span></h1>' +
      '<p class="track-sub">اعرف طلبك وصل لفين. اكتب رقم الطلب ورقم الموبايل، أو دوّر برقم الموبايل على كل طلباتك.</p>' +
      '<div class="track-tabs" role="tablist">' +
        '<button type="button" class="track-tab' + (isPhone ? '' : ' is-on') + '" data-mode="id" role="tab" aria-selected="' + (isPhone ? 'false' : 'true') + '">برقم الطلب</button>' +
        '<button type="button" class="track-tab' + (isPhone ? ' is-on' : '') + '" data-mode="phone" role="tab" aria-selected="' + (isPhone ? 'true' : 'false') + '">برقم الموبايل</button>' +
      '</div>' +
      '<form class="track-form" id="track-form" novalidate>' +
        '<label class="tf" id="tf-id-wrap"' + (isPhone ? ' hidden' : '') + '>' +
          '<span>رقم الطلب</span>' +
          '<input id="tf-id" type="text" dir="ltr" autocomplete="off" spellcheck="false" placeholder="M2K-000000-000000" value="' + esc(state.typedId || '') + '">' +
        '</label>' +
        '<label class="tf">' +
          '<span>رقم الموبايل</span>' +
          '<input id="tf-phone" type="tel" dir="ltr" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" value="' + esc(phone) + '">' +
        '</label>' +
        (state.err ? '<p class="track-err" role="alert">' + esc(state.err) + '</p>' : '') +
        '<button class="btn btn-red btn-block" type="submit"' + (state.busy ? ' disabled' : '') + '>' + (isPhone ? 'اعرض طلباتي' : 'اعرض الطلب') + '</button>' +
      '</form>' +
      (state.list ? listHtml() : '');
  }

  function listHtml() {
    var rows = state.list || [];
    if (!rows.length) return '<p class="track-empty">مفيش طلبات على الرقم ده.</p>';
    return '<div class="track-list">' +
      '<p class="track-list-head">طلباتك (' + rows.length + ')</p>' +
      rows.map(function (o) {
        return '<button type="button" class="ord-row" data-open="' + esc(o.id) + '">' +
          '<span class="ord-row-main">' +
            '<bdi class="ord-row-id" dir="ltr">' + esc(o.id) + '</bdi>' +
            '<span class="ord-row-meta">' + '<bdi dir="ltr">' + esc(o.date || '') + '</bdi> · ' + esc(money(o.grand)) + '</span>' +
          '</span>' +
          '<span class="ord-badge s-' + statusClass(o.status) + '">' + esc(o.status) + '</span>' +
        '</button>';
      }).join('') +
    '</div>';
  }

  function stepsHtml(order) {
    if (order.status === 'اتلغى') {
      return '<div class="track-canceled"><b>الطلب اتلغى</b><span>لو ده مش صح، كلمنا على واتساب.</span></div>';
    }
    var at = STEPS.indexOf(order.status);
    return '<ol class="track-steps">' +
      STEPS.map(function (s, i) {
        var cls = i < at ? ' is-done' : (i === at ? ' is-on' : '');
        var sub = (s === 'مع شركة الشحن' && i === at) ? '<span class="ts-sub">التوصيل خلال 48 ساعة</span>' : '';
        return '<li class="track-step' + cls + '"><span class="ts-dot" aria-hidden="true"></span><span class="ts-txt">' + esc(s) + '</span>' + sub + '</li>';
      }).join('') +
    '</ol>';
  }

  function itemsHtml(order) {
    return '<ul class="ord-items">' +
      (order.items || []).map(function (l, i) {
        var meta = [l.colour, l.size].filter(Boolean).join(' · ');
        return '<li class="ord-item">' +
          '<span class="oi-name">' + esc(l.name) + (meta ? '<span class="oi-meta">' + esc(meta) + '</span>' : '') + '</span>' +
          '<span class="oi-qty">عدد ' + esc(l.qty) + '</span>' +
          '<span class="oi-price">' + esc(money(l.lineTotal)) + '</span>' +
        '</li>';
      }).join('') +
    '</ul>';
  }

  function editItemsHtml(order) {
    return '<ul class="ord-items ord-edit">' +
      (order.items || []).map(function (l, i) {
        var meta = [l.colour, l.size].filter(Boolean).join(' · ');
        return '<li class="ord-item">' +
          '<span class="oi-name">' + esc(l.name) + (meta ? '<span class="oi-meta">' + esc(meta) + '</span>' : '') + '</span>' +
          '<span class="qty-step" data-i="' + i + '">' +
            '<button type="button" class="qs-btn" data-qty="-1" data-i="' + i + '" aria-label="قلل">−</button>' +
            '<b class="qs-num">' + esc(l.qty) + '</b>' +
            '<button type="button" class="qs-btn" data-qty="1" data-i="' + i + '" aria-label="زوّد">+</button>' +
          '</span>' +
        '</li>';
      }).join('') +
    '</ul>';
  }

  function orderHtml(order) {
    var edit = state.edit;
    var head = '' +
      '<div class="ord-card">' +
        '<div class="ord-top">' +
          '<div class="ord-top-l">' +
            '<bdi class="ord-id" dir="ltr">' + esc(order.id) + '</bdi>' +
            '<span class="ord-date" dir="ltr">' + esc(order.date || '') + '</span>' +
          '</div>' +
          '<span class="ord-badge s-' + statusClass(order.status) + '">' + esc(order.status) + '</span>' +
        '</div>' +
        stepsHtml(order) +
        (state.note ? '<p class="track-ok" role="status">' + esc(state.note) + '</p>' : '') +
        (state.err ? '<p class="track-err" role="alert">' + esc(state.err) + '</p>' : '') +
        '<h3 class="ord-h">المنتجات</h3>' +
        (edit ? editItemsHtml(order) : itemsHtml(order)) +
        (edit ? detailsFormHtml(order) : '') +
        '<dl class="ord-totals">' +
          '<div><dt>الإجمالي</dt><dd>' + esc(money(order.total)) + '</dd></div>' +
          '<div><dt>الشحن</dt><dd>' + esc(money(order.shipping)) + '</dd></div>' +
          '<div class="ord-grand"><dt>المجموع</dt><dd>' + esc(money(order.grand)) + '</dd></div>' +
        '</dl>' +
        actionsHtml(order) +
      '</div>';
    return head;
  }

  function detailsFormHtml(order) {
    return '' +
      '<div class="ord-form">' +
        '<label class="tf"><span>الاسم</span><input id="ef-name" type="text" value="' + esc(order.name || '') + '" maxlength="120"></label>' +
        '<label class="tf"><span>المحافظة</span><select id="ef-gov">' + govOptions(order.gov) + '</select></label>' +
        '<label class="tf"><span>العنوان</span><textarea id="ef-address" rows="2" maxlength="500">' + esc(order.address || '') + '</textarea></label>' +
        '<label class="tf"><span>ملاحظات</span><textarea id="ef-notes" rows="2" maxlength="500">' + esc(order.notes || '') + '</textarea></label>' +
      '</div>';
  }

  function actionsHtml(order) {
    if (state.edit) {
      return '<div class="ord-actions">' +
        '<button type="button" class="btn btn-red btn-block" id="ef-save"' + (state.busy ? ' disabled' : '') + '>حفظ التعديلات</button>' +
        '<button type="button" class="btn btn-ghost-dark btn-block" id="ef-cancel-edit">رجوع</button>' +
      '</div>';
    }
    var html = '<div class="ord-actions">';
    var cancelable = canCancelNow(order);
    if (order.canEdit) {
      html += '<button type="button" class="btn btn-red btn-block" id="ord-edit">عدّل الطلب</button>';
    } else if (cancelable) {
      html += '<p class="ord-locked">الطلب اتأكد خلاص، مش هينفع تعدّل. تقدر تلغيه من تحت.</p>';
    }
    if (cancelable) {
      html += state.confirmCancel
        ? '<button type="button" class="btn btn-warn btn-block" id="ord-cancel-do"' + (state.busy ? ' disabled' : '') + '>متأكد؟ اضغط تاني للإلغاء</button>' +
          '<button type="button" class="btn btn-ghost-dark btn-block" id="ord-cancel-no">رجوع</button>'
        : '<button type="button" class="btn btn-ghost-dark btn-block" id="ord-cancel">إلغاء الطلب</button>';
    }
    if (order.status === 'مع شركة الشحن') {
      html += '<p class="ord-locked">الطلب مع شركة الشحن، مش هينفع يتلغى.</p>';
    }
    if (order.status === 'اتسلّم') {
      html += '<p class="ord-locked">الطلب اتسلّم. شكرًا ليك.</p>';
    }
    html += '</div>';
    return html;
  }

  function render() {
    if (state.order) {
      shell('<button type="button" class="track-back" id="track-back">‹ كل الطلبات</button>' + orderHtml(state.order));
    } else {
      shell(searchHtml());
    }
  }

  /* ---------------- الأفعال ---------------- */
  function setErr(code, res) {
    state.err = MSG[code] || (res && res.message) || MSG.other;
  }

  function lookup() {
    var idEl = document.getElementById('tf-id');
    var phEl = document.getElementById('tf-phone');
    var id = idEl ? idEl.value.trim() : '';
    var phone = cleanPhone(phEl ? phEl.value : '');
    state.err = '';
    state.note = '';
    state.list = null;
    state.order = null;
    state.typedId = id;
    if (!phone || phone.length < 10) { setErr('phone'); render(); return; }
    if (state.mode === 'id' && !id) { setErr('id'); render(); return; }
    rememberPhone(phone);
    state.busy = true;
    render();
    var payload = state.mode === 'id'
      ? { action: 'order', id: id, phone: phone }
      : { action: 'orders', phone: phone };
    post(payload).then(function (res) {
      state.busy = false;
      if (res && res.ok) {
        if (state.mode === 'id') { state.order = res.order; }
        else {
          state.list = res.orders || [];
          state.typedId = '';
          if (state.list.length === 1) { state.order = null; }
        }
      } else {
        setErr(res && res.error, res);
      }
      render();
    });
  }

  function openOrder(id) {
    var phone = savedPhone();
    state.err = '';
    state.note = '';
    state.list = null;
    state.order = null;
    state.edit = false;
    state.busy = true;
    state.mode = 'id';
    render();
    post({ action: 'order', id: id, phone: phone }).then(function (res) {
      state.busy = false;
      if (res && res.ok) state.order = res.order;
      else setErr(res && res.error, res);
      render();
    });
  }

  function saveEdit() {
    var o = state.order;
    if (!o) return;
    var name = (document.getElementById('ef-name') || {}).value || '';
    var gov = (document.getElementById('ef-gov') || {}).value || '';
    var address = (document.getElementById('ef-address') || {}).value || '';
    var notes = (document.getElementById('ef-notes') || {}).value || '';
    var lines = [];
    Array.prototype.forEach.call(view.querySelectorAll('.qs-num'), function (el, i) {
      lines.push({ i: i, qty: parseInt(el.textContent, 10) || 0 });
    });
    state.err = '';
    state.busy = true;
    render();
    post({
      action: 'order_update', id: o.id, phone: savedPhone(),
      name: name, gov: gov, address: address, notes: notes, lines: lines
    }).then(function (res) {
      state.busy = false;
      if (res && res.ok) {
        state.order = res.order || o;
        state.edit = false;
        state.note = 'الطلب اتحدّث.';
      } else setErr(res && res.error, res);
      render();
    });
  }

  function cancelOrder() {
    var o = state.order;
    if (!o) return;
    state.err = '';
    state.busy = true;
    state.confirmCancel = false;
    render();
    post({ action: 'order_cancel', id: o.id, phone: savedPhone() }).then(function (res) {
      state.busy = false;
      if (res && res.ok) {
        state.order = res.order || o;
        state.note = 'الطلب اتلغى.';
      } else setErr(res && res.error, res);
      render();
    });
  }

  /* ---------------- الربط ---------------- */
  view.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('button, [data-mode]') : null;
    if (!el || !view.contains(el)) return;

    if (el.hasAttribute('data-mode')) {
      state.mode = el.getAttribute('data-mode');
      state.err = '';
      state.note = '';
      state.list = null;
      render();
      return;
    }
    if (el.id === 'track-back') {
      state.order = null;
      state.edit = false;
      state.err = '';
      state.note = '';
      state.confirmCancel = false;
      state.mode = 'phone';
      state.list = null;
      render();
      return;
    }
    if (el.hasAttribute('data-open')) { openOrder(el.getAttribute('data-open')); return; }
    if (el.id === 'ord-edit') { state.edit = true; state.err = ''; state.note = ''; render(); return; }
    if (el.id === 'ef-cancel-edit') { state.edit = false; state.err = ''; render(); return; }
    if (el.id === 'ef-save') { saveEdit(); return; }
    if (el.id === 'ord-cancel') { state.confirmCancel = true; render(); return; }
    if (el.id === 'ord-cancel-no') { state.confirmCancel = false; render(); return; }
    if (el.id === 'ord-cancel-do') { cancelOrder(); return; }
    if (el.hasAttribute('data-qty')) {
      var wrap = el.parentNode;
      var num = wrap.querySelector('.qs-num');
      var q = (parseInt(num.textContent, 10) || 0) + parseInt(el.getAttribute('data-qty'), 10);
      q = Math.max(0, Math.min(99, q));
      num.textContent = String(q);
      wrap.classList.toggle('is-zero', q === 0);
      return;
    }
  });

  view.addEventListener('submit', function (e) {
    if (!e.target || e.target.getAttribute('id') !== 'track-form') return;
    e.preventDefault();
    lookup();
  });

  /* ---------------- الراوت ---------------- */
  function isTrack() { return /^#\/track\b/.test(location.hash || ''); }

  /* لينك جاهز من رسالة التأكيد: #/track?o=<رقم الطلب>&p=<الموبايل> */
  function hashQuery() {
    var h = location.hash || '';
    var i = h.indexOf('?');
    var out = {};
    if (i < 0) return out;
    h.slice(i + 1).split('&').forEach(function (kv) {
      if (!kv) return;
      var p = kv.split('=');
      var k = decodeURIComponent(p[0] || '');
      if (k) out[k] = decodeURIComponent((p[1] || '').replace(/\+/g, ' '));
    });
    return out;
  }

  function show() {
    var home = document.getElementById('view-home');
    var cat = document.getElementById('view-cat');
    if (!isTrack()) {
      view.hidden = true;
      return false;
    }
    if (home) home.hidden = true;
    if (cat) { cat.hidden = true; cat.innerHTML = ''; }
    view.hidden = false;
    return true;
  }

  function route() {
    if (!show()) return;
    var q = hashQuery();
    if (q.o && !state.fromLink) {
      state.fromLink = true;
      state.mode = 'id';
      state.typedId = q.o;
      if (q.p) rememberPhone(cleanPhone(q.p));
      render();
      if (q.p) lookup();
      return;
    }
    render();
    var nav = document.getElementById('main-nav');
    if (nav) {
      Array.prototype.forEach.call(nav.querySelectorAll('a'), function (a) {
        a.classList.toggle('is-on', a.getAttribute('href') === '#/track');
      });
    }
    document.title = window.M2K ? window.M2K.t('تتبع طلبك') + ' — M2K' : 'M2K';
  }

  window.addEventListener('hashchange', route);
  document.addEventListener('m2k:lang', function () {
    if (isTrack()) route();
  });

  route();
})();

/* ---------------- Google Analytics: صفحة جديدة مع كل تغيير راوت ----------------
   خصوصية أولًا: راوت تتبع الطلب بيبقى فيه رقم الطلب والموبايل (#/track?o=..&p=..).
   عشان كده:
   1) مفيش page_view خالص على راوت التتبع.
   2) GA بتتقفل بالكامل (ga-disable) طول ما احنا على الراوت ده، فمفيش أي حدث تلقائي يتبعت.
   3) أي حاجة بتتبعت لجوجل بتتشال منها كل الباراميترز ما عدا utm_* — من اللينك ومن الـ referrer.
   ولو سكريبت جوجل اتحجب أو اتأخر، gtag بتفضل موجودة وبتخزن في الطابور: مفيش أي تأثير على الموقع. */
(function () {
  'use strict';
  try {
    if (typeof window.gtag !== 'function') return;
    var GA_ID = 'G-LV0FZ2R8QW';
    var DISABLE = 'ga-disable-' + GA_ID;
    var KEEP = /^utm_(source|medium|campaign|term|content|id)$/i;
    var lastPath = null;
    var timer = null;

    function isTrack() { return /^#\/track\b/.test(location.hash || ''); }

    function cleanQuery(search) {
      var keep = [];
      String(search || '').replace(/^\?/, '').split('&').forEach(function (part) {
        if (!part) return;
        var key = part.split('=')[0];
        try { key = decodeURIComponent(key); } catch (e) {}
        if (KEEP.test(key)) keep.push(part);
      });
      return keep.length ? '?' + keep.join('&') : '';
    }
    function cleanHash(hash) {
      var h = String(hash || '');
      var i = h.indexOf('?');
      return i >= 0 ? h.slice(0, i) : h;   /* الراوت بس، من غير أي باراميتر */
    }
    function cleanPath() {
      var path = location.pathname || '/';
      var h = cleanHash(location.hash);
      var q = cleanQuery(location.search);
      if (!h || h === '#' || h === '#/') return path + q;
      return path + q + h;
    }
    function cleanTitle() {
      var t = String(document.title || '').trim();
      t = t.replace(/\s*\|\s*M2K\s*$/i, '');
      return t || 'M2K';
    }
    function cleanReferrer() {
      var r = String(document.referrer || '');
      if (!r) return '';
      try {
        var u = new URL(r);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
        return u.origin + u.pathname + cleanQuery(u.search);
      } catch (e) { return ''; }
    }
    function setGA(on) {
      try { window[DISABLE] = !on; } catch (e) {}
    }
    function sendPageView() {
      if (isTrack()) { lastPath = null; setGA(false); return; }
      setGA(true);
      var p = cleanPath();
      if (p === lastPath) return;      /* نفس الصفحة (تغيير لغة مثلًا) مش بيتحسب */
      lastPath = p;
      var params = {
        page_location: location.origin + p,
        page_path: p,
        page_title: cleanTitle()
      };
      var ref = cleanReferrer();
      if (ref) params.page_referrer = ref;
      window.gtag('event', 'page_view', params);
    }
    function firstView() {
      if (timer) { clearTimeout(timer); timer = null; }
      sendPageView();
    }

    setGA(!isTrack());
    /* أول تحميل: بنستنى الكتالوج يوصل عشان عنوان الصفحة يطلع صح، وبحد أقصى ثانيتين */
    if (window.M2K_CATALOG && window.M2K_CATALOG.length) setTimeout(firstView, 0);
    else {
      document.addEventListener('m2k:products', firstView);
      timer = setTimeout(firstView, 2000);
    }
    window.addEventListener('hashchange', function () {
      setGA(!isTrack());
      setTimeout(sendPageView, 0);
    });
  } catch (e) {}
})();

/* ---------------- صفحة السياسات: #/policies ---------------- */
(function () {
  'use strict';
  var view = document.getElementById('view-policies');
  if (!view) return;
  function on() { return /^#\/policies\b/.test(location.hash || ''); }
  function show() {
    var home = document.getElementById('view-home');
    var cat = document.getElementById('view-cat');
    if (!on()) { view.hidden = true; return; }
    if (home) home.hidden = true;
    if (cat) { cat.hidden = true; cat.innerHTML = ''; }
    view.hidden = false;
    var en = document.documentElement.getAttribute('lang') === 'en';
    document.title = en ? 'Policies | M2K' : 'السياسات | M2K';
    if (window.M2K) window.M2K.translate(view);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', show);
  document.addEventListener('m2k:lang', function () { if (on()) show(); });
  show();
})();

/* ---------------- منيو الهيدر على الموبايل ---------------- */
(function () {
  'use strict';
  var btn = document.getElementById('menu-toggle');
  var header = document.querySelector('.site-header');
  if (!btn || !header) return;
  var panel = document.createElement('div');
  panel.className = 'mmenu';
  panel.id = 'mmenu';
  panel.setAttribute('aria-hidden', 'true');
  header.appendChild(panel);
  var FALLBACK = [
    { id: 'sweatshirt', name: 'سويت شيرت' }, { id: 'jackets', name: 'جواكت' },
    { id: 'shoes', name: 'كوتشات وأحذية' }, { id: 'pants', name: 'بنطالون مالتون' },
    { id: 'jeans', name: 'بنطالون جينس' }
  ];
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lang() { return (window.M2K && window.M2K.lang) || 'ar'; }
  function theme() { return (window.M2K && window.M2K.theme) || 'light'; }
  function isOpen() { return panel.classList.contains('is-open'); }
  function build() {
    var en = lang() === 'en';
    var cats = (Array.isArray(window.M2K_CATEGORIES) ? window.M2K_CATEGORIES : []).filter(function (c) {
      return c && c.id && c.name && c.visible !== false;
    });
    if (!cats.length) cats = FALLBACK;
    var h = '<p class="mm-head">' + (en ? 'Categories' : 'الأقسام') + '</p><nav class="mm-cats">';
    cats.forEach(function (c) {
      var nm = en && window.M2K && window.M2K.catEn ? window.M2K.catEn(c.id, c.name) : c.name;
      h += '<a class="mm-link" href="#/c/' + esc(c.id) + '"><span>' + esc(nm) + '</span><span class="mm-arw" aria-hidden="true">\u2039</span></a>';
    });
    h += '</nav><div class="mm-sep"></div><div class="mm-rows">';
    h += '<button type="button" class="mm-row" data-mm="lang"><span>' + (en ? 'Language' : 'اللغة') + '</span><b>' + (en ? 'العربية' : 'English') + '</b></button>';
    h += '<button type="button" class="mm-row" data-mm="theme"><span>' + (en ? 'Appearance' : 'الإضاءة') + '</span><b>' +
      (en ? (theme() === 'dark' ? 'Light' : 'Dark') : (theme() === 'dark' ? 'نهاري' : 'ليلي')) + '</b></button>';
    h += '<a class="mm-row" href="#/track"><span>' + (en ? 'Track your order' : 'تتبع طلبك') + '</span><b class="mm-arw" aria-hidden="true">\u2039</b></a>';
    h += '</div>';
    panel.innerHTML = h;
    /* نفس الحكاية: اسم القسم اللي مش في CAT_EN بيتترجم من القاموس */
    if (en && window.M2K && window.M2K.translate) window.M2K.translate(panel);
  }
  function open() {
    build();
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    btn.setAttribute('aria-expanded', 'true');
    btn.classList.add('is-open');
  }
  function close() {
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    btn.setAttribute('aria-expanded', 'false');
    btn.classList.remove('is-open');
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); if (isOpen()) close(); else open(); });
  panel.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('[data-mm],a') : null;
    if (!t || !window.M2K) return;
    var k = t.getAttribute('data-mm');
    if (k === 'lang') { e.stopPropagation(); window.M2K.setLang(lang() === 'en' ? 'ar' : 'en'); build(); return; }
    if (k === 'theme') { e.stopPropagation(); window.M2K.setTheme(theme() === 'dark' ? 'light' : 'dark'); build(); return; }
    close();
  });
  document.addEventListener('click', function (e) {
    if (isOpen() && !panel.contains(e.target) && !btn.contains(e.target)) close();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) { close(); btn.focus(); } });
  window.addEventListener('hashchange', close);
  window.addEventListener('resize', function () { if (window.innerWidth > 760 && isOpen()) close(); });
  document.addEventListener('m2k:products', function () { if (isOpen()) build(); });
})();

/* ---------------- منيو الأقسام على الديسكتوب ---------------- */
/* زرار «كل الأقسام» في الشريط بيفتح بانل فيه كل الأقسام.
   الشريط نفسه بيفضل فيه أول كام قسم بس (renderNav فوق). */
(function () {
  'use strict';
  var nav = document.getElementById('main-nav');
  var inner = document.querySelector('.site-header .header-inner');
  if (!nav || !inner) return;
  var panel = document.createElement('div');
  panel.className = 'catmenu';
  panel.id = 'catmenu';
  panel.setAttribute('aria-hidden', 'true');
  inner.appendChild(panel);

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lang() { return (window.M2K && window.M2K.lang) || 'ar'; }
  function btn() { return document.getElementById('cat-menu-btn'); }
  function isOpen() { return panel.classList.contains('is-open'); }

  /* الأقسام من نفس القايمة اللي الشريط اتبنى منها، وبعدين من داتا الشيت */
  function cats() {
    var list = Array.isArray(window.M2K_NAV_CATS) ? window.M2K_NAV_CATS : [];
    if (!list.length) list = Array.isArray(window.M2K_CATEGORIES) ? window.M2K_CATEGORIES : [];
    return list.filter(function (c) { return c && c.id && c.name && c.visible !== false; });
  }

  function build() {
    var en = lang() === 'en';
    var list = cats();
    var h = '<p class="cm-head">' + (en ? 'Categories' : 'الأقسام') + '</p>';
    h += '<nav class="cm-list" aria-label="' + (en ? 'All categories' : 'كل الأقسام') + '">';
    if (list.length) {
      list.forEach(function (c) {
        var nm = (en && window.M2K && window.M2K.catEn) ? window.M2K.catEn(c.id, c.name) : c.name;
        h += '<a class="cm-link" href="#/c/' + esc(c.id) + '"><span>' + esc(nm) + '</span>' +
          '<span class="cm-arw" aria-hidden="true">\u2039</span></a>';
      });
    } else {
      h += '<a class="cm-link" href="#categories"><span>' + (en ? 'Browse the categories' : 'اتفرج على الأقسام') + '</span>' +
        '<span class="cm-arw" aria-hidden="true">\u2039</span></a>';
    }
    h += '</nav>';
    h += '<a class="cm-all" href="#categories"><span>' + (en ? 'See them all on the page' : 'شوفهم كلهم في الصفحة') + '</span>' +
      '<span class="cm-arw" aria-hidden="true">\u2039</span></a>';
    panel.innerHTML = h;
    /* لو الإنجليزي مفيهوش اسم القسم، القاموس اللي في i18n.js بيترجمه هنا */
    if (lang() === 'en' && window.M2K && window.M2K.translate) window.M2K.translate(panel);
  }

  function open() {
    build();
    panel.classList.add('is-open');
    panel.setAttribute('aria-hidden', 'false');
    var b = btn();
    if (b) { b.classList.add('is-open'); b.setAttribute('aria-expanded', 'true'); }
  }
  function close() {
    panel.classList.remove('is-open');
    panel.setAttribute('aria-hidden', 'true');
    var b = btn();
    if (b) { b.classList.remove('is-open'); b.setAttribute('aria-expanded', 'false'); }
  }

  /* الزرار بيترسم من جديد مع كل صفحة، فالليسينر على الشريط نفسه */
  nav.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('#cat-menu-btn') : null;
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    if (isOpen()) close(); else open();
  });
  panel.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('a')) close();
  });
  document.addEventListener('click', function (e) {
    if (!isOpen()) return;
    if (panel.contains(e.target)) return;
    var b = btn();
    if (b && b.contains(e.target)) return;
    close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !isOpen()) return;
    close();
    var b = btn();
    if (b) b.focus();
  });
  window.addEventListener('hashchange', close);
  window.addEventListener('resize', function () {
    if (window.innerWidth <= 760 && isOpen()) close();
  });
  document.addEventListener('m2k:lang', function () { if (isOpen()) build(); });
  document.addEventListener('m2k:products', function () { if (isOpen()) build(); });
})();
