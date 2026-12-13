// Requêtes de l'espace admin : authentifiées par le cookie httpOnly « em_admin »
// (envoyé automatiquement par le navigateur, jamais lisible en JavaScript).
export async function adminApi(path, { method = 'GET', body } = {}) {
  const headers = {};
  let payload = body;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }
  const res = await fetch(path, { method, headers, body: payload, credentials: 'same-origin', cache: 'no-store' });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && data.code === 'NO_SESSION') {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    window.location.href = `/admin/connexion?expired=${data.idle ? 'idle' : 1}&next=${next}`;
    throw new Error(data.error);
  }
  if (!res.ok) throw new Error(data.error || 'Une erreur est survenue');
  return data;
}
