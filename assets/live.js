// Live collage works for gallery.html.
// Each work is a small simulation from a field the author cares about (renormalization,
// evolutionary games, fractals, collective motion, neural dynamics), using the author's
// photographs as material. Pure canvas, no libraries.
(() => {
  const root = document.getElementById('live');
  if (!root) return;
  const PH = window.PHOTOS || [];
  const INK = '#1b1b1b', PAPER = '#edebe6', PAPER2 = '#e3e0d9', ACCENT = '#3a9ad9';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- shared helpers ----------
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const photo = n => PH[n - 1] ? PH[n - 1].src : '';
  // sample an image into a gx×gy grid of [r,g,b]; cover-fit
  function sampleGrid(img, gx, gy) {
    const c = document.createElement('canvas'); c.width = gx; c.height = gy;
    const g = c.getContext('2d', { willReadFrequently: true });
    const s = Math.max(gx / img.width, gy / img.height);
    g.drawImage(img, (gx - img.width * s) / 2, (gy - img.height * s) / 2, img.width * s, img.height * s);
    try { return g.getImageData(0, 0, gx, gy).data; }
    catch (e) { // pixels unreadable (e.g. opened from file:// without flags): synthetic gradient
      const d = new Uint8ClampedArray(gx * gy * 4);
      for (let y = 0; y < gy; y++) for (let x = 0; x < gx; x++) { const i = (y * gx + x) * 4; d[i] = 60 + 140 * x / gx; d[i + 1] = 110 + 80 * y / gy; d[i + 2] = 200; d[i + 3] = 255; }
      return d;
    }
  }
  const lumOf = (d, i) => (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
  const rgb = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
  const greyOf = (d, i, k = 1) => { const l = lumOf(d, i) * 255; const v = PAPER_RGB.map((p, j) => p + (l * 0.85 - p) * k); return rgb(v[0], v[1], v[2]); };
  const PAPER_RGB = [237, 235, 230];

  function setupCanvas(cv) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = cv.clientWidth, h = cv.clientHeight;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, w, h };
  }

  // Build the plate DOM: canvas on one side, caption + controls on the other.
  function plate({ id, title, field, text, flip }) {
    const s = document.createElement('article');
    s.className = 'plate' + (flip ? ' flip' : '');
    s.id = id;
    s.innerHTML = `
      <figure class="plate-fig frame">
        <span class="corner tl"></span><span class="corner tr"></span><span class="corner bl"></span><span class="corner br"></span>
        <canvas></canvas>
        <figcaption class="mono plate-read"></figcaption>
      </figure>
      <div class="plate-side">
        <p class="mono label">${field}</p>
        <h3>${title}</h3>
        <p class="plate-text">${text}</p>
        <div class="plate-ctrl mono"></div>
      </div>`;
    root.appendChild(s);
    return { el: s, cv: s.querySelector('canvas'), read: s.querySelector('.plate-read'), ctrl: s.querySelector('.plate-ctrl') };
  }
  function button(ctrl, label, fn) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn mono'; b.textContent = label; b.onclick = fn; ctrl.appendChild(b); return b; }
  function slider(ctrl, label, min, max, step, val, fn) {
    const l = document.createElement('label'); l.className = 'slider';
    l.innerHTML = `<span>${label}</span><input type="range" min="${min}" max="${max}" step="${step}" value="${val}"><output>${val}</output>`;
    const inp = l.querySelector('input'), out = l.querySelector('output');
    inp.oninput = () => { out.textContent = (+inp.value).toFixed(step < 1 ? 2 : 0); fn(+inp.value); };
    ctrl.appendChild(l); return inp;
  }
  // run a loop only while visible
  function loop(el, step) {
    let on = false, raf = 0;
    const tick = () => { if (!on) return; step(); raf = requestAnimationFrame(tick); };
    new IntersectionObserver(es => es.forEach(e => {
      on = e.isIntersecting && !reduce;
      cancelAnimationFrame(raf); if (on) raf = requestAnimationFrame(tick); else step();
    }), { threshold: 0.05 }).observe(el);
  }

  // =====================================================================
  // I. BLOCK SPIN — renormalization group (Kadanoff block-spin on a photo)
  // =====================================================================
  async function blockSpin() {
    const P = plate({ id: 'block-spin', field: 'live / 01', title: 'Coarse',
      text: 'Scroll to step back from the picture. With every step, four squares become one, until only the large shapes remain. Flip it to two tones and the same rule votes.' });
    const img = await loadImg(photo(11));
    const N = 128, d = sampleGrid(img, N, N * 1.25 | 0), NY = N * 1.25 | 0;
    let k = 3, spin = false, hover = null;
    let { g, w, h } = setupCanvas(P.cv);
    function block(x0, y0, b) {
      let r = 0, gg = 0, bb = 0, n = 0, up = 0;
      for (let y = y0; y < Math.min(NY, y0 + b); y++) for (let x = x0; x < Math.min(N, x0 + b); x++) {
        const i = (y * N + x) * 4; r += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++; if (lumOf(d, i) > 0.5) up++;
      }
      return { c: [r / n, gg / n, bb / n], up: up * 2 >= n };
    }
    function draw() {
      const b = 1 << k, cw = w / N, ch = h / NY;
      g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
      for (let y = 0; y < NY; y += b) for (let x = 0; x < N; x += b) {
        const B = block(x, y, b);
        g.fillStyle = spin ? (B.up ? PAPER : INK) : rgb(...B.c);
        g.fillRect(x * cw, y * ch, b * cw + .6, b * ch + .6);
      }
      if (b >= 4) { // block grid
        g.strokeStyle = spin ? 'rgba(58,154,217,.5)' : 'rgba(237,235,230,.35)'; g.lineWidth = 1; g.beginPath();
        for (let x = 0; x <= N; x += b) { g.moveTo(x * cw + .5, 0); g.lineTo(x * cw + .5, h); }
        for (let y = 0; y <= NY; y += b) { g.moveTo(0, y * ch + .5); g.lineTo(w, y * ch + .5); }
        g.stroke();
      }
      if (hover && k > 0) { // inspect one block and its four children
        const bx = Math.floor(hover[0] / cw / b) * b, by = Math.floor(hover[1] / ch / b) * b, hb = b / 2;
        g.strokeStyle = ACCENT; g.lineWidth = 2; g.strokeRect(bx * cw, by * ch, b * cw, b * ch);
        g.lineWidth = 1; g.beginPath();
        g.moveTo((bx + hb) * cw, by * ch); g.lineTo((bx + hb) * cw, (by + b) * ch);
        g.moveTo(bx * cw, (by + hb) * ch); g.lineTo((bx + b) * cw, (by + hb) * ch); g.stroke();
      }
      P.read.innerHTML = `<span>b = 2<sup>${k}</sup> = ${b}</span><span>sites ${Math.ceil(N / b) * Math.ceil(NY / b)}</span><span>ξ → ξ / ${b}</span>`;
    }
    const sl = slider(P.ctrl, 'step back', 0, 6, 1, 3, v => { k = v; draw(); });
    const sb = button(P.ctrl, '◐ two tones', () => { spin = !spin; sb.textContent = spin ? '◑ color' : '◐ two tones'; draw(); });
    P.cv.addEventListener('wheel', e => { e.preventDefault(); k = Math.max(0, Math.min(6, k + (e.deltaY > 0 ? 1 : -1))); sl.value = k; sl.nextElementSibling.textContent = k; draw(); }, { passive: false });
    P.cv.addEventListener('pointermove', e => { const r = P.cv.getBoundingClientRect(); hover = [e.clientX - r.left, e.clientY - r.top]; draw(); });
    P.cv.addEventListener('pointerleave', () => { hover = null; draw(); });
    addEventListener('resize', () => { ({ g, w, h } = setupCanvas(P.cv)); draw(); });
    draw();
  }

  // =====================================================================
  // II. COOPERATORS — spatial prisoner's dilemma (Nowak & May 1992)
  // =====================================================================
  async function cooperators() {
    const P = plate({ id: 'cooperators', field: 'live / 02', title: 'Neighbors', flip: true,
      text: 'Each tile keeps its color only while it pays to. Nudge the slider, plant a gray tile, and watch patterns bloom, hold, and give way.' });
    const img = await loadImg(photo(21));
    const GX = 61, GY = 76, d = sampleGrid(img, GX, GY);
    let b = 1.85, S = new Uint8Array(GX * GY), prev = new Uint8Array(GX * GY), gen = 0, run = true, frame = 0;
    let { g, w, h } = setupCanvas(P.cv);
    const idx = (x, y) => ((y + GY) % GY) * GX + ((x + GX) % GX);
    function reset(single) {
      S.fill(1); if (single) S[idx(GX >> 1, GY >> 1)] = 0; else for (let i = 0; i < S.length; i++) S[i] = Math.random() < 0.1 ? 0 : 1;
      prev.set(S); gen = 0; draw();
    }
    function step() {
      const pay = new Float32Array(GX * GY), nxt = new Uint8Array(GX * GY);
      for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
        let p = 0; const me = S[idx(x, y)];
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const o = S[idx(x + dx, y + dy)]; if (o) p += me ? 1 : b; }
        pay[idx(x, y)] = p;
      }
      for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
        let best = -1, s = 1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = idx(x + dx, y + dy); if (pay[j] > best) { best = pay[j]; s = S[j]; } }
        nxt[idx(x, y)] = s;
      }
      prev = S; S = nxt; gen++;
    }
    function draw() {
      const cw = w / GX, ch = h / GY; let coop = 0;
      g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
      for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
        const j = idx(x, y), i = j * 4; coop += S[j];
        if (S[j]) g.fillStyle = rgb(d[i], d[i + 1], d[i + 2]);
        else g.fillStyle = prev[j] ? ACCENT : greyOf(d, i, 0.9); // newly defected: accent
        g.fillRect(x * cw, y * ch, cw + .5, ch + .5);
      }
      P.read.innerHTML = `<span>b = ${b.toFixed(2)}</span><span>color ${(coop / S.length * 100).toFixed(1)}%</span><span>generation ${gen}</span>`;
    }
    slider(P.ctrl, 'b', 1.0, 2.4, 0.01, b, v => { b = v; });
    const pb = button(P.ctrl, '❚❚ pause', () => { run = !run; pb.textContent = run ? '❚❚ pause' : '▶ play'; });
    button(P.ctrl, '✳ one gray tile', () => reset(true));
    button(P.ctrl, '↻ random', () => reset(false));
    P.cv.addEventListener('pointerdown', e => {
      const r = P.cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * GX | 0, y = (e.clientY - r.top) / r.height * GY | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) S[idx(x + dx, y + dy)] = 0; draw();
    });
    addEventListener('resize', () => { ({ g, w, h } = setupCanvas(P.cv)); draw(); });
    reset(false);
    loop(P.el, () => { if (run && ++frame % 8 === 0) step(); draw(); });
  }

  // =====================================================================
  // III. FLOCK — collective motion (Vicsek model)
  // =====================================================================
  async function flock() {
    const P = plate({ id: 'flock', field: 'live / 03', title: 'Murmuration',
      text: 'The picture comes apart into fragments that follow whoever is nearby. Quiet the noise and they move as one; your cursor scatters them. "Assemble" sends every piece home.' });
    const img = await loadImg(photo(17));
    const GX = 30, GY = 38, d = sampleGrid(img, GX, GY);
    let { g, w, h } = setupCanvas(P.cv);
    let eta = 0.25, home = false, mouse = null;
    const A = [];
    for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) {
      const i = (y * GX + x) * 4;
      A.push({ hx: (x + .5) / GX, hy: (y + .5) / GY, x: Math.random(), y: Math.random(), a: Math.random() * 6.283, c: rgb(d[i], d[i + 1], d[i + 2]) });
    }
    const R = 0.06, V = 0.0035;
    function step() {
      const n = A.length; let sx = 0, sy = 0;
      // grid hashing for neighbours
      const cell = new Map(), key = (x, y) => (x * 31 + y);
      A.forEach((p, i) => { const k = key(p.x / R | 0, p.y / R | 0); (cell.get(k) || cell.set(k, []).get(k)).push(i); });
      const na = new Float32Array(n);
      A.forEach((p, i) => {
        let cx = 0, cy = 0; const gx = p.x / R | 0, gy = p.y / R | 0;
        for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
          const L = cell.get(key(gx + dx, gy + dy)); if (!L) continue;
          for (const j of L) { const q = A[j]; if ((q.x - p.x) ** 2 + (q.y - p.y) ** 2 < R * R) { cx += Math.cos(q.a); cy += Math.sin(q.a); } }
        }
        let a = Math.atan2(cy, cx) + eta * (Math.random() - 0.5) * 6.283;
        if (mouse) { const dx = p.x - mouse[0], dy = p.y - mouse[1], dd = dx * dx + dy * dy; if (dd < 0.02) a = Math.atan2(dy, dx); }
        na[i] = a;
      });
      A.forEach((p, i) => {
        if (home) { p.x += (p.hx - p.x) * 0.08; p.y += (p.hy - p.y) * 0.08; }
        else { p.a = na[i]; p.x = (p.x + V * Math.cos(p.a) + 1) % 1; p.y = (p.y + V * Math.sin(p.a) + 1) % 1; }
        sx += Math.cos(p.a); sy += Math.sin(p.a);
      });
      return Math.hypot(sx, sy) / n;
    }
    let phi = 0;
    function draw() {
      g.fillStyle = PAPER; g.fillRect(0, 0, w, h);
      const sw = w / GX, sh = h / GY;
      A.forEach(p => { g.fillStyle = p.c; g.fillRect(p.x * w - sw / 2, p.y * h - sh / 2, sw * (home ? 1.02 : 0.8), sh * (home ? 1.02 : 0.8)); });
      if (mouse && !home) { g.strokeStyle = ACCENT; g.beginPath(); g.arc(mouse[0] * w, mouse[1] * h, 0.14 * w, 0, 6.283); g.stroke(); }
      P.read.innerHTML = `<span>N = ${A.length}</span><span>η = ${eta.toFixed(2)}</span><span>order φ = ${phi.toFixed(2)}</span>`;
    }
    slider(P.ctrl, 'noise η', 0, 1, 0.01, eta, v => { eta = v; });
    const hb = button(P.ctrl, '⌂ assemble', () => { home = !home; hb.textContent = home ? '⇢ release' : '⌂ assemble'; });
    P.cv.addEventListener('pointermove', e => { const r = P.cv.getBoundingClientRect(); mouse = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; });
    P.cv.addEventListener('pointerleave', () => { mouse = null; });
    addEventListener('resize', () => { ({ g, w, h } = setupCanvas(P.cv)); draw(); });
    for (let i = 0; i < 60; i++) phi = step();
    loop(P.el, () => { phi = step(); draw(); });
  }

  // build in order (sequential so the DOM order is stable)
  (async () => { for (const f of [blockSpin, cooperators, flock]) { try { await f(); } catch (e) { console.error(e); } } })();
})();
