/* page.js: Infant Baptisms, Weddings & Funerals page features. Runs with motion on or off (these are features, not motion).
   - Card live lines: the next Infant Baptism (from the card's data-dates), and the earliest month a wedding can be booked
   - Card buttons: preselect the life event in the inquiry form and move to it
   - Inquiry form: the extra questions change with the life event, required fields are checked, then a thank-you shows.
     PLACEHOLDER: nothing is sent yet (needs a backend before launch).
   - Fee guide dialog: "Print This Guide" prints the summary only
   For testing, ?now=2027-01-10 sets the Boston date. */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- today in Boston, as YYYY-MM-DD ---------- */
  const q = /[?&]now=(\d{4}-\d{2}-\d{2})/.exec(location.search);
  const today = q ? q[1] : new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const asDate = s => { const [y, m, d] = s.split('-'); return new Date(Date.UTC(+y, m - 1, +d)); };
  const fmt = (s, opts) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...opts }).format(asDate(s));

  /* ---------- next Infant Baptism: first date in the card's list that is today or later ---------- */
  const fact = $('[data-fact="baptism"]');
  if (fact) {
    const next = (fact.dataset.dates || '').split(/\s+/).find(d => d && d >= today);
    if (next) fact.textContent = `Next: Sunday, ${fmt(next, { month: 'long', day: 'numeric' })}, 1:00 PM`;
  }

  /* earliest wedding month: six months from today */
  const wfact = $('[data-fact="wedding"]');
  if (wfact) {
    const d = asDate(today); d.setUTCMonth(d.getUTCMonth() + 6);
    wfact.textContent = `Booking now for ${new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(d)} or later`;
  }

  // the shared motion layer scrolls with Lenis when it is on; plain scrolling otherwise
  const go = y => (window.Motion && Motion.scrollTo) ? Motion.scrollTo(y) : scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });

  /* ---------- cards: a click anywhere on a card runs its button (links inside keep their own job) ---------- */
  $$('.tile').forEach(card => card.addEventListener('click', e => {
    if (e.target.closest('a, button') || String(getSelection())) return;
    $('.tile__btn', card).click();
  }));

  /* ---------- inquiry form ---------- */
  const form = $('.inq-form');
  if (!form) return;
  const type = $('#if-type', form);
  const extras = $$('.extra', form);
  const summary = $('.inq-form__errors', form);
  const done = $('.inq-done');
  const required = $$('[required]:not(select)', form);

  const showExtra = () => extras.forEach(f => { const on = f.dataset.for === type.value; f.hidden = !on; f.disabled = !on; });
  type.addEventListener('change', showExtra);
  showExtra();

  // card buttons ("Inquire About Infant Baptism" etc): preselect the event and move to the form
  $$('[data-inquire]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();   // keep Lenis's own anchor scroll out of it
    type.value = a.dataset.inquire; showExtra();
    const box = $('#inquiry');
    if (!done.hidden) { done.hidden = true; form.hidden = false; }
    go(box.getBoundingClientRect().top + scrollY - 100);
    setTimeout(() => type.focus({ preventScroll: true }), reduce ? 0 : 600);
  }));

  const check = el => {
    const v = el.value.trim();
    let msg = '';
    if (!v) msg = el.dataset.msg;
    else if (el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) msg = el.dataset.typeMsg;
    else if (el.type === 'tel' && v.replace(/\D/g, '').length < 10) msg = el.dataset.typeMsg;
    const err = $('#' + el.id + '-err');
    el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (err) err.textContent = msg;
    return msg;
  };
  required.forEach(el => el.addEventListener('blur', () => { if (el.getAttribute('aria-invalid') === 'true' || el.value.trim()) check(el); }));
  required.forEach(el => el.addEventListener('input', () => { if (el.getAttribute('aria-invalid') === 'true') check(el); }));

  form.addEventListener('submit', e => {
    e.preventDefault(); e.stopPropagation();   // keep Lenis's own anchor scroll out of it
    const bad = required.map(el => [el, check(el)]).filter(([, m]) => m);
    if (bad.length) {
      summary.hidden = false;
      summary.innerHTML = `<strong>${bad.length === 1 ? 'One thing to fix' : bad.length + ' things to fix'} before sending</strong><ul>${bad.map(([el, m]) => `<li><a href="#${el.id}">${m}</a></li>`).join('')}</ul>`;
      $$('a', summary).forEach(a => a.addEventListener('click', ev => { ev.preventDefault(); $(a.getAttribute('href')).focus(); }));
      summary.focus();
      return;
    }
    summary.hidden = true;
    const first = $('#if-name', form).value.trim().split(/\s+/)[0];
    $('[data-name]', done).textContent = first ? `, ${first}` : '';
    $('[data-topic]', done).textContent = { baptism: 'an Infant Baptism', wedding: 'a wedding', funeral: 'a funeral or memorial Mass', general: 'your question' }[type.value];
    $('[data-method]', done).textContent = { 'Email': 'email', 'Phone call': 'phone', 'Either email or phone': 'email or phone' }[$('#if-method', form).value] || 'email';
    form.hidden = true;
    done.hidden = false;
    done.focus();
  });

  $('[data-again]', done).addEventListener('click', () => {
    form.reset(); showExtra();
    $$('[aria-invalid]', form).forEach(el => el.removeAttribute('aria-invalid'));
    $$('.field__error', form).forEach(p => { p.textContent = ''; });
    done.hidden = true; form.hidden = false;
    type.focus();
  });

  /* ---------- fee guide: print the summary only ---------- */
  const printBtn = $('[data-print]');
  if (printBtn) printBtn.addEventListener('click', () => {
    document.documentElement.classList.add('print-guide');
    window.print();
    document.documentElement.classList.remove('print-guide');
  });
})();
