import { esc, fmtDay, fmtTime, todayISO, pct, store, avatar, photo, surname, countUp } from '../ui.js';
import { ROUND_NAMES, ROUND_SHORT } from '../data.js';
import { poster, matchList, stateOf, playerName, playerTile, sideLabel, liveBadge } from '../components.js';

let timer = 0;

function germans(S) {
  return Object.values(S.T.players).filter(p => p.country === 'GER')
    .sort((a, b) => a.out - b.out || b.matches.length - a.matches.length || (a.seed || 99) - (b.seed || 99))
    .map((p, i) => {
      const last = p.matches[p.matches.length - 1], nx = p.matches.find(m => !m.winner);
      let info = 'weiter';
      if (p.out) info = `raus in ${ROUND_NAMES[last?.k] || 'Runde 1'}`;
      else if (nx) info = `gegen ${surname(nx.p1 === p.name ? (nx.p2 || sideLabel(nx, 2)) : (nx.p1 || sideLabel(nx, 1)))}`;
      return playerTile(p, info, i);
    }).join('');
}

// Fortschritt des Turniers, Runde für Runde
function track(T) {
  return `<ol class="track">${[1, 2, 3, 4, 5, 6, 7].map(k => {
    const ms = T.matches.filter(m => m.k === k), d = ms.filter(m => m.winner).length;
    const cls = d === ms.length ? 'full' : d || k === 1 || T.matches.filter(m => m.k === k - 1).every(m => m.winner) ? 'cur' : '';
    return `<li class="${cls}"><i><u style="--w:${d / ms.length * 100}%"></u></i><b><span>${ROUND_NAMES[k]}</span><abbr title="${ROUND_NAMES[k]}">${ROUND_SHORT[k]}</abbr></b><small>${d}/${ms.length}</small></li>`;
  }).join('')}</ol>`;
}

function hero(S, live, next) {
  const T = S.T;
  if (T.champion) {
    const p = T.players[T.champion];
    return `<section class="profile champ"><div class="pics">${photo(p, { big: true, cls: 'solo' })}</div><div class="wrap pin"><div class="pbot">
      <p class="lead">Weltmeister 2027</p><h1 class="mega">${esc(p.name)}</h1></div></div><a class="cover" href="#/spieler/${p.slug}" aria-label="Zum Profil"></a></section>`;
  }
  if (live.length) return poster(S, live[0], { top: `${liveBadge}<span>${ROUND_NAMES[live[0].k]} im Ally Pally</span>` });
  if (!next) return '';
  const today = next.date === todayISO();
  const cd = `<div class="countdown" data-countdown="${next.est.getTime()}"></div>`;
  return poster(S, next, { top: `<span><b>Als Nächstes</b> ${today ? 'heute' : fmtDay(next.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ${ROUND_NAMES[next.k]}</span>`, extra: cd });
}

export function render(S) {
  const T = S.T, today = todayISO();
  const live = T.matches.filter(m => stateOf(S, m) === 'live');
  const next = T.matches.filter(m => stateOf(S, m) === 'upcoming' && m.p1 && m.p2).sort((a, b) => a.est - b.est)[0];
  const tDay = T.days.find(d => d.date === today);
  const day = tDay || T.days.find(d => d.date > today);
  const favs = [...store.favs].map(n => T.players[n]).filter(Boolean);
  const favNext = [...new Set(favs.map(p => p.matches.find(m => !m.winner)).filter(Boolean))].sort((a, b) => a.no - b.no);
  const recent = T.matches.filter(m => m.winner && m.date !== day?.date).sort((a, b) => b.no - a.no).slice(0, 6);

  return `<h1 class="sr">Darts-WM 2026/27</h1>
  ${hero(S, live, next)}
  <div class="wrap">
    ${track(T)}

    ${live.length > 1 ? `<section class="block"><h2>Auch gerade live</h2>${matchList(S, live.slice(1))}</section>` : ''}

    ${day ? `<section class="block">
      <div class="hrow"><h2>${tDay ? 'Heute' : 'Nächster Spieltag'}</h2><a class="more" href="#/plan">Ganzer Spielplan</a></div>
      ${tDay ? '' : `<p class="note">Heute ist spielfrei. Weiter geht es am ${fmtDay(day.date)}.</p>`}
      <div class="cols">${day.sessions.map(s => `<div><h3>${esc(s.name)} <small>ab ${fmtTime(s.start)} Uhr</small></h3>${matchList(S, s.matches)}</div>`).join('')}</div>
    </section>` : ''}

    <section class="block">
      <div class="hrow"><h2>Die Deutschen</h2><a class="more" href="#/plan?de">Ihre Spiele</a></div>
      <div class="strip">${germans(S)}</div>
    </section>

    <section class="block">
      <div class="hrow"><h2>Deine Favoriten</h2><a class="more" href="#/spieler">Spieler wählen</a></div>
      ${favNext.length ? matchList(S, favNext, { round: true })
        : `<p class="note">${favs.length ? 'Von deinen Favoriten ist gerade niemand mehr im Rennen.' : 'Öffne einen Spieler und tippe auf den Stern. Dann steht hier immer sein nächstes Spiel.'}</p>`}
    </section>

    <div class="cols block">
      <section>
        <div class="hrow"><h2>Wer holt den Titel?</h2><a class="more" href="#/stats">Alle Chancen</a></div>
        <div class="odds">${S.title ? S.title.slice(0, 6).map((x, i) => `<a class="rise" style="--i:${i}" href="#/spieler/${T.players[x.name].slug}">
            ${avatar(T.players[x.name], 'md')}<span>${playerName(T, x.name, { link: false })}<i><u style="--w:${Math.max(1.5, x.p / S.title[0].p * 100)}%"></u></i></span><b>${pct(x.p, x.p < 0.1 ? 1 : 0)}</b></a>`).join('') : '<div class="skel"></div><div class="skel"></div><div class="skel w60"></div>'}</div>
        <p class="note small">Eigenes Prognose-Modell, 4.000-mal durchgespielt. Keine Wettempfehlung.</p>
      </section>
      ${recent.length ? `<section><div class="hrow"><h2>Letzte Ergebnisse</h2></div>${matchList(S, recent, { round: true })}</section>` : ''}
    </div>
  </div>`;
}

export function mount(root) {
  clearInterval(timer);
  const cd = root.querySelector('[data-countdown]');
  const tick = () => {
    if (!cd?.isConnected) return clearInterval(timer);
    let s = Math.max(0, Math.round((+cd.dataset.countdown - Date.now()) / 1000));
    const d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
    s %= 60;
    cd.innerHTML = [[d, d === 1 ? 'Tag' : 'Tage'], [h, 'Std'], [m, 'Min'], [s, 'Sek']].filter((x, i) => i || d)
      .map(([v, l]) => `<span><b>${String(v).padStart(2, '0')}</b> ${l}</span>`).join('');
  };
  if (cd) { tick(); timer = setInterval(tick, 1000); }
  countUp(root);
}
