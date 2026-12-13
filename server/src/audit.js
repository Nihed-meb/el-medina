// Journal de sécurité : connexions admin, échecs, blocages, mots de passe, double authentification
// et actions sensibles de l'administration. Conservé en base (300 entrées les plus récentes).
import crypto from 'node:crypto';
import { db, save, nextId } from './db.js';

const MAX = 300;

/** Navigateur et système en clair, sans tout l'en-tête (« Chrome · Windows »). */
function device(ua = '') {
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Chrome\//.test(ua) ? 'Chrome' : /Firefox\//.test(ua) ? 'Firefox' : /Safari\//.test(ua) ? 'Safari' : ua ? 'Autre navigateur' : 'Inconnu';
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iPhone / iPad' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  return os ? `${b} · ${os}` : b;
}

export function audit(req, type, { user, detail = '' } = {}) {
  const d = db();
  d.securityLog ||= [];
  d.securityLog.push({
    id: nextId('securityLog'),
    at: new Date().toISOString(),
    type,
    userId: user?.id ?? null,
    username: user?.username || '',
    ip: String(req?.ip || '').replace(/^::ffff:/, ''),
    device: device(String(req?.headers?.['user-agent'] || '')),
    detail: String(detail).slice(0, 200),
  });
  if (d.securityLog.length > MAX) d.securityLog.splice(0, d.securityLog.length - MAX);
  save();
}

/* ---------- double authentification (TOTP, RFC 6238 : codes à 6 chiffres toutes les 30 s) ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(buf) {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}
function unbase32(s) {
  const bytes = [];
  let bits = 0, value = 0;
  for (const c of String(s).toUpperCase().replace(/[^A-Z2-7]/g, '')) {
    value = (value << 5) | B32.indexOf(c); bits += 5;
    if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return Buffer.from(bytes);
}
function hotp(secret, counter) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', unbase32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1000000).padStart(6, '0');
}
export const newTotpSecret = () => base32(crypto.randomBytes(20));
/** Vérifie un code (tolérance ±30 s) ; renvoie le pas de temps utilisé, ou -1. */
export function checkTotp(secret, code, lastStep = -1) {
  const c = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(c)) return -1;
  const now = Math.floor(Date.now() / 30000);
  for (const step of [now - 1, now, now + 1]) {
    // Un code déjà utilisé ne peut pas resservir (rejeu).
    if (step > lastStep && crypto.timingSafeEqual(Buffer.from(hotp(secret, step)), Buffer.from(c))) return step;
  }
  return -1;
}

/* Le secret est chiffré en base (AES-256-GCM, clé dérivée de JWT_SECRET) : une fuite de la base seule ne suffit pas. */
const key = () => crypto.createHash('sha256').update(`${process.env.JWT_SECRET || 'dev-secret-change-me'}|totp`).digest();
export function seal(text) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function unseal(blob) {
  try {
    const [iv, tag, enc] = String(blob).split('.').map((s) => Buffer.from(s, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
  } catch { return null; }
}

/* Codes de secours (téléphone perdu) : 8 codes à usage unique, stockés hachés. */
const hash = (c) => crypto.createHash('sha256').update(String(c).toUpperCase().replace(/[^A-Z0-9]/g, '')).digest('hex');
export function newBackupCodes() {
  const codes = Array.from({ length: 8 }, () => {
    const s = base32(crypto.randomBytes(5)).slice(0, 8);
    return `${s.slice(0, 4)}-${s.slice(4)}`;
  });
  return { codes, hashes: codes.map(hash) };
}
/** Consomme un code de secours s'il est valide. */
export function useBackupCode(u, code) {
  const h = hash(code);
  const list = u.totp?.backup || [];
  const i = list.indexOf(h);
  if (i < 0) return false;
  list.splice(i, 1);
  return true;
}
