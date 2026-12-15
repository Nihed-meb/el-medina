// Bouclier anti-DDoS de l'API (couche applicative).
// La 1re ligne de défense est le réseau de Vercel (atténuation DDoS automatique) ; ce module ajoute :
//  1. un limiteur par adresse IP avec « mise au banc » des adresses qui insistent (exécuté AVANT
//     toute lecture de la base : une requête bloquée ne coûte presque rien) ;
//  2. le refus immédiat des outils d'attaque connus et des requêtes anormales (URL géantes…) ;
//  3. un frein global par instance quand le volume total explose (protège MongoDB) ;
//  4. un journal des adresses bloquées, limité pour ne pas devenir lui-même une source de charge.
import { mongoDb, storage, db, save } from './db.js';

const MIN = 60 * 1000;
const PER_MINUTE = 240;        // requêtes API par minute et par adresse (un visiteur normal en fait < 60)
const STRIKES_TO_BAN = 3;      // dépassements en 10 min avant la mise au banc
const BAN_MS = 15 * MIN;       // durée du bannissement
const GLOBAL_PER_SECOND = 400; // au-delà, l'instance refuse le surplus (503) au lieu de s'effondrer
const MAX_URL = 2048;

const LOOPBACK = /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/;
// Scanners et outils d'attaque automatisés : aucune raison légitime de les servir.
const BAD_AGENTS = /sqlmap|nikto|nmap|masscan|zgrab|acunetix|nessus|openvas|wpscan|dirbuster|gobuster|ffuf|nuclei|hydra|havij|jaeles|whatweb|metasploit|loic|hoic|slowloris|goldeneye|hulk\b/i;

const hits = new Map();    // ip -> { start, count }
const strikes = new Map(); // ip -> [horodatages des dépassements]
const banned = new Map();  // ip -> fin du bannissement
let second = { t: 0, n: 0 };
const stats = { since: Date.now(), blocked: 0, banned: 0, agents: 0, overload: 0 };

// Nettoyage régulier : la mémoire ne grossit pas pendant une attaque à adresses multiples.
function sweep(now) {
  if (hits.size > 20000) hits.clear();
  for (const [ip, until] of banned) if (until < now) banned.delete(ip);
  for (const [ip, list] of strikes) if (now - list[list.length - 1] > 10 * MIN) strikes.delete(ip);
}

/* ---------- journal (au plus 1 entrée par adresse et par 15 min, 30 par heure et par instance) ---------- */
const logged = new Map();
let budget = { hour: 0, n: 0 };
function logAbuse(req, ip, reason) {
  const now = Date.now();
  if ((logged.get(ip) || 0) > now - 15 * MIN) return;
  const h = Math.floor(now / (60 * MIN));
  if (budget.hour !== h) budget = { hour: h, n: 0 };
  if (budget.n >= 30) return;
  budget.n++;
  logged.set(ip, now);
  if (logged.size > 5000) logged.clear();
  console.warn(`Anti-DDoS : ${reason} (${ip})`);
  const entry = {
    id: now * 1000 + Math.floor(Math.random() * 1000),
    at: new Date(now).toISOString(),
    type: 'abuse_block',
    userId: null,
    username: '',
    ip: ip.replace(/^::ffff:/, ''),
    device: String(req.headers['user-agent'] || 'inconnu').slice(0, 60),
    detail: reason,
  };
  try {
    // Écriture directe : ne dépend pas du cache (non chargé pour une requête bloquée).
    if (storage() === 'mongodb') mongoDb()?.collection('securityLog').insertOne(entry).catch(() => {});
    else { const d = db(); (d.securityLog ||= []).push(entry); save(); }
  } catch { /* le journal ne doit jamais faire échouer le blocage */ }
}

function reject(res, status, error, retry) {
  if (retry) res.set('Retry-After', String(retry));
  res.set('Cache-Control', 'no-store');
  return res.status(status).json({ error });
}

