import './env.js';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, save, nextId, init, close, refresh, flush, storage } from './db.js';
import { CATEGORIES, SERVICE_TYPES, WILAYAS } from './seed-data.js';
import { SUBCATEGORIES, FIELDS, WILAYA_COORDS, fieldsOf, subName, readAttrs, numAttr } from './taxonomy.js';
import { registerAdmin } from './admin.js';
import { audit } from './audit.js';
import { countView, publicCache, aiGuard, trap } from './shield.js';
import { upload, serveUploads, migrateDiskUploads, pruneUploads } from './files.js';
import { registerInbox, notify, notifyAdmins, startConversation, unreadMessages, myConversations } from './inbox.js';
import { applySecurity, checkConfig, sanitize, limits, errorHandler, botTrap, lockedFor, recordFail, clearFails, lockMessage, weakPassword } from './security.js';

checkConfig();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

const app = express();
// Derrière un hébergeur (Render) + le proxy Vercel : TRUST_PROXY=2 pour retrouver l'IP réelle du visiteur
// (utile au limiteur de requêtes). En local : seul le proxy Next (loopback) est de confiance.
const TRUST = process.env.TRUST_PROXY;
app.set('trust proxy', TRUST ? (TRUST === 'true' ? true : /^\d+$/.test(TRUST) ? Number(TRUST) : TRUST) : 'loopback');
const SERVERLESS = !!process.env.VERCEL;
// Base partagée avec d'autres serveurs (Vercel + Hostinger pendant une migration, plusieurs processus…) :
// DB_SYNC=request relit l'état à chaque requête, comme sur Vercel. Sinon un serveur unique garde tout en mémoire.
const SYNC_EACH_REQUEST = SERVERLESS || process.env.DB_SYNC === 'request';
applySecurity(app);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: false, limit: '100kb' }));
app.use(sanitize);
app.use('/uploads', aiGuard);
serveUploads(app);

// Vercel (ou DB_SYNC=request) : état frais à chaque requête, et écritures terminées AVANT d'envoyer la réponse
// (la fonction peut être gelée juste après).
if (SYNC_EACH_REQUEST) {
  app.use('/api', async (req, res, next) => {
    try {
      // Lecture publique anonyme : état de moins de 3 s réutilisé. Écritures, comptes connectés et admin : état frais.
      const anonymousRead = (req.method === 'GET' || req.method === 'HEAD') && !req.headers.authorization && !/em_admin=/.test(req.headers.cookie || '');
      await refresh({ maxAgeMs: anonymousRead ? 3000 : 0 });
      const send = res.send.bind(res);
      res.send = (body) => { flush().catch((e) => console.error('Écriture MongoDB :', e.message)).finally(() => send(body)); return res; };
      next();
    } catch (e) { next(e); }
  });
}

/** Chaîne propre et bornée (refuse objets / tableaux envoyés à la place d'un texte). */
const str = (v, max = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max) : '');
const MIN_PASSWORD = 8;

/* ---------- helpers ---------- */
const publicUser = (u) => u && { id: u.id, username: u.username, name: u.name, email: u.email, phone: u.phone, city: u.city, type: u.type, role: u.role || 'user', blocked: !!u.blocked, createdAt: u.createdAt, google: !!u.googleId, avatar: u.avatar || null, hasPassword: !u.noPassword };
const isOnline = (a) => (a.status || 'online') === 'online';
const ONLINE_MS = 5 * 60 * 1000;
/** Note moyenne reçue par un vendeur (avis publiés sur ses annonces). */
const ratingOf = (userId) => {
  const list = (db().reviews || []).filter((r) => r.sellerId === userId);
  return { count: list.length, avg: list.length ? Math.round((list.reduce((t, r) => t + r.rating, 0) / list.length) * 10) / 10 : 0 };
};
const sellerOf = (a) => {
  const u = db().users.find((x) => x.id === a.ownerId);
  if (!u) return null;
  return {
    id: u.id, name: u.name, type: u.type, since: new Date(u.createdAt).getFullYear(), createdAt: u.createdAt, avatar: u.avatar || null,
    online: !!u.lastSeen && Date.now() - new Date(u.lastSeen).getTime() < ONLINE_MS, lastSeen: u.lastSeen || null,
    annonces: db().annonces.filter((x) => x.ownerId === u.id && isPublic(x)).length, rating: ratingOf(u.id),
  };
};
const isFeatured = (a) => a.featured === true || a.badge === 'une';
/** Options d'une annonce (comme Ouedkniss / Leboncoin) : livraison, échange, prix négociable. */
const OPTIONS = ['livraison', 'echange', 'negociable'];
const readOptions = (v) => {
  let o = v;
  if (typeof o === 'string') { try { o = JSON.parse(o); } catch { o = {}; } }
  return Object.fromEntries(OPTIONS.filter((k) => o?.[k] === true || o?.[k] === 'true').map((k) => [k, true]));
};
/** Visible dans les recherches : en ligne et pas encore vendue. */
const isPublic = (a) => isOnline(a) && !a.sold;
const freshness = (a) => a.bumpedAt || a.createdAt;
const BUMP_DAYS = 7;
const nextBump = (a) => new Date(new Date(freshness(a)).getTime() + BUMP_DAYS * 864e5);
const withMeta = (a) => ({
  ...a,
  categoryName: CATEGORIES.find((c) => c.slug === a.category)?.name || a.category,
  subName: subName(a.category, a.sub),
  featured: isFeatured(a),
  sellerType: db().users.find((u) => u.id === a.ownerId)?.type || '',
  options: a.options || {},
  nextBump: nextBump(a).toISOString(),
});
const norm = (s = '') => s.toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function auth(required = true) {
  return (req, res, next) => {
    const h = req.headers.authorization || '';
    const token = h.startsWith('Bearer ') ? h.slice(7) : null;
    if (token) {
      try {
        const { sub, tv = 0 } = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
        // tv = version des sessions : changer de mot de passe déconnecte tous les anciens appareils.
        req.user = db().users.find((u) => u.id === sub && !u.blocked && (u.tv || 0) === tv);
        // Statut « en ligne » du vendeur : mis à jour au plus une fois par minute.
        if (req.user && (!req.user.lastSeen || Date.now() - new Date(req.user.lastSeen).getTime() > 60000)) {
          req.user.lastSeen = new Date().toISOString();
          save();
        }
      } catch { /* token invalide */ }
    }
    if (required && !req.user) return res.status(401).json({ error: 'Authentification requise' });
    next();
  };
}
const sign = (u) => jwt.sign({ sub: u.id, tv: u.tv || 0 }, JWT_SECRET, { expiresIn: '30d', algorithm: 'HS256' });
const moderationOn = (u) => !!db().settings?.moderation && u.role !== 'admin';
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');

