// Homepage collage board (decorative, interactive). Clicking a photo opens the gallery page.
// Photos are listed in assets/photos/photos.json: [{ "src": "...", "thumb": "...", "w": 1600, "h": 1067 }]
// 标注只用编号和从图片本身算出的数值（色票、亮度），不出现日期和地点。
(() => {
  if (!document.getElementById('board')) return;
  const board = document.getElementById('board');
  const seedOut = document.getElementById('board-seed');
  const COLS = 6, ROWS = 6;
  let photos = [];
  let effect = 'stretch'; // or 'pixel'

  // ---------- helpers ----------
  const rng = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  const pad = n => String(n).padStart(2, '0');
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });

  function analyse(img) {
    const c = document.createElement('canvas'); c.width = 48; c.height = 48;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, 48, 48);
    const d = g.getImageData(0, 0, 48, 48).data;
    const buckets = new Map(); let lum = 0, sat = 0, warm = 0;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], gg = d[i + 1], b = d[i + 2];
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
      lum += (0.299 * r + 0.587 * gg + 0.114 * b) / 255;
      sat += mx ? (mx - mn) / mx : 0; warm += (r - b) / 255;
      const k = (r >> 5) << 6 | (gg >> 5) << 3 | (b >> 5);
      const e = buckets.get(k) || { n: 0, r: 0, g: 0, b: 0 };
      e.n++; e.r += r; e.g += gg; e.b += b; buckets.set(k, e);
    }
    const n = d.length / 4;
    const sorted = [...buckets.values()].sort((a, b) => b.n - a.n);
    const palette = [];
    for (const e of sorted) {
      const c = [e.r / e.n, e.g / e.n, e.b / e.n];
      if (palette.every(p => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > 48)) palette.push(c);
      if (palette.length === 5) break;
    }
    return { palette: palette.map(c => hex(...c)), lum: lum / n, sat: sat / n, warm: warm / n };
  }

  // ---------- layout: random guillotine split of a 6×6 grid ----------
  function layout(seed) {
    const r = rng(seed), rects = [];
    (function split(x, y, w, h, depth) {
      const canSplitW = w >= 2, canSplitH = h >= 2;
      const big = w * h > 4 || w > 3 || h > 3;
      if ((!big && r() < 0.55) || (!canSplitW && !canSplitH) || depth > 5) { rects.push({ x, y, w, h }); return; }
      const vertical = canSplitW && (!canSplitH || (w > h ? r() < 0.75 : r() < 0.3));
      if (vertical) { const k = 1 + Math.floor(r() * (w - 1)); split(x, y, k, h, depth + 1); split(x + k, y, w - k, h, depth + 1); }
      else { const k = 1 + Math.floor(r() * (h - 1)); split(x, y, w, k, depth + 1); split(x, y + k, w, h - k, depth + 1); }
    })(0, 0, COLS, ROWS, 0);
    // assign kinds: biggest cells get photos; a few small cells become ink / accent / dots / label
    const order = rects.map((c, i) => i).sort((a, b) => rects[b].w * rects[b].h - rects[a].w * rects[a].h);
    const nPhoto = Math.min(photos.length, Math.max(4, Math.round(rects.length * 0.6)));
    const deco = ['ink', 'accent', 'dots', 'label', 'swatch', 'ink', 'label', 'dots'];
    let di = Math.floor(r() * deco.length);
    order.forEach((idx, rank) => { rects[idx].kind = rank < nPhoto ? 'photo' : deco[di++ % deco.length]; });
    // pick photos for this plate
    const pool = photos.map((p, i) => i);
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    let pi = 0;
    rects.forEach(c => { if (c.kind === 'photo') c.photo = pool[pi++ % pool.length]; });
    return rects;
  }

  // ---------- board rendering ----------
  let current = 0;
  function renderBoard(seed, animate) {
    current = seed;
    seedOut.textContent = '#' + (seed % 10000).toString().padStart(4, '0');
    const before = new Map();
    if (animate) board.querySelectorAll('.tile').forEach(t => before.set(t.dataset.key, t.getBoundingClientRect()));
    board.innerHTML = '';
    const rects = layout(seed);
    let labelN = 0;
    rects.forEach((c, i) => {
      const t = document.createElement('div');
      t.className = 'tile t-' + c.kind;
      t.style.gridArea = `${c.y + 1} / ${c.x + 1} / span ${c.h} / span ${c.w}`;
      t.dataset.key = c.kind === 'photo' ? 'p' + c.photo : 'd' + i;
      if (c.kind === 'photo') buildPhotoTile(t, c.photo);
      else if (c.kind === 'label') {
        const p = photos[(seed + labelN++) % Math.max(1, photos.length)];
        t.innerHTML = `<span class="mono">SAMPLE ${pad((seed + i) % 97)}</span><b class="mono">${p && p.meta ? 'L ' + p.meta.lum.toFixed(2) : '—'}</b>`;
      } else if (c.kind === 'swatch') {
        const p = photos[(seed + i) % Math.max(1, photos.length)];
        const pal = (p && p.meta && p.meta.palette) || ['#1b1b1b', '#3a9ad9', '#edebe6'];
        t.innerHTML = pal.slice(0, 4).map(h => `<i style="background:${h}" title="${h}"></i>`).join('');
      } else if (c.kind === 'ink') {
        t.innerHTML = `<span class="mono">${pad(i)}</span>`;
      }
      board.appendChild(t);
    });
    if (animate) {
      board.querySelectorAll('.tile').forEach((t, k) => {
        const b = before.get(t.dataset.key), a = t.getBoundingClientRect();
        const kf = b
          ? [{ transform: `translate(${b.left - a.left}px,${b.top - a.top}px) scale(${b.width / a.width},${b.height / a.height})` }, { transform: 'none' }]
          : [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }];
        t.style.transformOrigin = '0 0';
        t.animate(kf, { duration: 520, delay: k * 12, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
      });
    }
  }

  function buildPhotoTile(t, idx) {
    const p = photos[idx];
    const cv = document.createElement('canvas');
    const cap = document.createElement('span');
    cap.className = 'tile-cap mono';
    cap.textContent = '';
    t.append(cv, cap);
    t.tabIndex = 0;
    t.setAttribute('role', 'button');
    t.setAttribute('aria-label', 'Open photo ' + (idx + 1));
    const draw = (mx, my) => drawTile(cv, p, mx, my);
    p.ready.then(() => { draw(-1, -1); });
    t.addEventListener('pointermove', e => {
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      cap.textContent = `${(x / r.width).toFixed(2)}, ${(y / r.height).toFixed(2)}`;
      requestAnimationFrame(() => draw(x, y));
    });
    t.addEventListener('pointerleave', () => { cap.textContent = ''; draw(-1, -1); });
    t.addEventListener('click', () => openLightbox(idx));
    t.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(idx); } });
  }

  function drawTile(cv, p, mx, my) {
    if (!p.img) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = Math.max(w / p.img.width, h / p.img.height);
    const iw = p.img.width * s, ih = p.img.height * s, ox = (w - iw) / 2, oy = (h - ih) / 2;
    g.drawImage(p.img, ox, oy, iw, ih);
    if (mx < 0) return;
    if (effect === 'stretch') {
      // 像素拉丝：取光标所在那一列，向右拉满一条横带（参考 T1 猫）
      const band = Math.max(18, h * 0.28);
      const y0 = Math.max(0, Math.min(h - band, my - band / 2));
      const sx = (mx - ox) / s, sy = (y0 - oy) / s;
      g.drawImage(p.img, sx, sy, 1 / s, band / s, mx, y0, w - mx, band);
      g.strokeStyle = 'rgba(237,235,230,.9)'; g.lineWidth = 1;
      g.strokeRect(mx + .5, y0 + .5, w - mx - 1, band - 1);
    } else {
      // 像素块：光标周围的方块马赛克
      const R = Math.max(40, Math.min(w, h) * 0.32), cell = Math.max(6, R / 6);
      g.save(); g.beginPath(); g.rect(mx - R, my - R, R * 2, R * 2); g.clip();
      for (let y = my - R; y < my + R; y += cell) for (let x = mx - R; x < mx + R; x += cell) {
        const c = p.sample((x - ox) / iw, (y - oy) / ih);
        g.fillStyle = c; g.fillRect(x, y, cell + .5, cell + .5);
      }
      g.restore();
      g.strokeStyle = '#edebe6'; g.strokeRect(mx - R + .5, my - R + .5, R * 2 - 1, R * 2 - 1);
    }
  }

  // 首页上的拼贴只是点缀：点一下照片进入 Gallery 页
  function openLightbox() { location.href = 'gallery.html'; }

  // ---------- controls ----------
  document.getElementById('shuffle').addEventListener('click', () => renderBoard((Math.random() * 1e9) >>> 0, true));
  const modeBtn = document.getElementById('mode');
  modeBtn.addEventListener('click', () => {
    effect = effect === 'stretch' ? 'pixel' : 'stretch';
    modeBtn.textContent = effect === 'stretch' ? '▤ stretch' : '▦ pixel';
    modeBtn.setAttribute('aria-pressed', effect === 'pixel');
  });
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => renderBoard(current, false), 200); });

  // ---------- boot ----------
  Promise.resolve(window.PHOTOS || fetch('assets/photos/photos.json').then(r => r.json())).then(list => {
    photos = list.map(p => {
      const o = { ...p };
      o.ready = loadImg(p.thumb).then(img => {
        o.img = img;
        let d;
        try {
          o.meta = analyse(img);
          const c = document.createElement('canvas'); c.width = 64; c.height = 64;
          const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 64, 64);
          d = g.getImageData(0, 0, 64, 64).data;
        } catch (e) { // file:// pages cannot read pixels; fall back to neutral values
          o.meta = { palette: ['#1b1b1b', '#3a9ad9', '#e3e0d9'], lum: 0.5, sat: 0.3, warm: 0 };
          d = new Uint8ClampedArray(64 * 64 * 4).fill(128);
        }
        o.sample = (u, v) => { const x = Math.max(0, Math.min(63, u * 64 | 0)), y = Math.max(0, Math.min(63, v * 64 | 0)), i = (y * 64 + x) * 4; return `rgb(${d[i]},${d[i + 1]},${d[i + 2]})`; };
      });
      return o;
    });
    renderBoard(Math.floor(Date.now() / 86400000), false);
    Promise.all(photos.map(p => p.ready.catch(() => {}))).then(() => renderBoard(current, false));
  }).catch(err => { board.innerHTML = '<p class="mono board-err">photos.json not found</p>'; console.error(err); });
})();
