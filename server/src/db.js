// Couche de données.
// - Si MONGODB_URI est défini (server/.env) : stockage MongoDB (Atlas).
// - Sinon : fichier JSON local data/db.json (pratique en développement hors ligne).
// Les routes travaillent sur un cache mémoire (db()) ; save() persiste les changements.
// Avec MongoDB, save() synchronise en arrière-plan (upsert par id + suppression des documents retirés).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSeed, migrate } from './seed-data.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// Collections « liste » (un document Mongo par élément) ; settings = document unique.
const LISTS = ['users', 'annonces', 'services', 'agences', 'faq', 'messages', 'contacts', 'newsletter', 'alerts', 'conversations', 'notifications', 'reviews', 'securityLog'];
const SETTINGS_ID = 'app';

let cache = null;
let mongo = null; // { client, db }
let pending = null;
let syncing = Promise.resolve();

export const storage = () => (mongo ? 'mongodb' : 'json');
export const mongoDb = () => mongo?.db || null;

// Empreinte de chaque document déjà écrit : seules les modifications réelles partent vers MongoDB.
const synced = new Map(); // collection -> Map(id -> JSON)
const remember = (data) => {
  for (const name of LISTS) synced.set(name, new Map((data[name] || []).map((d) => [d.id, JSON.stringify(d)])));
  synced.set('settings', JSON.stringify(data.settings || {}));
};

