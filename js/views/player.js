import { esc, flag, avatar, countryName, store, num, pct, toast, fmtDay, fmtTime, surname } from '../ui.js';
import { ROUND_NAMES, ROUND_SHORT } from '../data.js';
import { strength, priorAvg, predict } from '../model.js';
import { loadDetails } from '../players.js';
import { INSIGHTS } from '../insights.js';
import { playerName, sideLabel, stateOf, scoreOf } from '../components.js';

const GROUPS = { oom: 'über die Weltrangliste', protour: 'über die Pro-Tour-Rangliste', intl: 'über ein internationales Qualifikationsturnier' };

function journey(S, p) {
  const T = S.T;
  return p.matches.map((m, i) => {
    const me = m.p1 === p.name ? 1 : 2;
    const oppName = me === 1 ? m.p2 : m.p1;
    const opp = oppName || sideLabel(m, me === 1 ? 2 : 1);
    const st = stateOf(S, m), sc = scoreOf(S, m);
    const res = m.winner ? (m.winner === me ? 'S' : 'N') : st === 'live' ? 'L' : '';
    const score = sc ? `${sc.sets[me - 1]}:${sc.sets[2 - me]}` : '';
    const avg = me === 1 ? m.avg1 : m.avg2;
    return `<a class="jrow rise" style="--i:${i}" href="#/spiel/${m.no}">
      <span class="jr">${ROUND_SHORT[m.k]}</span>
      <span class="jres ${res}">${{ S: 'Sieg', N: 'Aus', L: 'Live', '': fmtDay(m.date, { day: 'numeric', month: 'numeric' }) }[res]}</span>
      <span class="jo">vs. ${oppName ? playerName(T, oppName, { link: false }) : `<i>${esc(opp)}</i>`}</span>
      <b class="js">${score}</b><small>${avg ? 'Ø ' + num(avg) : ''}</small></a>`;
  }).join('');
}

export function render(S, slug) {
  const T = S.T, p = T.bySlug[slug];
  if (!p) return `<div class="wrap page"><div class="empty"><h2>Spieler nicht gefunden</h2><a class="btn" href="#/spieler">Zur Spielerliste</a></div></div>`;
  const next = p.matches.find(m => !m.winner);
  const fav = store.favs.has(p.name);
  const title = S.title?.find(x => x.name === p.name);
  const str = strength(p);
  let nextHtml = '';
  if (next && !p.out) {
    const oppN = next.p1 === p.name ? next.p2 : next.p1;
    const opp = T.players[oppN];
    const pr = opp ? predict(p, opp, next.k) : null;
    nextHtml = `<a class="nextm rise" href="#/spiel/${next.no}">
      <small>Nächstes Spiel · ${ROUND_NAMES[next.k]}</small>
      <b>vs. ${opp ? esc(opp.name) : esc(sideLabel(next, next.p1 === p.name ? 2 : 1))}</b>
      <span>${fmtDay(next.date, { weekday: 'short', day: 'numeric', month: 'long' })}, ca. ${fmtTime(next.est)} Uhr</span>
      ${pr ? `<em>Siegchance laut Modell: <b>${pct(pr.win)}</b></em>` : ''}</a>`;
  }
  return `<section class="phero" style="--h:${[...p.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360}">
    <div class="wrap phero-in">
      <div class="phero-img">${avatar(p, 'hero')}</div>
      <div class="phero-txt">
        <a class="back" href="#/spieler">← Alle Spieler</a>
        <p class="kicker">${flag(p.country)} ${esc(countryName(p.country))}${p.seed ? ` · Setzplatz ${p.seed}` : ''}</p>
        <h1>${esc(p.name)}</h1>
        <p class="nick" id="nick"></p>
        <div class="ptags">
          <span class="ptag ${p.out ? 'out' : 'in'}">${p.out ? 'Ausgeschieden' : T.champion === p.name ? 'Weltmeister 🏆' : 'Noch im Turnier'}</span>
          ${title && !p.out ? `<span class="ptag">Titelchance ${pct(title.p, title.p < 0.1 ? 1 : 0)}</span>` : ''}
          <button class="favbtn ${fav ? 'on' : ''}" id="fav" aria-pressed="${fav}">${fav ? '★ Favorit' : '☆ Als Favorit merken'}</button>
        </div>
      </div>
    </div>
  </section>
  <div class="wrap page">
    ${nextHtml}
    <div class="pgrid2">
      <section class="block">
        <h2 class="h">Steckbrief</h2>
        <div class="facts" id="facts"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>
      </section>
      <section class="block">
        <h2 class="h">Form &amp; Stärke</h2>
        <div class="meters">
          <div class="meter"><span>Modell-Stärke (erwarteter Average)</span><b data-count="${str.toFixed(2)}" data-dec="2">0</b>
            <div class="mbar"><i style="--w:${Math.min(100, Math.max(4, (str - 80) / 25 * 100))}%"></i></div></div>
          <div class="meter"><span>Average bei dieser WM</span><b>${p.tAvg ? num(p.tAvg) : '–'}</b>
            <div class="mbar g"><i style="--w:${p.tAvg ? Math.min(100, Math.max(4, (p.tAvg - 80) / 25 * 100)) : 0}%"></i></div></div>
          <div class="meter"><span>Bester Average bei dieser WM</span><b>${p.best ? num(p.best) : '–'}</b>
            <div class="mbar y"><i style="--w:${p.best ? Math.min(100, Math.max(4, (p.best - 80) / 25 * 100)) : 0}%"></i></div></div>
        </div>
        <p class="note small">Startwert ${num(priorAvg(p))}, ${p.oomRank ? `abgeleitet aus Weltranglistenplatz ${p.oomRank}` : `geschätzt, weil qualifiziert ${GROUPS[p.group]}`}. Verfeinert mit ${p.avgs.length} WM-Spiel${p.avgs.length === 1 ? '' : 'en'}.</p>
      </section>
    </div>
    ${INSIGHTS[p.name] ? `<section class="block"><h2 class="h">Einordnung</h2><blockquote class="insight rise">${esc(INSIGHTS[p.name])}</blockquote><p class="note small">Zusammengefasst aus dem WM-Artikel bei Wikipedia.</p></section>` : ''}
    <section class="block"><h2 class="h">WM-Weg 2026/27</h2><div class="journey">${journey(S, p)}</div>
      <p class="note small">Qualifiziert ${GROUPS[p.group]}.</p></section>
    <section class="block" id="biob"><h2 class="h">Biografie</h2><div id="bio"><div class="skel"></div><div class="skel w60"></div></div></section>
  </div>`;
}

