// Einstieg: lädt Daten, hält sie aktuell und schaltet zwischen den Ansichten um.
import { fetchWikitext, loadSnapshot, buildTournament } from './data.js';
import { loadImages } from './players.js';
import { fetchDay, matchEvent, liveStatus } from './live.js';
import { titleOdds } from './model.js';
import { todayISO, toast } from './ui.js';
import * as home from './views/home.js';
import * as plan from './views/plan.js';
import * as bracket from './views/bracket.js';
import * as players from './views/players.js';
import * as player from './views/player.js';
import * as match from './views/match.js';
import * as stats from './views/stats.js';

export const S = { T: null, revid: 0, updated: 0, source: null, live: {}, liveEvents: [], title: null, error: null };

const routes = [
  [/^\/?$/, home, 'home'],
  [/^\/plan(?:\?(\w+))?$/, plan, 'plan'],
  [/^\/baum(?:\/(\d))?$/, bracket, 'baum'],
  [/^\/spieler$/, players, 'spieler'],
  [/^\/spieler\/([\w-]+)$/, player, 'spieler'],
  [/^\/spiel\/(\d+)$/, match, 'plan'],
  [/^\/stats$/, stats, 'stats'],
];

const root = document.getElementById('view');
let current = null;

function resolve() {
  const path = location.hash.replace(/^#/, '') || '/';
  for (const [re, view, tab] of routes) {
    const m = re.exec(path);
    if (m) return { view, tab, params: m.slice(1), path };
  }
  return { view: home, tab: 'home', params: [], path: '/' };
}

export function render({ soft = false } = {}) {
  if (!S.T) return;
  const r = resolve();
  const same = current && current.path === r.path;
  const doRender = () => {
    const y = scrollY;
    document.body.classList.toggle('soft', soft && same);
    root.innerHTML = r.view.render(S, ...r.params);
    r.view.mount?.(root, S, ...r.params);
    document.querySelectorAll('[data-tab]').forEach(a => a.classList.toggle('on', a.dataset.tab === r.tab));
    if (soft && same) scrollTo(0, y); else scrollTo(0, 0);
    current = r;
  };
  if (!soft && !same && document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(doRender);
  } else doRender();
  updateStatus();
}

function updateStatus() {
  const el = document.getElementById('status');
  if (!el) return;
  const src = S.source === 'wikipedia' ? (liveStatus.ok ? 'Live' : 'Aktuell') : 'Offline';
  el.innerHTML = `<i class="dot ${S.source === 'wikipedia' ? 'ok' : 'warn'}"></i>${src}`;
  el.title = (S.source === 'wikipedia' ? 'Daten: Wikipedia' : 'Gespeicherter Stand') + (liveStatus.ok ? ' + SofaScore-Liveticker' : '') +
    (S.updated ? ' · aktualisiert ' + new Date(S.updated).toLocaleTimeString('de-DE') : '') + ' · Tippen zum Aktualisieren';
}

async function loadData(first = false) {
  let w;
  try {
    w = await fetchWikitext();
    S.source = 'wikipedia';
  } catch (e) {
    if (!first) return false;
    w = await loadSnapshot();
    S.source = 'snapshot';
    S.error = e.message;
  }
  if (w.revid && w.revid === S.revid) { S.updated = Date.now(); return false; }
  const T = buildTournament(w.text);
  S.T = T; S.revid = w.revid; S.updated = Date.now();
  // Fotos: erst aus dem Zwischenspeicher, fehlende werden nachgeladen
  let imgsDone = false;
  const imgs = loadImages(Object.values(T.players)).then(() => { imgsDone = true; });
  await Promise.race([imgs, new Promise(r => setTimeout(r, first ? 2500 : 8000))]);
  if (!imgsDone) imgs.then(() => { if (S.T === T && current) render({ soft: true }); });
  setTimeout(() => { S.title = titleOdds(T); if (current && ['home', 'stats', 'spieler'].includes(current.tab)) render({ soft: true }); }, 50);
  return true;
}

// Läuft gerade eine Session (oder beginnt bald)?
function sessionActive(now = Date.now()) {
  if (!S.T) return false;
  return S.T.days.some(d => d.sessions.some(s => now > s.start - 15 * 60000 && now < s.start.getTime() + 6.5 * 3600e3));
}

async function pollLive() {
  if (!S.T || !sessionActive()) return false;
  try {
    const now = new Date();
    const dates = new Set([todayISO(now), todayISO(new Date(now - 4 * 3600e3))]);
    const evs = (await Promise.all([...dates].map(d => fetchDay(d).catch(() => [])))).flat();
    S.liveEvents = evs;
    let changed = false;
    for (const m of S.T.matches) {
      const ev = matchEvent(m, evs);
      if (!ev) continue;
      const before = JSON.stringify(S.live[m.no]);
      S.live[m.no] = ev;
      if (before !== JSON.stringify(ev)) changed = true;
    }
    return changed;
  } catch (e) { return false; }
}

let wikiTimer = 0, liveTimer = 0;
function schedule() {
  clearTimeout(wikiTimer); clearTimeout(liveTimer);
  const active = sessionActive();
  wikiTimer = setTimeout(async () => { if (await loadData()) render({ soft: true }); schedule(); }, active ? 60e3 : 10 * 60e3);
  liveTimer = setTimeout(async () => { if (await pollLive()) render({ soft: true }); schedule(); }, active ? 20e3 : 5 * 60e3);
}

document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !S.T) return;
  const a = await loadData(), b = await pollLive();
  if (a || b) render({ soft: true });
  schedule();
});

addEventListener('hashchange', () => render());

// Beim Antippen eines Spielers wandert dessen Foto sanft ins Profil
document.addEventListener('click', e => {
  const src = e.target.closest('a[href^="#/spieler/"]')?.querySelector('.photo, .ava');
  if (!src) return;
  document.querySelectorAll('.photo, .ava').forEach(x => { x.style.viewTransitionName = 'none'; });
  src.style.viewTransitionName = 'player-photo';
}, true);

// Favoriten-Sterne und Tipps überall per Klick
document.addEventListener('click', e => {
  const r = e.target.closest('[data-refresh]');
  if (r) {
    e.preventDefault();
    toast('Aktualisiere …');
    Promise.all([loadData(), pollLive()]).then(() => { render({ soft: true }); toast('Daten sind aktuell'); });
  }
});

(async function start() {
  try {
    await loadData(true);
    await pollLive();
  } catch (e) {
    root.innerHTML = `<div class="wrap"><div class="empty"><h2>Daten konnten nicht geladen werden</h2><p>${e.message}</p><button class="btn" onclick="location.reload()">Nochmal versuchen</button></div></div>`;
    return;
  }
  document.body.classList.add('ready');
  render();
  schedule();
  if (S.source === 'snapshot') toast('Offline: Ergebnisse vom letzten gespeicherten Stand');
})();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
