/* page.js: Mass Times page features. Runs with motion on or off (these are features, not motion).
   - Next Mass panel in the hero, worked out from the schedule and the time in Boston
   - Week board: marks today, the Masses already over, and the next Mass
   - Service filter (All / Weekend / Weekday / Reconciliation & Adoration / Livestream)
   - Add to calendar: builds a repeating .ics event for each service
   For testing, ?now=2026-12-13T09:45 sets the Boston time. */
(() => {
  const TZ = 'America/New_York';
  const PLACE = 'Saint Cecilia Parish, 18 Belvidere St, Boston, MA 02115';
  const MIN = 6e4, DAY = 864e5, LENGTH = 60 * MIN;   // a Mass counts as "happening now" for 60 minutes
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- the schedule (one place: keep it in step with the markup) ----------
     day: 0 Sunday to 6 Saturday. min: minutes after midnight. first: only the first such weekday of the month. */
  const S = {
    'sat-vigil':   { day: 6, min: 17 * 60,      name: 'Saturday Vigil Mass',       where: 'Main church sanctuary', mass: true },
    'sun-early':   { day: 0, min: 8 * 60,       name: 'Sunday Early Morning Mass', where: 'Contemplative quiet liturgy', mass: true },
    'sun-solemn':  { day: 0, min: 9 * 60 + 30,  name: 'Sunday Solemn Mass',        where: 'Parish choir and organ, streamed live', mass: true, live: true },
    'sun-midday':  { day: 0, min: 11 * 60 + 30, name: 'Sunday Midday Mass',        where: 'Choral ensemble and cantors', mass: true },
    'sun-evening': { day: 0, min: 17 * 60,      name: 'Sunday Evening Mass',       where: 'Contemporary liturgy for students and the city', mass: true },
    'wed-morning': { day: 3, min: 8 * 60,       name: 'Wednesday Morning Mass',    where: 'Scripture readings and Holy Communion', mass: true },
    'thu-morning': { day: 4, min: 8 * 60,       name: 'Thursday Morning Mass',     where: 'Morning liturgy and community prayer', mass: true },
    'fri-morning': { day: 5, min: 8 * 60,       name: 'Friday Morning Mass',       where: 'End-of-week prayer and reflection', mass: true },
    'adoration':   { day: 2, min: 19 * 60,      name: 'Eucharistic Adoration',     where: 'Exposition of the Blessed Sacrament and choral evening praise', first: true }
  };

  /* ---------- Boston wall-clock time, kept as a UTC timestamp so day math ignores the visitor's own zone ---------- */
  const wallNow = () => {
    const q = /[?&]now=([\d-]+T\d{2}:\d{2})/.exec(location.search);
    if (q) { const [d, t] = q[1].split('T'), [y, m, dd] = d.split('-'), [h, mi] = t.split(':'); return Date.UTC(+y, m - 1, +dd, +h, +mi); }
    const p = {};
    new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date()).forEach(x => { p[x.type] = x.value; });
    return Date.UTC(+p.year, p.month - 1, +p.day, +p.hour % 24, +p.minute);
  };
  const now = wallNow();
  const today = Math.floor(now / DAY) * DAY;

  // every service from today for the next 45 days, in time order
  const occ = [];
  for (let i = 0; i < 45; i++) {
    const d = today + i * DAY, date = new Date(d);
    Object.entries(S).forEach(([id, s]) => {
      if (s.day !== date.getUTCDay() || (s.first && date.getUTCDate() > 7)) return;
      occ.push({ id, s, t: d + s.min * MIN });
    });
  }
  occ.sort((a, b) => a.t - b.t);

  const fmtTime = t => { const d = new Date(t), h = d.getUTCHours(), m = d.getUTCMinutes(); return `${(h + 11) % 12 + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const fmtDate = t => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(t));
  const weekday = t => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long' }).format(new Date(t));
  const daysFrom = t => Math.round((Math.floor(t / DAY) * DAY - today) / DAY);
  const when = t => { const n = daysFrom(t); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : weekday(t); };

  const masses = occ.filter(o => o.s.mass);
  const live = masses.find(o => o.t <= now && now < o.t + LENGTH);
  const next = masses.find(o => o.t > now);
  const cur = live || next;

  /* ---------- hero panel ---------- */
  const set = (k, v) => { const el = $(`[data-next="${k}"]`); if (el) el.textContent = v; return el; };
  if (cur) {
    const n = daysFrom(cur.t);
    set('tag', live ? 'Mass is happening now' : n === 0 ? 'Next Mass today' : n === 1 ? 'Next Mass tomorrow' : `Next Mass on ${weekday(cur.t)}`);
    $('[data-next="dot"]').hidden = !live;
    set('date', `${n <= 1 ? when(cur.t) + ', ' : ''}${fmtDate(cur.t)}`.replace(/^(Today|Tomorrow), \w+, /, '$1, '));
    set('when', fmtTime(cur.t));
    set('what', cur.s.name);
    set('where', cur.s.where);
    $('[data-next="watch"]').hidden = !cur.s.live;
    const ics = $('[data-next="ics"]'); ics.dataset.ics = cur.id;

    const after = masses.filter(o => o.t > cur.t).slice(0, 2);
    const box = $('[data-next="after"]');
    if (after.length) {
      $('dl', box).innerHTML = after.map(o =>
        `<div><dt>${o.s.name.replace(/ Mass$/, '')}<span>${when(o.t)}${daysFrom(o.t) > 1 ? ', ' + fmtDate(o.t).split(', ')[1] : ''}</span></dt><dd>${fmtTime(o.t)}</dd></div>`).join('');
      box.hidden = false;
    }
  }

  /* ---------- week board ---------- */
  const todayCol = $(`.day[data-day="${new Date(now).getUTCDay()}"]`);
  if (todayCol) {
    todayCol.classList.add('is-today');
    $$('.slot', todayCol).forEach(sl => {
      const s = S[sl.dataset.svc];
      if (s && today + s.min * MIN + LENGTH <= now) sl.classList.add('is-past');
    });
  }
  if (live) {
    const sl = $(`.day[data-day="${new Date(live.t).getUTCDay()}"] .slot[data-svc="${live.id}"]`);
    if (sl) { sl.classList.remove('is-past'); sl.classList.add('is-next'); $('.slot__flag', sl).textContent = 'Happening now'; }
  } else if (next && daysFrom(next.t) < 7) {
    const sl = $(`.day[data-day="${new Date(next.t).getUTCDay()}"] .slot[data-svc="${next.id}"]`);
    if (sl) sl.classList.add('is-next');
  }

  /* ---------- next Adoration date ---------- */
  const adore = occ.find(o => o.id === 'adoration' && o.t + LENGTH > now);
  const adoreEl = $('[data-next-adoration]');
  if (adore && adoreEl) { adoreEl.textContent = `Next: ${fmtDate(adore.t)}, ${fmtTime(adore.t)}`; adoreEl.hidden = false; }

  /* ---------- filter ---------- */
  const filter = $('.filter');
  if (filter) {
    filter.hidden = false;
    const btns = $$('button', filter), rows = $$('.svc'), groups = $$('.group'), status = $('.filter__status');
    const apply = f => {
      let n = 0;
      rows.forEach(r => {
        const on = f === 'all' || r.dataset.cat.split(' ').includes(f);
        r.hidden = !on;
        r.classList.remove('is-enter');
        if (on) n++;
      });
      groups.forEach(g => { g.hidden = !$('.svc:not([hidden])', g); });
      if (!reduce) $$('.svc:not([hidden])').forEach((r, i) => {
        r.removeAttribute('data-reveal');   // already shown: no scroll reveal on top of the filter animation
        void r.offsetWidth; r.style.setProperty('--i', Math.min(i, 6)); r.classList.add('is-enter');
      });
      status.textContent = `Showing ${n} ${n === 1 ? 'service' : 'services'}`;
    };
    btns.forEach((b, k) => {
      b.addEventListener('click', () => {
        if (b.getAttribute('aria-pressed') === 'true') return;
        btns.forEach(x => x.setAttribute('aria-pressed', x === b));
        apply(b.dataset.filter);
      });
    });
  }

  /* ---------- add to calendar (.ics) ---------- */
  const pad = n => String(n).padStart(2, '0');
  const icsTime = t => { const d = new Date(t); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00`; };
  const icsText = s => s.replace(/[\\;,]/g, m => '\\' + m);
  const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const VTIMEZONE = ['BEGIN:VTIMEZONE', 'TZID:America/New_York',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:-0500', 'TZOFFSETTO:-0400', 'TZNAME:EDT', 'DTSTART:19700308T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:-0400', 'TZOFFSETTO:-0500', 'TZNAME:EST', 'DTSTART:19701101T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD',
    'END:VTIMEZONE'];
  const buildIcs = id => {
    const s = S[id], first = occ.find(o => o.id === id && o.t > now) || occ.find(o => o.id === id);
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Saint Cecilia Parish//Mass Times//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...VTIMEZONE,
      'BEGIN:VEVENT',
      `UID:${id}@stceciliaboston.org`,
      `DTSTAMP:${stamp}`,
      `DTSTART;TZID=${TZ}:${icsTime(first.t)}`,
      `DTEND;TZID=${TZ}:${icsTime(first.t + LENGTH)}`,
      `RRULE:FREQ=${s.first ? 'MONTHLY' : 'WEEKLY'};BYDAY=${s.first ? '1' : ''}${BYDAY[s.day]}`,
      `SUMMARY:${icsText(s.name + ' at Saint Cecilia')}`,
      `DESCRIPTION:${icsText(s.where)}`,
      `LOCATION:${icsText(PLACE)}`,
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n') + '\r\n';
  };
  $$('[data-ics]').forEach(b => {
    b.hidden = false;
    b.setAttribute('aria-label', `Add ${S[b.dataset.ics].name} to your calendar`);
  });
  // the hero button's service is set above, so label it again
  const heroIcs = $('[data-next="ics"]');
  if (heroIcs) heroIcs.setAttribute('aria-label', `Add ${S[heroIcs.dataset.ics].name} to your calendar`);

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-ics]');
    if (!b || !S[b.dataset.ics]) return;
    const url = URL.createObjectURL(new Blob([buildIcs(b.dataset.ics)], { type: 'text/calendar;charset=utf-8' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `saint-cecilia-${b.dataset.ics}.ics` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    const label = $('span', b);
    clearTimeout(b._t);
    label.textContent = 'Calendar file saved';
    b.classList.add('is-done');
    b._t = setTimeout(() => { label.textContent = 'Add to calendar'; b.classList.remove('is-done'); }, 2600);
  });
})();