/* ---------- référentiels ---------- */
app.get('/api/v1/export', trap);
// « ip » : adresse vue par l'API (permet de vérifier le réglage TRUST_PROXY derrière l'hébergeur).
app.get('/api/health', (req, res) => res.json({ ok: true, ip: req.ip, storage: storage() }));
app.get('/api/categories', publicCache(), (_req, res) => {
  const counts = {};
  db().annonces.filter(isOnline).forEach((a) => (counts[a.category] = (counts[a.category] || 0) + 1));
  const subCounts = {};
  db().annonces.filter(isOnline).forEach((a) => { if (a.sub) subCounts[`${a.category}/${a.sub}`] = (subCounts[`${a.category}/${a.sub}`] || 0) + 1; });
  res.json(CATEGORIES.map((c) => ({
    ...c,
    count: counts[c.slug] || 0,
    subs: (SUBCATEGORIES[c.slug] || []).map((x) => ({ ...x, count: subCounts[`${c.slug}/${x.slug}`] || 0 })),
    fields: FIELDS[c.slug] || [],
  })));
});
app.get('/api/wilayas', publicCache(), (_req, res) => res.json(WILAYAS));
app.get('/api/service-types', publicCache(), (_req, res) => res.json(SERVICE_TYPES));
app.get('/api/stats', publicCache(), (_req, res) => res.json({ years: 10, searchesPerDay: 27000, transactionsPerHour: 20, recommendationsPerDay: 50, annonces: db().annonces.length }));

/* ---------- annonces ---------- */
const listParam = (v) => (typeof v === 'string' ? v.split(',').map((x) => x.trim()).filter(Boolean) : []);

/** Filtres propres à la catégorie : f_<clé>=a,b · min_<clé> / max_<clé> · features=a,b */
function attrFilter(category, query) {
  const tests = [];
  for (const f of fieldsOf(category)) {
    if (f.type === 'select') {
      const vals = listParam(query[`f_${f.key}`]);
      if (vals.length) tests.push((a) => vals.includes(a.attrs?.[f.key]));
    } else if (f.type === 'number') {
      const lo = query[`min_${f.key}`] !== undefined && query[`min_${f.key}`] !== '' ? Number(query[`min_${f.key}`]) : null;
      const hi = query[`max_${f.key}`] !== undefined && query[`max_${f.key}`] !== '' ? Number(query[`max_${f.key}`]) : null;
      if (Number.isFinite(lo) || Number.isFinite(hi)) {
        tests.push((a) => {
          const v = numAttr(a.attrs?.[f.key]);
          return v != null && (!Number.isFinite(lo) || v >= lo) && (!Number.isFinite(hi) || v <= hi);
        });
      }
    } else if (f.type === 'multi') {
      const vals = listParam(query[f.key]);
      if (vals.length) tests.push((a) => vals.every((v) => (a.attrs?.[f.key] || []).includes(v)));
    }
  }
  return (a) => tests.every((t) => t(a));
}

/** Compteurs affichés à côté de chaque option (sur les annonces de la catégorie, avant filtres d'attributs). */
function facetsOf(category, list) {
  const out = {};
  for (const f of fieldsOf(category)) {
    if (f.type === 'number') continue;
    const counts = {};
    for (const a of list) {
      const v = a.attrs?.[f.key];
      for (const x of Array.isArray(v) ? v : v ? [v] : []) counts[x] = (counts[x] || 0) + 1;
    }
    out[f.key] = counts;
  }
  const subs = {};
  for (const a of list) if (a.sub) subs[a.sub] = (subs[a.sub] || 0) + 1;
  out.sub = subs;
  return out;
}

app.get('/api/annonces', publicCache(), (req, res) => {
  const { category, wilaya, min, max, withPrice, sort = 'pertinent', page = 1, limit = 12, owner, deal, featured } = req.query;
  const q = String(req.query.q || '').slice(0, 100);
  const cats = category ? String(category).split(',').filter(Boolean) : [];
  const subs = listParam(req.query.sub);
  // Profil d'un vendeur : ses annonces vendues restent visibles (marquées « Vendu »).
  let list = db().annonces.filter(owner ? isOnline : isPublic);
  const ids = listParam(req.query.ids).map(Number).slice(0, 30);
  if (ids.length) list = list.filter((a) => ids.includes(a.id));
  for (const k of OPTIONS) if (req.query[k] === '1') list = list.filter((a) => a.options?.[k]);
  if (q) list = list.filter((a) => norm(a.title + ' ' + a.description + ' ' + a.city + ' ' + (a.attrs?.marque || '')).includes(norm(q)));
  if (cats.length) list = list.filter((a) => cats.includes(a.category));
  if (wilaya) list = list.filter((a) => norm(a.wilaya) === norm(wilaya) || norm(a.city) === norm(wilaya));
  if (owner) list = list.filter((a) => a.ownerId === Number(owner));
  if (deal) list = list.filter((a) => (a.deal || 'vente') === String(deal));
  if (featured === '1') list = list.filter(isFeatured);
  // Une seule catégorie : sous-catégories, champs et compteurs de la catégorie.
  const single = cats.length === 1 ? cats[0] : null;
  const facets = single ? facetsOf(single, list) : null;
  if (subs.length) list = list.filter((a) => subs.includes(a.sub));
  if (single) list = list.filter(attrFilter(single, req.query));
  if (withPrice === '1') list = list.filter((a) => a.price != null);
  if (min) list = list.filter((a) => a.price != null && a.price >= Number(min));
  if (max) list = list.filter((a) => a.price != null && a.price <= Number(max));
  const recent = (a, b) => freshness(b).localeCompare(freshness(a));
  const sorters = {
    pertinent: (a, b) => (isFeatured(b) - isFeatured(a)) || recent(a, b),
    recent,
    'price-asc': (a, b) => (a.price ?? Infinity) - (b.price ?? Infinity),
    'price-desc': (a, b) => (b.price ?? -1) - (a.price ?? -1),
    vues: (a, b) => (b.views || 0) - (a.views || 0),
  };
  list.sort(sorters[sort] || sorters.pertinent);
  if (owner) list.sort((a, b) => !!a.sold - !!b.sold);
  const total = list.length;
  const lim = Math.min(Number(limit) || 12, 50);
  const p = Math.min(Math.max(Number(page) || 1, 1), 1000);
  res.json({ total, page: p, pages: Math.max(1, Math.ceil(total / lim)), items: list.slice((p - 1) * lim, p * lim).map(withMeta), facets });
});

