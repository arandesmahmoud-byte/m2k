(function () {
  'use strict';

  var PRODUCTS = window.M2K_PRODUCTS || {};
  var STORAGE_KEY = 'm2k_cart_v1';

  /* ---------------- product gallery ---------------- */
  var photo = document.querySelector('.product-photo');
  var colourLabel = document.querySelector('.option-value');
  var thumbs = Array.prototype.slice.call(document.querySelectorAll('.thumb'));
  var swatches = Array.prototype.slice.call(document.querySelectorAll('.swatch'));

  function activate(list, el) {
    list.forEach(function (x) { x.classList.toggle('is-active', x === el); });
  }

  function showPhoto(src, alt) {
    if (!photo || !src) return;
    photo.src = src;
    if (alt) photo.alt = alt;
  }

  thumbs.forEach(function (t) {
    t.addEventListener('click', function () {
      activate(thumbs, t);
      showPhoto(t.dataset.photo, t.dataset.alt);
      var colour = t.dataset.colour;
      var sw = swatches.filter(function (s) { return s.dataset.colour === colour; })[0];
      if (sw) {
        activate(swatches, sw);
        if (colourLabel) colourLabel.textContent = colour;
      }
    });
  });

  swatches.forEach(function (s) {
    s.addEventListener('click', function () {
      activate(swatches, s);
      if (colourLabel) colourLabel.textContent = s.dataset.colour;
      var first = (s.dataset.photos || '').split('|')[0];
      showPhoto(first, s.dataset.alt);
      var th = thumbs.filter(function (t) { return t.dataset.photo === first; })[0];
      if (th) activate(thumbs, th);
    });
  });

  /* ---------------- cart storage ---------------- */
  function readCart() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function writeCart() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cart)); } catch (e) {}
  }

  var cart = readCart();

  /* ---------------- elements ---------------- */
  var drawer = document.getElementById('cart');
  var overlay = document.getElementById('cart-overlay');
  var cartBody = document.getElementById('cart-body');
  var cartFoot = document.getElementById('cart-foot');
  var totalEl = document.getElementById('cart-total');
  var confirmEl = document.getElementById('cart-confirm');
  var countEl = document.getElementById('cart-count');
  var openBtn = document.getElementById('cart-open');
  var closeBtn = document.getElementById('cart-close');
  var toastEl = document.getElementById('toast');
  var toastTimer = null;

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, 2200);
  }

  function money(n) { return n + ' جنيه'; }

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

  function keyOf(item) { return item.id + '|' + item.colour + '|' + item.size; }

  function addItem(id, colour, size) {
    var key = id + '|' + colour + '|' + size;
    var found = cart.filter(function (it) { return keyOf(it) === key; })[0];
    if (found) found.qty += 1;
    else cart.push({ id: id, colour: colour, size: size, qty: 1 });
    writeCart();
    renderCart();
  }

  function setQty(key, delta) {
    cart.forEach(function (it) {
      if (keyOf(it) === key) {
        it.qty += delta;
        if (it.qty < 1) it.qty = 1;
      }
    });
    writeCart();
    renderCart();
  }

  function removeItem(key) {
    cart = cart.filter(function (it) { return keyOf(it) !== key; });
    writeCart();
    renderCart();
  }

  /* ---------------- order message ---------------- */
  function buildMessage() {
    var lines = ['السلام عليكم، عايز أطلب من M2K:'];
    cart.forEach(function (it) {
      var p = PRODUCTS[it.id] || {};
      var parts = [p.name || it.id];
      if (it.colour) parts.push(it.colour);
      if (it.size) parts.push('مقاس ' + it.size);
      parts.push('عدد ' + it.qty);
      if (typeof p.price === 'number') parts.push(money(p.price * it.qty));
      lines.push('• ' + parts.join(' — '));
    });
    var total = cartTotal();
    if (total === null) lines.push('الإجمالي بيتحدد على واتساب.');
    else lines.push('الإجمالي: ' + money(total));
    lines.push('الدفع والتوصيل بيتأكدوا على واتساب.');
    return lines.join('\n');
  }

  /* ---------------- render ---------------- */
  function renderCart() {
    if (!cartBody) return;
    var n = cartCount();

    if (countEl) {
      countEl.textContent = String(n);
      if (n > 0) countEl.removeAttribute('hidden');
      else countEl.setAttribute('hidden', '');
    }

    if (!cart.length) {
      cartBody.innerHTML =
        '<div class="cart-empty">' +
          '<p>السلة فاضية.</p>' +
          '<p class="cart-empty-sub">اختار من الأقسام اللي تحت وابدأ طلبك.</p>' +
          '<button type="button" class="btn btn-red" data-cart-close>اتفرج على الأقسام</button>' +
        '</div>';
      if (cartFoot) cartFoot.hidden = true;
      return;
    }

    var html = '';
    cart.forEach(function (it) {
      var p = PRODUCTS[it.id] || {};
      var key = keyOf(it);
      var meta = [it.colour, it.size ? ('مقاس ' + it.size) : ''].filter(Boolean).join(' · ');
      html += '<div class="cart-item" data-key="' + key + '">' +
        '<div class="ci-main">' +
          '<p class="ci-name">' + (p.name || it.id) + '</p>' +
          '<p class="ci-meta">' + meta + '</p>' +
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
    cartBody.innerHTML = html;

    var total = cartTotal();
    if (totalEl) totalEl.textContent = total === null ? 'بيتحدد على واتساب' : money(total);
    if (confirmEl) confirmEl.href = 'https://wa.me/201202431926?text=' + encodeURIComponent(buildMessage());
    if (cartFoot) cartFoot.hidden = false;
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

  if (cartBody) {
    cartBody.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act], [data-cart-close]');
      if (!btn) return;
      if (btn.hasAttribute('data-cart-close')) {
        closeCart();
        var target = document.getElementById('categories');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      var row = btn.closest('.cart-item');
      if (!row) return;
      var key = row.getAttribute('data-key');
      var act = btn.getAttribute('data-act');
      if (act === 'plus') setQty(key, 1);
      else if (act === 'minus') setQty(key, -1);
      else if (act === 'remove') removeItem(key);
    });
  }

  /* ---------------- add to cart ---------------- */
  Array.prototype.slice.call(document.querySelectorAll('[data-add]')).forEach(function (btn) {
    var id = btn.getAttribute('data-add');
    var product = PRODUCTS[id];
    if (!product) return;

    var card = btn.closest('.product') || document;
    var sizeWrap = card.querySelector('[data-sizes-for="' + id + '"]');
    var optionBox = sizeWrap ? sizeWrap.closest('.option') : null;
    var hint = card.querySelector('[data-hint="' + id + '"]');
    var chosen = { size: null };

    if (sizeWrap && Array.isArray(product.sizes)) {
      product.sizes.forEach(function (size) {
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
          if (optionBox) optionBox.classList.remove('is-invalid');
          if (hint) hint.classList.remove('is-visible');
        });
        sizeWrap.appendChild(b);
      });
    }

    btn.addEventListener('click', function () {
      var needsSize = product.sizes && product.sizes.length;
      if (needsSize && !chosen.size) {
        if (optionBox) optionBox.classList.add('is-invalid');
        if (hint) hint.classList.add('is-visible');
        if (sizeWrap) sizeWrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      var colour = colourLabel ? colourLabel.textContent.trim() : '';
      if (!colour && product.colours && product.colours.length) colour = product.colours[0];
      addItem(id, colour, chosen.size || '');
      toast('اتضاف للسلة');
      openCart();
    });
  });

  renderCart();
})();
