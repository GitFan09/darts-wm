import { esc, flag, num, pct, store, countryName, surname, countUp } from '../ui.js';
import { ROUND_SHORT } from '../data.js';
import { playerName } from '../components.js';
import { tipPoints } from './match.js';

export function render(S) {
  const T = S.T;
  // Höchste Averages
  const avgs = [];
  for (const m of T.matches) {
    if (!m.winner) continue;
    if (m.avg1) avgs.push({ name: m.p1, avg: m.avg1, opp: m.p2, m, won: m.winner === 1 });
    if (m.avg2) avgs.push({ name: m.p2, avg: m.avg2, opp: m.p1, m, won: m.winner === 2 });
  }
  avgs.sort((a, b) => b.avg - a.avg);
  // Überraschungen: Gesetzter verliert gegen Ungesetzten
  const upsets = T.matches.filter(m => {
    if (!m.winner) return false;
    const w = T.players[m.winner === 1 ? m.p1 : m.p2], l = T.players[m.winner === 1 ? m.p2 : m.p1];
    return l?.seed && (!w?.seed || w.seed - l.seed >= 8);
  }).map(m => {
    const w = T.players[m.winner === 1 ? m.p1 : m.p2], l = T.players[m.winner === 1 ? m.p2 : m.p1];
    return { w, l, m };
  }).sort((a, b) => a.l.seed - b.l.seed);
  // Nationen
  const nat = {};
  for (const p of Object.values(T.players)) {
    nat[p.country] = nat[p.country] || { c: p.country, total: 0, left: 0 };
    nat[p.country].total++;
    if (!p.out) nat[p.country].left++;
  }
  const nats = Object.values(nat).sort((a, b) => b.left - a.left || b.total - a.total);
  // Tipps
  const tips = Object.entries(store.tips).map(([no, t]) => ({ m: T.matches.find(x => x.no === +no), t })).filter(x => x.m);
  const scored = tips.map(x => ({ ...x, pts: tipPoints(x.m, x.t) })).filter(x => x.pts != null);
  const total = scored.reduce((a, x) => a + x.pts, 0);
  const exact = scored.filter(x => x.pts === 3).length, right = scored.filter(x => x.pts >= 1).length;

  return `<div class="wrap page">
    <h1>Statistik und Tipps</h1>

    <section class="block tipcard">
      <div><b data-count="${total}">0</b><span>${total === 1 ? 'Punkt' : 'Punkte'} in deinem Tippspiel</span></div>
      <div><b>${scored.length}</b><span>gewertet</span></div>
      <div><b>${right}</b><span>Sieger richtig</span></div>
      <div><b>${exact}</b><span>exakt richtig</span></div>
      <div><b>${tips.length - scored.length}</b><span>offen</span></div>
    </section>
    ${tips.length ? '' : '<p class="note">Noch keine Tipps abgegeben. Öffne ein Spiel im Spielplan und tippe das Ergebnis. Deine Tipps werden nur auf diesem Gerät gespeichert.</p>'}

    <div class="cols">
      <section class="block">
        <h2>Höchste Averages</h2>
        <div class="tbl">${avgs.slice(0, 12).map((x, i) => `<a class="trow rise" style="--i:${i}" href="#/spiel/${x.m.no}">
          <span class="rk">${i + 1}</span>${playerName(T, x.name, { link: false })}<small>gegen ${esc(surname(x.opp))}</small><b>${num(x.avg)}</b></a>`).join('')}</div>
      </section>
      <section class="block">
        <h2>Titelchancen laut Modell</h2>
        <div class="tbl">${S.title ? S.title.slice(0, 16).map((x, i) => `<a class="trow rise" style="--i:${i}" href="#/spieler/${T.players[x.name].slug}">
          <span class="rk">${i + 1}</span>${playerName(T, x.name, { link: false })}<small></small><b>${pct(x.p, 1)}</b></a>`).join('') : '<p class="note">Wird berechnet …</p>'}</div>
      </section>
    </div>

    <div class="cols">
      <section class="block">
        <h2>Die größten Überraschungen</h2>
        <div class="tbl">${upsets.slice(0, 10).map((x, i) => `<a class="trow rise" style="--i:${i}" href="#/spiel/${x.m.no}">
          <span class="rk">${ROUND_SHORT[x.m.k]}</span><span class="up">${playerName(T, x.w.name, { link: false })}<small>schlägt ${esc(x.l.name)}, Nummer ${x.l.seed}</small></span><small></small><b>${x.m.score ? (x.m.winner === 1 ? x.m.score : [...x.m.score].reverse()).join(':') : ''}</b></a>`).join('') || '<p class="note">Noch keine.</p>'}</div>
      </section>
      <section class="block">
        <h2>Höchstes Finish</h2>
        ${T.highCheckout ? `<div class="hico"><b data-count="${T.highCheckout.value}">0</b><div>${T.highCheckout.players.map(n => playerName(T, n)).join('')}</div></div>` : '<p class="note">Noch keine Daten.</p>'}
        <h2 class="gap">Nationen</h2>
        <div class="nats">${nats.map((x, i) => `<div class="nat rise ${x.left ? '' : 'out'}" style="--i:${Math.min(i, 20)}">${flag(x.c)}<span>${esc(countryName(x.c))}</span><b>${x.left}<small>/${x.total}</small></b></div>`).join('')}</div>
      </section>
    </div>

    <section class="block about">
      <h2>Über die Daten</h2>
      <p><b>Spielplan, Ergebnisse, Averages und Turnierbaum</b> kommen live aus dem Wikipedia-Artikel zur WM, den Fans während der Spiele aktualisieren. Die App lädt ihn während einer Session jede Minute neu, sonst alle 10 Minuten.</p>
      <p><b>Live-Stand mit Legs, Statistik, Buchmacher-Quoten und Fan-Tipps</b> kommen von SofaScore, sofern die Seite erreichbar ist. Das ist eine inoffizielle Schnittstelle, die jederzeit ausfallen kann. Dann läuft die App einfach mit den Wikipedia-Daten weiter.</p>
      <p><b>Fotos und Biografien</b> kommen von Wikipedia und Wikimedia Commons. Die <b>Prognosen</b> berechnet die App selbst. Sie sind Spielerei, keine Wettempfehlung.</p>
      <p class="note small">Stand der Daten: ${new Date(S.updated).toLocaleString('de-DE')} <a href="#" data-refresh>Jetzt aktualisieren</a></p>
    </section>
  </div>`;
}

export function mount(root) { countUp(root); }
