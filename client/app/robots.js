import { SITE_URL } from '@/lib/seo';
import { AI_TRAINERS } from '@/lib/aibots';

export default function robots() {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/admin', '/mon-compte', '/publier', '/connexion', '/api/'] },
      // Robots d'entraînement d'IA : aucun accès au site.
      { userAgent: AI_TRAINERS, disallow: '/' },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
