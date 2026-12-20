import { esc, flag, avatar, fmtDay, fmtTime, todayISO, pct, store, countryName, surname } from '../ui.js';
import { ROUND_NAMES, ROUND_SHORT } from '../data.js';
import { matchCard, matchRow, stateOf, playerName, sideLabel } from '../components.js';

let timer = 0;

const board = `<svg class="board" viewBox="0 0 200 200" aria-hidden="true">
  <defs><radialGradient id="bg1"><stop offset="0" stop-color="#262626"/><stop offset="1" stop-color="#111"/></radialGradient></defs>
  <circle cx="100" cy="100" r="98" fill="url(#bg1)"/>
  <g class="spin">
    <circle cx="100" cy="100" r="82" fill="none" stroke="#e3263a" stroke-width="9" stroke-dasharray="12.88 12.88"/>
    <circle cx="100" cy="100" r="82" fill="none" stroke="#1fae6a" stroke-width="9" stroke-dasharray="12.88 12.88" stroke-dashoffset="12.88"/>
    <circle cx="100" cy="100" r="64" fill="none" stroke="#2c2c2c" stroke-width="28" stroke-dasharray="10.05 10.05"/>
    <circle cx="100" cy="100" r="64" fill="none" stroke="#e9e2cf" stroke-opacity=".12" stroke-width="28" stroke-dasharray="10.05 10.05" stroke-dashoffset="10.05"/>
    <circle cx="100" cy="100" r="48" fill="none" stroke="#1fae6a" stroke-width="7" stroke-dasharray="7.54 7.54"/>
    <circle cx="100" cy="100" r="48" fill="none" stroke="#e3263a" stroke-width="7" stroke-dasharray="7.54 7.54" stroke-dashoffset="7.54"/>
  </g>
  <circle cx="100" cy="100" r="11" fill="#1fae6a"/><circle cx="100" cy="100" r="5" fill="#e3263a"/>
  <g class="dart"><path d="M100 100 L132 68" stroke="#f0b94a" stroke-width="3" stroke-linecap="round"/><path d="M128 64 l14 -4 -4 14z" fill="#e3263a"/><path d="M124 76 l10 -10" stroke="#ddd" stroke-width="5" stroke-linecap="round"/></g>
</svg>`;

function phase(S) {
  const T = S.T, now = Date.now();
  if (T.champion) return { title: `${T.champion} ist Weltmeister!`, sub: 'Die WM 2026/27 ist entschieden.' };
  const live = T.matches.filter(m => stateOf(S, m) === 'live');
  if (live.length) return { title: 'Live aus dem Ally Pally', sub: `${ROUND_NAMES[live[0].k]} · ${live[0].session}-Session läuft`, live: true };
  const sessions = T.days.flatMap(d => d.sessions.map(s => ({ ...s, date: d.date })));
  const next = sessions.find(s => s.start.getTime() > now);
  if (next) return { title: 'Nächste Session', sub: `${fmtDay(next.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${fmtTime(next.start)} Uhr · ${ROUND_NAMES[next.matches[0].k]}`, next };
  return { title: 'Darts-WM 2026/27', sub: '' };
}

function germans(S) {
  const T = S.T;
  const ger = Object.values(T.players).filter(p => p.country === 'GER').sort((a, b) => a.out - b.out || (a.seed || 99) - (b.seed || 99));
  return ger.map((p, i) => {
    const last = p.matches[p.matches.length - 1];
    let info;
    if (p.out) info = `raus in ${ROUND_SHORT[last?.k] || 'R1'}`;
    else {
      const nx = p.matches.find(m => !m.winner);
      if (nx) {
        const opp = nx.p1 === p.name ? (nx.p2 || sideLabel(nx, 2)) : (nx.p1 || sideLabel(nx, 1));
        info = `${ROUND_SHORT[nx.k]} vs. ${surname(opp)}`;
      } else info = 'weiter';
    }
    return `<a class="gchip rise ${p.out ? 'out' : 'in'}" style="--i:${i}" href="#/spieler/${p.slug}">
      ${avatar(p, 'sm')}<span><b>${esc(surname(p.name))}</b><small>${esc(info)}</small></span></a>`;
  }).join('');
}

