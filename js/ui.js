// Kleine Helfer für Darstellung, Formatierung und lokale Speicherung.

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const COUNTRIES = {
  ENG: ['gb-eng', 'England'], SCO: ['gb-sct', 'Schottland'], WAL: ['gb-wls', 'Wales'], NIR: ['gb-nir', 'Nordirland'],
  IRL: ['ie', 'Irland'], NED: ['nl', 'Niederlande'], GER: ['de', 'Deutschland'], BEL: ['be', 'Belgien'], AUT: ['at', 'Österreich'],
  POL: ['pl', 'Polen'], CZE: ['cz', 'Tschechien'], AUS: ['au', 'Australien'], NZL: ['nz', 'Neuseeland'], ESP: ['es', 'Spanien'],
  POR: ['pt', 'Portugal'], SWE: ['se', 'Schweden'], NOR: ['no', 'Norwegen'], LVA: ['lv', 'Lettland'], LTU: ['lt', 'Litauen'],
  CAN: ['ca', 'Kanada'], USA: ['us', 'USA'], JPN: ['jp', 'Japan'], HKG: ['hk', 'Hongkong'], CHN: ['cn', 'China'],
  MAC: ['mo', 'Macau'], PHL: ['ph', 'Philippinen'], PHI: ['ph', 'Philippinen'], IND: ['in', 'Indien'], TUR: ['tr', 'Türkei'],
  HUN: ['hu', 'Ungarn'], KEN: ['ke', 'Kenia'], ARG: ['ar', 'Argentinien'], RSA: ['za', 'Südafrika'], DEN: ['dk', 'Dänemark'],
  FRA: ['fr', 'Frankreich'], ITA: ['it', 'Italien'], SUI: ['ch', 'Schweiz'], FIN: ['fi', 'Finnland'], BRA: ['br', 'Brasilien'],
  GIB: ['gi', 'Gibraltar'], CRO: ['hr', 'Kroatien'], SVK: ['sk', 'Slowakei'], UKR: ['ua', 'Ukraine'], EST: ['ee', 'Estland'],
  BHR: ['bh', 'Bahrain'], SGP: ['sg', 'Singapur'], MAS: ['my', 'Malaysia'], THA: ['th', 'Thailand'], KOR: ['kr', 'Südkorea'],
};
export const countryName = c => (COUNTRIES[c] || [null, c])[1];
export const flag = (c, cls = 'flag') => {
  const x = COUNTRIES[c];
  return x ? `<img class="${cls}" src="https://flagcdn.com/${x[0]}.svg" alt="${esc(x[1])}" title="${esc(x[1])}" loading="lazy" width="20" height="15">` : '';
};

export const initials = n => n.split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase();
export const surname = n => {
  const parts = n.split(' ');
  const i = parts.findIndex((w, k) => k > 0 && /^(van|de|der|den|von)$/i.test(w));
  return i > 0 ? parts.slice(i).join(' ') : parts.slice(-1)[0];
};

// Farbton für Spieler ohne Foto, aus den Farben der Scheibe
const TONES = ['#8f2430', '#1d6b4a', '#7a5a2e', '#2b5d6b', '#5c3350', '#3f6a2c'];
export const tone = p => TONES[[...p.name].reduce((a, c) => a + c.charCodeAt(0), 0) % TONES.length];

export function avatar(p, size = 'md') {
  if (!p) return `<span class="ava ava-${size} ava-empty"></span>`;
  const img = p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" onerror="this.remove()">` : '';
  return `<span class="ava ava-${size}" style="--tone:${tone(p)}"><b>${esc(initials(p.name))}</b>${img}</span>`;
}

// Großes Foto (Plakat, Profil, Kachel); fällt bei Fehlern auf die kleinere Variante zurück
export function photo(p, { big = false, cls = '' } = {}) {
  if (!p) return `<span class="photo none ${cls}"></span>`;
  const src = big && p.big ? p.big : p.img;
  const fb = big && p.big ? `if(this.dataset.f)this.remove();else{this.dataset.f=1;this.src='${esc(p.img)}'}` : 'this.remove()';
  return `<span class="photo ${cls}" style="--tone:${tone(p)}"><b>${esc(initials(p.name))}</b>${src ? `<img src="${esc(src)}" alt="Foto von ${esc(p.name)}" ${big ? '' : 'loading="lazy"'} onerror="${fb}">` : ''}</span>`;
}

const TZ = 'Europe/Berlin';
export const fmtTime = d => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
export const fmtDay = (iso, opt = { weekday: 'long', day: 'numeric', month: 'long' }) => new Date(iso + 'T12:00:00Z').toLocaleDateString('de-DE', { ...opt, timeZone: TZ });
export const todayISO = (d = new Date()) => d.toLocaleDateString('sv-SE', { timeZone: TZ });
export const pct = (x, d = 0) => (x * 100).toFixed(d).replace('.', ',') + ' %';
export const num = (x, d = 2) => (x == null ? '–' : Number(x).toFixed(d).replace('.', ','));
export function ago(t) {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'gerade eben';
  if (s < 3600) return `vor ${Math.round(s / 60)} Min.`;
  return `vor ${Math.round(s / 3600)} Std.`;
}

// ---------- Lokale Speicherung ----------
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* privat */ } };

export const store = {
  favs: new Set(load('dwm.favs', [])),
  tips: load('dwm.tips', {}),
  filter: load('dwm.filter', 'all'),
  toggleFav(name) {
    this.favs.has(name) ? this.favs.delete(name) : this.favs.add(name);
    save('dwm.favs', [...this.favs]);
    return this.favs.has(name);
  },
  setTip(no, tip) { if (tip) this.tips[no] = tip; else delete this.tips[no]; save('dwm.tips', this.tips); },
  setFilter(f) { this.filter = f; save('dwm.filter', f); },
};

export function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, 2200);
}

// Zahl hochzählen lassen
export function countUp(root = document) {
  const still = document.body.classList.contains('soft') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.querySelectorAll('[data-count]').forEach(el => {
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suf || '';
    if (still) { el.textContent = to.toFixed(dec).replace('.', ',') + suf; return; }
    const t0 = performance.now(), dur = 900;
    const step = t => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3;
      el.textContent = (to * e).toFixed(dec).replace('.', ',') + suf;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
