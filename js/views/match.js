import { esc, flag, avatar, num, pct, store, toast, fmtDay, fmtTime, surname, countryName } from '../ui.js';
import { ROUND_NAMES, SETS_TO_WIN } from '../data.js';
import { predict, oddsToProb } from '../model.js';
import { fetchExtras, liveStatus } from '../live.js';
import { INSIGHTS } from '../insights.js';
import { stateOf, scoreOf, sideLabel, probBar } from '../components.js';
import { render as rerender } from '../app.js';

const STAT_DE = {
  'Average 3 darts': 'Average (3 Darts)', 'Thrown 180': '180er', 'Thrown over 140': '140+', 'Thrown over 100': '100+',
  'Highest checkout': 'Höchstes Finish', 'Checkouts over 100': 'Finishes über 100', 'Checkout %': 'Checkout-Quote',
  'Checkouts accuracy': 'Checkout-Quote', 'Legs won': 'Gewonnene Legs',
};
const extrasCache = {};

export function tipPoints(m, tip) {
  if (!m.winner || !tip || !m.score) return null;
  const w = tip.a > tip.b ? 1 : 2;
  if (w !== m.winner) return 0;
  return tip.a === m.score[0] && tip.b === m.score[1] ? 3 : 1;
}

export function render(S, no) {
  const T = S.T, m = T.matches.find(x => x.no === +no);
  if (!m) return `<div class="wrap page"><div class="empty"><h2>Spiel nicht gefunden</h2></div></div>`;
  const p1 = T.players[m.p1], p2 = T.players[m.p2];
  const st = stateOf(S, m), sc = scoreOf(S, m);
  const pr = p1 && p2 ? predict(p1, p2, m.k, st === 'live' && sc ? { sets: sc.sets, legs: sc.legs } : null) : null;
  const n = SETS_TO_WIN[m.k];
  const setList = m.sets?.length ? m.sets : sc?.setScores || [];
  const tip = store.tips[m.no];
  const pts = tipPoints(m, tip);

  const head = (k, p) => `<a class="mh-side ${m.winner ? (m.winner === k ? 'win' : 'lose') : ''}" ${p ? `href="#/spieler/${p.slug}"` : ''}>
      ${avatar(p, 'xl')}
      <b>${p ? esc(p.name) : esc(sideLabel(m, k))}</b>
      <span>${p ? `${flag(p.country)} ${esc(countryName(p.country))}${p.seed ? ` · Nr. ${p.seed}` : ''}` : 'noch offen'}</span>
      ${(k === 1 ? m.avg1 : m.avg2) ? `<em>Ø ${num(k === 1 ? m.avg1 : m.avg2)}</em>` : ''}
    </a>`;

  const stateTxt = { live: '<span class="badge live"><i></i>LIVE</span>', done: '<span class="badge done">Beendet</span>', pending: '<span class="badge">Ergebnis folgt</span>', upcoming: `<span class="badge time">ca. ${fmtTime(m.est)} Uhr</span>` }[st];

  let tipHtml = '';
  if (p1 && p2) {
    const opts = pr.scores.map(s => {
      const on = tip && tip.a === s.a && tip.b === s.b;
      return `<button class="tipb ${on ? 'on' : ''} ${s.a > s.b ? 'l' : 'r'}" data-a="${s.a}" data-b="${s.b}" ${st !== 'upcoming' ? 'disabled' : ''}>${s.a}:${s.b}</button>`;
    }).join('');
    tipHtml = `<section class="block"><h2 class="h">Dein Tipp</h2>
      <div class="tiprow"><span class="tl">${esc(surname(p1.name))}</span><div class="tips">${opts}</div><span class="tr">${esc(surname(p2.name))}</span></div>
      <p class="note small">${pts != null ? `Dein Tipp ${tip.a}:${tip.b} bringt <b>${pts} Punkt${pts === 1 ? '' : 'e'}</b>.` : st === 'upcoming' ? (tip ? `Getippt: ${tip.a}:${tip.b}. Du kannst bis zum Anpfiff ändern.` : 'Richtiger Sieger: 1 Punkt. Exaktes Ergebnis: 3 Punkte.') : tip ? `Getippt: ${tip.a}:${tip.b}.` : 'Tippen geht nur vor Spielbeginn.'}
      <a href="#/stats">Deine Tipp-Bilanz →</a></p></section>`;
  }

  const maxP = pr ? Math.max(...pr.scores.map(s => s.p)) : 1;
  return `<div class="wrap page">
    <a class="back" href="#/plan">← Spielplan</a>
    <section class="mhead rise ${st}">
      <div class="mh-top"><span>${ROUND_NAMES[m.k]} · Spiel ${m.no} · first to ${n}</span>${stateTxt}</div>
      <div class="mh-body">
        ${head(1, p1)}
        <div class="mh-score">${sc ? `<b>${sc.sets[0]}</b><i>:</i><b>${sc.sets[1]}</b>` : '<span class="vs">VS</span>'}
          ${st === 'live' && sc?.legs ? `<small>Legs im Satz ${sc.legs[0]}:${sc.legs[1]}</small>` : ''}</div>
        ${head(2, p2)}
      </div>
      <p class="mh-date">${fmtDay(m.date, { weekday: 'short', day: 'numeric', month: 'long' })} · ${esc(m.session)}-Session ab ${fmtTime(m.sessionStart)} Uhr</p>
      ${setList.length ? `<div class="sets">${setList.map(([a, b], i) => {
        const cur = st === 'live' && sc && i === setList.length - 1 && sc.sets[0] + sc.sets[1] < setList.length;
        return `<div class="set ${cur ? 'cur' : a > b ? 'l' : b > a ? 'r' : ''}"><small>${cur ? 'läuft' : `Satz ${i + 1}`}</small><b>${a}:${b}</b></div>`;
      }).join('')}</div>` : ''}
    </section>

    ${pr ? `<section class="block">
      <h2 class="h">Wer gewinnt?</h2>
      <div class="consensus">
        ${st === 'live' && pr.liveWin != null ? probBar(pr.liveWin, 'Live-Siegchance (Modell, nach Spielstand)', p1, p2) : ''}
        ${probBar(pr.win, 'Prognose-Modell vor dem Spiel', p1, p2)}
        <div id="extbars"><p class="note small">${liveStatus.ok === false ? 'Buchmacher-Quoten und Fan-Tipps sind gerade nicht erreichbar.' : 'Lade Buchmacher-Quoten und Fan-Tipps …'}</p></div>
      </div>
      <h3 class="sub">Wahrscheinlichste Ergebnisse</h3>
      <div class="dist">${pr.scores.map(s => `<div class="dcol ${s === pr.best ? 'best' : ''} ${s.a > s.b ? 'l' : 'r'}"><span>${pct(s.p)}</span><i style="--h:${(s.p / maxP) * 100}%"></i><b>${s.a}:${s.b}</b></div>`).join('')}</div>
      <p class="note small">Das Modell schätzt die Stärke jedes Spielers als erwarteten Average: Startwert aus der Weltrangliste, verfeinert mit den Averages bei dieser WM. Daraus rechnet es die Chance auf jedes Leg, jeden Satz und das ganze Spiel. Erwarteter Average: ${esc(surname(p1.name))} ${num(pr.s1)}, ${esc(surname(p2.name))} ${num(pr.s2)}. Legchance ${esc(surname(p1.name))}: ${pct(pr.leg)}.</p>
    </section>` : `<section class="block"><div class="hint"><b>Paarung steht noch nicht fest</b><span>Sobald beide Spieler feststehen, gibt es hier Prognose, Quoten und Tippspiel.</span></div></section>`}

    ${tipHtml}

    <section class="block" id="statsb" hidden><h2 class="h">Statistik</h2><div id="stats"></div><p class="note small">Live-Statistik: SofaScore</p></section>

    ${p1 && p2 ? `<section class="block"><h2 class="h">Duell im Vergleich</h2>
      <div class="cmp">${[
        ['Setzplatz', p1.seed || '–', p2.seed || '–'],
        ['WM-Average', p1.tAvg ? num(p1.tAvg) : '–', p2.tAvg ? num(p2.tAvg) : '–'],
        ['Bester Average', p1.best ? num(p1.best) : '–', p2.best ? num(p2.best) : '–'],
        ['Siege bei dieser WM', p1.matches.filter(x => x.winner && (x.winner === 1 ? x.p1 : x.p2) === p1.name).length, p2.matches.filter(x => x.winner && (x.winner === 1 ? x.p1 : x.p2) === p2.name).length],
        ['Titelchance (Modell)', S.title ? pct(S.title.find(x => x.name === p1.name)?.p || 0, 1) : '…', S.title ? pct(S.title.find(x => x.name === p2.name)?.p || 0, 1) : '…'],
      ].map(([l, a, b]) => `<div class="crow"><b>${a}</b><span>${l}</span><b>${b}</b></div>`).join('')}</div>
      ${[p1, p2].filter(p => INSIGHTS[p.name]).map(p => `<blockquote class="insight"><b>${esc(p.name)}:</b> ${esc(INSIGHTS[p.name])}</blockquote>`).join('')}
    </section>` : ''}
  </div>`;
}

