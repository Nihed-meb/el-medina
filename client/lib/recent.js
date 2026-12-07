// Annonces vues récemment : gardées sur l'appareil (localStorage), jamais envoyées ailleurs.
const RECENT_KEY = 'em_recent';
/** Mémorise l'annonce consultée (12 dernières, sur cet appareil uniquement). */
export function rememberViewed(id) {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter((x) => x !== id);
    localStorage.setItem(RECENT_KEY, JSON.stringify([id, ...list].slice(0, 12)));
  } catch { /* stockage indisponible */ }
}
export function viewedIds() {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]').filter(Number.isInteger); } catch { return []; }
}