export function shield(req, res, next) {
  const ip = req.ip || '';
  // Rendus serveur de Next (même machine) : jamais limités.
  if (LOOPBACK.test(ip)) return next();
  const now = Date.now();

  const until = banned.get(ip);
  if (until && until > now) {
    stats.blocked++;
    return reject(res, 429, 'Trop de requêtes depuis votre connexion. Réessayez dans quelques minutes.', Math.ceil((until - now) / 1000));
  }

  if (BAD_AGENTS.test(String(req.headers['user-agent'] || ''))) {
    stats.agents++;
    banned.set(ip, now + BAN_MS);
    logAbuse(req, ip, 'Outil d’attaque automatisé détecté et bloqué');
    return reject(res, 403, 'Accès refusé');
  }
  if (req.originalUrl.length > MAX_URL) return reject(res, 414, 'Adresse trop longue');

  let h = hits.get(ip);
  if (!h || now - h.start > MIN) { h = { start: now, count: 0 }; hits.set(ip, h); }
  h.count++;
  res.set('RateLimit-Policy', `${PER_MINUTE};w=60`);
  if (h.count > PER_MINUTE) {
    stats.blocked++;
    // Rafale violente (3× la limite en moins d'une minute) : bannissement immédiat.
    if (h.count === PER_MINUTE * 3) {
      banned.set(ip, now + BAN_MS);
      strikes.delete(ip);
      stats.banned++;
      logAbuse(req, ip, `Adresse bannie 15 min : plus de ${PER_MINUTE * 3} requêtes en moins d’une minute`);
    }
    // Premier dépassement de la minute : on compte une « faute ». À la 3e en 10 min : bannissement.
    if (h.count === PER_MINUTE + 1) {
      const list = (strikes.get(ip) || []).filter((t) => now - t < 10 * MIN);
      list.push(now);
      strikes.set(ip, list);
      if (list.length >= STRIKES_TO_BAN) {
        banned.set(ip, now + BAN_MS);
        strikes.delete(ip);
        stats.banned++;
        logAbuse(req, ip, `Adresse bannie 15 min : plus de ${PER_MINUTE} requêtes/min à ${STRIKES_TO_BAN} reprises`);
      }
      sweep(now);
    }
    return reject(res, 429, 'Trop de requêtes, réessayez dans une minute.', Math.ceil((h.start + MIN - now) / 1000));
  }
  // Frein global de l'instance (attaque répartie sur de très nombreuses adresses). Seules les requêtes
  // acceptées comptent : les refus d'un attaquant ne peuvent pas priver les vrais visiteurs d'accès.
  const sec = Math.floor(now / 1000);
  if (second.t !== sec) second = { t: sec, n: 0 };
  if (++second.n > GLOBAL_PER_SECOND) {
    stats.overload++;
    return reject(res, 503, 'Le site reçoit trop de trafic en ce moment. Réessayez dans quelques secondes.', 5);
  }
  next();
}

/** Nombre de vues : une seule par adresse et par annonce toutes les 30 min (pas d'écriture en rafale). */
const seen = new Map();
export function countView(ip, id) {
  const k = `${ip}|${id}`;
  const now = Date.now();
  if ((seen.get(k) || 0) > now - 30 * MIN) return false;
  if (seen.size > 20000) seen.clear();
  seen.set(k, now);
  return true;
}

/** Réponses publiques identiques pour tous : mises en cache par le réseau de Vercel quelques secondes. */
export const publicCache = (seconds = 15) => (req, res, next) => {
  if (req.method === 'GET' && !req.headers.authorization) res.set('Cache-Control', `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds * 4}`);
  next();
};

export const shieldStats = () => ({
  perMinute: PER_MINUTE, banMinutes: BAN_MS / MIN, strikes: STRIKES_TO_BAN, globalPerSecond: GLOBAL_PER_SECOND,
  instance: { ...stats, activeBans: [...banned.values()].filter((t) => t > Date.now()).length },
});
