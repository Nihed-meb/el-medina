// Protections HTTP de l'API.
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { shield } from './shield.js';

const PROD = process.env.NODE_ENV === 'production';

/** Refuse de démarrer en production avec une configuration dangereuse. */
export function checkConfig() {
  const secret = process.env.JWT_SECRET || '';
  if (PROD && (secret.length < 32 || secret === 'dev-secret-change-me')) {
    throw new Error('JWT_SECRET manquant ou trop court (32 caractères minimum) : définissez-le dans server/.env');
  }
  if (!secret) console.warn('⚠️  JWT_SECRET absent : clé de développement utilisée. À définir dans server/.env.');
}

const BAD_KEY = /^\$|\.|^(__proto__|constructor|prototype)$/;
/** Supprime les clés dangereuses ($opérateurs MongoDB, pollution de prototype) dans body / query / params. */
function clean(v, depth = 0) {
  if (depth > 6) return undefined;
  if (Array.isArray(v)) return v.slice(0, 100).map((x) => clean(x, depth + 1));
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, x] of Object.entries(v)) if (!BAD_KEY.test(k)) out[k] = clean(x, depth + 1);
    return out;
  }
  return v;
}
export const sanitize = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') req.body = clean(req.body);
  for (const key of ['query', 'params']) {
    const src = req[key];
    if (src && typeof src === 'object') for (const k of Object.keys(src)) {
      if (BAD_KEY.test(k)) delete src[k];
      else if (src[k] && typeof src[k] === 'object') src[k] = String(Object.values(src[k])[0] ?? ''); // ?a[b]=x → chaîne
    }
  }
  next();
};

const LOOPBACK = /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/;
const limiter = (windowMin, max, message, skipLocal = false) => rateLimit({
  windowMs: windowMin * 60 * 1000,
  limit: max,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: message },
  // Les rendus serveur de Next (sans X-Forwarded-For) ne doivent pas consommer le quota global.
  ...(skipLocal && { skip: (req) => LOOPBACK.test(req.ip || '') }),
});

export const limits = {
  global: limiter(1, 300, 'Trop de requêtes, réessayez dans une minute.', true),
  auth: limiter(15, 20, 'Trop de tentatives de connexion. Réessayez dans 15 minutes.'),
  register: limiter(60, 10, 'Trop de créations de compte depuis cette adresse. Réessayez plus tard.'),
  forms: limiter(10, 15, 'Trop d’envois en peu de temps. Réessayez dans quelques minutes.'),
  chat: limiter(10, 60, 'Vous envoyez trop de messages. Patientez quelques minutes.'),
  uploads: limiter(10, 30, 'Trop d’envois d’images. Réessayez dans quelques minutes.'),
  // Affichage des numéros : empêche les robots d'aspirer tous les téléphones du site.
  phone: limiter(10, 40, 'Trop de numéros affichés en peu de temps. Réessayez dans quelques minutes.'),
};

/* ---------- robots : champ piège + envoi trop rapide ----------
   Les formulaires publics envoient « website » (champ caché, toujours vide pour un humain) et « _ts »
   (heure d'affichage du formulaire). Un robot qui remplit tout ou envoie en moins de 2 s reçoit une
   réponse « réussie » factice : il ne sait pas qu'il a été repéré et rien n'est enregistré. */
const MIN_FILL_MS = 2000;
export function botTrap(req, res, next) {
  const b = req.body && typeof req.body === 'object' ? req.body : {};
  const honey = typeof b.website === 'string' && b.website.trim() !== '';
  const ts = Number(b._ts);
  const tooFast = Number.isFinite(ts) && ts > 0 && Date.now() - ts < MIN_FILL_MS;
  delete b.website; delete b._ts;
  if (honey || tooFast) {
    console.warn(`Robot bloqué (${honey ? 'champ piège' : 'envoi trop rapide'}) : ${req.method} ${req.path} depuis ${req.ip}`);
    return res.status(201).json({ ok: true });
  }
  next();
}

/* ---------- verrouillage des comptes après des échecs de connexion ----------
   Stocké sur le compte lui-même (base de données) : valable sur toutes les instances du serveur,
   quelle que soit l'adresse IP de l'attaquant. 5 échecs → 15 min, puis 1 h si ça recommence. */
