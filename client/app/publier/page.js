import { Suspense } from 'react';
import { apiGet } from '@/lib/api';
import PublishWizard from './PublishWizard';

export const metadata = { title: 'Déposer une annonce' };

export default async function PublierPage() {
  const [wilayas, categories] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    apiGet('/api/categories', { fallback: [] }),
  ]);
  return (
    <Suspense fallback={<div className="container empty">Chargement…</div>}>
      <PublishWizard wilayas={wilayas} categories={categories} />
    </Suspense>
  );
}
