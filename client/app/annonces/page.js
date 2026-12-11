import { pageMeta } from '@/lib/seo';
import { CATEGORIES, catName } from '@/lib/constants';
import { getT } from '@/lib/i18n-server';
import { Suspense } from 'react';
import { apiGet } from '@/lib/api';
import AnnoncesClient from './AnnoncesClient';
import AgenciesSection from '@/components/AgenciesSection';

export async function generateMetadata({ searchParams }) {
  const t = await getT();
  const sp = (await searchParams) || {};
  const one = typeof sp.category === 'string' && !sp.category.includes(',') && CATEGORIES.some((c) => c.slug === sp.category) ? sp.category : null;
  const wilaya = typeof sp.wilaya === 'string' ? sp.wilaya : '';
  const cat = one ? t(catName(one)) : '';
  const where = wilaya ? t(wilaya) : t('Algérie');
  const title = cat ? t('{cat} — annonces à {where}', { cat, where }) : wilaya ? t('Petites annonces à {where}', { where }) : t('Toutes les annonces');
  const description = cat
    ? t('{cat} : toutes les annonces à {where} sur El Medina. Comparez les prix, contactez les vendeurs, publiez gratuitement.', { cat, where })
    : t('Toutes les petites annonces en Algérie : véhicules, immobilier, emploi, mode, électronique, maison… Recherche par wilaya et par prix, publication gratuite.');
  // Adresse canonique : catégorie et wilaya seulement (les tris, pages et filtres fins pointent vers elle).
  const qs = new URLSearchParams({ ...(one ? { category: one } : {}), ...(wilaya ? { wilaya } : {}) }).toString();
  return { ...pageMeta({ title, description, path: `/annonces${qs ? `?${qs}` : ''}`, lang: t.lang }), ...(sp.q ? { robots: { index: false, follow: true } } : {}) };
}

export default async function AnnoncesPage() {
  const [wilayas, categories] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    apiGet('/api/categories', { fallback: [] }),
  ]);
  return (
    <>
      <Suspense fallback={<div className="container empty">…</div>}>
        <AnnoncesClient wilayas={wilayas} categories={categories} />
      </Suspense>
      <AgenciesSection />
    </>
  );
}
