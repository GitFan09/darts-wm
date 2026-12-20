// Prognose-Modell: Spielstärke = erwarteter 3-Dart-Average.
// Startwert aus Weltrangliste/Qualifikationsweg, verfeinert mit den WM-Averages.
import { SETS_TO_WIN } from './data.js';

const PRIOR_WEIGHT = 4;   // so viele "virtuelle Spiele" zählt der Ranglisten-Startwert
const LEG_SCALE = 13;     // 4 Punkte Average-Vorsprung ≈ 58 % Leggewinn (inkl. Tagesform-Schwankung)

export function priorAvg(p) {
  if (!p) return 88;
  if (p.oomRank) return 99.5 - 2.3 * Math.log(p.oomRank);
  if (p.group === 'protour') return 99.5 - 2.3 * Math.log(40 + (p.listRank || 20));
  return 87.5;
}

export function strength(p) {
  if (!p) return 88;
  const prior = priorAvg(p);
  const sum = p.avgs.reduce((a, b) => a + b, 0);
  return (PRIOR_WEIGHT * prior + sum) / (PRIOR_WEIGHT + p.avgs.length);
}

const legP = (a, b) => 1 / (1 + Math.exp(-(a - b) / LEG_SCALE));

// Wahrscheinlichkeit, ein Rennen "first to n" zu gewinnen, Stand a:b
function raceP(p, n, a = 0, b = 0) {
  const memo = new Map();
  const f = (x, y) => {
    if (x >= n) return 1;
    if (y >= n) return 0;
    const key = x * 100 + y;
    if (memo.has(key)) return memo.get(key);
    const v = p * f(x + 1, y) + (1 - p) * f(x, y + 1);
    memo.set(key, v);
    return v;
  };
  return f(a, b);
}

function binom(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }

// Vollständige Prognose für ein Spiel zwischen zwei Spielern
export function predict(p1, p2, round, live = null) {
  const s1 = strength(p1), s2 = strength(p2);
  const pl = legP(s1, s2);
  const ps = raceP(pl, 3);           // Satz = first to 3 Legs
  const n = SETS_TO_WIN[round] || 3;
  const win = raceP(ps, n);
  // Verteilung der Endstände
  const scores = [];
  for (let k = 0; k < n; k++) scores.push({ a: n, b: k, p: binom(n - 1 + k, k) * ps ** n * (1 - ps) ** k });
  for (let k = n - 1; k >= 0; k--) scores.push({ a: k, b: n, p: binom(n - 1 + k, k) * (1 - ps) ** n * ps ** k });
  let liveWin = null;
  if (live && live.sets) {
    // Siegchance ab aktuellem Satzstand, inkl. laufendem Satz
    const [a, b] = live.sets;
    if (live.legs) {
      const [la, lb] = live.legs;
      const setNow = raceP(pl, 3, la, lb);
      liveWin = setNow * raceP(ps, n, a + 1, b) + (1 - setNow) * raceP(ps, n, a, b + 1);
    } else liveWin = raceP(ps, n, a, b);
  }
  const best = scores.reduce((x, y) => (y.p > x.p ? y : x));
  return { s1, s2, leg: pl, set: ps, win, scores, best, liveWin };
}

// Monte-Carlo-Simulation des restlichen Turnierbaums -> Titelchancen
export function titleOdds(T, runs = 4000) {
  const count = {};
  const cache = new Map();
  const pWin = (a, b, k) => {
    const key = a + '|' + b + '|' + k;
    if (!cache.has(key)) cache.set(key, predict(T.players[a], T.players[b], k).win);
    return cache.get(key);
  };
  const fixed = {};
  for (let k = 1; k <= 7; k++) {
    const n = 64 / 2 ** (k - 1);
    for (let j = 1; j <= n; j++) fixed[`${k}-${j}`] = T.winnerOf(k, j);
  }
  const r1 = [];
  for (let j = 1; j <= 64; j++) {
    const c0 = T.sideCandidates(1, j, 0)[0], c1 = T.sideCandidates(1, j, 1)[0];
    r1.push([c0, c1]);
  }
  for (let r = 0; r < runs; r++) {
    let prev = r1.map(([a, b], i) => fixed[`1-${i + 1}`] || (Math.random() < pWin(a, b, 1) ? a : b));
    for (let k = 2; k <= 7; k++) {
      const next = [];
      for (let j = 1; j <= prev.length / 2; j++) {
        const a = prev[2 * j - 2], b = prev[2 * j - 1];
        next.push(fixed[`${k}-${j}`] || (Math.random() < pWin(a, b, k) ? a : b));
      }
      prev = next;
    }
    count[prev[0]] = (count[prev[0]] || 0) + 1;
  }
  return Object.entries(count).map(([name, c]) => ({ name, p: c / runs })).sort((a, b) => b.p - a.p);
}

// Buchmacher-Quoten (dezimal) -> faire Wahrscheinlichkeit ohne Marge
export function oddsToProb(o1, o2) {
  const a = 1 / o1, b = 1 / o2;
  return a / (a + b);
}
