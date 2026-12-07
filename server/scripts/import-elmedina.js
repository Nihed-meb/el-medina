// Importe les annonces publiées sur l'ancien site elmedina.net (WordPress / Listivo) dans la base actuelle.
// Usage (depuis server/) :  node scripts/import-elmedina.js --dry   (simulation, n'écrit rien)
//                           node scripts/import-elmedina.js         (import réel)
// Ré-exécutable : une annonce déjà importée (même sourceId) est ignorée.
import '../src/env.js';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import bcrypt from 'bcryptjs';
import { GridFSBucket } from 'mongodb';
import { init, db, save, flush, close, nextId, mongoDb, storage } from '../src/db.js';
import { SUBCATEGORIES, WILAYA_COORDS } from '../src/taxonomy.js';

const SOURCE = 'https://elmedina.net';
const DRY = process.argv.includes('--dry');
const UA = { 'User-Agent': 'Mozilla/5.0 (El Medina import)' };

const CATS = { 'vehicules': 'vehicules', 'immobilier': 'immobilier', 'mode': 'mode', 'services': 'services', 'emplois': 'emploi', 'electronique': 'electronique', 'animaux de compagnie': 'animaux' };
const SUB_ALIASES = { atterrir: 'terrains', offices: 'bureaux', commerciale: 'commerciale', 'proprietes a louer': 'locations', 'petits furries': 'petits', poisson: 'poissons', logiciel: 'logiciels', construction: 'construction' };
// Communes dont le chef-lieu le plus proche n'est pas leur wilaya.
const COMMUNES = { akbou: 'Béjaïa', setif: 'Sétif', algiers: 'Alger' };
const PRO_AUTHORS = ['condor-mobile', 'diagonale', 'mode'];

const fold = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const num = (s) => Number(String(s ?? '').replace(/[^\d]/g, '')) || null;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', ecirc: 'ê', euro: '€', laquo: '«', raquo: '»', times: '×' };
const decode = (s = '') => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
const toText = (html = '') => decode(html
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d)>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, ''))
  .replace(/[​-‏⁠﻿]/g, '')
  .split('\n').map((l) => l.trim()).join('\n')
  .replace(/\n{3,}/g, '\n\n').trim();

function subOf(category, name) {
  const f = fold(name);
  const list = SUBCATEGORIES[category] || [];
  return list.find((x) => fold(x.name) === f)?.slug || (SUB_ALIASES[f] && list.some((x) => x.slug === SUB_ALIASES[f]) ? SUB_ALIASES[f] : '');
}

function nearestWilaya(lat, lng) {
  let best = null;
  for (const [w, [la, lo]] of Object.entries(WILAYA_COORDS)) {
    const d = (la - lat) ** 2 + ((lo - lng) * Math.cos((lat * Math.PI) / 180)) ** 2;
    if (!best || d < best.d) best = { w, d };
  }
  return best?.w || 'Alger';
}

const PHONE_RE = /(?:\+213|00213|0)\s*[5-7](?:[\s.-]*\d){8}/;