app.get('/api/annonces/:id', (req, res) => {
  const a = db().annonces.find((x) => x.id === Number(req.params.id));
  if (!a) return res.status(404).json({ error: 'Annonce introuvable' });
  if (countView(req.ip, a.id)) { a.views = (a.views || 0) + 1; save(); }
  const others = db().annonces.filter((x) => isPublic(x) && x.id !== a.id);
  const similar = others.filter((x) => x.category === a.category)
    .sort((x, y) => (x.sub === a.sub ? 0 : 1) - (y.sub === a.sub ? 0 : 1) || y.createdAt.localeCompare(x.createdAt)).slice(0, 6).map(withMeta);
  const featuredList = others.filter(isFeatured).sort((x, y) => (x.category === a.category ? 0 : 1) - (y.category === a.category ? 0 : 1)).slice(0, 3).map(withMeta);
  // Position exacte si connue (annonces importées), sinon chef-lieu de la wilaya.
  const coords = a.geo?.lat ? [a.geo.lat, a.geo.lng] : WILAYA_COORDS[a.wilaya] || null;
  res.json({ ...withMeta(a), seller: sellerOf(a), similar, featuredList, coords, preciseLocation: !!a.geo?.lat, fields: fieldsOf(a.category), rating: annonceRating(a.id) });
});

app.get('/api/annonces/:id/phone', limits.phone, (req, res) => {
  const a = db().annonces.find((x) => x.id === Number(req.params.id) && isOnline(x));
  if (!a) return res.status(404).json({ error: 'Annonce introuvable' });
  const u = db().users.find((x) => x.id === a.ownerId);
  res.json({ phone: a.phone || u?.phone || 'Numéro non communiqué' });
});

const annonceRating = (id) => {
  const list = (db().reviews || []).filter((r) => r.annonceId === id);
  return { count: list.length, avg: list.length ? Math.round((list.reduce((t, r) => t + r.rating, 0) / list.length) * 10) / 10 : 0 };
};

function readAnnonceBody(body) {
  const price = body.price === '' || body.price == null ? null : Number(String(body.price).replace(/\s/g, ''));
  return {
    title: String(body.title || '').trim().slice(0, 120),
    category: body.category,
    sub: (SUBCATEGORIES[body.category] || []).some((x) => x.slug === body.sub) ? body.sub : '',
    attrs: readAttrs(body.category, body.attrs),
    deal: body.deal || 'vente',
    description: String(body.description || '').trim().slice(0, 5000),
    price: Number.isFinite(price) ? price : null,
    priceLabel: price == null ? (body.category === 'services' ? 'Sur devis' : 'Prix à discuter') : undefined,
    city: String(body.city || '').trim(),
    wilaya: body.wilaya || '',
    phone: String(body.phone || '').trim(),
    options: readOptions(body.options),
  };
}

app.post('/api/annonces', auth(), limits.uploads, upload.array('images', 8), (req, res) => {
  const data = readAnnonceBody(req.body);
  if (!data.title || !CATEGORIES.some((c) => c.slug === data.category) || !data.wilaya) {
    return res.status(400).json({ error: 'Titre, catégorie et wilaya sont obligatoires' });
  }
  const images = (req.files || []).map((f) => '/uploads/' + f.filename);
  const a = { id: nextId('annonces'), ...data, city: data.city || data.wilaya, images, badge: 'nouveau', ownerId: req.user.id, status: moderationOn(req.user) ? 'pending' : 'online', views: 0, createdAt: new Date().toISOString() };
  db().annonces.push(a);
  save();
  if (a.status === 'pending') {
    notify(req.user.id, { type: 'annonce', title: 'Annonce envoyée en validation', body: `« ${a.title} » sera en ligne après vérification par notre équipe.`, link: '/mon-compte?tab=annonces' });
    notifyAdmins({ type: 'moderation', key: 'mod-annonces', title: 'Nouvelle annonce à valider', titleMany: (n) => `${n} annonces à valider`, body: a.title, link: '/admin' });
  } else {
    notify(req.user.id, { type: 'annonce', title: 'Annonce publiée', body: `« ${a.title} » est en ligne.`, link: `/annonces/${a.id}` });
    runAlerts(a);
  }
  res.status(201).json(withMeta(a));
});

app.put('/api/annonces/:id', auth(), limits.uploads, upload.array('images', 8), (req, res) => {
  const a = db().annonces.find((x) => x.id === Number(req.params.id));
  if (!a) return res.status(404).json({ error: 'Annonce introuvable' });
  if (a.ownerId !== req.user.id) return res.status(403).json({ error: 'Non autorisé' });
  const data = readAnnonceBody({ ...a, ...req.body });
  Object.assign(a, data);
  if (req.files?.length) a.images = req.files.map((f) => '/uploads/' + f.filename);
  save();
  res.json(withMeta(a));
});

app.delete('/api/annonces/:id', auth(), (req, res) => {
  const list = db().annonces;
  const i = list.findIndex((x) => x.id === Number(req.params.id));
  if (i < 0) return res.status(404).json({ error: 'Annonce introuvable' });
  if (list[i].ownerId !== req.user.id) return res.status(403).json({ error: 'Non autorisé' });
  const [gone] = list.splice(i, 1);
  db().reviews = (db().reviews || []).filter((r) => r.annonceId !== gone.id);
  save();
  res.json({ ok: true });
});

