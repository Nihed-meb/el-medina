import { Suspense } from 'react';
import { apiGet } from '@/lib/api';
import AnnoncesClient from './AnnoncesClient';
import AgenciesSection from '@/components/AgenciesSection';

export const metadata = { title: 'Toutes les annonces' };

export default async function AnnoncesPage() {
  const [wilayas, categories] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    apiGet('/api/categories', { fallback: [] }),
  ]);
  return (
    <>
      <Suspense fallback={<div className="container empty">Chargement…</div>}>
        <AnnoncesClient wilayas={wilayas} categories={categories} />
      </Suspense>
      <AgenciesSection />
    </>
  );
}
