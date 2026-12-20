import { esc, flag, avatar, countryName, store, num } from '../ui.js';
import { ROUND_SHORT } from '../data.js';
import { strength } from '../model.js';

const FILTERS = [['in', 'Noch dabei'], ['all', 'Alle 128'], ['seed', 'Gesetzt'], ['GER', 'Deutschland'], ['fav', '★ Favoriten']];
let state = { f: 'in', q: '', sort: 'seed' };

function list(S) {
  const T = S.T;
  const q = state.q.trim().toLowerCase();
  let ps = Object.values(T.players).filter(p => {
    if (q && !(`${p.name} ${countryName(p.country)}`.toLowerCase().includes(q))) return false;
    if (state.f === 'in') return !p.out;
    if (state.f === 'seed') return !!p.seed;
    if (state.f === 'GER') return p.country === 'GER';
    if (state.f === 'fav') return store.favs.has(p.name);
    return true;
  });
  const by = {
    seed: (a, b) => (a.seed || 99) - (b.seed || 99) || strength(b) - strength(a),
    form: (a, b) => (b.tAvg || 0) - (a.tAvg || 0),
    name: (a, b) => a.name.localeCompare(b.name, 'de'),
  }[state.sort];
  ps.sort(by);
  if (!ps.length) return `<div class="empty"><h2>Niemand gefunden</h2><p>${state.f === 'fav' ? 'Markiere Spieler mit ★, dann erscheinen sie hier.' : 'Probier einen anderen Suchbegriff.'}</p></div>`;
  return `<div class="pgrid">${ps.map((p, i) => {
    const last = p.matches[p.matches.length - 1];
    const st = p.out ? `raus · ${ROUND_SHORT[last?.k] || 'R1'}` : 'noch dabei';
    return `<a class="pcard rise ${p.out ? 'out' : ''}" style="--i:${Math.min(i, 24)}" href="#/spieler/${p.slug}">
      <div class="pimg">${avatar(p, 'xl')}${p.seed ? `<span class="pseed">${p.seed}</span>` : ''}${store.favs.has(p.name) ? '<span class="pfav">★</span>' : ''}</div>
      <div class="pinfo"><b>${esc(p.name)}</b><span>${flag(p.country)} ${esc(countryName(p.country))}</span>
      <small><em class="${p.out ? 'o' : 'i'}">${st}</em>${p.tAvg ? ` · Ø ${num(p.tAvg)}` : ''}</small></div></a>`;
  }).join('')}</div>`;
}

export function render(S) {
  return `<div class="wrap page">
    <h1 class="ptitle">Spieler</h1>
    <div class="ptools">
      <input type="search" id="pq" placeholder="Name oder Land suchen …" value="${esc(state.q)}" autocomplete="off">
      <select id="psort" aria-label="Sortierung">
        <option value="seed" ${state.sort === 'seed' ? 'selected' : ''}>Nach Setzliste</option>
        <option value="form" ${state.sort === 'form' ? 'selected' : ''}>Nach WM-Average</option>
        <option value="name" ${state.sort === 'name' ? 'selected' : ''}>Nach Name</option>
      </select>
    </div>
    <div class="filters wrapf" role="group">${FILTERS.map(([k, l]) => `<button data-pf="${k}" aria-pressed="${state.f === k}">${k === 'GER' ? flag('GER') + ' ' : ''}${l}</button>`).join('')}</div>
    <div id="plist">${list(S)}</div>
    <p class="note small">Fotos: Wikimedia Commons (frei lizenziert). Wer dort kein Foto hat, bekommt seine Initialen.</p>
  </div>`;
}

export function mount(root, S) {
  const out = root.querySelector('#plist');
  const upd = () => { out.innerHTML = list(S); };
  root.querySelector('#pq').addEventListener('input', e => { state.q = e.target.value; upd(); });
  root.querySelector('#psort').addEventListener('change', e => { state.sort = e.target.value; upd(); });
  root.querySelectorAll('[data-pf]').forEach(b => b.addEventListener('click', () => {
    state.f = b.dataset.pf;
    root.querySelectorAll('[data-pf]').forEach(x => x.setAttribute('aria-pressed', x === b));
    upd();
  }));
}
