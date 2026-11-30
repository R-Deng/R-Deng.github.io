// Gallery page: finished collage works (assets/works/works.js) + lightbox.
(() => {
  const works = window.WORKS || [];
  const wrap = document.getElementById('works');
  const pad = n => String(n).padStart(2, '0');
  const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();

  works.forEach((w, i) => {
    const f = document.createElement('figure');
    f.className = 'work';
    f.innerHTML = `<button type="button" aria-label="Open ${w.title}"><img loading="lazy" src="${w.thumb}" alt="${w.title}, collage" width="${w.w}" height="${w.h}"></button>
      <figcaption><div><h3>${w.title}</h3><p>${w.note}</p></div><span class="mono">${['I','II','III','IV','V','VI','VII','VIII','IX','X'][i] || i + 1}</span></figcaption>`;
    f.querySelector('button').addEventListener('click', () => open(i));
    wrap.appendChild(f);
  });

  function palette(img) {
    try {
      const c = document.createElement('canvas'); c.width = 40; c.height = 50;
      const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 40, 50);
      const d = g.getImageData(0, 0, 40, 50).data, m = new Map();
      for (let i = 0; i < d.length; i += 4) {
        const k = (d[i] >> 5) << 6 | (d[i + 1] >> 5) << 3 | (d[i + 2] >> 5);
        const e = m.get(k) || [0, 0, 0, 0]; e[0]++; e[1] += d[i]; e[2] += d[i + 1]; e[3] += d[i + 2]; m.set(k, e);
      }
      const out = [];
      for (const e of [...m.values()].sort((a, b) => b[0] - a[0])) {
        const c3 = [e[1] / e[0], e[2] / e[0], e[3] / e[0]];
        if (out.every(o => Math.hypot(o[0] - c3[0], o[1] - c3[1], o[2] - c3[2]) > 50)) out.push(c3);
        if (out.length === 5) break;
      }
      return out.map(c3 => hex(...c3));
    } catch (e) { return []; }
  }

  const lb = document.getElementById('lightbox'), img = document.getElementById('lb-img');
  let cur = 0;
  function open(i) {
    cur = (i + works.length) % works.length; const w = works[cur];
    document.getElementById('lb-fig').textContent = `${pad(cur + 1)} / ${pad(works.length)}`;
    document.getElementById('lb-title').textContent = w.title;
    document.getElementById('lb-note').textContent = w.note;
    document.getElementById('lb-palette').innerHTML = '';
    img.onload = () => { document.getElementById('lb-palette').innerHTML = palette(img).map(h => `<li><i style="background:${h}"></i>${h}</li>`).join(''); };
    img.src = w.src; img.alt = w.title;
    if (lb.hidden) { lb.hidden = false; document.body.style.overflow = 'hidden'; document.getElementById('lb-close').focus(); }
  }
  function close() { lb.hidden = true; document.body.style.overflow = ''; }
  document.getElementById('lb-close').onclick = close;
  document.getElementById('lb-prev').onclick = () => open(cur - 1);
  document.getElementById('lb-next').onclick = () => open(cur + 1);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  const m = location.hash.match(/^#w(\d+)$/); if (m) open(+m[1] - 1);
  document.addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') open(cur - 1);
    if (e.key === 'ArrowRight') open(cur + 1);
  });
})();
