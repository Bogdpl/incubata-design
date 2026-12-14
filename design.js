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
  const mark = $('#brand .brand-mark');
  if (mark) {
    const cube = make('ig-cube ig-optic');
    mark.before(cube);
    cube.append(mark);
    mark.querySelectorAll(':scope > rect').forEach((e) => e.remove());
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
          filters
            .get(b)
            .update({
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
    function sync(jump = false) {
      if (drag) return;
      const item = pair
        ? hover || box.querySelector('button:focus-visible')
        : selected() || (prefix ? hover : null);
      if (!jump && item === chosen) return;
      show(item, jump);
    }
    function measure() {
      list = labels();
      geom = list.map(rectOf);
      if (!list.length) {
        show(null);
        return;
      }
      sync(true);
    }
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    const mutations = new MutationObserver(() => sync());
    mutations.observe(box, {
      subtree: true,
      attributes: true,
      attributeFilter: ['aria-selected', 'aria-pressed', 'class', 'checked'],
    });
    const nearest = (x) => {
      let n = 0,
        best = Infinity;
      geom.forEach((g, i) => {
        const d = Math.abs(x - g.x - g.w / 2);
        if (d < best) {
          best = d;
          n = i;
        }
      });
      return list[n];
    };
    function hoverItem(item) {
      if (hover === item) return;
      hover = item;
      if (!drag && (pair || (prefix && !selected()))) sync();
    }
    box.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || !list.length) return;
      const item = e.target.closest('button,label');
      if (!item || item.disabled || item.control?.disabled || !list.includes(item)) return;
      clearTimeout(waiting);
      skip = false;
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
      hover = e.pointerType === 'touch' ? null : item;
      if (e.type === 'pointercancel') {
        hover = null;
        show(selected());
        return;
      }
      if (d.moved) {
        skip = true;
        waiting = setTimeout(() => (skip = false), 320);
        if (!item.disabled && !item.control?.disabled) item.click();
        show(pair ? item : selected() || item);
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
      hoverItem(null);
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
    if (!b || b.disabled || b.closest('.ig-pair')) return;
    last = b;
    const r = b.getBoundingClientRect();
    const x = clamp((e.clientX - r.left) / r.width),
      y = clamp((e.clientY - r.top) / r.height);
    light(b, x * 0.78 + y * 0.22, y, e.buttons ? 0.96 : 0.66, x - 0.5);
    const icon = b.querySelector('svg') ? b : null;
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
    const iridescent = gradient(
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
    const bands = [$('#tmA', art), $('#tmC', art)];
    bands.forEach((g, i) =>
      $$('stop', g).forEach((stop, j) =>
        stop.setAttribute(
          'stop-color',
          (i ? ['#a991fd', '#54419a', '#2e1d56'] : ['#f5edff', '#c6abff', '#9566eb'])[j],
        ),
      ),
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
      inside.setAttribute('stroke', '#a894e3');
      inside.setAttribute('stroke-width', '1.2');
      dish.append(
        ellipse(y, rx - 2, ry - 1.6, { stroke: '#fff', 'stroke-width': '2.6', opacity: 0.87 }),
        ellipse(y + 1, rx - 7, ry - 4, { stroke: 'url(#ig-rim)', 'stroke-width': '2.3' }),
        ellipse(y - 1, rx - 1, ry - 1, { fill: 'url(#ig-ray)' }),
        ellipse(y + ry * 0.03, rx - 1, ry - 1, {
          stroke: '#fff',
          'stroke-width': 2.8,
          'stroke-linecap': 'round',
          'stroke-dasharray': '28 46 12 86 83 92 42 160',
          opacity: 0.89,
        }),
      );
    });
    const letters = $('.acc', hero);
    let titleLens;
    function aim(t) {
      hero.style.setProperty('--ig-text', 108 - 125 * t + '%');
      if (engine && letters.offsetWidth && !motion.matches) {
        const w = letters.offsetWidth,
          h = letters.offsetHeight;
        titleLens ??= engine.createGlass(letters, {
          chroma: 0,
          bezel: 0.9,
          specular: 0,
          curvature: 2.1,
          hidden: true,
        });
        titleLens.update({
          x: (w - h * 0.75) * t,
          y: 0,
          width: h * 0.75,
          height: h,
          radius: h * 0.38,
          refraction: Math.abs(t - 0.5) * 8,
          hidden: Math.abs(t - 0.5) < 0.004,
        });
      }
      sweep.setAttribute('gradientTransform', 'translate(' + (t - 0.5) * 0.81 + ' 0)');
      iridescent.setAttribute('gradientTransform', 'rotate(' + (t - 0.5) * 38 + ' .5 .5)');
    }
    const glint = spring(0.5, aim);
    hero.addEventListener('pointermove', (e) => {
      if (motion.matches) return;
      const r = hero.getBoundingClientRect();
      glint.set(clamp((e.clientX - r.left) / r.width));
    });
    hero.addEventListener('pointerleave', () => glint.set(0.5));
    hero.addEventListener('pointerdown', (e) => {
      if (!motion.matches) glint.set(0.88);
    });
    hero.addEventListener('pointerup', () => glint.set(0.5));
    aim(0.5);
  }
  // Новый набор пиктограмм с едиными штрихами и полупрозрачными заливками.
  const paths = {
    plus: 'M5 12h14M12 5v14',
    minus: 'M5 12h14',
    x: 'M6 6l12 12M6 18 18 6',
    trash:
      'M3.5 6.5h17M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M5.5 7l.85 11.6Q6.5 21 9 21h6q2.5 0 2.65-2.4L18.5 7M10 10.5v6.2m4-6.2v6.2',
    help: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM9.1 9a3 3 0 0 1 5.85.65c0 2.5-2.95 2.32-2.95 4.25M12 17.1v.2',
    dish: 'M2 10.4c0-7.9 20-7.9 20 0s-20 7.9-20 0ZM2 10.4v3.3c0 8.2 20 8.2 20 0v-3.3M8 10h.3m4.7 2h.3m2-3.7h.3',
    layers:
      'M3.1 7.3l8-4.1a2 2 0 0 1 1.8 0l8 4.1a.8.8 0 0 1 0 1.4l-8 4a2 2 0 0 1-1.8 0l-8-4a.8.8 0 0 1 0-1.4ZM2.8 12.3l8.4 4.2q.8.4 1.6 0l8.4-4.2M2.8 16.4l8.4 4.2q.8.4 1.6 0l8.4-4.2',
    tube: 'M8 3h8M9 3v15a3 3 0 1 0 6 0V3M9 12c2-2 4 2 6 0M12.5 7H15',
    micro: 'M9 3l6 3-4 8-6-3zM8 13l-1 2M17 8c5 3 3 11-2 11H8M3 16h9M4 21h16M12 4l1-2',
    swap: 'M3 8h17l-5-5M21 16H4l5 5',
    flow: 'M8 5a2 2 0 0 1 2-2h6l4 4v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2ZM15 3v5h5M4 7v11a3 3 0 0 0 3 3h9M11.5 12h5',
    check: 'M4.5 12.5l5 5 10-11',
    copy: 'M11 8h7q3 0 3 3v7q0 3-3 3h-7q-3 0-3-3v-7q0-3 3-3ZM4 15q-1-1-1-3V6q0-3 3-3h6q2 0 3 1',
    print: 'M6 9V3h12v6M6 17H4q-2 0-2-2v-4q0-2 2-2h16q2 0 2 2v4q0 2-2 2h-2M6 14h12v7H6ZM17 11.6h1',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    down: 'M5.5 9l6.5 6 6.5-6',
    up: 'M5.5 15l6.5-6 6.5 6',
    folder: 'M3 7q0-3 3-3h4l3 3h5q3 0 3 3v7q0 3-3 3H6q-3 0-3-3ZM3 10h18',
    clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6.5V12l3.5 2',
  };
  const fills = {
    dish: 'M2 10.4c0-7.9 20-7.9 20 0s-20 7.9-20 0Z',
    layers: paths.layers.split('Z')[0] + 'Z',
    tube: 'M9 12h6v6a3 3 0 0 1-6 0Z',
    micro: 'M9 3l6 3-4 8-6-3Z',
    flow: paths.flow.split('Z')[0] + 'Z',
    help: paths.help.split('Z')[0] + 'Z',
    trash: 'M6 7h12l-1 13H7Z',
    print: 'M2 9h20v7H2Z',
    folder: paths.folder.split('Z')[0] + 'Z',
    copy: paths.copy.split('Z')[0] + 'Z',
  };
  for (const [name, d] of Object.entries(paths)) {
    const target = $('symbol#i-' + name);
    if (!target) continue;
    const stroke = svgEl('path', {
      d,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    target.replaceChildren(stroke);
    if (fills[name])
      target.prepend(
        svgEl('path', { d: fills[name], fill: 'currentColor', 'fill-opacity': '.14', stroke: 'none' }),
      );
  }
  const sound = $('#soundToggle svg');
  if (sound) {
    $('path', sound).setAttribute('d', 'M3 10q0-2 2-2h2l5-4q1.5-1 1.5 1v14q0 2-1.5 1l-5-4H5q-2 0-2-2Z');
    $('path', sound).setAttribute('fill', 'currentColor');
    $('path', sound).setAttribute('fill-opacity', '.14');
  }
})();
