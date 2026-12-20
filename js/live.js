// Live-Daten (Spielstand, Legs, Statistik, Quoten, Fan-Tipps) über die öffentlich
// erreichbare, aber inoffizielle SofaScore-Schnittstelle. Kann jederzeit ausfallen:
// Dann läuft die App einfach mit den Wikipedia-Daten weiter.
import { normName } from './parse.js';

const BASE = 'https://api.sofascore.com/api/v1';
let blockedUntil = 0;
export const liveStatus = { ok: null, last: null, error: null };

async function get(path) {
  if (Date.now() < blockedUntil) throw new Error('pausiert');
  try {
    const r = await fetch(BASE + path, { credentials: 'omit' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('HTTP ' + r.status);
    liveStatus.ok = true; liveStatus.last = Date.now(); liveStatus.error = null;
    return await r.json();
  } catch (e) {
    liveStatus.ok = false; liveStatus.error = e.message;
    blockedUntil = Date.now() + 5 * 60000; // nach Fehler 5 Minuten Ruhe
    throw e;
  }
}

const lastName = n => normName(n).split(' ').slice(-1)[0];
const isWM = ev => {
  const t = `${ev.tournament?.name || ''} ${ev.tournament?.uniqueTournament?.name || ''}`;
  return /world ch/i.test(t) && !/wdf|women|youth|senior|bdo/i.test(t);
};

function mapEvent(ev) {
  const hs = ev.homeScore || {}, as = ev.awayScore || {};
  const sets = [hs.current ?? 0, as.current ?? 0];
  let legs = null;
  const cur = sets[0] + sets[1] + 1;
  if (ev.status?.type === 'inprogress' && hs[`period${cur}`] != null) legs = [hs[`period${cur}`] || 0, as[`period${cur}`] || 0];
  const setScores = [];
  for (let i = 1; i <= 13; i++) {
    if (hs[`period${i}`] == null) break;
    setScores.push([hs[`period${i}`], as[`period${i}`]]);
  }
  return {
    id: ev.id,
    home: ev.homeTeam?.name || '', away: ev.awayTeam?.name || '',
    status: ev.status?.type, statusText: ev.status?.description,
    sets, legs, setScores, winnerCode: ev.winnerCode || null,
    start: ev.startTimestamp ? ev.startTimestamp * 1000 : null,
  };
}

// Alle WM-Spiele eines Tages (Datum in deutscher Zeit, Format JJJJ-MM-TT)
export async function fetchDay(date) {
  const j = await get(`/sport/darts/scheduled-events/${date}`);
  return (j?.events || []).filter(isWM).map(mapEvent);
}

export async function fetchLiveNow() {
  const j = await get('/sport/darts/events/live');
  return (j?.events || []).filter(isWM).map(mapEvent);
}

// Sucht das passende SofaScore-Spiel; dreht Werte, falls Heim/Auswärts vertauscht sind
export function matchEvent(m, events) {
  if (!m.p1 || !m.p2) return null;
  const a = lastName(m.p1), b = lastName(m.p2);
  for (const ev of events) {
    const h = normName(ev.home), w = normName(ev.away);
    if (h.endsWith(a) && w.endsWith(b)) return { ...ev, flipped: false };
    if (h.endsWith(b) && w.endsWith(a)) {
      const sw = x => (x ? [x[1], x[0]] : x);
      return { ...ev, flipped: true, sets: sw(ev.sets), legs: sw(ev.legs), setScores: ev.setScores.map(sw), winnerCode: ev.winnerCode ? 3 - ev.winnerCode : null };
    }
  }
  return null;
}

const fracToDec = f => {
  if (!f) return null;
  const [n, d] = String(f).split('/').map(Number);
  return d ? n / d + 1 : null;
};

// Zusatzinfos: Quoten, Fan-Abstimmung, Statistik
export async function fetchExtras(ev) {
  const out = { odds: null, votes: null, stats: null };
  const flip = x => (ev.flipped ? [x[1], x[0]] : x);
  const [odds, votes, stats] = await Promise.allSettled([
    get(`/event/${ev.id}/odds/1/all`),
    get(`/event/${ev.id}/votes`),
    get(`/event/${ev.id}/statistics`),
  ]);
  if (odds.status === 'fulfilled' && odds.value?.markets) {
    const mk = odds.value.markets.find(m => m.marketId === 1 || /full time|winner|match/i.test(m.marketName || '')) || odds.value.markets[0];
    const c1 = mk?.choices?.find(c => c.name === '1'), c2 = mk?.choices?.find(c => c.name === '2');
    if (c1 && c2) out.odds = flip([fracToDec(c1.fractionalValue), fracToDec(c2.fractionalValue)]);
  }
  if (votes.status === 'fulfilled' && votes.value?.vote) {
    const v = votes.value.vote;
    if (v.vote1 != null && v.vote2 != null) out.votes = flip([v.vote1, v.vote2]);
  }
  if (stats.status === 'fulfilled' && stats.value?.statistics) {
    const all = stats.value.statistics.find(s => s.period === 'ALL') || stats.value.statistics[0];
    out.stats = [];
    for (const g of all?.groups || []) for (const it of g.statisticsItems || []) {
      out.stats.push({ name: it.name, v: flip([it.home, it.away]) });
    }
  }
  return out;
}
