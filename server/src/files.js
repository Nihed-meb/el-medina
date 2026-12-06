// Images envoyées (annonces, services, agences).
// - MongoDB configuré : stockées dans GridFS (bucket « uploads ») de la base Atlas.
// - Sinon : dossier local server/uploads/.
// Les URL restent /uploads/<nom> dans les deux cas : aucune route n'a besoin de changer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { GridFSBucket } from 'mongodb';
import { mongoDb } from './db.js';

// Sur Vercel (serverless), le code est en lecture seule : seul le dossier temporaire est inscriptible.
// Les images y passent par GridFS de toute façon ; ce dossier ne sert qu'en mode fichier local.
export const UPLOAD_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'uploads')
  : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads');
try { fs.mkdirSync(UPLOAD_DIR, { recursive: true }); } catch (e) { console.warn('Dossier uploads indisponible :', e.message); }

const TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const NAME_RE = /^[a-f0-9-]{36}\.(jpg|jpeg|png|webp)$/;
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

const bucket = () => {
  const d = mongoDb();
  return d ? new GridFSBucket(d, { bucketName: 'uploads' }) : null;
};

/** Vérifie la signature binaire : un fichier renommé en .jpg n'est pas accepté. */
function realType(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

async function storeOne(file, ownerId) {
  const type = realType(file.buffer);
  if (!type) { const e = new Error('Format d’image non valide (JPG, PNG ou WebP uniquement)'); e.status = 400; throw e; }
  const filename = crypto.randomUUID() + TYPES[type];
  const b = bucket();
  if (b) {
    await new Promise((resolve, reject) => {
      Readable.from(file.buffer)
        .pipe(b.openUploadStream(filename, { metadata: { contentType: type, ownerId: ownerId ?? null, originalName: String(file.originalname || '').slice(0, 120) } }))
        .on('finish', resolve).on('error', reject);
    });
  } else {
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), file.buffer);
  }
  file.filename = filename;
  delete file.buffer; // libère la mémoire
}

const persist = async (req, _res, next) => {
  try {
    const files = req.files ? (Array.isArray(req.files) ? req.files : Object.values(req.files).flat()) : req.file ? [req.file] : [];
    for (const f of files) await storeOne(f, req.user?.id);
    next();
  } catch (e) { next(e); }
};

const m = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8, fields: 30, fieldSize: 20 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, !!TYPES[file.mimetype]),
});

// Même API que multer : upload.array(...) / upload.single(...) — renvoie [multer, persistance].
export const upload = {
  array: (field, max) => [m.array(field, max), persist],
  single: (field) => [m.single(field), persist],
};

/** GET /uploads/:name — sert depuis GridFS (ou le disque en mode JSON). */
export function serveUploads(app) {
  app.get('/uploads/:name', async (req, res) => {
    const name = req.params.name;
    if (!NAME_RE.test(name)) return res.status(404).end();
    const type = MIME[name.split('.').pop()];
    res.set({ 'Content-Type': type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'" });
    const b = bucket();
    if (!b) {
      const p = path.join(UPLOAD_DIR, name);
      return fs.existsSync(p) ? res.sendFile(p) : res.status(404).end();
    }
    const found = await b.find({ filename: name }).limit(1).toArray();
    if (!found.length) return res.status(404).end();
    b.openDownloadStreamByName(name).on('error', () => res.destroy()).pipe(res);
  });
}

/** Copie dans GridFS les images encore présentes sur le disque (une seule fois par fichier). */
export async function migrateDiskUploads() {
  const b = bucket();
  if (!b) return 0;
  let n = 0;
  const names = fs.existsSync(UPLOAD_DIR) ? fs.readdirSync(UPLOAD_DIR) : [];
  for (const name of names) {
    if (!NAME_RE.test(name)) continue;
    if ((await b.find({ filename: name }).limit(1).toArray()).length) continue;
    await new Promise((resolve, reject) => {
      fs.createReadStream(path.join(UPLOAD_DIR, name))
        .pipe(b.openUploadStream(name, { metadata: { contentType: MIME[name.split('.').pop()], migrated: true } }))
        .on('finish', resolve).on('error', reject);
    });
    n++;
  }
  return n;
}

/** Supprime de GridFS les images qui ne sont plus référencées (annonce supprimée, image remplacée). */
export async function pruneUploads(referenced) {
  const b = bucket();
  if (!b) return 0;
  const keep = new Set([...referenced].map((u) => String(u).replace(/^\/uploads\//, '')));
  const day = Date.now() - 24 * 3600 * 1000; // garde les envois récents (annonce en cours de création)
  let n = 0;
  for await (const f of b.find({})) {
    if (!keep.has(f.filename) && f.uploadDate.getTime() < day) { await b.delete(f._id); n++; }
  }
  return n;
}
