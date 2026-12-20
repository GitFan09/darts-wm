// Lädt den Wikipedia-Artikel, parst ihn und baut daraus das Turniermodell der App.
import { parseWikitext } from './parse.js';

export const WIKI_PAGE = '2027_PDC_World_Darts_Championship';
const API = 'https://en.wikipedia.org/w/api.php';

export const ROUND_NAMES = { 1: 'Runde 1', 2: 'Runde 2', 3: 'Runde 3', 4: 'Achtelfinale', 5: 'Viertelfinale', 6: 'Halbfinale', 7: 'Finale' };
export const ROUND_SHORT = { 1: 'R1', 2: 'R2', 3: 'R3', 4: 'AF', 5: 'VF', 6: 'HF', 7: 'F' };
export const SETS_TO_WIN = { 1: 3, 2: 3, 3: 4, 4: 4, 5: 5, 6: 6, 7: 7 };
const MATCH_MINUTES = { 1: 60, 2: 60, 3: 90, 4: 90, 5: 120, 6: 120, 7: 150 };
// Spielnummer = Offset + Knoten im Turnierbaum (ab Runde 3 ist die Reihenfolge fest)
const NO_OFFSET = { 3: 96, 4: 112, 5: 120, 6: 124, 7: 126 };
// Runde-2-Spiele, die bei Wikipedia noch leer sind: ein Spieler aus der jeweiligen Paarung
const R2_ANCHORS = {
  89: 'Damon Heta', 90: 'Michael van Gerwen', 91: 'Ryan Joyce', 92: 'Man Lok Leung',
  93: 'Wessel Nijman', 94: 'Ryan Searle', 95: 'Raymond Smith', 96: 'Niko Springer',
};

export async function fetchWikitext() {
  const url = `${API}?action=parse&page=${WIKI_PAGE}&prop=wikitext|revid&format=json&formatversion=2&origin=*&_=${Date.now() >> 15}`;
  const r = await fetch(url, { headers: { 'Api-User-Agent': 'DartsWM-FanApp/1.0 (GitHub Pages)' } });
  if (!r.ok) throw new Error('Wikipedia ' + r.status);
  const j = await r.json();
  if (!j.parse) throw new Error('Wikipedia: keine Daten');
  return { text: j.parse.wikitext, revid: j.parse.revid };
}

export async function loadSnapshot() {
  const r = await fetch('data/snapshot.wiki');
  return { text: await r.text(), revid: 0 };
}