/** Annonce du membre connecté (404 / 403 sinon). */
function ownAnnonce(req, res) {
  const a = db().annonces.find((x) => x.id === Number(req.params.id));
  if (!a) { res.status(404).json({ error: 'Annonce introuvable' }); return null; }
  if (a.ownerId !== req.user.id) { res.status(403).json({ error: 'Non autorisé' }); return null; }
  return a;
}

// « Marquer comme vendu » : l'annonce sort des recherches mais reste consultable avec la mention « Vendu ».
app.post('/api/annonces/:id/sold', auth(), (req, res) => {
  const a = ownAnnonce(req, res);
  if (!a) return;
  a.sold = req.body?.sold !== false;
  if (a.sold) a.soldAt = new Date().toISOString(); else delete a.soldAt;
  save();
  res.json(withMeta(a));
});

// « Remonter l'annonce » : gratuit, une fois tous les 7 jours ; elle repasse en tête des annonces récentes.
app.post('/api/annonces/:id/bump', auth(), (req, res) => {
  const a = ownAnnonce(req, res);
  if (!a) return;
  if (!isPublic(a)) return res.status(400).json({ error: 'Seules les annonces en ligne (non vendues) peuvent être remontées.' });
  const next = nextBump(a);
  if (next.getTime() > Date.now()) {
    return res.status(429).json({ error: `Vous pourrez remonter cette annonce à partir du ${next.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}.`, next: next.toISOString() });
  }
  a.bumpedAt = new Date().toISOString();
  save();
  res.json(withMeta(a));
});

/* ---------- boutique publique d'un vendeur ---------- */
app.get('/api/vendeurs/:id', publicCache(), (req, res) => {
  const u = db().users.find((x) => x.id === Number(req.params.id) && !x.blocked);
  if (!u) return res.status(404).json({ error: 'Vendeur introuvable' });
  const items = db().annonces.filter((a) => a.ownerId === u.id && isOnline(a))
    .sort((a, b) => (!!a.sold - !!b.sold) || freshness(b).localeCompare(freshness(a))).map(withMeta);
  const reviews = (db().reviews || []).filter((r) => r.sellerId === u.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10).map(publicReview);
  const views = items.reduce((n, a) => n + (a.views || 0), 0);
  res.json({ ...sellerOf({ ownerId: u.id }), city: u.city || '', sold: items.filter((a) => a.sold).length, views, items, reviews });
});

/* ---------- services / agences / faq ---------- */
app.get('/api/services', publicCache(), (req, res) => {
  const { type, wilaya, sort = 'recent' } = req.query;
  const q = String(req.query.q || '').slice(0, 100);
  let list = db().services.filter(isOnline);
  if (q) list = list.filter((s) => norm(s.title).includes(norm(q)));
  if (type) list = list.filter((s) => s.type === type);
  if (wilaya) list = list.filter((s) => norm(s.wilaya) === norm(wilaya));
  list.sort(sort === 'popular' ? (a, b) => b.views - a.views : (a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json(list.map((s) => ({ ...s, typeName: SERVICE_TYPES.find((t) => t.slug === s.type)?.name })));
});
app.post('/api/services', auth(), limits.uploads, upload.single('image'), (req, res) => {
  const { title, type, wilaya, city } = req.body;
  if (!title || !SERVICE_TYPES.some((t) => t.slug === type) || !wilaya) return res.status(400).json({ error: 'Titre, type et wilaya sont obligatoires' });
  const s = { id: nextId('services'), title, type, wilaya, city: city || wilaya, priceLabel: 'Sur devis', image: req.file ? '/uploads/' + req.file.filename : null, views: 0, ownerId: req.user.id, createdAt: new Date().toISOString() };
  if (moderationOn(req.user)) s.status = 'pending';
  db().services.push(s);
  save();
  if (s.status === 'pending') {
    notify(req.user.id, { type: 'service', title: 'Service envoyé en validation', body: `« ${s.title} » apparaîtra dans l’annuaire après vérification.`, link: '/mon-compte?tab=services' });
    notifyAdmins({ type: 'moderation', key: 'mod-services', title: 'Nouveau service à valider', titleMany: (n) => `${n} services à valider`, body: s.title, link: '/admin' });
  }
  res.status(201).json(s);
});
app.get('/api/agences', publicCache(), (_req, res) => res.json(db().agences));
app.get('/api/agences/:id', publicCache(), (req, res) => {
  const ag = db().agences.find((x) => x.id === Number(req.params.id));
  if (!ag) return res.status(404).json({ error: 'Agence introuvable' });
  res.json({ ...ag, annonces: db().annonces.filter((a) => a.agenceId === ag.id).map(withMeta) });
});
app.get('/api/faq', publicCache(), (_req, res) => res.json(db().faq));

/* ---------- auth ---------- */
app.post('/api/auth/register', limits.register, botTrap, (req, res) => {
  const username = str(req.body?.username, 40);
  const email = str(req.body?.email, 120).toLowerCase();
  const phone = str(req.body?.phone, 30);
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[\p{L}\p{N}_.\- ]{3,40}$/u.test(username) || !isEmail(email) || password.length < MIN_PASSWORD || password.length > 128) {
    return res.status(400).json({ error: `Nom d’utilisateur (3 à 40 caractères), e-mail valide et mot de passe (${MIN_PASSWORD} caractères min.) requis` });
  }
  const weak = weakPassword(password, { username, email });
  if (weak) return res.status(400).json({ error: weak });
  const users = db().users;
  if (users.some((u) => u.username.toLowerCase() === username.toLowerCase() || u.email.toLowerCase() === email)) {
    return res.status(409).json({ error: 'Ce nom d’utilisateur ou cet e-mail est déjà utilisé' });
  }
  const u = { id: nextId('users'), username, name: username, email, phone, city: '', type: 'Particulier', passwordHash: bcrypt.hashSync(password, 12), favorites: [], createdAt: new Date().toISOString() };
  users.push(u);
  save();
  notify(u.id, { type: 'welcome', title: 'Bienvenue sur El Medina !', body: 'Votre compte est prêt. Publiez votre première annonce gratuitement.', link: '/publier' });
  notifyAdmins({ type: 'user', key: 'new-users', title: `Nouvel inscrit : ${u.name}`, titleMany: (n) => `${n} nouveaux inscrits`, body: u.email, link: '/admin' });
  res.status(201).json({ token: sign(u), user: publicUser(u) });
});

/* ---------- connexion Google (OAuth 2.0, fenêtre Google) ----------
   Le navigateur obtient un jeton d'accès Google ; on vérifie auprès de Google qu'il a bien été émis
   pour NOTRE client (aud), que l'e-mail est vérifié, puis on connecte / lie / crée le compte. */
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || '').trim();
app.get('/api/auth/google/config', (_req, res) => res.json({ clientId: GOOGLE_CLIENT_ID || null }));

