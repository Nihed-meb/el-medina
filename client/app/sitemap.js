import { apiGet } from '@/lib/api';
import { CATEGORIES } from '@/lib/constants';
import { SITE_URL } from '@/lib/seo';

// Plan du site pour Google : pages publiques, catégories, annonces, agences et vendeurs.
export const revalidate = 3600;

export default async function sitemap() {
  const now = new Date();
  const page = (path, priority, changeFrequency = 'weekly', lastModified = now) => ({ url: `${SITE_URL}${path}`, lastModified, changeFrequency, priority });

  const pages = [
    page('/', 1, 'daily'),
    page('/annonces', 0.9, 'daily'),
    page('/services', 0.8, 'daily'),
    page('/agences', 0.6),
    page('/a-propos', 0.4, 'monthly'),
    page('/contact', 0.4, 'monthly'),
    page('/aide', 0.4, 'monthly'),
    page('/confidentialite', 0.2, 'yearly'),
    ...CATEGORIES.filter((c) => c.slug !== 'services').map((c) => page(`/annonces?category=${c.slug}`, 0.8, 'daily')),
  ];

  // Annonces en ligne (50 par appel, 2 000 au plus).
  const annonces = [];
  for (let p = 1; p <= 40; p++) {
    const r = await apiGet(`/api/annonces?limit=50&sort=recent&page=${p}`, { fallback: null });
    if (!r?.items?.length) break;
    annonces.push(...r.items);
    if (p >= r.pages) break;
  }
  const sellers = [...new Set(annonces.map((a) => a.ownerId).filter(Boolean))];
  const agences = await apiGet('/api/agences', { fallback: [] });

  return [
    ...pages,
    ...annonces.map((a) => page(`/annonces/${a.id}`, 0.7, 'weekly', new Date(a.updatedAt || a.createdAt || now))),
    ...(Array.isArray(agences) ? agences : []).map((ag) => page(`/agences/${ag.id}`, 0.5)),
    ...sellers.map((id) => page(`/vendeur/${id}`, 0.4)),
  ];
}
