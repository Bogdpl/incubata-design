/* Песочница дизайна. Свои данные: ключи хранилища с приставкой gl:, основной сайт их не видит и не меняет.
   Анимации всегда включены, даже если в системе стоит «уменьшить движение». */
(() => {
  const P = "gl:", S = Storage.prototype, g = S.getItem, s = S.setItem, r = S.removeItem;
  S.getItem = function (k) { return g.call(this, P + k); };
  S.setItem = function (k, v) { return s.call(this, P + k, v); };
  S.removeItem = function (k) { return r.call(this, P + k); };
  const mm = window.matchMedia.bind(window);
  window.matchMedia = q => /prefers-reduced-motion/.test(q) ? mm("not all") : mm(q);
})();
