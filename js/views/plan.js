import { esc, fmtDay, fmtTime, todayISO, store, flag } from '../ui.js';
import { ROUND_NAMES } from '../data.js';
import { matchList, isDE, isFav, stateOf } from '../components.js';
import { render as rerender } from '../app.js';

const RESTS = [['2026-12-24', 'Weihnachtspause', '24. bis 26. Dezember: keine Spiele'], ['2026-12-31', 'Silvester', '31. Dezember: spielfrei']];

export function render(S, q) {
  const T = S.T;
  if (q === 'de') store.setFilter('de');
  const f = store.filter;
  const today = todayISO();
  const keep = m => f === 'de' ? isDE(T, m) : f === 'fav' ? isFav(m) : true;
  const items = [];
  let restIdx = 0;
  for (const d of T.days) {
    while (restIdx < RESTS.length && RESTS[restIdx][0] < d.date) {
      const [, t, sub] = RESTS[restIdx++];
      if (f === 'all') items.push(`<section class="day rest"><h2>${t}</h2><p>${sub}</p></section>`);
    }
    const rounds = [...new Set(d.sessions.flatMap(s => s.matches.map(m => m.k)))].map(k => ROUND_NAMES[k]).join(' + ');
    const sess = d.sessions.map(s => {
      const ms = s.matches.filter(keep);
      if (!ms.length) return '';
      return `<div><h3>${esc(s.name)} <small>ab ${fmtTime(s.start)} Uhr</small></h3>${matchList(S, ms)}</div>`;
    }).join('');
    if (!sess) continue;
    const cls = d.date === today ? 'now' : d.date < today ? 'past' : '';
    items.push(`<section class="day ${cls}" id="d-${d.date}">
      <div class="hrow"><h2>${d.date === today ? 'Heute, ' : ''}${fmtDay(d.date, d.date === today ? { day: 'numeric', month: 'long' } : undefined)}</h2><span class="tag">${rounds}</span></div>
      <div class="cols">${sess}</div></section>`);
  }
  const pills = T.days.map(d => {
    const live = d.sessions.some(s => s.matches.some(m => stateOf(S, m) === 'live'));
    const [, , dd] = d.date.split('-');
    const wd = fmtDay(d.date, { weekday: 'short' });
    return `<a href="#d-${d.date}" data-day="${d.date}" class="pill ${d.date === today ? 'now' : ''} ${d.date < today ? 'past' : ''}">${live ? '<i class="ldot"></i>' : ''}<small>${wd}</small><b>${+dd}.</b></a>`;
  }).join('');

  return `<div class="wrap phead"><h1>Spielplan</h1></div><div class="subbar"><div class="wrap">
      <div class="filters" role="group" aria-label="Filter">
        <button data-f="all" aria-pressed="${f === 'all'}">Alle</button>
        <button data-f="de" aria-pressed="${f === 'de'}">${flag('GER')} Deutsche</button>
        <button data-f="fav" aria-pressed="${f === 'fav'}">★ Favoriten</button>
      </div>
      <nav class="pills">${pills}</nav>
    </div></div>
    <div class="wrap page">
      <p class="note">Deutsche Zeit. Fest steht nur der Beginn einer Session, die Uhrzeiten der einzelnen Spiele sind geschätzt.</p>
      ${items.join('') || `<div class="empty"><h2>Keine Spiele</h2><p>${f === 'fav' ? 'Du hast noch keine Favoriten markiert, oder sie spielen nicht mehr.' : 'Für diesen Filter gibt es keine Spiele.'}</p></div>`}
    </div>`;
}

export function mount(root, S) {
  root.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => {
    store.setFilter(b.dataset.f);
    if (location.hash !== '#/plan') history.replaceState(null, '', '#/plan');
    rerender({ soft: true });
  }));
  root.querySelectorAll('.pills a').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const el = document.getElementById('d-' + a.dataset.day);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  if (document.body.classList.contains('soft')) return;
  const today = todayISO();
  const target = document.getElementById('d-' + today) || [...root.querySelectorAll('.day[id]')].find(e => e.id.slice(2) >= today);
  if (target) setTimeout(() => target.scrollIntoView({ block: 'start' }), 60);
  root.querySelector('.pill.now')?.scrollIntoView({ inline: 'center', block: 'nearest' });
}
