/* page.js: What We Stand For page features. Runs with motion on or off (these are features, not motion).
   - Tabs ([data-tabs]): pillars, councils (Pastoral / Finance) and history eras. Arrow keys, Home and End move between tabs
     (WAI-ARIA tabs pattern, automatic activation). The new panel settles in when motion is allowed.
   - History: the gold timeline rule fills up to the chosen era, past eras get a gold mark, Earlier / Later buttons step through.
   - "On this page" bar: smooth scroll to each section, and the section in view is marked.
   - Meeting summaries: the filter shows Pastoral, Finance or all reports (a joint session shows under both).
   - Deep links: #pillar-2, #finance-council and #era-3 open that tab and scroll to it. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const motionOn = document.documentElement.classList.contains('js');
  const go = y => (window.Motion && Motion.scrollTo) ? Motion.scrollTo(y) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
  // header (82px solid, 64px on phones) + this page's sticky bar
  const offset = () => (innerWidth <= 767 ? 116 : innerWidth >= 1280 ? 157 : 144) - 1;   // solid header + this bar
  // a section lands with its heading 40px under the bar (not its full top padding)
  const scrollToEl = el => {
    const t = (el.matches('section') && el.querySelector(':scope > .wrap')) || el;
    go(Math.max(0, t.getBoundingClientRect().top + scrollY - offset() - (t === el ? 0 : 40)));
  };

  /* ---------- tabs ---------- */
  const groups = $$('[data-tabs]').map(list => {
    const tabs = $$('[role="tab"]', list);
    const panels = tabs.map(t => document.getElementById(t.getAttribute('aria-controls')));
    const g = { list, tabs, panels, index: 0, onChange: null };

    g.select = (i, { focus = false, animate = true } = {}) => {
      i = Math.max(0, Math.min(tabs.length - 1, i));
      const changed = i !== g.index;
      tabs.forEach((t, k) => {
        const on = k === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        panels[k].hidden = !on;
        panels[k].classList.remove('is-entering');
      });
      g.index = i;
      if (changed && animate && motionOn && !reduce) { void panels[i].offsetWidth; panels[i].classList.add('is-entering'); }
      if (focus) tabs[i].focus();
      // in a swipe row (tablet and phone), keep the chosen tab in view
      if (list.scrollWidth > list.clientWidth) {
        const t = tabs[i], l = list.getBoundingClientRect(), r = t.getBoundingClientRect();
        if (r.left < l.left || r.right > l.right) list.scrollTo({ left: list.scrollLeft + r.left - l.left - 20, behavior: reduce ? 'auto' : 'smooth' });
      }
      if (g.onChange) g.onChange(i);
    };

    tabs.forEach((t, i) => t.addEventListener('click', () => g.select(i)));
    list.addEventListener('keydown', e => {
      const i = tabs.indexOf(document.activeElement);
      if (i < 0) return;
      const vertical = list.getAttribute('aria-orientation') === 'vertical' && getComputedStyle(list).flexDirection === 'column';
      const next = vertical ? 'ArrowDown' : 'ArrowRight', prev = vertical ? 'ArrowUp' : 'ArrowLeft';
      let n = null;
      if (e.key === next) n = (i + 1) % tabs.length;
      else if (e.key === prev) n = (i - 1 + tabs.length) % tabs.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = tabs.length - 1;
      if (n === null) return;
      e.preventDefault();
      g.select(n, { focus: true });
    });
    return g;
  });
  const byId = id => groups.find(g => g.tabs.some(t => t.id === id));

  /* ---------- history: timeline fill, past marks, earlier / later ---------- */
  const eras = byId('et-1');
  if (eras) {
    const line = eras.list;
    const prevBtn = $('.eras__btn[data-step="-1"]');
    const nextBtn = $('.eras__btn[data-step="1"]');
    const num = $('[data-era-n]');
    eras.onChange = i => {
      line.style.setProperty('--p', i / (eras.tabs.length - 1));
      eras.tabs.forEach((t, k) => t.classList.toggle('is-past', k < i));
      prevBtn.disabled = i === 0;
      nextBtn.disabled = i === eras.tabs.length - 1;
      num.textContent = i + 1;
    };
    [prevBtn, nextBtn].forEach(b => b.addEventListener('click', () => eras.select(eras.index + Number(b.dataset.step))));
    eras.onChange(0);
  }

  /* ---------- "on this page" bar ---------- */
  $$('[data-jump]').forEach(a => a.addEventListener('click', e => {
    const t = $(a.getAttribute('href'));
    if (!t) return;
    e.preventDefault(); e.stopPropagation();   // keep Lenis's own anchor scroll out of it
    scrollToEl(t);
  }));

  const navLinks = $$('.wwsf-nav__list a');
  const sections = navLinks.map(a => $(a.getAttribute('href')));
  const mark = () => {
    const y = offset() + 40;
    let cur = -1;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= y) cur = i; });
    // at the very bottom of the page the last section counts as in view
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) cur = sections.length - 1;
    navLinks.forEach((a, i) => a.setAttribute('aria-current', String(i === cur)));
  };
  let ticking = false;
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; mark(); }); } }, { passive: true });
  addEventListener('resize', mark);
  mark();

  /* ---------- meeting summaries filter ---------- */
  const filter = $('#report-filter');
  if (filter) filter.addEventListener('change', () => {
    const v = filter.value;
    $$('.report').forEach(r => { r.hidden = v !== 'all' && !r.dataset.kind.split(' ').includes(v); });
  });

  /* ---------- deep links: #pillar-2, #pastoral-council / #finance-council, #era-3 ---------- */
  const open = hash => {
    let m, g, i;
    if ((m = hash.match(/^#pillar-([1-4])$/))) { g = byId('pt-1'); i = m[1] - 1; }
    else if ((m = hash.match(/^#(pastoral|finance)-council$/))) { g = byId('ct-pastoral'); i = m[1] === 'finance' ? 1 : 0; }
    else if ((m = hash.match(/^#era-([1-5])$/))) { g = byId('et-1'); i = m[1] - 1; }
    if (!g) return false;
    g.select(i, { animate: false });
    requestAnimationFrame(() => scrollToEl(g.list.closest('section')));
    return true;
  };
  if (location.hash) open(location.hash);
  addEventListener('hashchange', () => open(location.hash));
})();
