(function () {
  var photo = document.querySelector('.product-photo');
  var label = document.querySelector('.option-value');
  if (!photo) return;

  var thumbs = Array.prototype.slice.call(document.querySelectorAll('.thumb'));
  var swatches = Array.prototype.slice.call(document.querySelectorAll('.swatch'));

  function activate(list, el) {
    list.forEach(function (x) { x.classList.toggle('is-active', x === el); });
  }

  function show(src, alt) {
    if (!src) return;
    photo.src = src;
    if (alt) photo.alt = alt;
  }

  thumbs.forEach(function (t) {
    t.addEventListener('click', function () {
      activate(thumbs, t);
      show(t.dataset.photo, t.dataset.alt);
      var colour = t.dataset.colour;
      var sw = swatches.filter(function (s) { return s.dataset.colour === colour; })[0];
      if (sw) {
        activate(swatches, sw);
        if (label) label.textContent = colour;
      }
    });
  });

  swatches.forEach(function (s) {
    s.addEventListener('click', function () {
      activate(swatches, s);
      if (label) label.textContent = s.dataset.colour;
      var first = (s.dataset.photos || '').split('|')[0];
      show(first, s.dataset.alt);
      var th = thumbs.filter(function (t) { return t.dataset.photo === first; })[0];
      if (th) activate(thumbs, th);
    });
  });
})();
