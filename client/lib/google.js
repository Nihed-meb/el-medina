// Connexion Google (Google Identity Services, flux OAuth 2.0 en fenêtre Google).
// L'identifiant client est fourni par l'API (GOOGLE_CLIENT_ID dans server/.env) : une seule configuration.
import { apiSend } from './api';

let configP = null;
let scriptP = null;

// Mise en cache seulement si l'API a répondu avec un identifiant (sinon on réessaie au prochain clic).
export const googleConfig = () => (configP ||= fetch('/api/auth/google/config')
  .then((r) => (r.ok ? r.json() : { clientId: null }))
  .catch(() => ({ clientId: null }))
  .then((c) => { if (!c?.clientId) configP = null; return c || { clientId: null }; }));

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
  const { clientId } = await googleConfig();
  if (!clientId) throw new Error('Connexion Google momentanément indisponible. Réessayez dans quelques secondes.');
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
