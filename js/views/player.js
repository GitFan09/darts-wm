import { esc, flag, photo, countryName, store, num, pct, toast, fmtDay, fmtTime, surname } from '../ui.js';
import { ROUND_NAMES } from '../data.js';
import { strength, priorAvg, predict } from '../model.js';
import { loadDetails } from '../players.js';
import { INSIGHTS } from '../insights.js';
import { matchList, sideLabel, stateOf, probBar, liveBadge } from '../components.js';

const GROUPS = { oom: 'über die Weltrangliste', protour: 'über die Pro-Tour-Rangliste', intl: 'über ein internationales Qualifikationsturnier' };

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
      <small>Nächstes Spiel, ${ROUND_NAMES[next.k]}</small>
      <b>${stateOf(S, next) === 'live' ? liveBadge : ''}gegen ${opp ? esc(opp.name) : esc(sideLabel(next, next.p1 === p.name ? 2 : 1))}</b>
      <span>${fmtDay(next.date, { weekday: 'long', day: 'numeric', month: 'long' })}, ca. ${fmtTime(next.est)} Uhr</span>
      ${pr ? probBar(pr.win, 'Siegchance laut Modell', p, opp) : ''}</a>`;
  }
  const bar = (label, v, cls = '') => `<div class="${cls}"><span>${label}</span><b>${v ? num(v) : '–'}</b><i><u style="--w:${v ? Math.min(100, Math.max(4, (v - 75) / 35 * 100)) : 0}%"></u></i></div>`;
  return `<section class="profile">
    <div class="pics">${photo(p, { big: true, cls: 'solo' })}</div>
    <div class="wrap pin">
      <div class="ptop"><a class="back" href="#/spieler">Alle Spieler</a></div>
      <div class="pbot">
        <p class="lead">${flag(p.country)} ${esc(countryName(p.country))}${p.seed ? `, Setzplatz ${p.seed}` : ''}</p>
        <h1 class="mega">${esc(p.name)}</h1>
        <p class="nick" id="nick"></p>
        <div class="ptags">
          <button class="fav ${fav ? 'on' : ''}" id="fav" aria-pressed="${fav}">${fav ? '★ Favorit' : '☆ Als Favorit merken'}</button>
          <span class="${p.out ? '' : 'in'}">${p.out ? `Ausgeschieden in ${ROUND_NAMES[p.matches[p.matches.length - 1]?.k || 1]}` : T.champion === p.name ? 'Weltmeister' : 'Noch im Turnier'}</span>
          ${title && !p.out ? `<span>Titelchance ${pct(title.p, title.p < 0.1 ? 1 : 0)}</span>` : ''}
        </div>
      </div>
    </div>
  </section>
  <div class="wrap page">
    ${INSIGHTS[p.name] ? `<p class="insight">${esc(INSIGHTS[p.name])}</p>` : ''}
    <div class="cols">
      <section class="block">${nextHtml}<h2>Weg durch die WM</h2>${matchList(S, p.matches, { round: true })}
        <p class="note small">Qualifiziert ${GROUPS[p.group]}.</p></section>
      <section class="block"><h2>Form</h2>
        <div class="meters">${bar('Average bei dieser WM', p.tAvg)}${bar('Bester Average bei dieser WM', p.best)}${bar('Erwarteter Average laut Modell', str, 'soft')}</div>
        <p class="note small">Startwert ${num(priorAvg(p))}, ${p.oomRank ? `abgeleitet aus Weltranglistenplatz ${p.oomRank}` : `geschätzt, weil qualifiziert ${GROUPS[p.group]}`}. Verfeinert mit ${p.avgs.length} WM-Spiel${p.avgs.length === 1 ? '' : 'en'}.</p>
        <h2 class="gap">Steckbrief</h2>
        <dl class="facts" id="facts"><div class="skel"></div><div class="skel"></div><div class="skel w60"></div></dl>
      </section>
    </div>
    <section class="block"><h2>Über ${esc(p.name)}</h2><div id="bio"><div class="skel"></div><div class="skel w60"></div></div></section>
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
  facts.innerHTML = rows.map(([k, v], i) => `<div class="rise" style="--i:${i}"><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const nick = root.querySelector('#nick');
  if (d?.nickname) { nick.textContent = `„${d.nickname}“`; nick.classList.add('in'); }
  if (d?.bio) {
    const credit = p.imgFile ? `. Foto: <a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(p.imgFile)}" target="_blank" rel="noopener">Wikimedia Commons</a>` : '';
    bio.innerHTML = `<p class="bio">${esc(d.bio)}</p><p class="note small">Quelle: <a href="${esc(d.url)}" target="_blank" rel="noopener">Wikipedia (${d.bioLang === 'de' ? 'deutsch' : 'englisch'})</a>${credit}</p>`;
  } else if (!p.wiki) {
    bio.innerHTML = '<p class="note">Zu diesem Spieler gibt es noch keinen Wikipedia-Artikel.</p>';
  } else bio.innerHTML = '<p class="note">Biografie konnte gerade nicht geladen werden.</p>';
}
