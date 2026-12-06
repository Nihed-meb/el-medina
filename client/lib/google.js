// Connexion Google (Google Identity Services, flux OAuth 2.0 en fenêtre Google).
// L'identifiant client est fourni par l'API (GOOGLE_CLIENT_ID dans server/.env) : une seule configuration.
import { apiSend } from './api';

let configP = null;
let scriptP = null;

// Mise en cache seulement si l'API a répondu avec un identifiant (sinon on réessaie au prochain clic).
// reason : 'api' (serveur injoignable) ou 'off' (GOOGLE_CLIENT_ID absent côté serveur).
export const googleConfig = () => (configP ||= fetch('/api/auth/google/config')
  .then((r) => (r.ok ? r.json() : { clientId: null, reason: 'api' }))
  .catch(() => ({ clientId: null, reason: 'api' }))
  .then((c) => { if (!c?.clientId) configP = null; return c?.clientId ? c : { clientId: null, reason: c?.reason || 'off' }; }));

function loadScript() {
  return (scriptP ||= new Promise((resolve, reject) => {
    if (window.google?.accounts?.oauth2) return resolve();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { scriptP = null; reject(new Error('Impossible de joindre Google. Vérifiez votre connexion.')); };
    document.head.appendChild(s);
  }));
}

/** Ouvre la fenêtre Google puis connecte (ou crée) le compte El Medina. Résout { token, user, created }. */
export async function signInWithGoogle() {
  const { clientId, reason } = await googleConfig();
  if (!clientId) {
    throw new Error(reason === 'api'
      ? 'Le serveur El Medina est injoignable pour le moment : la connexion (Google ou e-mail) est indisponible. Réessayez plus tard.'
      : 'La connexion Google n’est pas encore activée sur ce site.');
  }
  await loadScript();
  const accessToken = await new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: 'openid email profile',
      callback: (r) => (r.error ? reject(new Error('Connexion Google annulée.')) : resolve(r.access_token)),
      error_callback: (e) => reject(new Error(e?.type === 'popup_closed' ? 'Fenêtre Google fermée.' : e?.type === 'popup_failed_to_open' ? 'Autorisez les fenêtres pop-up pour vous connecter avec Google.' : 'Connexion Google interrompue.')),
    });
    client.requestAccessToken({ prompt: 'select_account' });
  });
  return apiSend('/api/auth/google', { body: { accessToken }, auth: false });
}