export async function mount(root, S, no) {
  const T = S.T, m = T.matches.find(x => x.no === +no);
  if (!m) return;
  root.querySelectorAll('.tipb').forEach(b => b.addEventListener('click', () => {
    const a = +b.dataset.a, bb = +b.dataset.b;
    const cur = store.tips[m.no];
    if (cur && cur.a === a && cur.b === bb) { store.setTip(m.no, null); toast('Tipp gelöscht'); }
    else { store.setTip(m.no, { a, b: bb, p1: m.p1, p2: m.p2 }); toast(`Tipp gespeichert: ${a}:${bb}`); }
    rerender({ soft: true });
  }));

  const ev = S.live[m.no];
  const box = root.querySelector('#extbars');
  if (!box) return;
  if (!ev) {
    box.innerHTML = `<p class="note small">${liveStatus.ok ? 'Für dieses Spiel gibt es noch keine Quoten und Fan-Tipps. Die erscheinen meist am Spieltag.' : 'Buchmacher-Quoten und Fan-Tipps kommen live von SofaScore. Die Quelle ist gerade nicht erreichbar, das Modell funktioniert trotzdem.'}</p>`;
    return;
  }
  let x = extrasCache[m.no];
  if (!x || Date.now() - x.t > 60000) {
    try { x = { ...(await fetchExtras(ev)), t: Date.now() }; extrasCache[m.no] = x; } catch (e) { x = { odds: null, votes: null, stats: null }; }
  }
  if (!box.isConnected) return;
  const p1 = T.players[m.p1], p2 = T.players[m.p2];
  let h = '';
  if (x.odds && x.odds[0] && x.odds[1]) {
    h += probBar(oddsToProb(x.odds[0], x.odds[1]), `Buchmacher · Quoten ${num(x.odds[0])} / ${num(x.odds[1])}`, p1, p2);
  }
  if (x.votes && x.votes[0] + x.votes[1] > 0) {
    const tot = x.votes[0] + x.votes[1];
    h += probBar(x.votes[0] / tot, `Fan-Tipps · ${tot.toLocaleString('de-DE')} Stimmen`, p1, p2);
  }
  box.innerHTML = h || '<p class="note small">Noch keine Quoten oder Fan-Tipps für dieses Spiel.</p>';
  if (x.stats && x.stats.length) {
    const sb = root.querySelector('#statsb');
    sb.hidden = false;
    root.querySelector('#stats').innerHTML = `<div class="cmp">${x.stats.map(s => `<div class="crow"><b>${esc(s.v[0])}</b><span>${esc(STAT_DE[s.name] || s.name)}</span><b>${esc(s.v[1])}</b></div>`).join('')}</div>`;
  }
}