async function googleProfile(accessToken) {
  const info = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`).then((r) => (r.ok ? r.json() : null));
  if (!info || info.aud !== GOOGLE_CLIENT_ID || Number(info.exp) * 1000 < Date.now()) return null;
  const p = await fetch('https://openidconnect.googleapis.com/v1/userinfo', { headers: { Authorization: `Bearer ${accessToken}` } }).then((r) => (r.ok ? r.json() : null));
  if (!p?.sub || p.sub !== info.sub || !p.email || p.email_verified !== true) return null;
  return p;
}
function uniqueUsername(base) {
  const users = db().users;
  let root = (base || 'membre').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}_.-]/gu, '').slice(0, 30);
  if (root.length < 3) root = `membre${root}`;
  let name = root;
  for (let i = 2; users.some((u) => u.username.toLowerCase() === name.toLowerCase()); i++) name = `${root}${i}`;
  return name;
}

app.post('/api/auth/google', limits.auth, async (req, res, next) => {
  try {
    if (!GOOGLE_CLIENT_ID) return res.status(503).json({ error: 'La connexion Google n’est pas encore configurée.' });
    const token = typeof req.body?.accessToken === 'string' ? req.body.accessToken.slice(0, 4096) : '';
    if (!token) return res.status(400).json({ error: 'Jeton Google manquant' });
    const g = await googleProfile(token);
    if (!g) return res.status(401).json({ error: 'Connexion Google refusée. Réessayez.' });

    const users = db().users;
    const email = g.email.toLowerCase();
    let u = users.find((x) => x.googleId === g.sub) || users.find((x) => x.email.toLowerCase() === email);
    let created = false;
    if (u) {
      if (u.blocked) return res.status(403).json({ error: 'Ce compte a été suspendu. Contactez El Medina.' });
      if (!u.googleId) u.googleId = g.sub; // liaison : même e-mail, vérifié par Google
      if (!u.avatar && g.picture) u.avatar = String(g.picture).slice(0, 500);
    } else {
      const crypto = await import('node:crypto');
      u = {
        id: nextId('users'), username: uniqueUsername(email.split('@')[0]), name: str(g.name || g.given_name || email.split('@')[0], 80),
        email, phone: '', city: '', type: 'Particulier', googleId: g.sub, avatar: g.picture ? String(g.picture).slice(0, 500) : null,
        // Mot de passe aléatoire inutilisable : l'utilisateur pourra en définir un dans « Sécurité ».
        passwordHash: bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 12), noPassword: true,
        favorites: [], createdAt: new Date().toISOString(),
      };
      users.push(u);
      created = true;
    }
    save();
    if (created) {
      notify(u.id, { type: 'welcome', title: 'Bienvenue sur El Medina !', body: 'Votre compte Google est connecté. Publiez votre première annonce gratuitement.', link: '/publier' });
      notifyAdmins({ type: 'user', key: 'new-users', title: `Nouvel inscrit : ${u.name}`, titleMany: (n) => `${n} nouveaux inscrits`, body: `${u.email} (Google)`, link: '/admin' });
    }
    res.status(created ? 201 : 200).json({ token: sign(u), user: publicUser(u), created });
  } catch (e) { next(e); }
});

// Empreinte factice : même durée de réponse que le compte existe ou non.
const DUMMY_HASH = bcrypt.hashSync('compte-inexistant', 10);
app.post('/api/auth/login', limits.auth, (req, res) => {
  const login = str(req.body?.login, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password.slice(0, 128) : '';
  const u = login && db().users.find((x) => x.username.toLowerCase() === login || x.email.toLowerCase() === login);
  const locked = lockedFor(u);
  if (locked) return res.status(429).json({ error: lockMessage(locked) });
  const ok = bcrypt.compareSync(password, u ? u.passwordHash : DUMMY_HASH);
  if (!u || !ok) {
    const min = u ? recordFail(u) : 0;
    if (u) save();
    if (min) {
      audit(req, 'user_lock', { user: u, detail: `Compte bloqué ${min} min (site)` });
      notify(u.id, { type: 'security', title: 'Tentatives de connexion bloquées', body: `Plusieurs mots de passe incorrects ont été saisis sur votre compte : il est bloqué ${min} minutes. Si ce n’était pas vous, changez votre mot de passe.`, link: '/mon-compte?tab=securite' });
      return res.status(429).json({ error: lockMessage(min) });
    }
    return res.status(401).json({ error: 'Identifiants incorrects' });
  }
  if (u.blocked) return res.status(403).json({ error: 'Ce compte a été suspendu. Contactez El Medina.' });
  if (u.security?.fails || u.security?.locks) { clearFails(u); save(); }
  res.json({ token: sign(u), user: publicUser(u) });
});

app.get('/api/auth/me', auth(), (req, res) => res.json(publicUser(req.user)));
app.put('/api/auth/me', auth(), (req, res) => {
  const b = req.body || {};
  Object.assign(req.user, {
    name: b.name != null ? str(b.name, 80) || req.user.name : req.user.name,
    phone: b.phone != null ? str(b.phone, 30) : req.user.phone,
    city: b.city != null ? str(b.city, 80) : req.user.city,
  });
  save();
  res.json(publicUser(req.user));
});

/* ---------- espace membre ---------- */
app.get('/api/me/dashboard', auth(), (req, res) => {
  const u = req.user;
  const d = db();
  const annonces = d.annonces.filter((a) => a.ownerId === u.id).map((a) => ({ ...withMeta(a), status: a.status || 'online', favCount: d.users.filter((x) => x.favorites?.includes(a.id)).length }));
  const favoris = d.annonces.filter((a) => u.favorites.includes(a.id) && isOnline(a)).map(withMeta);
  const conversations = myConversations(u.id);
  const services = d.services.filter((x) => x.ownerId === u.id).map((x) => ({ ...x, status: x.status || 'online', typeName: SERVICE_TYPES.find((t) => t.slug === x.type)?.name }));
  const count = (list, st) => list.filter((x) => x.status === st).length;
  const stats = {
    annonces: { total: annonces.length, online: count(annonces, 'online'), pending: count(annonces, 'pending'), rejected: count(annonces, 'rejected') },
    services: { total: services.length, online: count(services, 'online'), pending: count(services, 'pending') },
    views: annonces.reduce((n, a) => n + (a.views || 0), 0) + services.reduce((n, x) => n + (x.views || 0), 0),
    favorisRecus: annonces.reduce((n, a) => n + a.favCount, 0),
    conversations: conversations.length,
    unread: unreadMessages(u.id),
    notifications: d.notifications.filter((n) => n.userId === u.id && !n.read).length,
  };
  res.json({ user: publicUser(u), annonces, favoris, conversations: conversations.slice(0, 5), notifications: d.notifications.filter((n) => n.userId === u.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(({ key, userId, ...n }) => n), services, stats });
});
app.delete('/api/services/:id', auth(), (req, res) => {
  const list = db().services;
  const i = list.findIndex((x) => x.id === Number(req.params.id));
  if (i < 0) return res.status(404).json({ error: 'Service introuvable' });
  if (list[i].ownerId !== req.user.id) return res.status(403).json({ error: 'Non autorisé' });
  list.splice(i, 1);
  save();
  res.json({ ok: true });
});
// Modifier un de ses services (la photo n'est remplacée que si une nouvelle est envoyée).
app.put('/api/services/:id', auth(), limits.uploads, upload.single('image'), (req, res) => {
  const s = db().services.find((x) => x.id === Number(req.params.id));
  if (!s) return res.status(404).json({ error: 'Service introuvable' });
  if (s.ownerId !== req.user.id) return res.status(403).json({ error: 'Non autorisé' });
  const title = str(req.body?.title, 120), type = str(req.body?.type, 60), wilaya = str(req.body?.wilaya, 80);
  if (!title || !SERVICE_TYPES.some((t) => t.slug === type) || !wilaya) return res.status(400).json({ error: 'Titre, type et wilaya sont obligatoires' });
  Object.assign(s, { title, type, wilaya, city: str(req.body?.city, 80) || wilaya });
  if (req.file) s.image = '/uploads/' + req.file.filename;
  if (req.body?.removeImage === '1' && !req.file) s.image = null;
  save();
  res.json({ ...s, typeName: SERVICE_TYPES.find((t) => t.slug === s.type)?.name });
});

// Suppression groupée de ses annonces / services : { ids: [1, 2, 3] }.
const readIds = (v) => (Array.isArray(v) ? [...new Set(v.map(Number).filter(Number.isInteger))].slice(0, 500) : []);
app.post('/api/me/annonces/delete', auth(), (req, res) => {
  const ids = new Set(readIds(req.body?.ids));
  if (!ids.size) return res.status(400).json({ error: 'Aucune annonce sélectionnée' });
  const d = db();
  const gone = new Set(d.annonces.filter((a) => ids.has(a.id) && a.ownerId === req.user.id).map((a) => a.id));
  d.annonces = d.annonces.filter((a) => !gone.has(a.id));
  d.reviews = (d.reviews || []).filter((r) => !gone.has(r.annonceId));
  save();
  res.json({ ok: true, deleted: gone.size });
});
app.post('/api/me/services/delete', auth(), (req, res) => {
  const ids = new Set(readIds(req.body?.ids));
  if (!ids.size) return res.status(400).json({ error: 'Aucun service sélectionné' });
  const d = db();
  const before = d.services.length;
  d.services = d.services.filter((s) => !(ids.has(s.id) && s.ownerId === req.user.id));
  save();
  res.json({ ok: true, deleted: before - d.services.length });
});

// Suppression définitive de son compte et de toutes ses données.
app.delete('/api/auth/me', limits.auth, auth(), (req, res) => {
  const u = req.user;
  if (req.body?.confirm !== true) return res.status(400).json({ error: 'Confirmation manquante' });
  if (!u.noPassword) {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!bcrypt.compareSync(password, u.passwordHash || '')) return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
  }
  const d = db();
  if (u.role === 'admin' && !d.users.some((x) => x.id !== u.id && x.role === 'admin' && !x.blocked)) {
    return res.status(400).json({ error: 'Vous êtes le seul administrateur : nommez un autre administrateur avant de supprimer votre compte.' });
  }
  const id = u.id;
  const mine = new Set(d.annonces.filter((a) => a.ownerId === id).map((a) => a.id));
  d.users = d.users.filter((x) => x.id !== id);
  d.users.forEach((x) => { if (x.favorites?.some((f) => mine.has(f))) x.favorites = x.favorites.filter((f) => !mine.has(f)); });
  d.annonces = d.annonces.filter((a) => a.ownerId !== id);
  d.services = d.services.filter((s) => s.ownerId !== id);
  d.notifications = d.notifications.filter((n) => n.userId !== id);
  d.alerts = (d.alerts || []).filter((a) => a.userId !== id);
  d.reviews = (d.reviews || []).filter((r) => r.userId !== id && r.sellerId !== id && !mine.has(r.annonceId));
  d.conversations = d.conversations.filter((c) => !c.userIds.includes(id));
  save();
  res.json({ ok: true });
});
app.put('/api/auth/password', limits.auth, auth(), (req, res) => {
  const current = typeof req.body?.current === 'string' ? req.body.current : '';
  const next = typeof req.body?.next === 'string' ? req.body.next : '';
  if (!req.user.noPassword && !bcrypt.compareSync(current, req.user.passwordHash)) return res.status(400).json({ error: 'Mot de passe actuel incorrect' });
  if (next.length < MIN_PASSWORD || next.length > 128) return res.status(400).json({ error: `Le nouveau mot de passe doit contenir au moins ${MIN_PASSWORD} caractères` });
  const weak = weakPassword(next, req.user);
  if (weak) return res.status(400).json({ error: weak });
  req.user.passwordHash = bcrypt.hashSync(next, 12);
  delete req.user.noPassword;
  // Toutes les autres sessions (autres appareils, jeton volé) sont fermées ; celle-ci reçoit un nouveau jeton.
  req.user.tv = (req.user.tv || 0) + 1;
  clearFails(req.user);
  save();
  res.json({ ok: true, token: sign(req.user) });
});
app.get('/api/me/favorites', auth(), (req, res) => res.json(req.user.favorites));
// Vider tous ses favoris.
app.delete('/api/me/favorites', auth(), (req, res) => {
  req.user.favorites = [];
  save();
  res.json([]);
});
app.post('/api/me/favorites/:id', auth(), (req, res) => {
  const id = Number(req.params.id);
  const f = req.user.favorites;
  const i = f.indexOf(id);
  if (i >= 0) f.splice(i, 1);
  else {
    f.push(id);
    const a = db().annonces.find((x) => x.id === id);
    if (a && a.ownerId !== req.user.id) notify(a.ownerId, { type: 'favorite', key: `fav-${a.id}`, title: 'Votre annonce a été ajoutée en favori', titleMany: (n) => `${n} personnes ont ajouté votre annonce en favori`, body: a.title, link: `/annonces/${a.id}` });
  }
  save();
  res.json(f);
});

/* ---------- messages / contact / newsletter / alertes ---------- */
app.post('/api/messages', limits.forms, botTrap, auth(false), (req, res) => {
  const name = str(req.body?.name, 80), email = str(req.body?.email, 120).toLowerCase(), body = str(req.body?.body, 2000);
  const kind = req.body?.serviceId ? 'service' : 'annonce';
  const ref = kind === 'service' ? db().services.find((x) => x.id === Number(req.body.serviceId)) : db().annonces.find((x) => x.id === Number(req.body?.annonceId));
  if (!ref || !body || !(req.user || (name && isEmail(email)))) return res.status(400).json({ error: 'Message incomplet' });
  if (!ref.ownerId || !db().users.some((u) => u.id === ref.ownerId)) return res.status(400).json({ error: 'Ce destinataire n’est plus joignable' });
  if (req.user?.id === ref.ownerId) return res.status(400).json({ error: 'Vous ne pouvez pas vous écrire à vous-même' });
  const c = startConversation({ kind, ref, user: req.user, guest: req.user ? null : { name, email }, body });
  res.status(201).json({ ok: true, conversationId: req.user ? c.id : undefined });
});

/* ---------- avis (note + commentaire) et signalements ---------- */
const publicReview = (r) => {
  const u = r.userId ? db().users.find((x) => x.id === r.userId) : null;
  return { id: r.id, rating: r.rating, comment: r.comment, author: u?.name || r.guestName || 'Invité', guest: !u, avatar: u?.avatar || null, createdAt: r.createdAt, mine: false, userId: r.userId || null };
};

app.get('/api/annonces/:id/reviews', auth(false), (req, res) => {
  const id = Number(req.params.id);
  const list = (db().reviews || []).filter((r) => r.annonceId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ ...annonceRating(id), items: list.map((r) => ({ ...publicReview(r), mine: !!req.user && r.userId === req.user.id })) });
});

app.post('/api/annonces/:id/reviews', limits.forms, botTrap, auth(false), (req, res) => {
  const a = db().annonces.find((x) => x.id === Number(req.params.id) && isOnline(x));
  if (!a) return res.status(404).json({ error: 'Annonce introuvable' });
  const rating = Number(req.body?.rating);
  const comment = str(req.body?.comment, 500);
  const guestName = str(req.body?.name, 60);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Choisissez une note de 1 à 5 étoiles.' });
  if (comment.length < 10) return res.status(400).json({ error: 'Votre avis doit contenir au moins 10 caractères.' });
  if (req.user && req.user.id === a.ownerId) return res.status(400).json({ error: 'Vous ne pouvez pas noter votre propre annonce.' });
  if (!req.user && guestName.length < 2) return res.status(400).json({ error: 'Indiquez votre nom pour publier en tant qu’invité.' });
  db().reviews ||= [];
  if (req.user && db().reviews.some((r) => r.annonceId === a.id && r.userId === req.user.id)) {
    return res.status(409).json({ error: 'Vous avez déjà donné votre avis sur cette annonce.' });
  }
  const r = { id: nextId('reviews'), annonceId: a.id, sellerId: a.ownerId, userId: req.user?.id || null, guestName: req.user ? '' : guestName, rating, comment, createdAt: new Date().toISOString() };
  db().reviews.push(r);
  save();
  notify(a.ownerId, { type: 'avis', key: `avis-${a.id}`, title: `Nouvel avis (${rating}/5) sur « ${a.title} »`, titleMany: (n) => `${n} nouveaux avis sur « ${a.title} »`, body: comment.slice(0, 120), link: `/annonces/${a.id}#avis` });
  res.status(201).json({ ...publicReview(r), mine: !!req.user });
});

