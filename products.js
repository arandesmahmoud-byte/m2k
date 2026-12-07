/*
  M2K product data.
  المنتجات والأقسام بقوا بيتقروا من تاب Products وتاب "الأقسام" في الشيت (عن طريق السكربت).
  لو الرابط مش شغال لأي سبب، الكارت القديم ده هو اللي بيفضل ظاهر — عشان الصفحة متبوظش أبدًا.
*/
window.M2K_PRODUCTS = {
  jeans: {
    id: 'jeans',
    name: 'بنطالون جينس وايد ليج',
    price: 400,
    oldPrice: 800,
    colours: ['فستقي', 'دنيم أزرق'],
    sizes: ['31', '32', '33', '34', '35', '36'],
    style: 'وايد ليج',
    photos: ['jeans-pistachio-2.jpg', 'jeans-pistachio-1.jpg', 'jeans-blue.jpg'],
    image: 'jeans-pistachio-2.jpg',
    inStock: true,
    note: 'موديل حقيقي'
  }
};

(function () {
  'use strict';
  var endpoint = String(window.M2K_PRODUCTS_ENDPOINT || window.M2K_ORDER_ENDPOINT || '').trim();
  if (!endpoint) return;

  var url = endpoint + (endpoint.indexOf('?') >= 0 ? '&' : '?') + 'action=products';
  var xhr = new XMLHttpRequest();

  function ready() {
    try {
      document.dispatchEvent(new CustomEvent('m2k:products', { detail: { count: (window.M2K_CATALOG || []).length } }));
    } catch (e) {}
  }

  xhr.open('GET', url, true);
  xhr.timeout = 8000;
  xhr.onload = function () {
    if (xhr.status < 200 || xhr.status >= 300) return;
    var data;
    try { data = JSON.parse(xhr.responseText); } catch (e) { return; }
    if (!data || !data.ok || !Array.isArray(data.products)) return;

    var map = {};
    var list = [];
    data.products.forEach(function (p) {
      if (!p || !p.id) return;
      var photos = Array.isArray(p.photos) ? p.photos.filter(Boolean) : [];
      var item = {
        id: p.id,
        name: p.name || p.id,
        category: p.category || '',
        price: typeof p.price === 'number' ? p.price : null,
        oldPrice: typeof p.oldPrice === 'number' ? p.oldPrice : null,
        colours: Array.isArray(p.colours) ? p.colours : [],
        sizes: Array.isArray(p.sizes) ? p.sizes : [],
        photos: photos,
        image: photos[0] || '',
        inStock: p.inStock !== false,
        note: p.note || ''
      };
      map[item.id] = item;
      list.push(item);
    });
    var cats = [];
    if (Array.isArray(data.categories)) {
      data.categories.forEach(function (c) {
        if (!c || !c.id || !c.name) return;
        cats.push({
          id: String(c.id),
          name: String(c.name),
          image: c.image || '',
          sort: typeof c.sort === 'number' ? c.sort : 0,
          visible: c.visible !== false
        });
      });
    }
    if (cats.length) window.M2K_CATEGORIES = cats;
    if (data.shipping && Array.isArray(data.shipping.governorates) && data.shipping.governorates.length) {
      window.M2K_SHIPPING = data.shipping;
    }

    window.M2K_PRODUCTS = map;
    window.M2K_CATALOG = list;
    ready();
  };
  xhr.onerror = function () {};
  xhr.ontimeout = function () {};
  xhr.send();
})();
