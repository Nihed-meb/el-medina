import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiGet } from '@/lib/api';
import { imgSrc, priceParts } from '@/lib/format';
import AnnonceDetail from './AnnonceDetail';
import AgenciesSection from '@/components/AgenciesSection';
import RecentlyViewed from '@/components/RecentlyViewed';
import { getT } from '@/lib/i18n-server';
import { cache } from 'react';
import { pageMeta, clip, abs, JsonLd, breadcrumb, SITE_NAME } from '@/lib/seo';

// Une seule lecture par requête (métadonnées + page) : la vue n'est comptée qu'une fois.
const load = cache((id) => apiGet(`/api/annonces/${id}`, { fallback: null }));

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [a, t] = await Promise.all([load(id), getT()]);
  if (!a) return { title: t('Annonce introuvable'), robots: { index: false } };
  const price = priceParts(a, t.lang).main;
  const description = clip(`${price} · ${t(a.categoryName)} · ${t(a.city)}${a.wilaya && a.wilaya !== a.city ? `, ${t(a.wilaya)}` : ''}. ${a.description || ''}`);
  return pageMeta({ title: `${a.title} — ${t(a.city)}`, description, path: `/annonces/${a.id}`, image: a.images?.[0], type: 'article', lang: t.lang });
}

/** Données structurées d'une annonce (fiche produit avec offre) pour les résultats enrichis. */
function annonceLd(a, t) {
  const url = abs(`/annonces/${a.id}`);
  const offer = {
    '@type': 'Offer', url, priceCurrency: 'DZD',
    ...(a.price != null ? { price: a.price } : {}),
    availability: a.sold ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
    itemCondition: /neuf/i.test(a.attrs?.etat || '') ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition',
    areaServed: a.wilaya || a.city,
    seller: { '@type': /pro/i.test(a.seller?.type || '') ? 'Organization' : 'Person', name: a.seller?.name || SITE_NAME },
    ...(a.deal === 'location' ? { businessFunction: 'http://purl.org/goodrelations/v1#LeaseOut' } : {}),
  };
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: a.title,
    description: clip(a.description || a.title, 500),
    image: (a.images?.length ? a.images : ['/images/placeholder.svg']).map(abs),
    sku: `EM-${String(a.id).padStart(5, '0')}`,
    category: t(a.categoryName),
    ...(a.attrs?.marque ? { brand: { '@type': 'Brand', name: a.attrs.marque } } : {}),
    offers: offer,
    ...(a.rating?.count ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: a.rating.avg, reviewCount: a.rating.count } } : {}),
  };
}

export default async function AnnoncePage({ params }) {
  const { id } = await params;
  const [a, t] = await Promise.all([load(id), getT()]);
  if (!a) notFound();

  return (
    <>
      <div className="container" style={{ paddingTop: 22 }}>
        <div className="crumbs dark">
          <Link href="/">{t('Accueil')}</Link> / <Link href={`/annonces?category=${a.category}`}>{t(a.categoryName)}</Link> / <span className="cur">{a.title}</span>
        </div>
        <AnnonceDetail a={a} />
        <JsonLd data={annonceLd(a, t)} />
        <JsonLd data={breadcrumb([[t('Accueil'), '/'], [t(a.categoryName), `/annonces?category=${a.category}`], [a.title, `/annonces/${a.id}`]])} />

        {a.similar.length > 0 && (
          <section className="section" style={{ paddingBottom: 0 }}>
            <h2 className="h2" style={{ marginBottom: 20 }}>{t('Annonces similaires')}</h2>
            <div className="grid-5">
              {a.similar.map((s) => {
                const p = priceParts(s, t.lang);
                return (
                  <Link key={s.id} href={`/annonces/${s.id}`} className="ad-card compact" style={{ padding: 12 }}>
                    <div className="media" style={{ borderRadius: 10 }}><img src={imgSrc(s.images?.[0])} alt={s.title} /></div>
                    <div className="body" style={{ padding: '12px 2px 4px' }}>
                      <span className="cat">{t(s.categoryName)} · {t(s.city)}</span>
                      <span className="title" style={{ fontWeight: 700 }}>{s.title}</span>
                      <span className="price">{p.main}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
      <div style={{ height: 28 }} />
      <RecentlyViewed exclude={a.id} />
      <AgenciesSection />
    </>
  );
}
