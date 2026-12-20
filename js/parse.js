// Liest den Wikitext des Wikipedia-Artikels "2027 PDC World Darts Championship"
// und macht daraus ein sauberes Datenmodell: Spieler, Spielplan, Turnierbaum, Statistik.

const ROUND_KEYS = { '1': 1, '2': 2, '3': 3, '4': 4, QF: 5, SF: 6, F: 7 };
const MONTHS = { January: 0, February: 1, March: 2, April: 3, May: 4, June: 5, July: 6, August: 7, September: 8, October: 9, November: 10, December: 11 };

// Spieler, die in der Liste nur als {{PDCFlag|Name}} ohne Ländercode auftauchen
const COUNTRY_FALLBACK = { 'Mario Vandenbogaerde': 'BEL', 'Jurjen van der Velde': 'NED' };

const clean = s => (s || '')
  .replace(/<ref[^>]*\/>/g, '')
  .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
  .replace(/&nbsp;/g, ' ')
  .trim();

// [[Ziel|Anzeige]] -> {title, name}
function parseLink(s) {
  const m = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(s);
  if (m) return { title: m[1].trim(), name: (m[2] || m[1]).replace(/\s*\(.*?\)\s*$/, '').trim() };
  return { title: null, name: s.replace(/'''|''/g, '').trim() };
}

// {{PDCFlag|Name|avg=96.96|b=1}} oder {{PDCFlag|txt=Name|flag=POL|avg=..}}
function parsePDCFlag(cell) {
  const m = /\{\{PDCFlag\|([^}]*)\}\}/.exec(cell || '');
  if (!m) return null;
  const opts = {}, pos = [];
  m[1].split('|').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) opts[p.slice(0, i).trim()] = p.slice(i + 1).trim();
    else pos.push(p.trim());
  });
  const name = (pos[0] || opts.txt || '').trim();
  if (!name) return null;
  const avg = parseFloat(opts.avg);
  return { name, avg: isNaN(avg) ? null : avg, won: opts.b === '1' };
}

// Tabellenzeile an "||" trennen, aber nicht innerhalb von {{Vorlagen}}
function splitCells(row) {
  const out = [];
  let depth = 0, cur = '';
  for (let i = 0; i < row.length; i++) {
    const two = row.substr(i, 2);
    if (two === '{{') { depth++; cur += two; i++; continue; }
    if (two === '}}') { depth = Math.max(0, depth - 1); cur += two; i++; continue; }
    if (two === '||' && depth === 0) { out.push(cur.trim()); cur = ''; i++; continue; }
    cur += row[i];
  }
  out.push(cur.trim());
  return out;
}

function parseDartScore(cell) {
  const m = /\{\{dart score\|(\d+)\|(\d+)\}\}/.exec(cell || '');
  return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : null;
}

// ---------- Spielerliste ----------
function parseQualifiers(wt) {
  const start = wt.indexOf('===List of qualifiers===');
  const end = wt.indexOf('==Summary==', start);
  const block = wt.slice(start, end > 0 ? end : undefined);
  const players = {};
  let group = 'oom', rank = 0;
  block.split('\n').forEach(line => {
    if (/Pro Tour Order of Merit/.test(line)) { group = 'protour'; rank = 0; }
    if (/International qualifiers/.test(line)) { group = 'intl'; rank = 0; }
    let m = /\{\{flagathlete\|(.+?)\|([A-Z]{3})\}\}/.exec(line);
    let link, code;
    if (m) { link = parseLink(m[1]); code = m[2]; }
    else {
      m = /\{\{PDCFlag\|([^|}]+)\}\}/.exec(line);
      if (!m) return;
      link = { title: null, name: m[1].trim() };
      code = COUNTRY_FALLBACK[link.name] || '';
    }
    rank++;
    const out = /\(first round\)|\(second round\)|\(third round\)|\(fourth round\)|\(quarter-finals?\)|\(semi-finals?\)|\(runner-up\)/.exec(line);
    players[link.name] = {
      name: link.name,
      wiki: link.title,
      country: code,
      group,
      listRank: group === 'intl' ? null : rank,
      // Rang in der Weltrangliste (Order of Merit) nur für die Top 40 bekannt
      oomRank: group === 'oom' ? rank : null,
      eliminated: !!out,
      seed: null,
    };
  });
  return players;
}

// ---------- Spielplan ----------
function parseSchedule(wt) {
  const start = wt.indexOf('==Schedule==');
  const end = wt.indexOf('==Draw==', start);
  const block = wt.slice(start, end);
  const days = [];
  const dayRe = /\{\{hidden begin[^\n]*?\|title=\w+, (\d+) (\w+) (\d{4})\}\}([\s\S]*?)\{\{hidden end\}\}/g;
  let dm;
  while ((dm = dayRe.exec(block))) {
    const [, d, mon, y, body] = dm;
    const date = `${y}-${String(MONTHS[mon] + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const day = { date, sessions: [] };
    const tableRe = /\{\|([\s\S]*?)\n\|\}/g;
    let tm;
    while ((tm = tableRe.exec(body))) {
      const t = tm[1];
      const cap = /\|\+\s*'''(\w+) session \((\d{1,2}):(\d{2})/.exec(t);
      const session = {
        name: cap ? cap[1] : 'Session',
        gmt: cap ? [parseInt(cap[2], 10), parseInt(cap[3], 10)] : [19, 0],
        matches: [],
      };
      let round = null;
      t.split(/\n\|-[^\n]*\n/).forEach(row => {
        const r = row.trim();
        if (!/^\|\s*'''\d+'''/.test(r)) return;
        const cells = splitCells(r.replace(/^\|/, ''));
        const no = parseInt(/'''(\d+)'''/.exec(cells[0])[1], 10);
        let i = 1;
        const rc = /^(?:rowspan="\d+"\s*\|\s*)?(1|2|3|4|QF|SF|F)$/.exec(cells[1]);
        if (rc) { round = ROUND_KEYS[rc[1]]; i = 2; }
        const p1 = parsePDCFlag(cells[i]);
        const score = parseDartScore(cells[i + 1]);
        const p2 = parsePDCFlag(cells[i + 2]);
        const sets = [];
        for (let k = i + 3; k < cells.length; k++) {
          const s = parseDartScore(cells[k]);
          if (s) sets.push(s);
        }
        let winner = null;
        if (p1 && p1.won) winner = 1; else if (p2 && p2.won) winner = 2;
        session.matches.push({
          no, round,
          p1: p1 ? p1.name : null, p2: p2 ? p2.name : null,
          avg1: p1 ? p1.avg : null, avg2: p2 ? p2.avg : null,
          score, sets, winner,
        });
      });
      day.sessions.push(session);
    }
    days.push(day);
  }
  return days;
}

// ---------- Turnierbaum ----------
function parseBracketFields(text) {
  const f = {};
  const re = /\|\s*(RD\d)-(seed|team|score)(\d+)\s*=([^\n]*)/g;
  let m;
  while ((m = re.exec(text))) f[`${m[1]}-${m[2]}${parseInt(m[3], 10)}`] = m[4].trim();
  return f;
}

// Liefert nodes[runde][index] = {a, b, seedA, seedB, scoreA, scoreB, avgA, avgB}
// Runde 1..7, Index ab 1. Runde k hat 64/2^(k-1) Spiele.
function parseBracket(wt) {
  const rounds = {};
  for (let k = 1; k <= 7; k++) rounds[k] = {};
  const seeds = {};
  for (let s = 1; s <= 8; s++) {
    const start = wt.indexOf(`====Section ${s}====`);
    if (start < 0) continue;
    let end = wt.indexOf('====Section', start + 10);
    if (end < 0) end = wt.indexOf('== Tournament statistics', start);
    const f = parseBracketFields(wt.slice(start, end > 0 ? end : undefined));
    for (let k = 1; k <= 4; k++) {
      const n = 8 / 2 ** (k - 1);
      for (let j = 1; j <= n; j++) {
        const node = readNode(f, `RD${k}`, j);
        rounds[k][(s - 1) * n + j] = node;
        if (k === 1) {
          if (node.a && node.seedA) seeds[node.a] = node.seedA;
          if (node.b && node.seedB) seeds[node.b] = node.seedB;
        }
      }
    }
  }
  const fs = wt.indexOf('===Finals===');
  if (fs > 0) {
    const f = parseBracketFields(wt.slice(fs, wt.indexOf('===First quarter===', fs)));
    for (let k = 5; k <= 7; k++) {
      const n = 4 / 2 ** (k - 5);
      for (let j = 1; j <= n; j++) rounds[k][j] = readNode(f, `RD${k - 4}`, j);
    }
  }
  return { rounds, seeds };
}

function readNode(f, rd, j) {
  const ia = 2 * j - 1, ib = 2 * j;
  const pa = parsePDCFlag(f[`${rd}-team${ia}`] || '');
  const pb = parsePDCFlag(f[`${rd}-team${ib}`] || '');
  const sc = v => { const n = parseInt(clean(v), 10); return isNaN(n) ? null : n; };
  const sd = v => { const t = clean(v).replace(/'/g, ''); return t && t !== '&nbsp;' ? t : null; };
  return {
    a: pa ? pa.name : null, b: pb ? pb.name : null,
    avgA: pa ? pa.avg : null, avgB: pb ? pb.avg : null,
    seedA: sd(f[`${rd}-seed${ia}`]), seedB: sd(f[`${rd}-seed${ib}`]),
    scoreA: sc(f[`${rd}-score${ia}`]), scoreB: sc(f[`${rd}-score${ib}`]),
  };
}

// ---------- Statistik ----------
function parseHighCheckouts(wt) {
  const m = /\|high_checkout\s*=\s*\{\{ubl\|'''(\d+)'''((?:\|\{\{PDCFlag\|[^}]+\}\})+)\}\}/.exec(wt);
  if (!m) return null;
  const names = [...m[2].matchAll(/\{\{PDCFlag\|([^}|]+)/g)].map(x => x[1].trim());
  return { value: parseInt(m[1], 10), players: names };
}

function parseInfo(wt) {
  const winner = /\|winner\s*=[ \t]*([^\n]*)/.exec(wt);
  const w = winner ? parsePDCFlag(winner[1]) || (clean(winner[1]) ? parseLink(clean(winner[1])) : null) : null;
  return { winner: w ? w.name : null };
}

export const normName = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[’`´]/g, "'").replace(/ł/g, 'l').replace(/ø/g, 'o').toLowerCase().replace(/\s+/g, ' ').trim();

// Bildet abweichende Schreibweisen (Suljovic/Suljović, Robert/Rob Owen) auf die offizielle Liste ab
function makeResolver(players) {
  const full = {}, short = {};
  for (const name of Object.keys(players)) {
    const n = normName(name);
    full[n] = name;
    const parts = n.split(' ');
    const key = parts[0][0] + ' ' + parts.slice(1).join(' ');
    short[key] = short[key] === undefined ? name : false;
  }
  return name => {
    if (!name) return null;
    const n = normName(name);
    if (full[n]) return full[n];
    const parts = n.split(' ');
    const key = parts[0][0] + ' ' + parts.slice(1).join(' ');
    return short[key] || name;
  };
}

export function parseWikitext(wt) {
  const players = parseQualifiers(wt);
  const days = parseSchedule(wt);
  const bracket = parseBracket(wt);
  const resolve = makeResolver(players);
  for (const day of days) for (const s of day.sessions) for (const m of s.matches) {
    m.p1 = resolve(m.p1); m.p2 = resolve(m.p2);
  }
  for (const r of Object.values(bracket.rounds)) for (const nd of Object.values(r)) {
    nd.a = resolve(nd.a); nd.b = resolve(nd.b);
  }
  bracket.seeds = Object.fromEntries(Object.entries(bracket.seeds).map(([k, v]) => [resolve(k), v]));
  for (const [name, seed] of Object.entries(bracket.seeds)) {
    if (players[name] && /^\d+$/.test(seed)) players[name].seed = parseInt(seed, 10);
  }
  return {
    players,
    days,
    bracket: bracket.rounds,
    highCheckout: (h => h && { ...h, players: h.players.map(resolve) })(parseHighCheckouts(wt)),
    info: parseInfo(wt),
  };
}
