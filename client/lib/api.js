import { translateMsg } from './i18n';

// Appels à l'API Node.js.
// Côté serveur (Server Components) on appelle directement l'API ;
// côté navigateur on passe par la réécriture /api de Next.js.
const SERVER_API = process.env.API_URL || 'http://localhost:4000';

export async function apiGet(path, { fallback } = {}) {
  const base = typeof window === 'undefined' ? SERVER_API : '';
  try {
    const res = await fetch(base + path, { cache: 'no-store' });
    if (!res.ok) throw new Error(`${res.status}`);
    return await res.json();
  } catch (e) {
    if (fallback !== undefined) return fallback;
    throw e;
  }
}

export function getToken() {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('em_token');
}

// Requête navigateur (JSON ou FormData), avec le jeton si connecté.
export async function apiSend(path, { method = 'POST', body, auth = true } = {}) {
  const headers = {};
  const token = auth ? getToken() : null;
  if (token) headers.Authorization = `Bearer ${token}`;
  let payload = body;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(path, { method, headers, body: payload });
  const data = await res.json().catch(() => ({}));
  // Messages d'erreur de l'API : traduits dans la langue de la page.
  const lang = document.documentElement.lang || 'fr';
  if (!res.ok) throw new Error(translateMsg(lang, data.error || 'Une erreur est survenue'));
  return data;
}
