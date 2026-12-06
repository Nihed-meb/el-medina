// Protections HTTP de l'API.
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';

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
};

export function applySecurity(app) {
  app.disable('x-powered-by');
  app.use(helmet({
    crossOriginResourcePolicy: { policy: 'same-site' },
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], imgSrc: ["'self'"], frameAncestors: ["'none'"] } },
  }));
  // Le site passe par le proxy Next (même origine) : seules les origines listées sont autorisées en direct.
  const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:3000').split(',').map((s) => s.trim());
  app.use(cors({ origin: (o, cb) => cb(null, !o || origins.includes(o)), credentials: true }));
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
