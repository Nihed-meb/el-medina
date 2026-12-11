import { translate, localeOf, numLocale } from './i18n';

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

const CUR = { fr: 'DA', en: 'DZD', ar: 'دج' };
const MIL = { fr: 'millions', en: 'million', ar: 'مليون' };

export function formatDA(n, lang = 'fr') {
  return new Intl.NumberFormat(numLocale(lang)).format(n).replace(/[\s ]/g, ' ') + ' ' + CUR[lang];
}

// 1 million (centime) = 10 000 DA
export function millions(n, lang = 'fr') {
  const m = n / 10000;
  return new Intl.NumberFormat(numLocale(lang), { maximumFractionDigits: 1 }).format(m) + ' ' + MIL[lang];
}

export function priceParts(a, lang = 'fr') {
  if (a.price == null) return { main: translate(lang, a.priceLabel || 'Prix à discuter'), sub: null };
  if (a.pricePeriod) return { main: formatDA(a.price, lang), sub: translate(lang, a.pricePeriod) };
  return { main: formatDA(a.price, lang), sub: a.price >= 100000 ? millions(a.price, lang) : null };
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

/** « il y a 3 jours », « 3 days ago », « منذ 3 أيام »… (dates de publication, dernière connexion). */
export function timeAgo(iso, lang = 'fr') {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return translate(lang, 'à l’instant');
  const units = [[365 * 86400, 'year'], [30 * 86400, 'month'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
  const [sec, unit] = units.find(([v]) => s >= v);
  const v = Math.floor(s / sec);
  if (lang === 'fr') {
    const fr = { year: ['an', 'ans'], month: ['mois', 'mois'], day: ['jour', 'jours'], hour: ['heure', 'heures'], minute: ['minute', 'minutes'] }[unit];
    return `il y a ${v} ${v > 1 ? fr[1] : fr[0]}`;
  }
  return new Intl.RelativeTimeFormat(localeOf(lang), { numeric: 'always' }).format(-v, unit);
}

/** Date lisible dans la langue choisie : « 7 décembre 2026 », « 7 December 2026 », « 7 ديسمبر 2026 ». */
export const fmtDate = (iso, lang = 'fr', opts = { day: 'numeric', month: 'long', year: 'numeric' }) => new Date(iso).toLocaleDateString(localeOf(lang), opts);
export const fmtNum = (n, lang = 'fr') => Number(n || 0).toLocaleString(numLocale(lang));

export const accountLabel = (type, lang = 'fr') => translate(lang, /pro/i.test(type || '') ? 'Professionnel' : 'Privé');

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