app.delete('/api/reviews/:id', auth(), (req, res) => {
  const list = db().reviews || [];
  const i = list.findIndex((r) => r.id === Number(req.params.id));
  if (i < 0) return res.status(404).json({ error: 'Avis introuvable' });
  if (list[i].userId !== req.user.id && req.user.role !== 'admin') return res.status(403).json({ error: 'Non autorisé' });
  list.splice(i, 1);
  save();
  res.json({ ok: true });
});

const REPORT_REASONS = ['Arnaque ou fraude', 'Annonce en double', 'Mauvaise catégorie', 'Contenu interdit ou choquant', 'Produit déjà vendu', 'Autre'];
app.post('/api/annonces/:id/report', limits.forms, botTrap, auth(false), (req, res) => {
  const a = db().annonces.find((x) => x.id === Number(req.params.id));
  if (!a) return res.status(404).json({ error: 'Annonce introuvable' });
  const reason = REPORT_REASONS.includes(req.body?.reason) ? req.body.reason : '';
  const message = str(req.body?.message, 1000);
  const email = req.user?.email || str(req.body?.email, 120);
  if (!reason) return res.status(400).json({ error: 'Choisissez un motif.' });
  if (!isEmail(email)) return res.status(400).json({ error: 'Indiquez une adresse e-mail valide.' });
  db().contacts.push({
    id: nextId('contacts'), name: req.user?.name || 'Visiteur', email, subject: 'Signaler un abus', annonceId: a.id,
    message: `Annonce n° ${a.id} « ${a.title} » — motif : ${reason}.${message ? `

${message}` : ''}`, createdAt: new Date().toISOString(),
  });
  save();
  notifyAdmins({ type: 'moderation', key: 'reports', title: `Annonce signalée : ${a.title}`, titleMany: (n) => `${n} annonces signalées`, body: reason, link: '/admin' });
  res.status(201).json({ ok: true });
});