function mapListing(x, views) {
  // listivo_14 contient la catégorie et la sous-catégorie, dans un ordre variable.
  const terms = x.listivo_14 || [];
  const catName = terms.find((t) => CATS[fold(t)]);
  const subName = terms.find((t) => t !== catName) || '';
  const rawTitle = decode(x.title?.rendered || '');
  const category = CATS[fold(catName)] || (/r[ée]frig|frigo|cuisini|meuble|machine [àa] laver/i.test(rawTitle) ? 'maison-jardin' : 'divers');
  const sub = subOf(category, subName);
  const title = rawTitle.replace(/\*+/g, '').replace(/\s+/g, ' ').trim();
  const description = toText(x.content?.rendered || '');
  const geo = x.listivo_153?.location?.lat ? { lat: x.listivo_153.location.lat, lng: x.listivo_153.location.lng } : null;
  const address = (x.listivo_153?.address || '').trim();
  const city = address.split(',')[0].trim().replace(/^Algiers$/i, 'Alger');
  const named = Object.keys(WILAYA_COORDS).find((w) => fold(w) === fold(city)) || COMMUNES[fold(city)];
  const wilaya = named || (geo ? nearestWilaya(geo.lat, geo.lng) : 'Alger');

  // Prix : sur l'ancien site, véhicules et biens à vendre étaient souvent saisis en millions (« 345DA » = 345 millions).
  let price = num(x.listivo_130?.[0]);
  let pricePeriod;
  const inMillions = category === 'vehicules' || (category === 'immobilier' && !/(louer|location)/i.test(rawTitle));
  if (price && inMillions && price < 10000) price *= 10000;
  if (category === 'emploi' && x.listivo_4780?.[0]) { price = num(x.listivo_4780[0]); pricePeriod = 'par mois'; }

  const attrs = {};
  const put = (k, v) => { if (v != null && v !== '' && !(Array.isArray(v) && !v.length)) attrs[k] = v; };
  if (category === 'vehicules') {
    put('marque', x.listivo_945?.[0]);
    put('annee', num(x.listivo_4316?.[0]));
    put('km', num(x.listivo_4686?.[0]));
    put('features', (x.listivo_4318 || []).map((f) => f.replace(/'/g, '’')));
  }
  if (category === 'immobilier') {
    put('chambres', num(x.listivo_338?.[0]));
    put('sdb', num(x.listivo_339?.[0]));
    put('anneeConstruction', num(x.listivo_2863?.[0]));
    put('surface', num(x.listivo_340?.[0]));
    put('features', (x.listivo_4661 || []).map((f) => (f === 'Cuisine' ? 'Cuisine équipée' : f)));
  }
  if (category === 'mode' || category === 'electronique') put('features', x.listivo_2723 || []);
  if (category === 'emploi') {
    put('contrat', { Permanent: 'CDI', Contracter: 'CDD', 'Travailleur indépendant': 'Indépendant' }[x.listivo_1910?.[0]]);
    put('recruteur', { 'Employeur direct': 'Employeur direct', Recruteur: 'Cabinet de recrutement' }[x.listivo_1911?.[0]]);
    put('niveau', { Apprentissage: 'Apprentissage', Diplômée: 'Débutant / diplômé', Expérimenté: 'Expérimenté', Gestion: 'Encadrement', Stage: 'Stage' }[x.listivo_1913?.[0]]);
    put('heures', { 'À temps plein': 'Temps plein', 'Temps partiel': 'Temps partiel', 'Les week-ends': 'Week-ends' }[x.listivo_1912?.[0]]);
  }
  const model = x.listivo_946?.[0];

  const deal = category === 'emploi' ? 'emploi' : category === 'services' ? 'service'
    : sub === 'voitures-a-louer' || sub === 'locations' || /\b(louer|location)\b/i.test(title) ? 'location' : 'vente';

  return {
    sourceId: x.id, sourceUrl: x.link,
    title: model && !fold(title).includes(fold(model)) ? `${title} — ${model}` : title,
    category, sub, deal, description, price: price || null,
    ...(price ? {} : { priceLabel: category === 'services' ? 'Sur devis' : 'Prix à discuter' }),
    ...(pricePeriod ? { pricePeriod } : {}),
    city: city || wilaya, wilaya, geo, attrs,
    phone: (description.match(PHONE_RE) || [''])[0].replace(/\s+/g, ' ').trim(),
    images: (x.listivo_145 || []).slice(0, 8),
    views: views ?? 0,
    createdAt: new Date(`${x.date_gmt}Z`).toISOString(),
    author: { id: x.author, name: decode(x._embedded?.author?.[0]?.name || 'Annonceur'), slug: x._embedded?.author?.[0]?.slug || `auteur-${x.author}` },
  };
}

async function getJson(url) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${url} → HTTP ${r.status}`);
  return r.json();
}

async function viewsOf(url) {
  try {
    const h = await (await fetch(url, { headers: UA })).text();
    return num((h.match(/(\d[\d,]*)\s*Vues/) || [])[1]);
  } catch { return null; }
}

const TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
function realType(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

async function storeImage(url, ownerId) {
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  const type = realType(buf);
  if (!type) throw new Error('format non reconnu');
  const filename = crypto.randomUUID() + TYPES[type];
  const bucket = new GridFSBucket(mongoDb(), { bucketName: 'uploads' });
  await new Promise((resolve, reject) => {
    Readable.from(buf).pipe(bucket.openUploadStream(filename, { metadata: { contentType: type, ownerId, originalName: url.split('/').pop().slice(0, 120), importedFrom: url } }))
      .on('finish', resolve).on('error', reject);
  });
  return { path: `/uploads/${filename}`, size: buf.length };
}

function ensureUser(author, createdAt, category) {
  const users = db().users;
  let u = users.find((x) => x.importedFrom === `${SOURCE}#auteur-${author.id}`);
  if (u) {
    if (createdAt < u.createdAt) u.createdAt = createdAt;
    return u;
  }
  let username = `${author.slug}`.replace(/[^a-z0-9_-]/gi, '').toLowerCase() || `auteur${author.id}`;
  while (users.some((x) => x.username.toLowerCase() === username)) username += '1';
  u = {
    id: nextId('users'), username, name: author.name, email: '', phone: '', city: '',
    type: PRO_AUTHORS.includes(author.slug) || ['services', 'emploi'].includes(category) ? 'Professionnel' : 'Particulier',
    passwordHash: bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10), noPassword: true,
    favorites: [], createdAt, importedFrom: `${SOURCE}#auteur-${author.id}`,
  };
  users.push(u);
  return u;
}

async function main() {
  console.log(`Lecture des annonces de ${SOURCE}…`);
  const list = await getJson(`${SOURCE}/wp-json/wp/v2/listings?per_page=100&_embed=author`);
  console.log(`${list.length} annonces trouvées. Lecture des compteurs de vues…`);
  const views = {};
  for (const x of list) views[x.id] = await viewsOf(x.link);
  // Seule annonce marquée « En vedette » sur l'ancien site.
  const featuredSlugs = ['mercedes-benz-s-class'];

  const mapped = list.map((x) => ({ ...mapListing(x, views[x.id]), featured: featuredSlugs.includes(x.slug) })).filter((a) => a.title);
  if (DRY) {
    for (const a of mapped) console.log(`#${a.sourceId} [${a.category}/${a.sub || '-'}] ${a.title} | ${a.price ?? a.priceLabel}${a.pricePeriod ? ' ' + a.pricePeriod : ''} | ${a.city}, ${a.wilaya} | ${a.images.length} photo(s) | ${a.views} vues | ${a.author.name} | ${JSON.stringify(a.attrs)}${a.phone ? ' | tél.' : ''}`);
    console.log(`\nSimulation : ${mapped.length} annonces, ${new Set(mapped.map((a) => a.author.id)).size} annonceurs, ${mapped.reduce((t, a) => t + a.images.length, 0)} photos.`);
    return;
  }

  const mode = await init();
  if (mode !== 'mongodb') throw new Error('MONGODB_URI absent : import réservé à la base MongoDB.');
  let added = 0, skipped = 0, photos = 0, bytes = 0;
  for (const a of mapped.sort((p, q) => p.createdAt.localeCompare(q.createdAt))) {
    if (db().annonces.some((x) => x.sourceId === a.sourceId)) { skipped++; continue; }
    const owner = ensureUser(a.author, a.createdAt, a.category);
    const images = [];
    for (const url of a.images) {
      try { const r = await storeImage(url, owner.id); images.push(r.path); photos++; bytes += r.size; } catch (e) { console.warn(`  photo ignorée (${url}) : ${e.message}`); }
    }
    const { author, images: _src, ...rest } = a;
    db().annonces.push({ id: nextId('annonces'), ...rest, images, ownerId: owner.id, status: 'online', badge: undefined, imported: true });
    added++;
    save();
    await flush();
    console.log(`  ✓ ${a.title} (${images.length} photo(s))`);
  }
  await flush();
  await close();
  console.log(`\nImport terminé : ${added} annonce(s) ajoutée(s), ${skipped} déjà présente(s), ${photos} photo(s) (${(bytes / 1048576).toFixed(1)} Mo).`);
}

main().catch(async (e) => { console.error('Échec de l’import :', e.message); await close().catch(() => {}); process.exit(1); });
