import { getT } from '@/lib/i18n-server';
import { Suspense } from 'react';
import { apiGet } from '@/lib/api';
import AnnoncesClient from './AnnoncesClient';
import AgenciesSection from '@/components/AgenciesSection';

export async function generateMetadata() {
  const t = await getT();
  return { title: t('Toutes les annonces') };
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
