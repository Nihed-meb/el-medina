import { getT } from '@/lib/i18n-server';
import { Suspense } from 'react';
import Dashboard from './Dashboard';

export async function generateMetadata() {
  const t = await getT();
  return { title: t('Mon compte') };
}

export default function MonComptePage() {
  return <Suspense><Dashboard /></Suspense>;
}
