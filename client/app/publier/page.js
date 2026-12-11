import { PRIVATE } from '@/lib/seo';
import { getT } from '@/lib/i18n-server';
import { Suspense } from 'react';
import { apiGet } from '@/lib/api';
import PublishWizard from './PublishWizard';

export async function generateMetadata() {
  const t = await getT();
  return { title: t('Déposer une annonce'), ...PRIVATE };
}

export default async function PublierPage() {
  const [wilayas, categories] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    apiGet('/api/categories', { fallback: [] }),
  ]);
  return (
    <Suspense fallback={<div className="container empty">…</div>}>
      <PublishWizard wilayas={wilayas} categories={categories} />
    </Suspense>
  );
}