/* ---------------- JSON ---------------- */
function loadJson() {
  if (!fs.existsSync(DB_FILE)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(buildSeed(), null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}
const writeJson = () => fs.writeFileSync(DB_FILE, JSON.stringify(cache, null, 2));

/* ---------------- MongoDB ---------------- */
const strip = ({ _id, ...doc }) => doc;

async function readMongo() {
  const data = {};
  const [lists, s] = await Promise.all([
    Promise.all(LISTS.map((name) => mongo.db.collection(name).find({}).sort({ id: 1 }).toArray())),
    mongo.db.collection('settings').findOne({ _id: SETTINGS_ID }),
  ]);
  LISTS.forEach((name, i) => { data[name] = lists[i].map(strip); });
  data.settings = s ? strip(s) : {};
  return data;
}

/**
 * Mode serverless (Vercel) : plusieurs instances peuvent tourner en parallèle et s'arrêter à tout moment.
 * On recharge donc l'état depuis MongoDB au début de chaque requête (après avoir terminé nos écritures).
 */
let lastRead = 0;
let reading = null;
/**
 * maxAgeMs > 0 (lectures publiques) : l'état lu il y a moins de maxAgeMs est réutilisé, et les requêtes
 * simultanées partagent une seule lecture. Sous une rafale de requêtes, MongoDB n'est donc lu qu'une fois
 * toutes les quelques secondes par instance au lieu d'une fois par requête (protection anti-DDoS).
 */
export async function refresh({ maxAgeMs = 0 } = {}) {
  if (!mongo) return;
  if (maxAgeMs > 0 && cache && Date.now() - lastRead < maxAgeMs) return;
  if (reading) {
    await reading;
    if (maxAgeMs > 0) return;
  }
  const started = Date.now();
  reading = (async () => {
    await flush();
    const data = await readMongo();
    cache = data;
    remember(cache);
    lastRead = started;
  })();
  try { await reading; } finally { reading = null; }
}

async function writeAllMongo(data) {
  for (const name of LISTS) {
    const col = mongo.db.collection(name);
    await col.deleteMany({});
    if (data[name]?.length) await col.insertMany(data[name].map((d) => ({ ...d })));
  }
  await mongo.db.collection('settings').replaceOne({ _id: SETTINGS_ID }, data.settings || {}, { upsert: true });
}

async function syncMongo() {
  for (const name of LISTS) {
    const col = mongo.db.collection(name);
    const before = synced.get(name) || new Map();
    const after = new Map();
    const ops = [];
    for (const d of cache[name] || []) {
      const json = JSON.stringify(d);
      after.set(d.id, json);
      if (before.get(d.id) !== json) ops.push({ replaceOne: { filter: { id: d.id }, replacement: JSON.parse(json), upsert: true } });
    }
    const gone = [...before.keys()].filter((id) => !after.has(id));
    if (gone.length) ops.push({ deleteMany: { filter: { id: { $in: gone } } } });
    if (ops.length) await col.bulkWrite(ops, { ordered: true });
    synced.set(name, after);
  }
  const s = JSON.stringify(cache.settings || {});
  if (synced.get('settings') !== s) {
    await mongo.db.collection('settings').replaceOne({ _id: SETTINGS_ID }, JSON.parse(s), { upsert: true });
    synced.set('settings', s);
  }
}

/**
 * Connexion avec reprise : une adresse mongodb+srv:// exige des requêtes DNS SRV/TXT que certains
 * réseaux (box, DNS du FAI) refusent par moments (EREFUSED). On réessaie, puis on bascule sur des DNS publics.
 */
async function connectMongo(uri) {
  const { MongoClient } = await import('mongodb');
  const dns = await import('node:dns');
  for (let attempt = 1; ; attempt++) {
    const client = new MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
    try {
      await client.connect();
      return client;
    } catch (e) {
      await client.close().catch(() => {});
      const dnsError = /EREFUSED|ETIMEOUT|ECONNREFUSED|ENOTFOUND|querySrv|queryTxt/.test(`${e.code} ${e.message}`);
      if (attempt >= 4) throw e;
      if (dnsError && attempt === 1) {
        dns.setServers(['1.1.1.1', '8.8.8.8', ...dns.getServers()]);
        console.warn('MongoDB : résolution DNS refusée, nouvel essai avec des DNS publics…');
      } else console.warn(`MongoDB : connexion échouée (${e.code || e.message}), nouvel essai ${attempt + 1}/4…`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
}

/**
 * À appeler une fois au démarrage (avant app.listen).
 * Première connexion à une base vide : importe data/db.json s'il existe, sinon les données de démo.
 */
export async function init() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    cache = loadJson();
    if (migrate(cache)) writeJson();
    return storage();
  }
  const client = await connectMongo(uri);
  mongo = { client, db: client.db(process.env.MONGODB_DB || 'elmedina') };

  const empty = (await mongo.db.collection('users').estimatedDocumentCount()) === 0;
  if (empty) {
    const initial = fs.existsSync(DB_FILE) ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : buildSeed();
    migrate(initial);
    await writeAllMongo(initial);
    console.log(`MongoDB : base vide, données initiales importées (${fs.existsSync(DB_FILE) ? 'data/db.json' : 'démo'}).`);
  }
  for (const name of LISTS) await mongo.db.collection(name).createIndex({ id: 1 }, { unique: true });
  await mongo.db.collection('users').createIndex({ email: 1 });

  cache = await readMongo();
  remember(cache);
  if (migrate(cache)) await syncMongo();
  return storage();
}

export function load() {
  if (!cache) throw new Error('Base non initialisée : appelez init() au démarrage.');
  return cache;
}

export function save() {
  if (!mongo) return writeJson();
  // Regroupe les écritures rapprochées et les exécute dans l'ordre.
  if (pending) return;
  pending = setTimeout(() => {
    pending = null;
    syncing = syncing.then(syncMongo).catch((e) => console.error('Synchronisation MongoDB échouée :', e.message));
  }, 50);
}

/** Attend la fin des écritures en cours (arrêt propre, scripts). */
export async function flush() {
  if (pending) { clearTimeout(pending); pending = null; if (mongo) syncing = syncing.then(syncMongo); }
  await syncing;
}

export async function reset() {
  const data = buildSeed();
  if (mongo) { await writeAllMongo(data); cache = await readMongo(); remember(cache); }
  else { fs.mkdirSync(DATA_DIR, { recursive: true }); cache = data; writeJson(); }
  return cache;
}

export async function close() {
  await flush();
  if (mongo) await mongo.client.close();
}

export const db = () => load();

export function nextId(collection) {
  const list = db()[collection];
  return list.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0) + 1;
}