export async function mount(root, S, slug) {
  const p = S.T.bySlug[slug];
  if (!p) return;
  root.querySelector('#fav').addEventListener('click', e => {
    const on = store.toggleFav(p.name);
    e.currentTarget.classList.toggle('on', on);
    e.currentTarget.setAttribute('aria-pressed', on);
    e.currentTarget.textContent = on ? '★ Favorit' : '☆ Als Favorit merken';
    toast(on ? `${surname(p.name)} ist jetzt Favorit` : 'Aus Favoriten entfernt');
  });
  import('../ui.js').then(u => u.countUp(root));
  const facts = root.querySelector('#facts'), bio = root.querySelector('#bio');
  const d = await loadDetails(p);
  if (!facts.isConnected) return;
  const rows = [];
  if (d?.birth) {
    const age = Math.floor((Date.now() - d.birth) / 31557600000);
    rows.push(['Alter', `${age} Jahre <small>(${d.birth.toLocaleDateString('de-DE', { timeZone: 'UTC' })})</small>`]);
  }
  if (d?.home) rows.push(['Herkunft', esc(d.home)]);
  if (d?.music) rows.push(['Walk-on-Song', esc(d.music)]);
  if (d?.darts) rows.push(['Darts', esc(d.darts)]);
  if (d?.hand) rows.push(['Wurfhand', d.hand]);
  if (d?.since) rows.push(['Spielt seit', esc(d.since)]);
  if (d?.wc) rows.push(['Beste WM', esc(d.wc)]);
  rows.push(['Qualifikation', p.oomRank ? `Weltrangliste Platz ${p.oomRank}` : p.group === 'protour' ? `Pro Tour (Platz ${p.listRank} der Nachrücker)` : 'Internationale Qualifikation']);
  facts.innerHTML = rows.map(([k, v], i) => `<div class="fact rise" style="--i:${i}"><span>${k}</span><b>${v}</b></div>`).join('');
  const nick = root.querySelector('#nick');
  if (d?.nickname) { nick.textContent = `„${d.nickname}“`; nick.classList.add('in'); }
  if (d?.bio) {
    const credit = p.imgFile ? ` · Foto: <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.imgFile)}" target="_blank" rel="noopener">Wikimedia Commons</a>` : '';
    bio.innerHTML = `<p class="bio rise">${esc(d.bio)}</p><p class="note small">Quelle: <a href="${esc(d.url)}" target="_blank" rel="noopener">Wikipedia (${d.bioLang === 'de' ? 'deutsch' : 'englisch'})</a>${credit}</p>`;
  } else if (!p.wiki) {
    bio.innerHTML = '<p class="note">Zu diesem Spieler gibt es noch keinen Wikipedia-Artikel.</p>';
  } else bio.innerHTML = '<p class="note">Biografie konnte gerade nicht geladen werden.</p>';
}
