/* Оформление Incubata. Приложение само выбирает активный пункт.
   Линза читает его состояние и при перетаскивании передаёт один обычный клик. */
(() => {
  const $ = (s, p = document) => p.querySelector(s);
  const $$ = (s, p = document) => [...p.querySelectorAll(s)];
  const look = new URLSearchParams(location.search).get('look');
  if (/^[1-5]$/.test(look)) document.documentElement.dataset.look = look;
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
    helpers.setAttribute('aria-label', 'Борис, справка и звук');
    cat.before(helpers);
    helpers.append(cat, help);
    const soundButton = $('#soundToggle');
    if (soundButton) helpers.append(soundButton);
  }
  // Исходные контуры фирменной чашки остаются и на заставке, и в шапке.
  const mark = $('#brand .brand-mark');
  if (mark) {
    const cube = make('ig-cube ig-optic');
    mark.before(cube);
    cube.append(mark);
    $$(':scope > rect', mark).forEach((n) => n.remove());
    for (const id of ['br', 'in']) {
      const tint = (key, colors) =>
        $$('#' + id + key + ' stop').forEach((stop, i) => stop.setAttribute('stop-color', colors[i]));
      tint('A', ['#ede6ff', '#c4b1fb', '#a590ef']);
      tint('C', ['#7663b3', '#4a397c', '#362761']);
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
    const warped = new Set();
    const beam = make('ig-beam'),
      edge = make('ig-edge'),
      halo = make('ig-halo');
    edge.append(halo);
    lens.append(beam, edge);
    let span = 0,
      slowFrames = 0,
      lean = false;
    function rest() {
      for (const b of warped) b.style.removeProperty('transform');
      warped.clear();
    }
    const selected = () =>
      list.find((b) => b.matches('.on,[aria-pressed=true],[aria-selected=true]') || b.control?.checked);

    function paint(x, v) {
      if (!shown || !geom.length) return;
      const frame = geom[list.indexOf(chosen)] || geom[0];
      const { y, w, h } = frame;
      const time = performance.now();
      if (drag && lastTime && time > lastTime) v = ((x - prevX) * 1000) / Math.max(9, time - lastTime);
      // На медленных устройствах приоритет у движения, затем у вторичных бликов.
      if (!lean && !motion.matches && Math.abs(v) > 4 && lastTime) {
        const dt = time - lastTime;
        if (dt > 90) slowFrames = 0;
        else if (dt > 21) slowFrames++;
        else if (dt > 4) slowFrames = Math.max(0, slowFrames - 1);
        if (slowFrames >= 5) {
          lean = true;
          lens.dataset.lite = 'true';
          rest();
        }
      }
      prevX = x;
      lastTime = time;
      const dir = motion.matches ? 0 : clamp(v / 850, -1, 1);
      const speed = Math.abs(dir);
      const t = clamp((x + w / 2) / Math.max(1, span));
      const fx = !motion.matches && (drag || Math.abs(v) > 4);
      const stretch = 1 + speed * 0.09 + (drag ? 0.047 : 0);
      if (lean) {
        lens.style.transform = 'translate(' + x + 'px,' + y + 'px)';
        return;
      }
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
      // Два слоя движутся вместе с линзой. Их градиенты отрисовываются один раз.
      const level = fx ? 0.45 + 0.5 * speed : 0.1;
      beam.style.transform =
        'translate3d(' + ((t - 0.5) * 68 + dir * 11) + '%,0,0) skewX(' + (-25 + dir * 18) + 'deg)';
      beam.style.opacity = level;
      halo.style.transform = 'translate3d(' + ((t - 0.5) * 43 + dir * 6) + '%,0,0)';
      // Лёгкое смещение подписей при прохождении кромки, без SVG-фильтра на каждом кадре.
      if (fx && !pair) {
        list.forEach((b, i) => {
          const g = geom[i];
          const d = (x + w * 0.5 - g.x - g.w * 0.5) / g.w;
          const amount = Math.max(0, 1 - Math.abs(d)) * speed;
          if (amount < 0.01) {
            if (warped.delete(b)) b.style.removeProperty('transform');
          } else {
            warped.add(b);
            b.style.transform =
              'translate3d(' + d * amount * 5 + 'px,0,0) scale(' + (1 + 0.048 * amount) + ')';
          }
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
    const follow = menus || prefix || pair || box.matches('.wseg,.t-repeats');
    let pointerX = null,
      originX = 0;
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
      span = box.clientWidth;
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
      if (jump) originX = box.getBoundingClientRect().left;
      const x = clientX - originX;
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
        originX = box.getBoundingClientRect().left;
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
      if (!shown) show(item);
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
      beam.style.opacity = '.9';
    });
    box.addEventListener('pointermove', (e) => {
      if (!list.length) return;
      if (!drag) {
        if (e.pointerType === 'touch') return;
        if (follow) {
          if (pointerX === null) originX = box.getBoundingClientRect().left;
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
      rest();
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

  // Декоративный блик ограничен буквами. Контур, масштаб и положение текста неизменны.
  const letters = $('#panel-mbch .title .acc');
  if (letters) {
    const shift = spring(0.26, (t, velocity) => {
      const x = clamp(t);
      letters.style.setProperty('--beam-x', x * 100 + '%');
      light(letters, x, 0.32, 0.5, clamp(velocity * 0.4, -1, 1));
    });
    const reset = () => shift.set(0.26, { immediate: motion.matches });
    letters.addEventListener('pointermove', (e) => {
      if (motion.matches) return;
      const r = letters.getBoundingClientRect();
      shift.set(clamp((e.clientX - r.left) / r.width));
    });
    letters.addEventListener('pointerleave', reset);
    letters.addEventListener('pointercancel', reset);
  }

  // У прозрачного стекла самые тёмные участки находятся вдоль кромки.
  const art = $('#panel-mbch .th-art');
  if (art) {
    const defs = $('defs', art);
    defs.replaceChildren();
    function tone(id, colors, diagonal = false) {
      const gradient = svgEl('linearGradient', { id, x1: 0, y1: 0, x2: 1, y2: diagonal ? 1 : 0 });
      colors.forEach((color, i) =>
        gradient.append(svgEl('stop', { offset: i / (colors.length - 1), 'stop-color': color })),
      );
      defs.append(gradient);
      return 'url(#' + id + ')';
    }
    const edge = tone('ig-side', [
      '#8c93ae',
      '#faffff',
      '#c6cbde',
      '#aeb6d1',
      '#f7faff',
      '#dddfee',
      '#bcc1dc',
      '#fafaff',
      '#9ca3be',
    ]);
    const rim = tone('ig-rim', ['#fdfdff', '#e1e4f2', '#fff', '#c8cee3', '#e5e9f4', '#fff'], true);
    const colors = ['#f8faff', '#e9eaf6', '#d7dbec', '#8c8baa'];
    // Небольшие плоские пятна разных размеров напоминают точки на логотипе.
    const dots = [
      [
        [-0.53, -0.23, 4],
        [-0.34, -0.4, 2],
        [0.02, 0.16, 6],
        [0.51, -0.14, 3],
        [0.39, 0.14, 2],
      ],
      [
        [-0.64, 0.08, 4],
        [-0.34, -0.32, 7],
        [-0.21, -0.1, 2.4],
        [-0.1, 0.4, 3.8],
        [0.22, -0.43, 3],
        [0.4, 0.07, 6],
        [0.59, 0.23, 2.7],
      ],
      [
        [-0.5, 0.03, 5],
        [-0.17, 0.36, 2.3],
        [0.25, -0.2, 6],
        [0.48, 0.13, 3],
        [0.08, -0.42, 2],
      ],
    ];
    $$(':scope > g', art).forEach((dish, i) => {
      const [bottom, wall, top, inside] = dish.children;
      const attr = (name) => Number(inside.getAttribute(name));
      const [x, y, w, h] = ['cx', 'cy', 'rx', 'ry'].map(attr);
      dish.setAttribute('opacity', '1');
      bottom.setAttribute('fill', edge);
      wall.setAttribute('fill', edge);
      top.setAttribute('fill', rim);
      top.setAttribute('stroke', '#acb3cf');
      bottom.setAttribute('stroke', '#aeb4ca');
      bottom.setAttribute('stroke-width', '.9');
      top.setAttribute('stroke-width', '1.1');
      inside.setAttribute('fill', tone('ig-fill-' + i, colors.slice(0, 3), true));
      inside.setAttribute('stroke', edge);
      inside.setAttribute('stroke-width', '1.65');
      while (inside.nextSibling) inside.nextSibling.remove();
      for (const [u, v, r] of dots[i]) {
        dish.append(
          svgEl('ellipse', {
            cx: x + u * w,
            cy: y + v * h,
            rx: r,
            ry: r * 0.57,
            fill: colors[3],
            opacity: r > 4 ? 0.66 : 0.49,
          }),
        );
      }
      const glint = inside.cloneNode(false);
      glint.setAttribute('fill', 'none');
      glint.setAttribute('stroke', '#fff');
      glint.setAttribute('rx', w + 3);
      glint.setAttribute('ry', h + 2);
      glint.setAttribute('stroke-width', '2.1');
      dish.append(glint);
      const ray = svgEl('linearGradient', { id: 'ig-reflection-' + i, x1: 0, y1: 0, x2: 1, y2: 0.32 });
      for (const [offset, alpha] of [
        [0, 0],
        [0.23, 0],
        [0.45, 0.68],
        [0.63, 0],
        [1, 0],
      ])
        ray.append(svgEl('stop', { offset, 'stop-color': 'white', 'stop-opacity': alpha }));
      defs.append(ray);
      const veil = inside.cloneNode(false);
      veil.setAttribute('fill', 'url(#' + ray.id + ')');
      veil.removeAttribute('stroke');
      dish.append(veil);
      const gleam = spring(0.5, (t) =>
        ray.setAttribute('gradientTransform', 'translate(' + (t - 0.5) * 0.8 + ' 0)'),
      );
      dish.addEventListener('pointermove', (e) => {
        if (motion.matches) return;
        const rect = top.getBoundingClientRect();
        gleam.set(clamp((e.clientX - rect.left) / rect.width));
      });
      dish.addEventListener('pointerleave', () => gleam.set(0.5));
    });
  }

  // Сезонная графика следует штатному выключателю и режиму уменьшенного движения.
  if (document.documentElement.classList.contains('ny')) {
    const canvas = $('#nySnow');
    if (canvas) {
      const snow = make('ig-flakes');
      snow.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 15; i++) {
        const point = make('ig-drop');
        point.style.cssText =
          'left:' +
          ((i * 37.31) % 100) +
          '%;--size:' +
          (3 + (i % 4)) +
          'px;animation-duration:' +
          (13 + (i % 8)) +
          's;animation-delay:-' +
          ((i * 6.831) % 19) +
          's';
        snow.append(point);
      }
      canvas.after(snow);
    }
    const gifts = $('.ny-gifts svg');
    if (gifts) {
      const palette = ['#d7cffa', '#dce9fd', '#ece7fc'];
      const bands = ['#9279e1', '#859dd7', '#ab99e7'];
      gifts.innerHTML =
        '<defs><linearGradient id="ig-wrap" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".9"/><stop offset=".45" stop-color="#fff" stop-opacity=".2"/><stop offset=".8" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity=".74"/></linearGradient></defs>';
      [
        [59, 29, 53],
        [178, 23, 56],
        [115, 34, 58],
      ].forEach(([x, y, w], i) => {
        const h = 67 - y,
          c = w / 2;
        gifts.insertAdjacentHTML(
          'beforeend',
          `<g transform="translate(${x} ${y})">
          <rect x="2" width="${w - 4}" height="${h}" rx="7" fill="${palette[i]}"/>
          <rect x="2" width="${w - 4}" height="${h}" rx="7" fill="url(#ig-wrap)" stroke="white"/>
          <rect width="${w}" height="10" rx="4" fill="${palette[i]}" stroke="#fff"/>
          <path d="M${c} 0v${h}" stroke="${bands[i]}" stroke-width="5"/>
          <path d="M${c} 0c-22-1-11-18 0 0 22-1 11-18 0 0" fill="none" stroke="${bands[i]}" stroke-width="2.5" stroke-linecap="round"/>
        </g>`,
        );
      });
    }
  }
  // Отдельный символ вкладки позволяет использовать в сводке пиктограмму пробирки.
  const tabTube = $('.top .seg use[href="#i-tube"]');
  if (tabTube) {
    const tabGlyph = svgEl('symbol', { id: 'i-dilution', viewBox: '0 0 24 24' });
    $('#i-tube').after(tabGlyph);
    tabTube.setAttribute('href', '#i-dilution');
  }
  const note = $('#tCmt summary use');
  if (note) {
    $('#i-paste').after(svgEl('symbol', { id: 'i-note', viewBox: '0 0 24 24' }));
    note.setAttribute('href', '#i-note');
  }
  // Пиктограммы в одной сетке 24 × 24, без второй заливки.
  const paths = {
    note: 'M8 3.75h8q5 0 5 5v4.75q0 5-5 5h-5.8l-4.9 3v-4Q3 16.4 3 13.5V8.75q0-5 5-5ZM7.75 9h8.5m-8.5 4H13',
    flask:
      'M8.8 3h6.4m-5.6.1v6.2L4.1 18a2 2 0 0 0 1.7 3h12.4a2 2 0 0 0 1.7-3l-5.5-8.7V3.1M7.2 13.2c3.4-1.6 6.1 1.9 9.6.4',
    tube: 'M11.5 3 21 9.3M13 4.1 4.1 15.4a3.6 3.6 0 0 0 5.8 4.3L19.3 8M9 9.1l6.3 3.7',
    jar: 'M6 4.5q0-1.5 1.5-1.5h9Q18 3 18 4.5V7H6ZM7 7c0 3-2 2-2 5v6q0 3 3 3h8q3 0 3-3v-6c0-3-2-2-2-5M9 14h6',
    jarred:
      'M5 5q0-1.5 1.5-1.5h11Q19 3.5 19 5v2H5ZM6.5 7v2Q5 10 5 12v5.5Q5 21 8.5 21h7q3.5 0 3.5-3.5V12q0-2-1.5-3V7M5 13h14',
    bottle: 'M9 3h6v4H9ZM9 7v2c0 1-3.5 1-3.5 5v4q0 3 3 3h7q3 0 3-3v-4c0-4-3.5-4-3.5-5V7M9 15h6',
    bottle100: 'M9 3h6v4H9ZM9 7v2c0 1-3.5 1-3.5 5v4q0 3 3 3h7q3 0 3-3v-4c0-4-3.5-4-3.5-5V7M6 14h4m-4 3.5h2.5',
    grinder: 'M3 9h18c0 6-4 9-6 9.5V21H9v-2.5C7 18 3 15 3 9Zm9 0 4-5.5q1.5-1.8 3-.3Q20.5 5 18 6.6L15 9',
    scissors:
      'M8.5 6.7a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm0 10.6a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8 8.5 21 19M8 15.5 21 5',
    spoon:
      'M12.5 8.5c.3-2.2 3.4-5.6 6-5.6 2 0 3 1.6 2.5 3.7-.7 3-4.3 5.7-6.7 4.9l-8.1 9.1a1.8 1.8 0 0 1-2.6-2.5l9.1-8.2Z',
    rack: 'M2.5 8.5h19M3 20h18M4 9v11M20 9v11M8 4v11m8-11v11M6.5 4h3m5 0h3',
    filter:
      'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM8 9h.2M12 9h.2M16 9h.2M8 15h.2M12 15h.2M16 15h.2M10 12h.2M14 12h.2',
    frit: 'M4 6q0-2 2-2h12q2 0 2 2v3l-6 6v5l-4 1v-6L4 9ZM4 9h16',
    funnel: 'M4 4h16q2 0 .7 1.8L14 14v5l-4 2v-7L3.3 5.8Q2 4 4 4Z',
    manifold: 'M3 14h18M5 14V8m7 6V8m7 6V8M3 5h4v3H3Zm7 0h4v3h-4Zm7 0h4v3h-4ZM8 14l-2 6m10-6 2 6',
    hose: 'M4 5h11a5 5 0 0 1 0 10H9a3 3 0 1 1 0-6h5a1 1 0 1 1 0 2h-4M7 19h8a9 9 0 0 0 6-2.5M4 3v4M7 17v4',
    tweezers: 'M3 16 17.3 3.8q1.6-1.4 3 0t0 3L8 21m2-8L4 18',
    drop: 'M12 2.8C10.8 4.5 5.3 10.5 5.3 14.4a6.7 6.7 0 0 0 13.4 0C18.7 10.5 13.2 4.5 12 2.8ZM8.7 14.5q.1 2.5 2.6 3.2',
    spray: 'M6 4h9v3l-4 2v3H7V8H5V5q0-1 1-1ZM7 12l-2 6q-1 3 2 3h5q3 0 2-3l-3-6M18 5.5h3m-3 3 2 1',
    pipette: 'M11 7.5 16.5 13m-4-4L18 3.5a2 2 0 0 1 2.8 2.8l-6 5.2M12 9l-7.4 7.5L4 20l3.6-.6L15 12m-11 8-1 1',
    bag: 'M4.5 4h15l-.8 5 .8 10q0 2-2 2h-11q-2 0-2-2l.8-10ZM5 8h14m-9 5h4',
    cal: 'M8 3v4m8-4v4M6.5 5h11Q21 5 21 8.5v9q0 3.5-3.5 3.5h-11Q3 21 3 17.5v-9Q3 5 6.5 5ZM3 10h18m-13 5h2',
    alert: 'M10 4.6q2-3.5 4 0l7.5 13Q23 21 19 21H5q-4 0-2.5-3.4ZM12 9v5m0 3v.1',
    paste: 'M8 5H6Q4 5 4 7v11q0 3 3 3h10q3 0 3-3V7q0-2-2-2h-2M10 3h4q2 0 2 2v2H8V5q0-2 2-2ZM8 12h8m-8 4h5',
    plus: 'M5 12h14M12 5v14',
    minus: 'M5 12h14',
    x: 'M6 6l12 12M6 18 18 6',
    trash:
      'M4 6.5h16M9 6V4.5q0-1.5 1.5-1.5h3Q15 3 15 4.5V6M6 7l.86 11q.14 2.5 2.64 2.5h5q2.5 0 2.64-2.5L18 7m-7.8 3.5v6.2m3.6-6.2v6.2',
    help: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.4 9.2A2.65 2.65 0 0 1 14.6 10c0 1.9-2.6 2.12-2.6 3.77M12 16.8v.12',
    dish: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM6.1 11A6 6 0 0 1 11 6.1M15.5 10a1.2 1.2 0 1 1-2.4 0 1.2 1.2 0 1 1 2.4 0ZM11 15a1 1 0 1 1-2 0 1 1 0 1 1 2 0Zm4.8.8h.1',
    layers:
      'M5.5 3.5h2.8a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2Zm10.2 0h2.8a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2h-2.8a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2ZM5.5 13.7h2.8a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2H5.5a2 2 0 0 1-2-2v-2.8a2 2 0 0 1 2-2Zm10.2 0h2.8a2 2 0 0 1 2 2v2.8a2 2 0 0 1-2 2h-2.8a2 2 0 0 1-2-2v-2.8a2 2 0 0 1 2-2Z',
    dilution: 'M12 2.5S5 10.1 5 14a7 7 0 1 0 14 0c0-3.9-7-11.5-7-11.5ZM8.5 14.3a3.7 3.7 0 0 0 3.3 3.4',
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