app.post('/api/contact', limits.forms, botTrap, (req, res) => {
  const name = str(req.body?.name, 80), email = str(req.body?.email, 120), subject = str(req.body?.subject, 60), message = str(req.body?.message, 5000);
  if (!name || !isEmail(email) || !message) return res.status(400).json({ error: 'Nom, e-mail valide et message sont obligatoires' });
  db().contacts.push({ id: nextId('contacts'), name, email, subject: subject || 'Question', message: String(message).slice(0, 5000), createdAt: new Date().toISOString() });
  save();
  notifyAdmins({ type: 'contact', key: 'contacts', title: `Nouveau message de contact : ${name}`, titleMany: (n) => `${n} nouveaux messages de contact`, body: subject || 'Question', link: '/admin' });
  res.status(201).json({ ok: true });
});

app.post('/api/newsletter', limits.forms, botTrap, (req, res) => {
  const email = str(req.body?.email, 120).toLowerCase();
  if (!isEmail(email)) return res.status(400).json({ error: 'E-mail invalide' });
  const list = db().newsletter;
  if (!list.some((n) => n.email === email)) list.push({ id: nextId('newsletter'), email, createdAt: new Date().toISOString() });
  save();
  res.status(201).json({ ok: true });
});

const ALERT_KEYS = ['q', 'category', 'sub', 'wilaya', 'deal', 'min', 'max', ...OPTIONS];
/** Une annonce correspond-elle aux critères d'une alerte ? */
function alertMatches(q, a) {
  const inList = (v, x) => String(v).split(',').includes(x);
  if (q.category && !inList(q.category, a.category)) return false;
  if (q.sub && !inList(q.sub, a.sub)) return false;
  if (q.wilaya && norm(q.wilaya) !== norm(a.wilaya) && norm(q.wilaya) !== norm(a.city)) return false;
  if (q.deal && (a.deal || 'vente') !== q.deal) return false;
  if (q.q && !norm(`${a.title} ${a.description} ${a.city}`).includes(norm(q.q))) return false;
  if (q.min && !(a.price != null && a.price >= Number(q.min))) return false;
  if (q.max && !(a.price != null && a.price <= Number(q.max))) return false;
  for (const k of OPTIONS) if (q[k] === '1' && !a.options?.[k]) return false;
  return true;
}
/** Nouvelle annonce en ligne : prévient chaque membre dont une alerte correspond (une fois par membre). */
function runAlerts(a) {
  const done = new Set();
  for (const al of db().alerts || []) {
    if (!al.userId || al.userId === a.ownerId || done.has(al.userId) || !alertMatches(al.query || {}, a)) continue;
    done.add(al.userId);
    notify(al.userId, { type: 'alert', title: 'Nouvelle annonce pour votre alerte', body: a.title, link: `/annonces/${a.id}` });
  }
}

