/* Incubata · жидкое стекло. Двухцветные иконки и стеклянные линзы на пружине поверх приложения. */
(() => {
  const NS = "http://www.w3.org/2000/svg";

  /* 0. песочница: анимации всегда включены, даже если в системе стоит «уменьшить движение» */
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules; } catch (e) { continue; }
    for (let i = rules.length - 1; i >= 0; i--) if (rules[i].media && /prefers-reduced-motion/.test(rules[i].media.mediaText)) sh.deleteRule(i);
  }

  /* 1. двухцветные иконки: под каждой замкнутой фигурой лёгкая заливка цветом самой иконки */
  const EXTRA = {
    "i-tube": '<path d="M9.8 12h4.4v5.2a2.2 2.2 0 0 1-4.4 0z"/>',
    "i-trash": '<path d="M6.5 7h11l-.9 12.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8z"/>',
    "i-print": '<rect x="3.5" y="8.5" width="17" height="8" rx="1.7"/>',
    "i-swap": "", "i-plus": "", "i-minus": "", "i-x": "",
  };
  document.querySelectorAll('symbol[id^="i-"]').forEach(s => {
    if (s.dataset.duo) return;
    s.dataset.duo = "1";
    const g = document.createElementNS(NS, "g");
    g.setAttribute("fill", "currentColor");
    g.setAttribute("fill-opacity", ".2");
    g.setAttribute("stroke", "none");
    if (s.id in EXTRA) g.innerHTML = EXTRA[s.id];
    else {
      let n = 0;
      [...s.children].forEach(el => {
        if (n >= 2 || el.getAttribute("fill")) return;
        const tag = el.tagName.toLowerCase();
        const closed = /^(circle|rect|ellipse|polygon)$/.test(tag) || (tag === "path" && /z\s*$/i.test(el.getAttribute("d") || ""));
        if (!closed) return;
        const c = el.cloneNode();
        c.removeAttribute("stroke-width");
        g.appendChild(c);
        n++;
      });
    }
    if (g.childNodes.length) s.insertBefore(g, s.firstChild);
  });

  /* 2. стеклянная линза на пружине: едет к выбранному, растягивается в движении, растёт при нажатии */
  const THICK = {"--lg-blur": "0.6px", "--lg-glass": "rgb(96 86 128 / .05)", "--lg-glass-dispersion": 1.2, "--lg-rim-shine": 0.55, "--lg-glass-bend": 1.7,
    boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,.95),inset 0 2px 1px -.5px #fff,inset 0 0 0 5px rgba(255,255,255,.12),inset 0 0 0 6px rgba(255,255,255,.3),inset 0 -2.5px 0 -.5px rgba(178,158,255,.85),inset 0 -12px 18px -12px rgba(170,145,255,.55),0 16px 24px -16px rgba(30,15,80,.45)"};
  let mountGlass = null;
  const pending = [];
  const R = "https://cdn.jsdelivr.net/npm/";
  Promise.all([import(R + "react@19.3.1/+esm"), import(R + "react-dom@19.3.1/client/+esm"), import(R + "glisse@1.0.2/+esm")])
    .then(([{default: React}, {createRoot}, {Glass}]) => {
      mountGlass = el => createRoot(el).render(React.createElement(Glass, {style: {position: "absolute", inset: 0, borderRadius: "inherit", ...THICK}}));
      pending.splice(0).forEach(mountGlass);
    })
    .catch(() => { mountGlass = el => el.classList.add("lg-fallback"); pending.splice(0).forEach(mountGlass); });

  /* Движение линзы считается заранее (пружина) и отдаётся видеокарте одной анимацией (Web Animations, только transform).
     Так она едет ровно 60 кадров в секунду, даже когда Инкубата в этот момент перестраивает раздел. */
  const K = 420, D = 30;
  function springPath(st, tx, tw) {
    const out = [];
    let {x, w, vx, vw} = st;
    const h = 1 / 240;
    for (let f = 0; f < 150; f++) {
      for (let k = 0; k < 4; k++) {
        vx += (K * (tx - x) - D * vx) * h; x += vx * h;
        vw += (K * (tw - w) - D * vw) * h; w += vw * h;
      }
      out.push({x, w, vx, vw});
      if (Math.abs(tx - x) < .2 && Math.abs(vx) < 3 && Math.abs(tw - w) < .2 && Math.abs(vw) < 3) break;
    }
    out.push({x: tx, w: tw, vx: 0, vw: 0});
    return out;
  }
  function lens(box, pick, pad = 3) {
    if (box.querySelector(":scope>.lg-lens")) return;
    box.classList.add("lg-host");
    const L = document.createElement("div");
    L.className = "lg-lens";
    box.appendChild(L);
    if (mountGlass) mountGlass(L); else pending.push(L);
    const s = {x: 0, y: 0, w: 0, base: 0, tx: null, tw: 0, anim: null, path: null, shown: false};
    const tf = p => {
      const str = Math.min(.16, Math.abs(p.vx) / 3200);
      return `translate3d(${p.x + (p.w - s.base) / 2}px,${s.y}px,0) scale(${p.w / s.base * (1 + str)},${1 - str * .5})`;
    };
    const now = () => {                       // где линза сейчас и с какой скоростью
      if (s.anim && s.path) {
        const i = Math.min(s.path.length - 1, Math.max(0, Math.floor((s.anim.currentTime || 0) / (1000 / 60))));
        return s.path[i];
      }
      return {x: s.x, w: s.w, vx: 0, vw: 0};
    };
    const settle = () => {                     // в покое: настоящая ширина, без масштаба
      s.anim = null; s.path = null;
      s.x = s.tx; s.w = s.tw; s.base = s.tw;
      L.style.width = s.tw + "px";
      L.style.transform = `translate3d(${s.x}px,${s.y}px,0)`;
    };
    const go = (a, jump) => {
      if (!a || !a.offsetWidth) { L.style.opacity = "0"; s.shown = false; return; }
      const tx = a.offsetLeft - pad, tw = a.offsetWidth + pad * 2, y = a.offsetTop - pad, h = a.offsetHeight + pad * 2;
      L.style.height = h + "px"; L.style.opacity = "1";
      if (!jump && s.shown && Math.abs(tx - s.tx) < .5 && Math.abs(tw - s.tw) < .5 && y === s.y) return;
      s.y = y;
      if (jump || !s.shown) {
        if (s.anim) s.anim.cancel();
        s.tx = tx; s.tw = tw; s.shown = true;
        settle();
        return;
      }
      const from = now();
      if (s.anim) { s.anim.cancel(); }
      s.x = from.x; s.w = from.w;
      s.tx = tx; s.tw = tw;
      const path = springPath(from, tx, tw);
      s.path = path;
      L.style.transform = tf(from);
      const anim = L.animate(path.map(p => ({transform: tf(p)})), {duration: path.length * 1000 / 60, easing: "linear"});
      s.anim = anim;
      anim.onfinish = () => { if (s.anim === anim) { settle(); anim.cancel(); } };
    };
    const place = jump => go(pick(box), jump);
    /* линза трогается сразу при нажатии, ещё до того, как приложение начнёт перестраивать раздел */
    box.addEventListener("click", e => {
      const b = e.target.closest("button,label");
      if (!b || !box.contains(b) || b.disabled) return;
      go(b.tagName === "LABEL" ? b : b);
    }, true);
    new MutationObserver(ms => { if (ms.some(m => !L.contains(m.target))) place(); })
      .observe(box, {subtree: true, attributes: true, attributeFilter: ["aria-selected", "aria-pressed", "class", "hidden"]});
    box.addEventListener("change", () => place());
    new ResizeObserver(() => place()).observe(box);
    box.addEventListener("pointerdown", () => L.classList.add("press"));
    const up = () => L.classList.remove("press");
    addEventListener("pointerup", up); addEventListener("pointercancel", up);
    place(true);
  }
  /* offsetLeft считается от ближайшего позиционированного предка: им становится сам контейнер (.lg-host) */
  const HOSTS = [
    [".top .seg[role=tablist]", b => b.querySelector("button[aria-selected=true]"), 2],
    [".t-repeats", b => b.querySelector("button[aria-pressed=true]"), 2],
    [".seg:not([role=tablist])", b => { const i = b.querySelector("input:checked"); return i && i.nextElementSibling; }, 2],
  ];
  const scan = () => HOSTS.forEach(([sel, pick, pad]) => document.querySelectorAll(sel).forEach(b => lens(b, pick, pad)));
  scan();
  let st = 0;
  new MutationObserver(() => { clearTimeout(st); st = setTimeout(scan, 150); })
    .observe(document.body, {childList: true, subtree: true});

  /* 3. Новый год в стиле стекла: гирлянда из стеклянных шаров и снег на видеокарте вместо canvas */
  const root = document.documentElement;
  const whenReady = f => document.readyState === "complete" ? setTimeout(f, 0) : addEventListener("load", () => setTimeout(f, 0), {once: true});
  if (root.classList.contains("ny")) whenReady(() => {   // после того, как Инкубата сама включит праздник
    /* старый снег на canvas останавливаем; кнопка «Снег» управляет новым. Выключен он, только если вы сами его выключили */
    try {
      if (typeof NYS === "object") { cancelAnimationFrame(NYS.raf); NYS.raf = 0; nySnowFrame = function () { NYS.raf = 0; }; }
      const btn = document.getElementById("nySnowBtn");
      let off = false; try { off = localStorage.getItem("incubata:glsnow") === "0"; } catch (e) { /* */ }
      if (typeof nySnowSet === "function") nySnowSet(!off);
      if (btn) {
        btn.closest("p").hidden = false;
        btn.addEventListener("click", () => setTimeout(() => { try { localStorage.setItem("incubata:glsnow", root.classList.contains("ny-nosnow") ? "0" : "1"); } catch (e) { /* */ } }));
      }
    } catch (e) { /* */ }
    const KINDS = ["v", "w", "s", "v", "w"];      // лаванда, матовое белое, серебро
    const gar = document.createElement("div");
    gar.className = "gl-garland"; gar.setAttribute("aria-hidden", "true");
    document.body.prepend(gar);
    const drawGarland = () => {
      const W = Math.max(320, root.clientWidth), S = W < 700 ? 74 : 96, n = Math.ceil(W / S) + 1;
      let d = "M0 4", balls = "";
      for (let i = 0; i < n; i++) {
        const x0 = i * S, xm = x0 + S / 2;
        d += ` Q${xm} 18 ${x0 + S} 4`;
        const k = KINDS[i % KINDS.length], big = i % 3 === 1;
        balls += `<i class="gb gb-${k}${big ? " big" : ""}" style="left:${xm}px;animation-delay:${(-i * .7) % 5}s"><b style="animation-delay:${(-i * 1.3) % 4}s"></b></i>`;
      }
      gar.innerHTML = `<svg width="${n * S}" height="30" aria-hidden="true"><path d="${d}" class="gw"/><path d="${d}" class="gw2"/></svg>${balls}`;
    };
    drawGarland();
    let rt = 0;
    addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(drawGarland, 200); });
    const snow = document.createElement("div");
    snow.className = "gl-snow"; snow.setAttribute("aria-hidden", "true");
    let flakes = "";
    const N = innerWidth < 700 ? 16 : 26;
    for (let i = 0; i < N; i++) {
      const r = (a, b) => a + Math.random() * (b - a);
      const big = i % 6 === 0, dur = r(11, 19);
      flakes += `<i style="left:${r(0, 100).toFixed(1)}%;animation-duration:${dur.toFixed(1)}s;animation-delay:${(-r(0, dur)).toFixed(1)}s">`
        + `<b class="${big ? "fl" : ""}" style="--s:${(big ? r(10, 14) : r(3.5, 7.5)).toFixed(1)}px;--o:${r(.45, .9).toFixed(2)};animation-duration:${r(3, 6).toFixed(1)}s;animation-delay:${(-r(0, 6)).toFixed(1)}s"></b></i>`;
    }
    snow.innerHTML = flakes;
    document.body.appendChild(snow);
  });
})();
