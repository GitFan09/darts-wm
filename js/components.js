// Wiederverwendbare Bausteine: Spielkarten, Namen, Wahrscheinlichkeits-Balken.
import { esc, flag, avatar, photo, surname, fmtTime, num, store } from './ui.js';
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
  const sd = seed && p.seed ? `<span class="seed">${p.seed}</span>` : '';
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

// Sieger (1/2), auch wenn Wikipedia noch hinterherhinkt
export const winnerOf = (S, m) => m.winner || (S.live[m.no]?.status === 'finished' ? S.live[m.no].winnerCode : null);

export const liveBadge = '<span class="lv"><i></i>Live</span>';
const when = (st, m) => ({
  live: liveBadge,
  done: '<span class="when">Ende</span>',
  pending: '<span class="when">folgt</span>',
  upcoming: `<span class="when time">${fmtTime(m.est)}</span>`,
}[st]);

// Merkt sich Spielstände, damit nur eine echte Änderung animiert wird
const seen = new Map();
function changed(key, val) {
  const old = seen.get(key);
  seen.set(key, val);
  return old !== undefined && old !== val;
}

// Zeile in einer Spielliste
export function matchRow(S, m, i = 0, { round = false } = {}) {
  const T = S.T, st = stateOf(S, m), sc = scoreOf(S, m), w = winnerOf(S, m);
  const side = n => {
    const name = n === 1 ? m.p1 : m.p2, avg = n === 1 ? m.avg1 : m.avg2;
    const hit = sc && changed(`r${m.no}-${n}`, sc.sets[n - 1]) ? 'hit' : '';
    return `<span class="side ${w ? (w === n ? 'win' : 'lose') : ''}">
      ${avatar(T.players[name], 'sm')}
      ${name ? playerName(T, name, { link: false }) : `<span class="pn tbd">${esc(sideLabel(m, n))}</span>`}
      <small>${avg ? num(avg) : ''}</small>
      ${st === 'live' && sc?.legs ? `<em>${sc.legs[n - 1]}</em>` : ''}
      <b class="${hit}">${sc ? sc.sets[n - 1] : ''}</b></span>`;
  };
  return `<a class="row rise ${st}" href="#/spiel/${m.no}" style="--i:${i}">
    <span class="meta">${when(st, m)}${round ? `<small>${ROUND_SHORT[m.k]}</small>` : ''}</span>
    <span class="sides">${side(1)}${side(2)}</span></a>`;
}

export const matchList = (S, ms, opt) => `<div class="list">${ms.map((m, i) => matchRow(S, m, i, opt)).join('')}</div>`;

// Plakat: zwei große Fotos, dazwischen Spielstand oder Uhrzeit
export function poster(S, m, { link = true, top = '', extra = '' } = {}) {
  const T = S.T, st = stateOf(S, m), sc = scoreOf(S, m), w = winnerOf(S, m);
  const p1 = T.players[m.p1], p2 = T.players[m.p2];
  let pr = null;
  if (p1 && p2 && st !== 'done' && st !== 'pending') pr = predict(p1, p2, m.k, sc && st === 'live' ? { sets: sc.sets, legs: sc.legs } : null);
  const name = (n, p) => {
    const sur = p ? surname(p.name) : sideLabel(m, n), avg = n === 1 ? m.avg1 : m.avg2;
    return `<${p && !link ? `a href="#/spieler/${p.slug}"` : 'div'} class="pname ${w ? (w === n ? 'win' : 'lose') : ''}">
      <small>${p ? `${flag(p.country)} ${esc(p.name.slice(0, p.name.length - sur.length).trim())}` : 'Noch offen'}</small>
      <b class="${sur.length > 11 ? 'long' : ''}">${esc(sur)}</b>
      ${avg ? `<span>Average ${num(avg)}</span>` : p ? `<span>${p.seed ? `Setzplatz ${p.seed}` : 'ungesetzt'}</span>` : ''}
    </${p && !link ? 'a' : 'div'}>`;
  };
  const digit = n => `<b class="${changed(`p${m.no}-${n}`, sc.sets[n - 1]) ? 'hit' : ''}">${sc.sets[n - 1]}</b>`;
  const mid = sc ? `<div class="big">${digit(1)}<i>:</i>${digit(2)}</div>${st === 'live' && sc.legs ? `<span>Legs ${sc.legs[0]}:${sc.legs[1]}</span>` : ''}`
    : st === 'live' ? '<div class="big sm">läuft</div>'
    : st === 'pending' ? '<div class="big sm">folgt</div>'
    : `<div class="big sm">${fmtTime(m.est)}</div><span>ungefähr</span>`;
  return `<section class="poster ${st}">
    <div class="pics">${photo(p1, { big: true, cls: 'l' })}${photo(p2, { big: true, cls: 'r' })}</div>
    <div class="wrap pin">
      <div class="ptop">${top}</div>
      <div class="pbot">
        <div class="score">${mid}</div>
        <div class="names">${name(1, p1)}${name(2, p2)}</div>
        ${pr && link ? probBar(pr.liveWin ?? pr.win, pr.liveWin != null ? 'Siegchance nach aktuellem Stand' : 'Siegchance laut Modell', p1, p2) : ''}
        ${extra}
      </div>
    </div>
    ${link ? `<a class="cover" href="#/spiel/${m.no}" aria-label="Details zu diesem Spiel"></a>` : ''}
  </section>`;
}

// Foto-Kachel eines Spielers
export function playerTile(p, sub, i = 0) {
  return `<a class="tile rise ${p.out ? 'out' : ''}" style="--i:${Math.min(i, 16)}" href="#/spieler/${p.slug}">
    ${photo(p)}
    ${p.seed ? `<span class="tseed">${p.seed}</span>` : ''}${store.favs.has(p.name) ? '<span class="tfav" aria-label="Favorit">★</span>' : ''}
    <span class="tcap"><b>${flag(p.country)}${esc(surname(p.name))}</b><small>${esc(sub)}</small></span></a>`;
}

export function probBar(p, label, p1, p2) {
  const a = Math.round(p * 100);
  return `<div class="prob">
    <div class="plabel"><b>${a} %</b><small>${esc(label)}</small><b>${100 - a} %</b></div>
    <div class="pbar" role="img" aria-label="${p1 ? esc(surname(p1.name)) : ''} ${a} %, ${p2 ? esc(surname(p2.name)) : ''} ${100 - a} %"><i style="--w:${a}%"></i></div>
  </div>`;
}