app.post('/api/alerts', limits.forms, auth(), (req, res) => {
  const q = req.body?.query && typeof req.body.query === 'object' ? req.body.query : {};
  const query = Object.fromEntries(ALERT_KEYS.filter((k) => str(q[k], 100)).map((k) => [k, str(q[k], 100)]));
  const mine = (db().alerts || []).filter((x) => x.userId === req.user.id);
  if (mine.length >= 20) return res.status(400).json({ error: 'Vous avez déjà 20 alertes : supprimez-en une pour en créer une nouvelle.' });
  if (mine.some((x) => JSON.stringify(x.query) === JSON.stringify(query))) return res.status(409).json({ error: 'Vous avez déjà une alerte pour cette recherche.' });
  const label = str(req.body?.label, 120) || 'Toutes les annonces';
  db().alerts.push({ id: nextId('alerts'), userId: req.user.id, email: req.user.email || '', label, query, createdAt: new Date().toISOString() });
  save();
  res.status(201).json({ ok: true });
});
app.get('/api/me/alerts', auth(), (req, res) => {
  const list = (db().alerts || []).filter((x) => x.userId === req.user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const online = db().annonces.filter(isPublic);
  res.json(list.map(({ id, label, query, createdAt }) => ({ id, label, query, createdAt, count: online.filter((a) => alertMatches(query, a)).length })));
});
app.delete('/api/me/alerts/:id', auth(), (req, res) => {
  const list = db().alerts || [];
  const i = list.findIndex((x) => x.id === Number(req.params.id) && x.userId === req.user.id);
  if (i < 0) return res.status(404).json({ error: 'Alerte introuvable' });
  list.splice(i, 1);
  save();
  res.json({ ok: true });
});

registerInbox(app, { auth, str, limits });

app.use('/api/admin/login', limits.auth);
registerAdmin(app, { upload, publicUser, withMeta, norm, jwtSecret: JWT_SECRET, onOnline: runAlerts });

app.use('/api', (_req, res) => res.status(404).json({ error: 'Route inconnue' }));
app.use(errorHandler);

const mode = await init();
if (mode === 'mongodb' && !SERVERLESS) {
  const moved = await migrateDiskUploads();
  if (moved) console.log(`${moved} image(s) du disque copiée(s) dans MongoDB (GridFS).`);
  // Nettoyage quotidien des images orphelines.
  const referenced = () => [...db().annonces.flatMap((a) => a.images || []), ...db().services.map((s) => s.image), ...db().agences.map((a) => a.image)].filter((u) => String(u).startsWith('/uploads/'));
  setInterval(() => pruneUploads(referenced()).catch((e) => console.error('Nettoyage images :', e.message)), 24 * 3600 * 1000).unref();
}
if (!SERVERLESS) {
  const server = app.listen(PORT, () => console.log(`API El Medina → http://localhost:${PORT} (stockage : ${mode})`));
  // Connexions lentes ou gardées ouvertes exprès (attaque « slowloris ») : coupées rapidement.
  server.headersTimeout = 15000;
  server.requestTimeout = 30000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 100;
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { await close(); process.exit(0); });
}

// Vercel importe l'application Express telle quelle.
export default app;