export function render(S) {
  const T = S.T;
  const ph = phase(S);
  const today = todayISO();
  const tDay = T.days.find(d => d.date === today);
  const live = T.matches.filter(m => stateOf(S, m) === 'live');
  const nextDay = T.days.find(d => d.date > today);
  const showDay = tDay || nextDay;
  const dayMatches = showDay ? showDay.sessions.flatMap(s => s.matches) : [];
  const favs = [...store.favs].map(n => T.players[n]).filter(Boolean);
  const favNext = favs.map(p => p.matches.find(m => !m.winner)).filter(Boolean)
    .filter((m, i, a) => a.indexOf(m) === i).sort((a, b) => a.no - b.no);
  const recent = T.matches.filter(m => m.winner).sort((a, b) => b.no - a.no).slice(0, 6);
  const left = Object.values(T.players).filter(p => !p.out).length;

  return `
  <section class="hero">
    <div class="wrap hero-in">
      <div class="hero-txt">
        <p class="kicker">Paddy Power World Darts Championship · Alexandra Palace</p>
        <h1>Darts-WM <span>2026/27</span></h1>
        <div class="phase ${ph.live ? 'is-live' : ''}">
          ${ph.live ? '<span class="badge live"><i></i>LIVE</span>' : ''}
          <div><b>${esc(ph.title)}</b><span>${esc(ph.sub)}</span></div>
        </div>
        ${ph.next ? `<div class="countdown" data-countdown="${ph.next.start.getTime()}"></div>` : ''}
        <div class="kpis">
          <div><b data-count="${left}">${left}</b><small>Spieler noch dabei</small></div>
          <div><b data-count="${T.matches.filter(m => m.winner).length}">0</b><small>von 127 Spielen gespielt</small></div>
          <div><b>£1 Mio.</b><small>für den Weltmeister</small></div>
        </div>
      </div>
      ${board}
    </div>
  </section>

  <div class="wrap">
    ${live.length ? `<section class="block"><h2 class="h"><span class="badge live"><i></i>LIVE</span> Jetzt am Board</h2>
      <div class="cards">${live.map((m, i) => matchCard(S, m, i)).join('')}</div></section>` : ''}

    <section class="block">
      <div class="h-row"><h2 class="h">${tDay ? 'Heute' : 'Nächster Spieltag'} <small>${showDay ? fmtDay(showDay.date) : ''}</small></h2>
        <a class="more" href="#/plan">Ganzer Spielplan →</a></div>
      ${!tDay && showDay ? `<p class="note">Heute ist spielfrei. Weiter geht's ${fmtDay(showDay.date)}.</p>` : ''}
      ${showDay ? showDay.sessions.map(s => `<h3 class="sess">${esc(s.name)} · ab ${fmtTime(s.start)} Uhr</h3>
        <div class="rows">${s.matches.filter(m => !live.includes(m)).map((m, i) => matchRow(S, m, i)).join('') || '<p class="note">Alle Spiele dieser Session laufen gerade oder sind oben zu sehen.</p>'}</div>`).join('') : '<p class="note">Das Turnier ist vorbei.</p>'}
    </section>

    <section class="block">
      <div class="h-row"><h2 class="h">${flag('GER')} Deutsche im Turnier</h2><a class="more" href="#/plan?de">Nur deutsche Spiele →</a></div>
      <div class="gchips">${germans(S)}</div>
    </section>

    <section class="block">
      <div class="h-row"><h2 class="h">★ Deine Favoriten</h2><a class="more" href="#/spieler">Favoriten wählen →</a></div>
      ${favNext.length ? `<div class="rows">${favNext.map((m, i) => matchRow(S, m, i)).join('')}</div>`
        : favs.length ? `<p class="note">Deine Favoriten haben gerade kein offenes Spiel.</p>`
        : `<div class="hint rise"><b>Tippe bei einem Spieler auf ★</b><span>Dann siehst du hier immer sein nächstes Spiel, und im Spielplan kannst du nach Favoriten filtern.</span></div>`}
    </section>

    <section class="block two">
      <div>
        <div class="h-row"><h2 class="h">Titelchancen</h2><a class="more" href="#/stats">Alle →</a></div>
        <p class="note small">Laut Prognose-Modell: 4.000 Simulationen des restlichen Turnierbaums.</p>
        <div class="title-odds">${S.title ? S.title.slice(0, 8).map((x, i) => {
          const p = T.players[x.name];
          return `<a class="todd rise" style="--i:${i}" href="#/spieler/${p.slug}">${avatar(p, 'sm')}<span class="tn">${playerName(T, x.name, { link: false })}</span>
            <span class="tbar"><i style="--w:${Math.max(2, x.p / S.title[0].p * 100)}%"></i></span><b>${pct(x.p, x.p < 0.1 ? 1 : 0)}</b></a>`;
        }).join('') : '<p class="note">Wird berechnet …</p>'}</div>
      </div>
      <div>
        <h2 class="h">Letzte Ergebnisse</h2>
        <div class="rows">${recent.map((m, i) => matchRow(S, m, i)).join('')}</div>
      </div>
    </section>
  </div>`;
}

export function mount(root) {
  clearInterval(timer);
  const cd = root.querySelector('[data-countdown]');
  const tick = () => {
    if (!cd || !cd.isConnected) return clearInterval(timer);
    let s = Math.max(0, Math.round((+cd.dataset.countdown - Date.now()) / 1000));
    const d = Math.floor(s / 86400); s %= 86400;
    const h = Math.floor(s / 3600); s %= 3600;
    const m = Math.floor(s / 60); s %= 60;
    const box = (v, l) => `<div><b>${String(v).padStart(2, '0')}</b><small>${l}</small></div>`;
    cd.innerHTML = (d ? box(d, 'Tage') : '') + box(h, 'Std') + box(m, 'Min') + box(s, 'Sek');
  };
  if (cd) { tick(); timer = setInterval(tick, 1000); }
  import('../ui.js').then(u => u.countUp(root));
}
