// Référencement (SEO) : adresse du site, textes courts et données structurées schema.org.
// Quand le domaine elmedina.net pointera vers Vercel, définir NEXT_PUBLIC_SITE_URL=https://elmedina.net.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://el-medina.vercel.app').replace(/\/$/, '');
export const SITE_NAME = 'El Medina';
export const OG_IMAGE = '/images/hero-monument.jpg';
export const OG_LOCALE = { fr: 'fr_DZ', ar: 'ar_DZ', en: 'en_US' };

export const abs = (path) => (!path ? SITE_URL : /^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith('/') ? '' : '/'}${path}`);

/** Texte court pour les balises description (≈ 155 caractères, sans retours à la ligne). */
export function clip(text, max = 155) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).replace(/[,;:.\s—-]+$/, '') + '…';
}

/** Métadonnées d'une page : titre, description, adresse canonique, aperçus de partage. */
export function pageMeta({ title, description, path = '/', image, type = 'website', lang = 'fr', noindex = false, absolute = false }) {
  const url = abs(path);
  const images = [{ url: abs(image || OG_IMAGE) }];
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE_NAME, type, locale: OG_LOCALE[lang] || 'fr_DZ', images },
    twitter: { card: 'summary_large_image', title, description, images: images.map((i) => i.url) },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}

/** Pages privées (compte, publication, connexion) : jamais dans les résultats de recherche. */
export const PRIVATE = { robots: { index: false, follow: false } };

/** Balise <script type="application/ld+json"> (le « < » est échappé pour rester sûr). */
export function JsonLd({ data }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}

export const breadcrumb = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })),
});
