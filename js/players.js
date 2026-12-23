// Fotos, Steckbrief und Kurzbiografie der Spieler aus Wikipedia/Wikimedia Commons.
const EN = 'https://en.wikipedia.org/w/api.php';
const CACHE_KEY = 'dwm.img.v2';
const TTL = 3 * 864e5;

let imgCache = {};
try {
  const c = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  if (c.t && Date.now() - c.t < TTL) imgCache = c.d || {};
} catch (e) { /* leer */ }

const q = params => EN + '?' + new URLSearchParams({ format: 'json', formatversion: 2, origin: '*', ...params });

// Holt für alle Spieler mit Wikipedia-Artikel ein Foto und den deutschen Artikelnamen
export async function loadImages(players) {
  const titles = players.filter(p => p.wiki && !(p.wiki in imgCache)).map(p => p.wiki);
  for (let i = 0; i < titles.length; i += 50) {
    const chunk = titles.slice(i, i + 50);
    try {
      const r = await fetch(q({ action: 'query', prop: 'pageimages|langlinks', titles: chunk.join('|'), piprop: 'thumbnail|name|original', pithumbsize: 500, pilimit: 50, lllang: 'de', lllimit: 500, redirects: 1 }));
      const j = await r.json();
      const back = {};
      (j.query.normalized || []).forEach(n => (back[n.to] = n.from));
      (j.query.redirects || []).forEach(n => (back[n.to] = back[n.from] || n.from));
      for (const pg of j.query.pages || []) {
        const key = back[pg.title] || pg.title;
        imgCache[key] = {
          img: pg.thumbnail?.source || null,
          // sehr große Variante nur, wenn das Original groß genug ist
          big: pg.original?.width > 960 && pg.thumbnail ? pg.thumbnail.source.replace(/\/\d+px-/, '/960px-') : null,
          file: pg.pageimage || null,
          de: pg.langlinks?.[0]?.title || null,
          en: pg.title,
        };
      }
      chunk.forEach(t => { if (!(t in imgCache)) imgCache[t] = { img: null }; });
    } catch (e) { /* Bilder sind optional */ }
  }
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), d: imgCache })); } catch (e) { /* voll */ }
  for (const p of players) if (p.wiki && imgCache[p.wiki]) Object.assign(p, { img: imgCache[p.wiki].img, big: imgCache[p.wiki].big, imgFile: imgCache[p.wiki].file, deWiki: imgCache[p.wiki].de, enWiki: imgCache[p.wiki].en });
}

// ---------- Infobox ----------
function stripWiki(s) {
  let t = s || '';
  t = t.replace(/<ref[^>]*\/>/g, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '').replace(/<br\s*\/?>/g, ', ');
  for (let i = 0; i < 4; i++) t = t.replace(/\{\{(?:nowrap|small|nobr)\|([^{}]*)\}\}/gi, '$1');
  t = t.replace(/\{\{(?:flagicon|flag)\|[^{}]*\}\}\s*/gi, '');
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');
  t = t.replace(/\{\{[^{}]*\}\}/g, '').replace(/'''?/g, '').replace(/<[^>]+>/g, '');
  return t.replace(/\s+/g, ' ').replace(/^[\s,]+|[\s,]+$/g, '').trim();
}

function field(wt, name) {
  const re = new RegExp(`\\n\\s*\\|\\s*${name}\\s*=([^\\n]*)`);
  const m = re.exec(wt);
  return m ? m[1] : '';
}

const RESULT_DE = [
  [/Winner/g, 'Sieger'], [/Runner-up/g, 'Finale'], [/Semi-finals?/g, 'Halbfinale'], [/Quarter-finals?/g, 'Viertelfinale'],
  [/Last (\d+)/g, 'Letzte $1'], [/Group stage/g, 'Gruppenphase'], [/Fourth round/g, 'Runde 4'], [/Third round/g, 'Runde 3'],
  [/Second round/g, 'Runde 2'], [/First round/g, 'Runde 1'],
];
const de = s => RESULT_DE.reduce((a, [re, r]) => a.replace(re, r), s);

const PLACES = { Germany: 'Deutschland', 'West Germany': 'Deutschland', England: 'England', Netherlands: 'Niederlande', Scotland: 'Schottland',
  Wales: 'Wales', 'Northern Ireland': 'Nordirland', Ireland: 'Irland', Belgium: 'Belgien', Austria: 'Österreich', Poland: 'Polen',
  'Czech Republic': 'Tschechien', Czechia: 'Tschechien', Australia: 'Australien', 'New Zealand': 'Neuseeland', Sweden: 'Schweden',
  Norway: 'Norwegen', Spain: 'Spanien', Portugal: 'Portugal', Japan: 'Japan', 'United States': 'USA', Canada: 'Kanada',
  Philippines: 'Philippinen', India: 'Indien', 'Hong Kong': 'Hongkong', Latvia: 'Lettland', Lithuania: 'Litauen', 'United Kingdom': 'Großbritannien' };
const deCountry = s => s.replace(/\b(West Germany|Germany|Netherlands|Scotland|Northern Ireland|Ireland|Belgium|Austria|Poland|Czech Republic|Czechia|Australia|New Zealand|Sweden|Norway|Spain|United States|Canada|Philippines|India|Latvia|Lithuania|United Kingdom)\b/g, m => PLACES[m] || m);

const detailCache = {};
export async function loadDetails(p) {
  if (!p.wiki) return null;
  if (detailCache[p.name]) return detailCache[p.name];
  const out = {};
  try {
    const r = await fetch(q({ action: 'parse', page: p.wiki, prop: 'wikitext', section: 0, redirects: 1 }));
    const wt = (await r.json()).parse?.wikitext || '';
    const nick = stripWiki(field(wt, 'nickname')).replace(/^["“„]|["”“]$/g, '');
    if (nick) out.nickname = nick;
    const music = stripWiki(field(wt, 'music').replace(/" by /g, '" von ')).replace(/"([^"]+)"/g, '„$1“');
    if (music) out.music = music;
    const bd = /birth[ _]date(?: and age)?\|(?:[a-z]+=[a-z]+\|)*(\d{4})\|(\d{1,2})\|(\d{1,2})/i.exec(field(wt, 'birth_date'));
    if (bd) out.birth = new Date(Date.UTC(+bd[1], +bd[2] - 1, +bd[3]));
    const place = deCountry(stripWiki(field(wt, 'hometown')) || stripWiki(field(wt, 'birth_place')));
    if (place) out.home = place;
    const darts = stripWiki(field(wt, 'darts'));
    if (darts) out.darts = darts;
    const lat = stripWiki(field(wt, 'laterality'));
    if (lat) out.hand = /left/i.test(lat) ? 'Links' : 'Rechts';
    const wc = stripWiki(field(wt, 'world_championship'));
    if (wc) out.wc = de(wc);
    const since = stripWiki(field(wt, 'playing_since'));
    if (since) out.since = since;
  } catch (e) { /* optional */ }
  // Kurzbiografie bevorzugt auf Deutsch
  for (const [lang, title] of [['de', p.deWiki], ['en', p.enWiki || p.wiki]]) {
    if (!title) continue;
    try {
      const r = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`);
      if (!r.ok) continue;
      const j = await r.json();
      if (j.extract) {
        out.bio = j.extract; out.bioLang = lang;
        out.url = j.content_urls?.desktop?.page;
        break;
      }
    } catch (e) { /* weiter */ }
  }
  detailCache[p.name] = out;
  return out;
}
