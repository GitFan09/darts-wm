import { esc, flag, surname } from '../ui.js';
import { ROUND_NAMES, SETS_TO_WIN } from '../data.js';
import { stateOf } from '../components.js';

const TABS = [[1, 'Viertel 1'], [2, 'Viertel 2'], [3, 'Viertel 3'], [4, 'Viertel 4'], [5, 'Finalrunde']];

function slot(T, name, label, score, win, seed) {
  const p = name && T.players[name];
  const sd = seed && seed !== 'Q' ? `<span class="seed">${esc(seed)}</span>` : '';
  return `<div class="bslot ${win === true ? 'win' : win === false ? 'lose' : ''}" ${p ? `data-p="${esc(p.slug)}"` : ''}>
    ${p ? flag(p.country) : '<span class="flag ph"></span>'}
    <span class="bn">${p ? esc(surname(p.name)) : `<i>${esc(label)}</i>`}${sd}</span>
    <b>${score ?? ''}</b></div>`;
}

// Woher der noch offene Platz besetzt wird
const from = (k, j, side) => k === 7 ? `Sieger Halbfinale ${side + 1}` : k === 6 ? `Sieger Viertel ${2 * j - 1 + side}` : 'offen';

function nodeHtml(S, k, j, named = false) {
  const T = S.T;
  const m = T.byNode[`${k}-${j}`];
  const nd = T.bracket[k]?.[j] || {};
  const c0 = T.sideCandidates(k, j, 0), c1 = T.sideCandidates(k, j, 1);
  const a = c0.length === 1 ? c0[0] : null, b = c1.length === 1 ? c1[0] : null;
  const lab = (c, side) => c.length === 2 ? c.map(surname).join('/') : from(k, j, side);
  let sa = nd.scoreA, sb = nd.scoreB;
  if (m && m.score && a && b) {
    const flip = m.p1 === b;
    [sa, sb] = flip ? [m.score[1], m.score[0]] : m.score;
  }
  const w = T.winnerOf(k, j);
  const need = SETS_TO_WIN[k];
  const st = m ? stateOf(S, m) : '';
  const res = x => (w ? w === x : undefined);
  const inner = slot(T, a, lab(c0, 0), sa, a ? res(a) : undefined, nd.seedA) + slot(T, b, lab(c1, 1), sb, b ? res(b) : undefined, nd.seedB);
  const tag = m ? `href="#/spiel/${m.no}"` : '';
  return `<div class="bw">${named ? `<small class="bround">${ROUND_NAMES[k]}</small>` : ''}<a class="bnode ${st === 'live' ? 'live' : ''}" ${tag} title="Best of ${need * 2 - 1} Sätze">${inner}</a></div>`;
}

export function render(S, q) {
  const quarter = Math.min(5, Math.max(1, +(q || 1)));
  const cols = [];
  if (quarter <= 4) {
    // Das Viertel und danach weiter über Halbfinale und Finale bis zum Titel
    for (let k = 1; k <= 7; k++) {
      const per = Math.max(1, 16 / 2 ** (k - 1));
      const first = k <= 5 ? (quarter - 1) * per + 1 : Math.ceil(quarter / 2 ** (k - 5));
      const nodes = [];
      for (let j = first; j < first + per; j++) nodes.push(nodeHtml(S, k, j, k >= 4));
      cols.push([k, nodes]);
    }
  } else {
    for (let k = 5; k <= 7; k++) {
      const n = 4 / 2 ** (k - 5);
      const nodes = [];
      for (let j = 1; j <= n; j++) nodes.push(nodeHtml(S, k, j));
      cols.push([k, nodes]);
    }
  }
  const champ = S.T.champion ? S.T.players[S.T.champion] : null;
  return `<div class="wrap page">
    <h1>Turnierbaum</h1>
    <div class="tabs" role="tablist">${TABS.map(([n, l]) => `<a role="tab" href="#/baum/${n}" class="${n === quarter ? 'on' : ''}">${l}</a>`).join('')}</div>
    <p class="note small">Tippe auf einen Spieler, um seinen Weg zu sehen. Noch ein Tipp öffnet das Spiel.</p>
    <div class="bracket-scroll"><div class="bracket q${quarter}">
      ${cols.map(([k, nodes]) => `<div class="bcol"><h3>${ROUND_NAMES[k]}</h3><div class="bnodes">${nodes.join('')}</div></div>`).join('')}
      <div class="bcol champ"><h3>Weltmeister</h3><div class="bnodes"><div class="trophy">${champ ? esc(champ.name) : 'Am 3. Januar wissen wir es'}</div></div></div>
    </div></div>
  </div>`;
}

export function mount(root) {
  const br = root.querySelector('.bracket');
  let pinned = null;
  const mark = slug => br.querySelectorAll('.bslot').forEach(s => s.classList.toggle('hl', !!slug && s.dataset.p === slug));
  br.addEventListener('mouseover', e => { const s = e.target.closest('.bslot[data-p]'); if (!pinned) mark(s ? s.dataset.p : null); });
  br.addEventListener('mouseleave', () => { if (!pinned) mark(null); });
  br.addEventListener('click', e => {
    const s = e.target.closest('.bslot[data-p]');
    if (s && (!pinned || pinned !== s.dataset.p) && matchMedia('(hover: none)').matches) {
      e.preventDefault(); pinned = s.dataset.p; mark(pinned);
    }
  });
}
