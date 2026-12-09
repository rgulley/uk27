// Motion layer: funds-driven flight tracker, scroll reveals, stat count-ups, light parallax.
// Reads the raised amount from #raisedOut (kept up to date by app.js), so it needs no data of its own.
(() => {
  const GOAL = 2100;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const raised = () => Math.max(0, Number(($('#raisedOut')?.textContent || '0').replace(/[^0-9.]/g, '')) || 0);
  const ease = x => 1 - Math.pow(1 - x, 3);

  // ---------- flight tracker ----------
  const path = $('#trkPath'), done = $('#trkDone'), plane = $('#trkPlane');
  let shown = 0, target = 0, anim = null, seen = false;
  function place(p) {
    if (!path) return;
    const L = path.getTotalLength(), d = Math.max(0.0001, Math.min(1, p)) * L;
    const a = path.getPointAtLength(d), b = path.getPointAtLength(Math.min(L, d + 1));
    const ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
    plane.setAttribute('transform', `translate(${a.x.toFixed(1)} ${a.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
    done.style.strokeDasharray = `${d.toFixed(1)} ${L.toFixed(1)}`;
  }
  function flyTo(p) {
    target = p;
    if (!seen) return;
    if (reduce) { shown = p; place(p); return; }
    cancelAnimationFrame(anim);
    const from = shown, t0 = performance.now(), dur = 1800 + 1200 * Math.abs(p - from);
    const step = now => {
      const k = Math.min(1, (now - t0) / dur); shown = from + (p - from) * ease(k); place(shown);
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  function update() {
    const r = raised(), p = Math.min(1, r / GOAL), pct = Math.round(p * 100);
    const out = $('#trkText');
    if (out) out.textContent = p >= 1 ? `Fully funded: $${r.toLocaleString()} raised. Thank you! Next stop, London.`
      : `$${r.toLocaleString()} raised. The plane is ${pct}% of the way to London.`;
    const left = $('#trkLeft'); if (left) left.textContent = p >= 1 ? 'Goal reached' : `$${(GOAL - r).toLocaleString()} to go`;
    // boarding pass plane
    const pp = $('.pass .plane');
    if (pp) { pp.style.setProperty('--p', (Math.max(0.04, Math.min(0.96, p)) * 100).toFixed(1) + '%'); }
    flyTo(p);
  }
  if (path) {
    const L = path.getTotalLength(), NS = 'http://www.w3.org/2000/svg', g = $('#trkMarks');
    [[.25, '$525'], [.5, '$1,050'], [.75, '$1,575']].forEach(([f, lab]) => {
      const pt = path.getPointAtLength(f * L);
      const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); c.setAttribute('r', 5); c.setAttribute('class', 'trk-dot');
      const t = document.createElementNS(NS, 'text'); t.setAttribute('x', pt.x); t.setAttribute('y', pt.y - (innerWidth <= 820 ? 26 : 16)); t.setAttribute('class', 'trk-lab'); t.textContent = lab;
      g.append(c, t);
    });
    place(0.0001);
    new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { seen = true; flyTo(target); o.disconnect(); } }, { threshold: 0.35 }).observe($('#tracker'));
  }
  const ro = $('#raisedOut');
  if (ro) new MutationObserver(update).observe(ro, { childList: true, characterData: true, subtree: true });
  update();

  if (reduce) return;

  // ---------- scroll reveals ----------
  document.documentElement.classList.add('mo');
  const groups = ['.band h2', '.band .lede', '.story blockquote', '.story .me', '.stat', '.why .cols > div', '.sched li', '.cities span',
    '.doing li', '.cost > div', '.way', '.pray .card', '.trk-fig', '.trk-meta'];
  const items = $$(groups.join(',')).filter(el => !el.closest('.hero') && !el.closest('#editor'));
  items.forEach(el => {
    el.classList.add('rv');
    const sib = [...el.parentElement.children].filter(c => c.classList.contains('rv'));
    el.style.transitionDelay = Math.min(sib.indexOf(el), 8) * 70 + 'ms';
  });
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }),
    { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  items.forEach(el => io.observe(el));

  // ---------- stat count-ups ----------
  const sio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; sio.unobserve(e.target);
    const el = e.target, txt = el.dataset.v || el.textContent, m = txt.match(/^([\d.]+)(.*)$/);
    if (!m) return; el.dataset.v = txt;
    const end = parseFloat(m[1]), dec = (m[1].split('.')[1] || '').length, rest = m[2], t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 1400); el.textContent = (end * ease(k)).toFixed(dec) + rest; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: 0.6 });
  $$('.stat b').forEach(b => sio.observe(b));

  // ---------- parallax ----------
  const pass = $('.pass'), hero = $('.hero');
  let ticking = false;
  addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY, h = hero ? hero.offsetHeight : 800;
      if (pass && innerWidth > 760 && y < h * 1.2) pass.style.transform = `translateY(${(y * 0.12).toFixed(1)}px) rotate(${(-2 + y * 0.004).toFixed(2)}deg)`;
      if (hero) hero.style.setProperty('--gy', (y * 0.3).toFixed(1) + 'px');
      ticking = false;
    });
  }, { passive: true });
})();
