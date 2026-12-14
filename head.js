/* Песочница дизайна. Свои данные: ключи хранилища с приставкой gl:, основной сайт их не видит и не меняет.
*/
(() => {
  const P = "gl:", S = Storage.prototype, g = S.getItem, s = S.setItem, r = S.removeItem;
  S.getItem = function (k) { return g.call(this, P + k); };
  S.setItem = function (k, v) { return s.call(this, P + k, v); };
  S.removeItem = function (k) { return r.call(this, P + k); };
})();
