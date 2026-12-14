/* Сборка дизайн-копии из исходника Инкубаты: правки вносятся прямо в файл, без загрузчика и наложения.
   Одна и та же функция работает в node (проверка) и в браузере (выкладка на GitHub). */
function glBuild(h, P) {
  const BASE = "../mbch-calculator/";
  const must = (c, m) => { if (!c) throw new Error("сборка: не найдено " + m); };
  const meta = '<meta charset="utf-8">';
  must(h.includes(meta), "meta charset");
  h = h.replace(meta, () => meta + "\n<script>" + P.head + "</script>");
  const k = h.indexOf("// Плавность: размытие фона");
  must(k > 0, "облегчённый режим");
  const s = h.lastIndexOf("<script>", k), e = h.indexOf("</script>", k) + 9;
  h = h.slice(0, s) + "<!-- облегчённый режим убран: в дизайне стекло включено всегда -->" + h.slice(e);
  const re = /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)\s*\{/g;
  let out = "", i = 0, m, n = 0;
  while ((m = re.exec(h))) {
    let j = m.index + m[0].length, d = 1;
    while (d && j < h.length) { if (h[j] === "{") d++; else if (h[j] === "}") d--; j++; }
    out += h.slice(i, m.index); i = j; re.lastIndex = j; n++;
  }
  h = out + h.slice(i);
  h = h.replace(/(src|href)="((?:incubata-[^"]+)|favicon\.ico|apple-touch-icon\.png|icon-192\.png|manifest\.webmanifest)"/g, (x, a, u) => a + '="' + BASE + u + '"')
    .split('fetch("grow.json?v="').join('fetch("' + BASE + 'grow.json?v="')
    .split("'farewell.html").join("'" + BASE + "farewell.html").split('"farewell.html').join('"' + BASE + 'farewell.html');
  // Сохраняем широкую область «Потока», отключаем растягивание и волну всей страницы.
  h = h.replace('stWide(t==="stamp",s!=="stamp")', 'stWide(t==="stamp",false)');
  h = h.replace('REDUCED.matches ? 0 : 1100', '0');
  // Краткие подписи полей в тестовом интерфейсе.
  h = h.replace('for="first">Первая проба</label>', 'for="first">Наименование пробы</label>');
  h = h.replace(' placeholder="FP-1856 или вставьте список"', '');
  h = h.replace('<span class="n">#</span><span>Проба</span>', '<span class="n" aria-hidden="true"></span><span>Наименование</span>');
  h = h.replace('placeholder="Код пробы" aria-label="Код пробы ', 'placeholder="Наименование" aria-label="Наименование пробы ');
  // Снег перемещается с помощью CSS. Сохраняем сезонный выключатель.
  h = h.replace('function nySnowGo(){!NYS.raf&&NYS.on&&!document.hidden&&(NYS.t=0,NYS.raf=requestAnimationFrame(nySnowFrame))}', 'function nySnowGo(){/* CSS snow */}');
  const b = h.lastIndexOf("</body>");
  must(b > 0, "</body>");
  must(!P.js.includes("</script") && !P.css.includes("</style"), "чистый код дизайна");
  h = h.slice(0, b) + '<style id="gl-design">' + P.css + '</style><link rel="stylesheet" href="./controls.css?v=1">\n<script src="./liquid-glass.js?v=1"></script>\n<script type="module">' + P.js + "</script>\n" + h.slice(b);
  return {html: h, reduced: n};
}
if (typeof module !== "undefined") module.exports = glBuild;
