/* page.js: Parish Ministries page features. Runs with motion on or off (these are features, not motion).
   - Category chips + search: filter the cards by category and by any word on the card (name, text, schedule, place, leader).
     The counts on the chips follow the search. ?category=liturgical&q=zoom in the address opens that view (shareable).
   - Cards: a click anywhere on a card runs its button.
   - "Contact Leader": the dialog takes the ministry and leader from the button (data-ministry, data-leader).
   - Both dialog forms check required fields, then show a thank-you.
     PLACEHOLDER: nothing is sent yet (needs a backend before launch). */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const go = y => (window.Motion && Motion.scrollTo) ? Motion.scrollTo(y) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });

  /* ---------- hero buttons: scroll to the directory / Safe Environment ---------- */
  $$('[data-jump]').forEach(a => a.addEventListener('click', e => {
    const t = $(a.getAttribute('href'));
    if (!t) return;
    e.preventDefault(); e.stopPropagation();   // keep Lenis's own anchor scroll out of it
    go(t.getBoundingClientRect().top + scrollY);
  }));

  /* ---------- directory ---------- */
  const cards = $$('.min-card');
  const opts = $$('.chip');
  const input = $('#min-q');
  const clear = $('.finder__clear');
  const count = $('.directory__count');
  const empty = $('.min-empty');
  const names = { all: '', liturgical: 'Liturgical', fellowship: 'Faith & Fellowship', 'young-adult': 'Young Adult', 'senior-family': 'Senior / Family' };
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, "'");
  const words = new Map(cards.map(c => [c, norm(c.textContent.replace(/\s+/g, ' '))]));

  const params = new URLSearchParams(location.search);
  let cat = names[params.get('category')] !== undefined ? params.get('category') : 'all';
  if (params.get('q')) input.value = params.get('q');

  const esc = s => s.replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  const render = (animate) => {
    const q = norm(input.value.trim());
    const terms = q.split(/\s+/).filter(Boolean);
    const hit = c => terms.every(t => words.get(c).includes(t));

    // counts on the chips follow the search
    const tally = { all: 0 };
    cards.forEach(c => { if (hit(c)) { tally.all++; tally[c.dataset.cat] = (tally[c.dataset.cat] || 0) + 1; } });
    opts.forEach(o => {
      const k = o.dataset.filter, n = tally[k] || 0;
      $('.chip__n', o).textContent = n;
      o.classList.toggle('is-zero', n === 0);
      o.setAttribute('aria-pressed', String(k === cat));
    });

    // the scroll reveal (motion layer) hands over to the filter animation once the visitor filters
    if (animate) cards.forEach(c => c.removeAttribute('data-reveal'));

    let shown = 0;
    cards.forEach(c => {
      const on = (cat === 'all' || c.dataset.cat === cat) && hit(c);
      const was = !c.hidden;
      c.hidden = !on;
      c.classList.remove('is-shown');
      if (on) {
        if (animate) { c.style.setProperty('--i', shown); void c.offsetWidth; c.classList.add('is-shown'); }
        shown++;
      }
      if (!on && was) c.classList.remove('is-shown');
    });

    const label = names[cat];
    const raw = input.value.trim();
    let msg;
    if (!shown) msg = `No ministries match${raw ? ` “${esc(raw)}”` : ''}${label ? ` in ${esc(label)}` : ''}`;
    else if (!raw && cat === 'all') msg = `Showing all <span class="serif">${shown}</span> active parish ministries`;
    else msg = `Showing <span class="serif">${shown}</span> ${label ? esc(label) + ' ' : ''}${shown === 1 ? 'ministry' : 'ministries'}${raw ? ` matching “${esc(raw)}”` : ''}`;
    count.innerHTML = msg;

    empty.hidden = shown > 0;
    if (!shown) {
      $('h3', empty).innerHTML = raw ? `No ministry matches “<span data-q>${esc(raw)}</span>”` : `No ${esc(label)} ministry right now`;
    }
    clear.hidden = !raw;

    // keep the view in the address so it can be shared (no new history entry per keystroke)
    const p = new URLSearchParams(location.search);
    cat === 'all' ? p.delete('category') : p.set('category', cat);
    raw ? p.set('q', raw) : p.delete('q');
    const qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : '') + location.hash);
  };

  opts.forEach(o => o.addEventListener('click', () => {
    if (cat === o.dataset.filter) return;
    cat = o.dataset.filter;
    render(true);
  }));
  // arrow keys move along the chips (it is one group of toggle buttons)
  $('.chips').addEventListener('keydown', e => {
    const i = opts.indexOf(document.activeElement);
    if (i < 0 || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? opts.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + opts.length) % opts.length;
    opts[n].focus();
  });

  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => render(true), 140); });
  $('.finder').addEventListener('submit', e => { e.preventDefault(); clearTimeout(timer); render(true); });
  input.addEventListener('keydown', e => { if (e.key === 'Escape' && input.value) { e.preventDefault(); input.value = ''; render(true); } });
  clear.addEventListener('click', () => { input.value = ''; render(true); input.focus(); });
  $('[data-reset]', empty).addEventListener('click', () => { input.value = ''; cat = 'all'; render(true); opts[0].focus(); });

  render(false);
  // on phones the chips are a swipe row: bring a preselected chip (?category=) into view
  const chipRow = $('.chips'), on = $('.chip[aria-pressed="true"]');
  if (chipRow.scrollWidth > chipRow.clientWidth && on) chipRow.scrollLeft += on.getBoundingClientRect().left - chipRow.getBoundingClientRect().left - 14;

  /* ---------- cards: a click anywhere on a card runs its button (links inside keep their own job) ---------- */
  cards.forEach(card => card.addEventListener('click', e => {
    if (e.target.closest('a, button') || String(getSelection())) return;
    $('.min-card__btn', card).click();
  }));

  /* ---------- dialog forms (modal.js opens and closes the dialogs) ---------- */
  const leader = $('#leader-modal');
  if (leader) leader._onOpen = () => {
    const b = leader._opener;
    if (!b || !b.dataset.ministry) return;
    $$('[data-ministry-name]', leader).forEach(el => { el.textContent = b.dataset.ministry; });
    $$('[data-leader-name]', leader).forEach(el => { el.textContent = b.dataset.leader; });
    $('input[name="ministry"]', leader).value = b.dataset.ministry;
  };

  $$('.min-modal').forEach(dlg => {
    const form = $('.min-form', dlg);
    const done = $('.min-done', dlg);
    const summary = $('.join-form__errors', form);
    const fields = $$('input:not([type="checkbox"]):not([type="hidden"]), textarea', form);
    let sent = false;

    const problem = el => {
      const v = el.value.trim();
      if (el.required && !v) return el.dataset.msg;
      if (!v) return '';
      if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return el.dataset.typeMsg;
      if (el.type === 'tel' && v.replace(/\D/g, '').length < 10) return el.dataset.typeMsg;
      return '';
    };
    const check = el => {
      const msg = problem(el);
      const err = $('#' + el.id + '-err');
      if (err) err.textContent = msg || '';
      if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
      return msg;
    };
    fields.forEach(el => {
      el.addEventListener('blur', () => { if (el.value.trim() || el.dataset.touched) { el.dataset.touched = '1'; check(el); } });
      el.addEventListener('input', () => { if (el.dataset.touched) check(el); });
    });

    form.addEventListener('submit', e => {
      e.preventDefault(); e.stopPropagation();
      const bad = fields.map(el => { el.dataset.touched = '1'; return [el, check(el)]; }).filter(([, m]) => m);
      if (bad.length) {
        summary.innerHTML = `<strong>Please check ${bad.length === 1 ? 'this field' : `these ${bad.length} fields`}:</strong><ul>` +
          bad.map(([el, m]) => `<li><a href="#${el.id}">${m}</a></li>`).join('') + '</ul>';
        summary.hidden = false;
        $$('a', summary).forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); $(a.getAttribute('href')).focus(); }));
        summary.focus();
        return;
      }
      summary.hidden = true;
      // PLACEHOLDER: send new FormData(form) to the parish backend here (Netlify Forms, CRM or email).
      sent = true;
      const first = $('[name="name"]', form).value.trim().split(/\s+/)[0];
      $('[data-name]', done).textContent = first ? `, ${first}` : '';
      $('[data-email]', done).textContent = $('[name="email"]', form).value.trim();
      form.hidden = true;
      done.hidden = false;
      dlg.scrollTop = 0;
      done.focus();
    });

    // closing keeps what was typed unless it was sent (an accidental Esc loses nothing)
    dlg._onClose = () => {
      if (!sent) return;
      sent = false;
      form.reset();
      fields.forEach(el => { delete el.dataset.touched; el.removeAttribute('aria-invalid'); });
      $$('.field__error', form).forEach(p => { p.textContent = ''; });
      summary.hidden = true;
      form.hidden = false;
      done.hidden = true;
    };
  });
})();