const slugify = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function buildTournament(wikitext) {
  const P = parseWikitext(wikitext);
  const players = {};
  for (const p of Object.values(P.players)) {
    players[p.name] = { ...p, slug: slugify(p.name), matches: [], avgs: [], out: false };
  }

  // ----- Turnierbaum: Knoten (Runde k, Index j) -----
  const node = (k, j) => P.bracket[k] && P.bracket[k][j];
  const findNode = (k, name) => {
    for (const [j, nd] of Object.entries(P.bracket[k] || {})) if (nd.a === name || nd.b === name) return +j;
    // Spieler aus Runde 1 hochrechnen
    for (const [j, nd] of Object.entries(P.bracket[1] || {})) if (nd.a === name || nd.b === name) return Math.ceil(+j / 2 ** (k - 1));
    return null;
  };

  // ----- Spiele aus dem Spielplan -----
  const matches = [];
  const days = [];
  for (const d of P.days) {
    const day = { date: d.date, sessions: [] };
    for (const s of d.sessions) {
      const [y, m, dd] = d.date.split('-').map(Number);
      const start = new Date(Date.UTC(y, m - 1, dd, s.gmt[0], s.gmt[1]));
      const sess = { name: s.name === 'Afternoon' ? 'Nachmittag' : s.name === 'Evening' ? 'Abend' : s.name, start, matches: [] };
      let t = start.getTime() + 15 * 60000;
      for (const raw of s.matches) {
        const k = raw.round;
        let j = null;
        if (NO_OFFSET[k]) j = raw.no - NO_OFFSET[k];
        else if (raw.p1) j = findNode(k, raw.p1);
        else if (R2_ANCHORS[raw.no]) j = findNode(k, R2_ANCHORS[raw.no]);
        const mt = {
          ...raw, date: d.date, session: sess.name, sessionStart: start,
          est: new Date(t), k, j, id: raw.no,
        };
        t += MATCH_MINUTES[k] * 60000;
        matches.push(mt);
        sess.matches.push(mt);
      }
      day.sessions.push(sess);
    }
    days.push(day);
  }
  const byNode = {};
  for (const m of matches) if (m.j) byNode[`${m.k}-${m.j}`] = m;

  // Sieger eines Knotens (aus Spielplan oder Baum)
  const winnerOf = (k, j) => {
    const m = byNode[`${k}-${j}`];
    if (m && m.winner && m.p1 && m.p2) return m.winner === 1 ? m.p1 : m.p2;
    const nd = node(k, j);
    if (nd && nd.a && nd.b && nd.scoreA != null && nd.scoreB != null) {
      const need = SETS_TO_WIN[k];
      if (nd.scoreA >= need) return nd.a;
      if (nd.scoreB >= need) return nd.b;
    }
    return null;
  };
  // Mögliche Spieler auf einer Seite eines Knotens
  const sideCandidates = (k, j, side) => {
    const nd = node(k, j);
    const direct = nd && (side === 0 ? nd.a : nd.b);
    if (k === 1) return direct ? [direct] : [];
    const cj = 2 * j - 1 + side;
    const w = winnerOf(k - 1, cj);
    if (w) return [w];
    if (direct) return [direct];
    return [...sideCandidates(k - 1, cj, 0), ...sideCandidates(k - 1, cj, 1)];
  };

  // Lücken im Spielplan mit dem Baum füllen
  for (const m of matches) {
    if (!m.j) continue;
    const c1 = sideCandidates(m.k, m.j, 0), c2 = sideCandidates(m.k, m.j, 1);
    if (!m.p1 && !m.p2) {
      m.p1 = c1.length === 1 ? c1[0] : null;
      m.p2 = c2.length === 1 ? c2[0] : null;
      m.cand1 = c1; m.cand2 = c2;
      m.fromBracket = true;
      const nd = node(m.k, m.j);
      if (nd && m.p1 && m.p2 && nd.scoreA != null && nd.scoreB != null) {
        m.score = [nd.scoreA, nd.scoreB];
        m.avg1 = nd.avgA; m.avg2 = nd.avgB;
        const w = winnerOf(m.k, m.j);
        if (w) m.winner = w === m.p1 ? 1 : 2;
      }
    } else {
      m.cand1 = m.p1 ? [m.p1] : c1;
      m.cand2 = m.p2 ? [m.p2] : c2;
    }
  }

  // ----- Spielerstatistik -----
  for (const m of matches) {
    for (const [side, name] of [[1, m.p1], [2, m.p2]]) {
      const p = players[name];
      if (!p) continue;
      p.matches.push(m);
      const avg = side === 1 ? m.avg1 : m.avg2;
      if (m.winner && avg) p.avgs.push(avg);
      if (m.winner && m.winner !== side) p.out = true;
    }
  }
  for (const p of Object.values(players)) {
    if (p.eliminated && !p.out) p.out = true;
    p.matches.sort((a, b) => a.no - b.no);
    p.tAvg = p.avgs.length ? p.avgs.reduce((a, b) => a + b, 0) / p.avgs.length : null;
    p.best = p.avgs.length ? Math.max(...p.avgs) : null;
  }

  const champion = winnerOf(7, 1);
  return {
    players, matches, days, byNode,
    bracket: P.bracket, winnerOf, sideCandidates,
    highCheckout: P.highCheckout, champion,
    bySlug: Object.fromEntries(Object.values(players).map(p => [p.slug, p])),
  };
}

// Zustand eines Spiels zur aktuellen Uhrzeit
export function matchState(m, T, now = Date.now(), live = null) {
  if (m.winner) return 'done';
  if (live && live.status === 'inprogress') return 'live';
  if (live && live.status === 'finished') return 'done';
  if (m.sets && m.sets.length) return 'live';
  const s = T.days.find(d => d.date === m.date)?.sessions.find(x => x.name === m.session);
  const start = m.sessionStart.getTime();
  if (now >= start && now < start + 6 * 3600e3 && s) {
    const idx = s.matches.indexOf(m);
    const prevDone = s.matches.slice(0, idx).every(x => x.winner);
    if (prevDone && now >= start + 10 * 60000) return 'live';
    if (now >= m.est.getTime() && idx > 0 && s.matches[idx - 1].winner) return 'live';
  }
  if (now > start + 7 * 3600e3) return 'pending'; // vorbei, Ergebnis noch nicht eingetragen
  return 'upcoming';
}
