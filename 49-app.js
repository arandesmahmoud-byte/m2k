(function () {
  var product = document.querySelector('.product');
  if (!product) return;

  var main = product.querySelector('.product-photo');
  var valueLabel = product.querySelector('.option-value');
  var thumbs = Array.prototype.slice.call(product.querySelectorAll('.thumb'));
  var swatches = Array.prototype.slice.call(product.querySelectorAll('.swatch'));

  function show(src, alt) {
    main.src = src;
    if (alt) main.alt = alt;
    thumbs.forEach(function (thumb) {
      thumb.classList.toggle('is-active', thumb.getAttribute('data-photo') === src);
    });
  }

  thumbs.forEach(function (thumb) {
    thumb.addEventListener('click', function () {
      show(thumb.getAttribute('data-photo'), thumb.getAttribute('data-alt'));
    });
  });

  swatches.forEach(function (swatch) {
    swatch.addEventListener('click', function () {
      swatches.forEach(function (other) { other.classList.toggle('is-active', other === swatch); });
      if (valueLabel) valueLabel.textContent = swatch.getAttribute('data-colour');
      var photos = (swatch.getAttribute('data-photos') || '').split('|').filter(Boolean);
      if (photos.length) show(photos[0]);
    });
  });
})();
