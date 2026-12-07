export const SITE = {
  // Coordonnées affichées sur le site : laisser vide pour masquer la ligne.
  phone: '',
  email: '',
  hours: '',
  socials: {
    facebook: 'https://www.facebook.com/',
    instagram: 'https://www.instagram.com/',
    youtube: 'https://www.youtube.com/',
    tiktok: 'https://www.tiktok.com/',
  },
};

export function formatDA(n) {
  return new Intl.NumberFormat('fr-FR').format(n).replace(/ | /g, ' ') + ' DA';
}

// 1 million (centime) = 10 000 DA
export function millions(n) {
  const m = n / 10000;
  return new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(m) + ' millions';
}

export function priceParts(a) {
  if (a.price == null) return { main: a.priceLabel || 'Prix à discuter', sub: null };
  if (a.pricePeriod) return { main: formatDA(a.price), sub: a.pricePeriod };
  return { main: formatDA(a.price), sub: a.price >= 100000 ? millions(a.price) : null };
}

export const DEAL_LABEL = { vente: 'À vendre', location: 'À louer', emploi: 'Emploi', service: 'Service' };

export const BADGE = {
  une: { label: 'À LA UNE', cls: 'tag-navy' },
  nouveau: { label: 'NOUVEAU', cls: 'tag-green' },
  urgent: { label: 'URGENT', cls: 'tag-red' },
  pro: { label: 'PRO', cls: 'tag-navy' },
};

export function imgSrc(src) {
  return src || '/images/placeholder.svg';
}

/** « il y a 3 j », « il y a 2 ans »… (dates de publication, dernière connexion). */
export function timeAgo(iso) {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  const n = (v, one, many) => `il y a ${v} ${v > 1 ? many : one}`;
  if (s < 60) return 'à l’instant';
  if (s < 3600) return n(Math.floor(s / 60), 'minute', 'minutes');
  if (s < 86400) return n(Math.floor(s / 3600), 'heure', 'heures');
  if (s < 30 * 86400) return n(Math.floor(s / 86400), 'jour', 'jours');
  if (s < 365 * 86400) return `il y a ${Math.floor(s / (30 * 86400))} mois`;
  return n(Math.floor(s / (365 * 86400)), 'an', 'ans');
}

export const accountLabel = (type) => (/pro/i.test(type || '') ? 'Professionnel' : 'Privé');

/** Options d'une annonce (affichées en pastilles et proposées comme filtres). */
export const OPTIONS = [
  { key: 'livraison', label: 'Livraison possible', short: 'Livraison' },
  { key: 'echange', label: 'Échange accepté', short: 'Échange' },
  { key: 'negociable', label: 'Prix négociable', short: 'Négociable' },
];
/** Lien WhatsApp à partir d'un numéro algérien (05…, 06…, 07…, +213…). */
export function waLink(phone, text = '') {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('0')) d = `213${d.slice(1)}`;
  // WhatsApp : numéros mobiles algériens uniquement (05, 06, 07 → 2135…, 2136…, 2137…).
  if (!/^213[567]\d{8}$/.test(d)) return null;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
