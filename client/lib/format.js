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
