/* Оформление Incubata. Приложение само выбирает активный пункт.
   Линза читает его состояние и при перетаскивании передаёт один обычный клик. */
(() => {
  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const engine = window.LiquidGlass;
  const spring = (x, paint) =>
    engine
      ? engine.createSpring(x, paint, { stiffness: 465, damping: 32 })
      : {
          set(v) {
            this.value = v;
            paint(v, 0);
          },
          value: x,
          stop() {},
        };
  const make = (cls) => {
    const e = document.createElement('span');
    e.className = cls;
    return e;
  };
  const svgEl = (tag, attrs) => {
    const n = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  const helpers = make('ig-pair');
  const cat = $('#catBtn'),
    help = $('#helpBtn');
  if (cat && help) {
    helpers.setAttribute('role', 'group');
    helpers.setAttribute('aria-label', 'Борис и справка');
    cat.before(helpers);
    helpers.append(cat, help);
  }
  // Сохраняем фирменное начертание. Внутри прозрачной плитки — буква i.
  const mark = $('#brand .brand-mark');
  if (mark) {
    const cube = make('ig-cube ig-optic');
    mark.before(cube);
    cube.append(mark);
    const defs = $('defs', mark);
    defs.insertAdjacentHTML(
      'beforeend',
      `
      <linearGradient id="ig-stem" x1="0" x2=".95" y1=".1" y2=".88">
        <stop stop-color="#bfadff"/><stop offset=".46" stop-color="#8054f5"/>
        <stop offset=".78" stop-color="#5833cf"/><stop offset="1" stop-color="#9289ff"/>
      </linearGradient>
      <radialGradient id="ig-dot" cx=".28" cy=".2" r=".92">
        <stop stop-color="#e0e9ff"/><stop offset=".47" stop-color="#9a87fa"/>
        <stop offset=".82" stop-color="#6540dc"/><stop offset="1" stop-color="#b39bff"/>
      </radialGradient>`,
    );
    const monogram = `<g class="ig-sign">
      <path d="M37 57c5-9 17-15 25-13 9 2 11 9 8 18l-7 19c-1 4 2 5 5 4l12-6c3-1 6 2 4 5-6 10-17 16-28 15-12-1-18-9-14-20l7-19c1-3-1-4-4-2l-4 3c-3 2-6-1-4-4Z" fill="url(#ig-stem)"/>
      <path d="M44 86c-1-6 8-24 8-27" fill="none" stroke="#fff" stroke-opacity=".53" stroke-linecap="round" stroke-width="2.1"/>
      <circle cx="69" cy="27.8" r="13.4" fill="url(#ig-dot)"/>
      <path d="M59 27a10 10 0 0 1 9-9" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
    </g>`;
    mark.replaceChildren(defs);
    mark.insertAdjacentHTML('beforeend', monogram);
    const intro = $('.intro-mark');
    if (intro) {
      intro.replaceChildren();
      intro.insertAdjacentHTML(
        'beforeend',
        '<rect x="1" y="1" width="118" height="118" rx="29" fill="#faf9ff" stroke="#fff" stroke-width="2"/>' +
          monogram,
      );
    }
  }
  // Направление движения управляет и цветом на кромке, и углом блика.
  function light(node, t, y, level, dir = 0) {
    const style = node.style;
    style.setProperty('--ig-x', t * 100 + '%');
    style.setProperty('--ig-y', y * 100 + '%');
    style.setProperty('--ig-angle', 87 + t * 209 + y * 39 + dir * 36 + 'deg');
    style.setProperty('--ig-beam', 134 - 169 * t + '%');
    style.setProperty('--ig-tilt', 124 + dir * 25 + 'deg');
    style.setProperty('--ig-lit', level);
  }
  const rectOf = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
  const controllers = new Map();
  function rail(box) {
    const pair = box === helpers,
      prefix = box.matches('.chips');
    const menus = box.matches('[role=tablist]');
    const labels = () =>
      [...box.children].filter((b) => b.matches('label,button') && !b.hidden && b.offsetWidth);
    if (!box.querySelector(':scope > button,:scope > label')) return;
    const lens = make('ig-lens ig-optic');
    lens.setAttribute('aria-hidden', 'true');
    box.classList.add('ig-rail');
    box.append(lens);
    let list = [],
      geom = [],
      drag = null,
      chosen = null,
      hover = null,
      shown = false,
      prevX = 0,
      lastTime = 0;
    let skip = false,
      waiting = 0,
      oldWidth = 0,
      preview = null;
    const filters = new Map();
    function rest() {
      filters.forEach((f) => f.update({ hidden: true }));
    }
    const selected = () =>
      list.find((b) => b.matches('.on,[aria-pressed=true],[aria-selected=true]') || b.control?.checked);

    function paint(x, v) {
      if (!shown || !geom.length) return;
      const frame = geom[list.indexOf(chosen)] || geom[0];
      const { y, w, h } = frame;
      const time = performance.now();
      if (drag && lastTime && time > lastTime) v = ((x - prevX) * 1000) / Math.max(9, time - lastTime);
      prevX = x;
      lastTime = time;
      const dir = motion.matches ? 0 : clamp(v / 850, -1, 1);
      const speed = Math.abs(dir);
      const t = clamp((x + w / 2) / Math.max(1, box.clientWidth));
      const fx = !motion.matches && (drag || Math.abs(v) > 4);
      const stretch = 1 + speed * 0.09 + (drag ? 0.047 : 0);
      lens.style.transform =
        'translate3d(' +
        x +
        'px,' +
        y +
        'px,0) scale(' +
        (stretch * w) / oldWidth +
        ',' +
        (1 - speed * 0.038 + (drag ? 0.1 : 0)) +
        ')';
      light(lens, 0.06 + 0.88 * t, 0.35 + 0.27 * t, fx ? 0.68 + 0.32 * speed : 0.1, dir);
      // Не фильтруем неподвижные надписи. В движении карта искажает
      // только пиксели под линзой, со смещением в сторону её движения.
      // Фильтруем только подписи, под которыми проходит край.
      // Тени и масштаб линзы не меняют систему координат фильтра.
      if (fx && engine) {
        const amp = Math.min(11, Math.min(w, h) * 0.21);
        list.forEach((b, i) => {
          const g = geom[i];
          const coverage = clamp((Math.min(g.x + g.w, x + w) - Math.max(g.x, x)) / g.w);
          if (coverage < 0.08) {
            filters.get(b)?.update({ hidden: true });
            return;
          }
          if (!filters.has(b))
            filters.set(
              b,
              engine.createGlass(b, {
                chroma: 0,
                specular: 0,
                bezel: 0.82,
                curvature: 2.35,
                mapScale: 1.35,
                sync: true,
                hidden: true,
              }),
            );
          filters.get(b).update({
            hidden: false,
            x: clamp(x - g.x, -g.w * 0.32, g.w * 0.32) + dir * 1.8,
            y: 0,
            width: g.w,
            height: g.h,
            radius: g.h / 2,
            refraction: amp * (0.48 + speed * 0.54) * Math.sqrt(coverage),
          });
        });
      } else rest();
    }
    const position = spring(0, paint);
    function show(item, jump = false) {
      const f = geom[list.indexOf(item)];
      if (!f) {
        position.stop();
        rest();
        lens.style.opacity = '0';
        shown = false;
        chosen = null;
        return;
      }
      const immediate = jump || !shown || motion.matches;
      chosen = item;
      shown = true;
      lens.style.opacity = '1';
      lens.style.width = f.w + 'px';
      lens.style.height = f.h + 'px';
      oldWidth = f.w;
      position.set(f.x, { immediate });
    }
    // Координаты курсора живут отдельно от выбранного приложением значения.
    const follow = menus || prefix;
    let pointerX = null;
    const lensTarget = () => {
      if (pair) return hover || box.querySelector('button:focus-visible');
      if (follow && hover) return hover;
      return selected();
    };
    function sync(jump = false) {
      if (drag) return;
      if (follow && pointerX !== null && hover && !motion.matches) {
        followAt(pointerX, jump);
        return;
      }
      const item = lensTarget();
      if (!jump && item === chosen && (!item || position.target === geom[list.indexOf(item)]?.x)) return;
      show(item, jump);
    }
    function measure() {
      list = labels();
      geom = list.map(rectOf);
      if (!list.includes(hover)) {
        hover = null;
        pointerX = null;
      }
      if (!list.length) {
        show(null);
        return;
      }
      sync(true);
    }
    const nearest = (x) => {
      let n = 0,
        best = Infinity;
      geom.forEach((g, i) => {
        const distance = Math.abs(x - g.x - g.w / 2);
        if (distance < best) {
          best = distance;
          n = i;
        }
      });
      return list[n];
    };
    function followAt(clientX, jump = false) {
      if (!list.length) return;
      const x = clientX - box.getBoundingClientRect().left;
      const item = nearest(x);
      hover = item;
      if (motion.matches) {
        show(item, true);
        return;
      }
      const f = geom[list.indexOf(item)];
      const target = clamp(x - f.w / 2, geom[0].x, geom.at(-1).x);
      const immediate = jump || !shown;
      if (item !== chosen || !shown) {
        chosen = item;
        shown = true;
        lens.style.opacity = '1';
        lens.style.width = f.w + 'px';
        lens.style.height = f.h + 'px';
        oldWidth = f.w;
      }
      position.set(target, { immediate });
    }
    function returnLens() {
      hover = null;
      pointerX = null;
      if (!drag) sync();
    }
    function hoverItem(item) {
      if (hover === item) return;
      hover = item;
      if (!drag && pair) sync();
    }
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    const mutations = new MutationObserver(() => sync());
    mutations.observe(box, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'aria-pressed', 'class', 'checked'],
    });
    if (follow) {
      box.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch' || drag) return;
        pointerX = e.clientX;
        followAt(pointerX);
      });
      box.addEventListener('keydown', returnLens);
      window.addEventListener('blur', returnLens);
    }
    box.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || !list.length) return;
      const item = e.target.closest('button,label');
      if (!item || item.disabled || item.control?.disabled || !list.includes(item)) return;
      clearTimeout(waiting);
      skip = false;
      pointerX = null;
      hover = item;
      if (!shown || pair) show(item);
      if (e.pointerType === 'mouse') item.setPointerCapture(e.pointerId);
      lastTime = 0;
      drag = {
        id: e.pointerId,
        x: e.clientX,
        offset: box.getBoundingClientRect().left,
        first: item,
        moved: false,
      };
      box.classList.add('ig-held');
      light(lens, 0.5, 0.5, 0.91);
    });
    box.addEventListener('pointermove', (e) => {
      if (!list.length) return;
      if (!drag) {
        if (e.pointerType === 'touch') return;
        if (follow) {
          pointerX = e.clientX;
          followAt(pointerX);
          return;
        }
        const item = e.target.closest('button,label');
        if (item) hoverItem(item);
        if (item && item === chosen && !motion.matches) {
          const r = item.getBoundingClientRect();
          light(lens, clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height), 0.7);
        }
        return;
      }
      if (e.pointerId !== drag.id) return;
      if (!drag.moved && Math.abs(e.clientX - drag.x) < 5) return;
      if (!drag.moved) {
        box.setPointerCapture(e.pointerId);
        drag.moved = true;
      }
      const x = e.clientX - drag.offset;
      const item = nearest(x);
      if (item !== preview) {
        preview?.classList.remove('ig-preview');
        preview = item;
        preview.classList.add('ig-preview');
      }
      const f = geom[list.indexOf(item)];
      chosen = item;
      position.set(clamp(x - f.w / 2, geom[0].x, geom.at(-1).x), { immediate: true });
    });
    function release(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const d = drag;
      drag = null;
      box.classList.remove('ig-held');
      preview?.classList.remove('ig-preview');
      preview = null;
      const item = d.moved ? nearest(e.clientX - d.offset) : d.first;
      const bounds = box.getBoundingClientRect();
      const within =
        e.clientX >= bounds.left &&
        e.clientX <= bounds.right &&
        e.clientY >= bounds.top &&
        e.clientY <= bounds.bottom;
      hover = e.pointerType === 'touch' || !within ? null : item;
      if (e.type === 'pointercancel') {
        hover = null;
        show(selected());
        return;
      }
      if (d.moved) {
        skip = true;
        waiting = setTimeout(() => (skip = false), 320);
        if (!item.disabled && !item.control?.disabled) item.click();
        show(pair ? hover : selected() || hover);
      } else if (!pair)
        requestAnimationFrame(() => {
          if (!drag) show(selected() || (prefix ? hover : null));
        });
      if (pair && e.pointerType === 'touch')
        waiting = setTimeout(() => {
          if (!drag) show(null);
          skip = false;
        }, 370);
    }
    box.addEventListener('pointerup', release);
    box.addEventListener('pointercancel', release);
    box.addEventListener('lostpointercapture', (e) => {
      if (drag && e.target === box) release({ pointerId: e.pointerId, type: 'pointercancel' });
    });
    box.addEventListener('pointerleave', () => {
      if (drag) return;
      returnLens();
      if (chosen) light(lens, 0.3, 0.2, 0.08);
    });
    box.addEventListener(
      'click',
      (e) => {
        if (skip && e.detail) {
          e.preventDefault();
          e.stopImmediatePropagation();
          skip = false;
          return;
        }
        const item = e.target.closest('button,label');
        if (!item || !list.includes(item)) return;
        if (pair) {
          show(item);
          return;
        }
        if (menus || prefix || item.matches('label')) show(item);
        requestAnimationFrame(() => sync());
      },
      true,
    );
    box.addEventListener('change', () => sync());
    box.addEventListener('focusin', () => sync());
    box.addEventListener('focusout', () => requestAnimationFrame(() => sync()));
    controllers.set(box, () => {
      if (follow) window.removeEventListener('blur', returnLens);
      watch.disconnect();
      mutations.disconnect();
      position.stop();
      filters.forEach((f) => f.destroy());
      clearTimeout(waiting);
    });
    measure();
  }
  const hosts = '.top .seg,.ig-pair,.entry .chips,.t-repeats,.wseg,.seg:not([role=tablist])';
  function scan() {
    controllers.forEach((dispose, box) => {
      if (!box.isConnected || !box.querySelector(':scope > .ig-lens')) {
        dispose();
        controllers.delete(box);
      }
    });
    $$(hosts).forEach((box) => {
      if (!controllers.has(box)) rail(box);
    });
  }
  scan();
  const updates = new MutationObserver((ms) => {
    if (
      ms.some((m) =>
        [...m.addedNodes, ...m.removedNodes].some(
          (n) => n.nodeType === 1 && (n.matches(hosts) || n.querySelector(hosts)),
        ),
      )
    )
      scan();
  });
  updates.observe(document.body, { childList: true, subtree: true });

  // Скользящий блик на обычных кнопках. Для SVG используем небольшую
  // локальную линзу только во время взаимодействия.
  const hot = '.icon-btn,.btn,.st-tab,.enter-btn,.ig-cube,.sh-ghost,.t-rq,.dd-chip';
  let last, iconGlass, lastIcon;
  function clear() {
    if (last) last.style.removeProperty('--ig-lit');
    iconGlass?.destroy();
    iconGlass = null;
    lastIcon = null;
    last = null;
  }
  function shine(e) {
    if (motion.matches) return;
    const b = e.target.closest(hot);
    if (last !== b) clear();
    if (!b || b.disabled || b.closest('.ig-pair,.t-sheet,[data-sheet]')) return;
    last = b;
    const r = b.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width),
      y = clamp((e.clientY - r.top) / r.height);
    light(b, x * 0.78 + y * 0.22, y, e.buttons ? 0.65 : 0.39, x - 0.5);
    const icon = b.matches('.ig-cube') ? b : null;
    if (!engine || !icon || icon.clientWidth < 10) return;
    if (lastIcon !== icon) {
      iconGlass?.destroy();
      lastIcon = icon;
      iconGlass = engine.createGlass(icon, {
        chroma: 0,
        specular: 0,
        bezel: 0.88,
        curvature: 2,
        radius: icon.clientHeight * 0.48,
      });
    }
    const w = icon.offsetWidth,
      h = icon.offsetHeight,
      size = Math.min(w, h);
    iconGlass.update({
      x: (w - size) * x,
      y: 0,
      width: size,
      height: h,
      refraction: Math.min(4, h * 0.09) * (0.2 + Math.abs(x - 0.5) + Math.abs(y - 0.5)),
    });
  }
  document.addEventListener('pointermove', shine, { passive: true });
  document.addEventListener('pointerdown', shine, { passive: true });
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch') clear();
  });
  document.addEventListener('pointercancel', clear);
  document.addEventListener('pointerleave', clear);
  window.addEventListener('blur', clear);

  // Сохраняем исходную иллюстрацию. Новые слои повторяют контуры её эллипсов.
  const hero = $('#panel-mbch .th'),
    art = $('.th-art', hero);
  if (art) {
    const defs = $('defs', art);
    function gradient(id, colors, extra = {}) {
      const gr = svgEl('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: 0, ...extra });
      for (const [offset, color, alpha = 1] of colors)
        gr.append(svgEl('stop', { offset, 'stop-color': color, 'stop-opacity': alpha }));
      defs.append(gr);
      return gr;
    }
    gradient(
      'ig-rim',
      [
        [0, '#9385ea'],
        [0.11, '#ccf9ff'],
        [0.22, '#fff'],
        [0.48, '#ede7ff'],
        [0.71, '#ffaacf'],
        [0.76, '#fff8e0'],
        [0.88, '#a8caff'],
        [1, '#a797f2'],
      ],
      { y2: 0.3 },
    );
    gradient('ig-wall', [
      [0, '#a899e7'],
      [0.024, '#fff'],
      [0.072, '#d8d1ff'],
      [0.16, '#9886e1'],
      [0.19, '#c7e9ff'],
      [0.27, '#fff'],
      [0.43, '#c6b7ff'],
      [0.64, '#ac89fa'],
      [0.8, '#d2c6ff'],
      [0.87, '#fff'],
      [0.95, '#d1c5ff'],
      [1, '#9284e3'],
    ]);
    gradient(
      'ig-top',
      [
        [0, '#e1ddff'],
        [0.25, '#ffffff'],
        [0.58, '#edeaff'],
        [0.91, '#b3a5f2'],
        [1, '#fff'],
      ],
      { y2: 1 },
    );
    const sweep = gradient(
      'ig-ray',
      [
        [0, '#fff', 0],
        [0.25, '#fff', 0],
        [0.37, '#fffffe', 0.49],
        [0.405, '#fff', 0.02],
        [0.49, '#fff', 0.18],
        [0.56, '#fff', 0],
        [1, '#fff', 0],
      ],
      { x1: 0, y1: 0, x2: 1, y2: 0.32 },
    );

    $$(':scope > g', art).forEach((dish, i) => {
      const [bottom, wall, top, inside] = dish.children;
      const x = +top.getAttribute('cx'),
        y = +top.getAttribute('cy'),
        rx = +top.getAttribute('rx'),
        ry = +top.getAttribute('ry');
      const floor = +bottom.getAttribute('cy');
      const ellipse = (cy, r, s, attrs) =>
        svgEl('ellipse', { cx: x, cy, rx: r, ry: s, fill: 'none', ...attrs });
      dish.setAttribute('opacity', '1');
      for (const side of [bottom, wall]) side.setAttribute('fill', 'url(#ig-wall)');
      bottom.setAttribute('stroke', '#ffffff');
      bottom.before(
        ellipse(floor + 6, rx * 0.97, ry, { fill: '#5940ba', opacity: '.19', style: 'filter:blur(7px)' }),
      );
      top.before(
        svgEl('path', {
          d: 'M' + (x - rx) + ' ' + (floor - 3) + ' a' + rx + ' ' + ry + ' 0 0 0 ' + 2 * rx + ' 0',
          stroke: '#ffffff',
          'stroke-width': 2,
          opacity: 0.8,
          fill: 'none',
        }),
      );
      top.setAttribute('fill', 'url(#ig-top)');
      top.setAttribute('stroke', 'url(#ig-rim)');
      top.setAttribute('stroke-width', '2.3');
      // Светлый внутренний слой и мягкие волны вместо контрастных точек.
      // Все размеры берём из исходного контура для согласования перспективы.
      const surface = svgEl('g', {
        transform: 'translate(' + x + ' ' + y + ') scale(' + rx / 100 + ' ' + ry / 100 + ')',
      });
      const clipId = 'ig-pool-' + i;
      const clip = svgEl('clipPath', { id: clipId });
      clip.append(svgEl('ellipse', { cx: 0, cy: 3, rx: 90, ry: 84 }));
      defs.append(clip);
      const pool = svgEl('g', { 'clip-path': 'url(#' + clipId + ')' });
      const hue = ['#b8e3ff', '#c6bdff', '#f2caff'][i];
      const poolPaint = gradient(
        'ig-water-' + i,
        [
          [0, '#e1dcff'],
          [0.38, '#f5f2ff'],
          [0.69, hue],
          [1, '#b4a1f7'],
        ],
        { x1: 0.25, y1: 0, x2: 0.68, y2: 1 },
      );
      const wave = gradient(
        'ig-tide-' + i,
        [
          [0, '#ac91ff', 0.65],
          [0.42, '#e0e9ff', 0.49],
          [0.68, '#b3a5ff', 0.68],
          [1, '#f8efff', 0.94],
        ],
        { x1: 0.18, y1: 0, x2: 0.86, y2: 0.66 },
      );
      pool.append(
        svgEl('rect', { x: -100, y: -100, width: 200, height: 200, fill: 'url(#' + poolPaint.id + ')' }),
      );
      const curves = [
        'M-105 27 Q-48 59 3 6 T105 -21',
        'M-105 -23 C-36 -76 -2 79 105 -24',
        'M-105 1 C-35 74 9 -67 105 13',
      ];
      pool.append(
        svgEl('path', {
          d: curves[i] + ' V110 H-105Z',
          fill: 'url(#' + wave.id + ')',
          stroke: '#fff',
          'stroke-width': 1.4,
          'stroke-opacity': 0.78,
        }),
      );
      pool.append(
        svgEl('path', {
          d: 'M-98 45 Q-38 80 22 35 T100 31 V100H-98Z',
          fill: '#bca5fa',
          'fill-opacity': 0.38,
          stroke: '#fff',
          'stroke-opacity': 0.53,
          'stroke-width': 1.7,
        }),
      );
      const drops = [
        [
          [28, 8, 11],
          [45, -21, 4],
          [-39, 18, 6],
        ],
        [
          [-30, -2, 14],
          [-9, -28, 5],
          [42, 18, 8],
          [30, 35, 3.8],
        ],
        [
          [-31, 15, 7],
          [20, -10, 13],
          [39, 17, 5],
        ],
      ][i];
      if (!$('#ig-pearl', defs)) {
        const pearl = svgEl('radialGradient', { id: 'ig-pearl', cx: '.35', cy: '.27', r: '.8' });
        for (const [offset, color] of [
          [0, '#ffffff'],
          [0.35, '#f2edff'],
          [0.74, '#b296f2'],
          [0.92, '#8e7ae6'],
          [1, '#e3faff'],
        ])
          pearl.append(svgEl('stop', { offset, 'stop-color': color }));
        defs.append(pearl);
      }
      for (const [cx, cy, r] of drops) {
        pool.append(
          svgEl('ellipse', {
            cx,
            cy: cy + 4,
            rx: r * 1.1,
            ry: r * 1.34,
            fill: '#7162cb',
            'fill-opacity': 0.19,
            style: 'filter:blur(2px)',
          }),
          svgEl('ellipse', {
            cx,
            cy,
            rx: r,
            ry: r * 1.39,
            fill: 'url(#ig-pearl)',
            stroke: '#fff',
            'stroke-opacity': 0.94,
            'stroke-width': 0.85,
          }),
          svgEl('ellipse', {
            cx: cx - 0.26 * r,
            cy: cy - 0.72 * r,
            rx: r * 0.29,
            ry: r * 0.22,
            fill: '#fff',
          }),
        );
      }
      surface.append(
        pool,
        svgEl('ellipse', {
          cx: 0,
          cy: 3,
          rx: 90,
          ry: 84,
          stroke: '#fff',
          'stroke-width': 2,
          fill: 'none',
          opacity: 0.8,
        }),
      );
      inside.replaceWith(surface);
      while (surface.nextSibling) surface.nextSibling.remove();
      const ray = sweep.cloneNode(true);
      ray.id = 'ig-reflection-' + i;
      defs.append(ray);
      // Отражение привязано к этой чашке, а не к области всего заголовка.
      const gleam = spring(0.5, (t) =>
        ray.setAttribute('gradientTransform', 'translate(' + (t - 0.5) * 0.8 + ' 0)'),
      );
      dish.addEventListener('pointermove', (e) => {
        if (motion.matches) return;
        const rect = top.getBoundingClientRect();
        gleam.set(clamp((e.clientX - rect.left) / rect.width));
      });
      dish.addEventListener('pointerleave', () => gleam.set(0.5));
      dish.append(
        ellipse(y, rx - 2, ry - 1.6, { stroke: '#fff', 'stroke-width': '2.6', opacity: 0.87 }),
        ellipse(y + 1, rx - 7, ry - 4, { stroke: 'url(#ig-rim)', 'stroke-width': '2.3' }),
        ellipse(y - 1, rx - 1, ry - 1, { fill: 'url(#' + ray.id + ')' }),
        ellipse(y + ry * 0.03, rx - 1, ry - 1, {
          stroke: '#fff',
          'stroke-width': 2.8,
          'stroke-linecap': 'round',
          'stroke-dasharray': '28 46 12 86 83 92 42 160',
          opacity: 0.89,
        }),
      );
    });
  }
  // Пиктограммы в одной сетке 24 × 24, без второй заливки.
  const paths = {
    plus: 'M5 12h14M12 5v14',
    minus: 'M5 12h14',
    x: 'M6 6l12 12M6 18 18 6',
    trash:
      'M4 6.5h16M9 6V4.5q0-1.5 1.5-1.5h3Q15 3 15 4.5V6M6 7l.86 11q.14 2.5 2.64 2.5h5q2.5 0 2.64-2.5L18 7m-7.8 3.5v6.2m3.6-6.2v6.2',
    help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.4 9.2A2.65 2.65 0 0 1 14.6 10c0 1.9-2.6 2.12-2.6 3.77M12 16.8v.12',
    dish: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM6.1 11A6 6 0 0 1 11 6.1M15.5 10a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0ZM11 15a1 1 0 1 1-2 0 1 1 0 1 1 2 0Zm4.8.8h.1',
    layers:
      'M5.5 3.5h2.8a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Zm10.2 0h2.8a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2h-2.8a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2ZM5.5 13.7h2.8a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2v-2.8a2 2 0 0 1 2-2Zm10.2 0h2.8a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2h-2.8a2 2 0 0 1-2-2v-2.8a2 2 0 0 1 2-2Z',
    tube: 'M12 2.5S5 10.1 5 14a7 7 0 1 0 14 0c0-3.9-7-11.5-7-11.5ZM8.5 14.3a3.7 3.7 0 0 0 3.3 3.4',
    micro: 'M3.5 17.5 10 11l4 4 6.5-8M14 7h6.5v6.5',
    swap: 'M4 8h16l-4.5-4.5M20 16H4l4.5 4.5',
    flow: 'M8 5.5Q8 3 10.5 3H17q3 0 3 3v9q0 2.5-2.5 2.5h-7Q8 17.5 8 15ZM4 7.5V17q0 4 4 4h7M11.5 8h5m-5 4H15',
    check: 'M4.5 12.5l5 5 10-11',
    copy: 'M11 8h7q3 0 3 3v7q0 3-3 3h-7q-3 0-3-3v-7q0-3 3-3ZM4 15q-1-1-1-3V6q0-3 3-3h6q2 0 3 1',
    print: 'M6 9V3h12v6M6 17H4q-2 0-2-2v-4q0-2 2-2h16q2 0 2 2v4q0 2-2 2h-2M6 14h12v7H6ZM17 11.6h1',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    down: 'M5.5 9l6.5 6 6.5-6',
    up: 'M5.5 15l6.5-6 6.5 6',
    folder: 'M3 7q0-3 3-3h4l3 3h5q3 0 3 3v7q0 3-3 3H6q-3 0-3-3ZM3 10h18',
    clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6.5V12l3.5 2',
  };
  for (const [name, d] of Object.entries(paths)) {
    const target = $('symbol#i-' + name);
    if (target)
      target.replaceChildren(
        svgEl('path', {
          d,
          fill: 'none',
          stroke: 'currentColor',
          'stroke-width': 1.55,
          'stroke-linecap': 'round',
          'stroke-linejoin': 'round',
        }),
      );
  }
  const sound = $('#soundToggle svg');
  if (sound) {
    sound.setAttribute('stroke-width', '1.55');
    $('path', sound).setAttribute('d', 'M3 10q0-2 2-2h2l5-4q1.5-1 1.5 1v14q0 2-1.5 1l-5-4H5q-2 0-2-2Z');
  }
})();