const MAX_FAILS = 5;
export function lockedFor(u) {
  const until = u?.security?.lockUntil ? new Date(u.security.lockUntil).getTime() : 0;
  return until > Date.now() ? Math.ceil((until - Date.now()) / 60000) : 0;
}
/** Enregistre un échec ; renvoie le nombre de minutes de blocage si le compte vient d'être verrouillé. */
export function recordFail(u) {
  const sec = (u.security ||= {});
  sec.fails = (sec.fails || 0) + 1;
  sec.lastFailAt = new Date().toISOString();
  if (sec.fails < MAX_FAILS) return 0;
  sec.locks = (sec.locks || 0) + 1;
  const minutes = sec.locks > 1 ? 60 : 15;
  sec.lockUntil = new Date(Date.now() + minutes * 60000).toISOString();
  sec.fails = 0;
  return minutes;
}
export function clearFails(u) {
  if (u.security) { u.security.fails = 0; u.security.locks = 0; delete u.security.lockUntil; }
}
export const lockMessage = (min) => `Trop de tentatives : ce compte est bloqué pendant ${min} minute${min > 1 ? 's' : ''} par sécurité.`;

/* ---------- mots de passe trop faibles ---------- */
const COMMON = new Set(['12345678', '123456789', '1234567890', 'password', 'password1', 'motdepasse', 'azertyuiop', 'qwertyuiop', 'azerty123', 'qwerty123', '11111111', '00000000', '12341234', '87654321', 'iloveyou', 'admin123', 'administrateur', 'algerie', 'algerie1', 'dz123456', 'bonjour1', 'soleil123', 'elmedina', 'elmedina1', 'abcdefgh', 'abc12345', 'aaaaaaaa', 'passw0rd', 'welcome1', '123123123']);
// Mots de base les plus utilisés (avec seulement des chiffres ou symboles autour, ils sont refusés).
const WEAK_WORDS = ['password', 'passw0rd', 'motdepasse', 'azerty', 'azertyuiop', 'qwerty', 'qwertyuiop', 'admin', 'administrateur', 'administrator', 'elmedina', 'medina', 'algerie', 'algeria', 'dzair', 'alger', 'oran', 'bonjour', 'soleil', 'iloveyou', 'welcome', 'abc', 'abcd', 'abcdef', 'test', 'user', 'login', 'secret', 'mohamed', 'amine', 'sonia', 'football', 'loveyou', 'princesse', 'chocolat', 'doudou', 'nicolas', 'marseille', 'liverpool', 'barcelona', 'realmadrid'];
/** Message d'erreur si le mot de passe est trop facile à deviner, sinon null. */
export function weakPassword(pw, { username = '', email = '' } = {}) {
  const p = String(pw || '').toLowerCase();
  // Le cœur du mot de passe, sans les chiffres et symboles ajoutés autour (« Azerty123! » → « azerty »).
  const core = p.replace(/^[^a-z]+|[^a-z]+$/g, '');
  const weakCore = core.length < 4 || COMMON.has(core) || WEAK_WORDS.some((w) => core === w || (core.startsWith(w) && core.length - w.length <= 2));
  if (COMMON.has(p) || new Set(p).size <= 2 || /^(0123456789|123456789|987654321)/.test(p) || /^\d+$/.test(p) || weakCore) return 'Ce mot de passe est trop courant : choisissez-en un plus difficile à deviner.';
  const names = [username, String(email).split('@')[0]].map((x) => String(x || '').toLowerCase()).filter((x) => x.length >= 4);
  if (names.some((n) => p.includes(n))) return 'Votre mot de passe ne doit pas contenir votre nom d’utilisateur ou votre e-mail.';
  return null;
}

export function applySecurity(app) {
  app.disable('x-powered-by');
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], imgSrc: ["'self'"], frameAncestors: ["'none'"] } },
  }));
  // Le site passe par le proxy Next (même origine) : seules les origines listées sont autorisées en direct.
  const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:3000').split(',').map((s) => s.trim());
  app.use(cors({ origin: (o, cb) => cb(null, !o || origins.includes(o)), credentials: true }));
  // Bouclier anti-DDoS en premier : une requête refusée ne déclenche aucune lecture de la base.
  app.use('/api', shield);
  app.use('/api', limits.global);
}

/** Gestionnaire d'erreurs : pas de détails internes envoyés au client en production. */
export function errorHandler(err, _req, res, _next) {
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Requête trop volumineuse' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON invalide' });
  if (err?.name === 'MulterError') return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Image trop lourde (5 Mo max.)' : 'Envoi de fichiers invalide' });
  const status = err?.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status < 500 || !PROD ? err.message || 'Erreur' : 'Erreur serveur' });
}
