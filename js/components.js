// Wiederverwendbare Bausteine: Spielkarten, Namen, Wahrscheinlichkeits-Balken.
import { esc, flag, avatar, surname, fmtTime, pct, num, store } from './ui.js';
import { ROUND_NAMES, ROUND_SHORT, matchState } from './data.js';
import { predict } from './model.js';

export const isDE = (T, m) => [m.p1, m.p2, ...(m.cand1 || []), ...(m.cand2 || [])].some(n => T.players[n]?.country === 'GER');
export const isFav = m => [m.p1, m.p2, ...(m.cand1 || []), ...(m.cand2 || [])].some(n => store.favs.has(n));

// Text für einen noch unbekannten Spieler
export function sideLabel(m, side) {
  const p = side === 1 ? m.p1 : m.p2;
  if (p) return p;
  const c = (side === 1 ? m.cand1 : m.cand2) || [];
  if (c.length && c.length <= 2) return c.map(surname).join(' / ');
  if (!m.j || m.k <= 1) return 'offen';
  const child = 2 * m.j - 2 + side;
  const k = m.k - 1;
  if (k === 3) return `Sieger Spiel ${96 + child}`;
  return `Sieger ${ROUND_SHORT[k]} ${child}`;
}

export function playerName(T, name, { link = true, seed = true, short = false } = {}) {
  const p = T.players[name];
  if (!p) return `<span class="pn tbd">${esc(name)}</span>`;
  const sd = seed && p.seed ? `<sup class="seed">${p.seed}</sup>` : '';
  const fav = store.favs.has(name) ? '<i class="star-mini" aria-label="Favorit">★</i>' : '';
  const txt = esc(short ? surname(name) : name);
  const inner = `${flag(p.country)}<span class="nm">${txt}</span>${sd}${fav}`;
  return link ? `<a class="pn" href="#/spieler/${p.slug}">${inner}</a>` : `<span class="pn">${inner}</span>`;
}

export function stateOf(S, m) { return matchState(m, S.T, Date.now(), S.live[m.no]); }

// Spielstand inkl. Live-Daten
export function scoreOf(S, m) {
  const ev = S.live[m.no];
  if (m.score) return { sets: m.score, legs: null, src: 'wiki' };
  if (ev && ev.status !== 'notstarted') return { sets: ev.sets, legs: ev.legs, src: 'live', setScores: ev.setScores };
  if (m.sets && m.sets.length) {
    const s = [0, 0];
    m.sets.forEach(([a, b]) => { if (a > b) s[0]++; else if (b > a) s[1]++; });
    return { sets: s, legs: null, src: 'wiki' };
  }
  return null;
}

const badge = (st, m) => ({
  live: '<span class="badge live"><i></i>LIVE</span>',
  done: '<span class="badge done">Ende</span>',
  pending: '<span class="badge">Ergebnis folgt</span>',
  upcoming: `<span class="badge time">${fmtTime(m.est)}</span>`,
}[st]);

// Kompakte Zeile (Spielplan)
export function matchRow(S, m, i = 0) {
  const T = S.T, st = stateOf(S, m), sc = scoreOf(S, m);
  const w = m.winner;
  const side = n => {
    const name = n === 1 ? m.p1 : m.p2;
    const p = T.players[name];
    const avg = n === 1 ? m.avg1 : m.avg2;
    const cls = w ? (w === n ? 'win' : 'lose') : '';
    return `<div class="side ${cls}">
      ${avatar(p, 'sm')}
      <span class="who">${name ? playerName(T, name, { link: false }) : `<span class="pn tbd">${esc(sideLabel(m, n))}</span>`}
      ${avg ? `<small class="avg">Ø ${num(avg)}</small>` : ''}</span>
      <b class="sc">${sc ? sc.sets[n - 1] : ''}</b>
    </div>`;
  };
  const de = isDE(T, m) ? ' de' : '', fav = isFav(m) ? ' fav' : '';
  return `<a class="mrow rise ${st}${de}${fav}" href="#/spiel/${m.no}" style="--i:${i}">
    <div class="mmeta"><span class="rnd">${ROUND_SHORT[m.k]}</span>${badge(st, m)}</div>
    <div class="msides">${side(1)}${side(2)}</div>
    ${st === 'live' && sc?.legs ? `<div class="legs">Legs ${sc.legs[0]}:${sc.legs[1]}</div>` : ''}
  </a>`;
}

// Große Karte (Startseite)
export function matchCard(S, m, i = 0) {
  const T = S.T, st = stateOf(S, m), sc = scoreOf(S, m);
  const p1 = T.players[m.p1], p2 = T.players[m.p2];
  let pr = null;
  if (p1 && p2 && st !== 'done') pr = predict(p1, p2, m.k, sc && st === 'live' ? { sets: sc.sets, legs: sc.legs } : null);
  const chance = pr ? (pr.liveWin ?? pr.win) : null;
  const side = (n, p) => `<div class="cside ${m.winner ? (m.winner === n ? 'win' : 'lose') : ''}">
      ${avatar(p, 'lg')}
      <div class="cname">${p ? playerName(T, p.name, { link: false }) : `<span class="pn tbd">${esc(sideLabel(m, n))}</span>`}</div>
    </div>`;
  return `<a class="mcard rise ${st}" href="#/spiel/${m.no}" style="--i:${i}">
    <div class="ctop"><span>${ROUND_NAMES[m.k]}</span>${badge(st, m)}</div>
    <div class="cbody">
      ${side(1, p1)}
      <div class="cscore">${sc ? `<b class="bump">${sc.sets[0]}</b><i>:</i><b class="bump">${sc.sets[1]}</b>` : '<span class="vs">VS</span>'}
        ${st === 'live' && sc?.legs ? `<small>Legs ${sc.legs[0]}:${sc.legs[1]}</small>` : ''}
      </div>
      ${side(2, p2)}
    </div>
    ${chance != null ? probBar(chance, st === 'live' ? 'Live-Siegchance' : 'Siegchance laut Modell', p1, p2) : ''}
  </a>`;
}

export function probBar(p, label, p1, p2) {
  const a = Math.round(p * 100);
  return `<div class="prob">
    <div class="plabel"><span>${p1 ? esc(surname(p1.name)) : ''} <b>${a} %</b></span><small>${esc(label)}</small><span><b>${100 - a} %</b> ${p2 ? esc(surname(p2.name)) : ''}</span></div>
    <div class="pbar"><i style="--w:${a}%"></i></div>
  </div>`;
}

export const pctTxt = pct;
