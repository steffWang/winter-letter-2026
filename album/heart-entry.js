(() => {
  'use strict';
  const DATA = window.ALBUM_DATA;
  const entry = document.getElementById('heartEntry');
  if (!entry || !DATA || !Array.isArray(DATA.photos)) return;
  const app = document.getElementById('albumApp');
  const cloud = document.getElementById('heartCloud');
  const stars = document.getElementById('heartStars');
  const haloPath = document.getElementById('heartHaloPath');
  const TAU = Math.PI * 2;
  const pad = n => String(n).padStart(2, '0');
  window.__albumEntryOpen = true;

  function heartPoint(t) {
    return {
      x: 16 * Math.pow(Math.sin(t), 3),
      y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
    };
  }

  // Background stars
  let seed = 778899;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 58; i++) {
    const s = document.createElement('span');
    s.className = 'heart-speck';
    const z = 1 + rnd() * 2.1;
    s.style.left = (6 + rnd() * 88).toFixed(1) + '%';
    s.style.top = (5 + rnd() * 86).toFixed(1) + '%';
    s.style.width = z.toFixed(1) + 'px';
    s.style.height = z.toFixed(1) + 'px';
    s.style.opacity = (.08 + rnd() * .32).toFixed(2);
    stars.appendChild(s);
  }

  // Halo heart using the same curve
  const pts = [];
  for (let i = 0; i <= 96; i++) {
    const p = heartPoint(i / 96 * TAU);
    pts.push([202 + p.x * 11.1, 198 + (p.y - 2.54) * 11.5]);
  }
  haloPath.setAttribute('d', 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z');

  // First approved heart layout: 20 outer + 18 middle + 14 inner.
  const layers = [
    { r: 1.00, count: 20, z: 20, w: 34, span: 9, blur: .58, bright: .68, opacity: .74, tint: .20, shade: .34 },
    { r: .68, count: 18, z: 70, w: 39, span: 10, blur: .26, bright: .86, opacity: .9, tint: .15, shade: .19 },
    { r: .36, count: 14, z: 130, w: 45, span: 12, blur: 0, bright: 1.01, opacity: 1, tint: .10, shade: .06 }
  ];
  const cx = 215, cy = 225, sx = 11.15, sy = 10.4;
  const photos = DATA.photos.slice(0, 52);
  let cardNo = 0;
  layers.forEach((layer, li) => {
    for (let i = 0; i < layer.count; i++) {
      const p = photos[cardNo++];
      if (!p) break;
      const t = (i / layer.count) * TAU + (li === 1 ? .16 : li === 2 ? .32 : 0);
      const h = heartPoint(t);
      const jx = ((i * 37 + li * 11) % 13 - 6) * 1.15;
      const jy = ((i * 29 + li * 7) % 11 - 5) * 1.25;
      const x = cx + h.x * layer.r * sx + jx;
      const y = cy + (h.y - 2.54) * layer.r * sy + jy;
      const w = layer.w + ((i * 7 + li * 3) % layer.span);
      const rot = ((i * 41 + li * 17) % 29 - 14) * (li === 0 ? 1 : li === 1 ? .8 : .62);
      const el = document.createElement('div');
      el.className = 'photo-card depth-' + li;
      el.style.left = x.toFixed(1) + 'px';
      el.style.top = y.toFixed(1) + 'px';
      el.style.width = w + 'px';
      el.style.transform = `translate(-50%,-50%) rotate(${rot.toFixed(1)}deg)`;
      el.style.opacity = layer.opacity;
      el.style.zIndex = layer.z + i;
      el.style.filter = `brightness(${layer.bright}) saturate(.94) blur(${layer.blur}px)`;
      el.style.setProperty('--tint', layer.tint);
      el.style.setProperty('--shade', layer.shade);
      const img = document.createElement('img');
      img.src = `photos/heart/${pad(p.no)}.webp`;
      img.alt = '';
      img.draggable = false;
      img.decoding = 'async';
      el.appendChild(img);
      cloud.appendChild(el);
    }
  });

  function fit() {
    if (!app) return;
    const w = app.clientWidth || window.innerWidth || 430;
    const h = app.clientHeight || window.innerHeight || 932;
    entry.style.setProperty('--heart-scale', Math.min(w / 430, h / 932).toFixed(4));
  }
  window.addEventListener('resize', fit, { passive: true });
  window.addEventListener('orientationchange', fit, { passive: true });
  fit();

  let leaving = false;
  function dismiss() {
    if (leaving) return;
    leaving = true;
    window.__albumEntryOpen = false;
    entry.classList.add('is-leaving');
    entry.setAttribute('aria-hidden', 'true');
    const finish = () => {
      entry.hidden = true;
      const first = document.querySelector('.timeline-entry[data-no="1"]');
      if (first) {
        try { first.querySelector('.entry-photo-mat').focus({ preventScroll: true }); } catch (err) {}
      }
    };
    window.setTimeout(finish, 740);
  }
  entry.addEventListener('click', dismiss);
  entry.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dismiss(); }
  });
})();
