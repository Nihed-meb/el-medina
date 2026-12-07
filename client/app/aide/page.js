import { getT } from '@/lib/i18n-server';
import { apiGet } from '@/lib/api';
import FaqClient from './FaqClient';

export async function generateMetadata() {
  const t = await getT();
  return { title: t('Aide — Comment pouvons-nous vous aider ?') };
}

export default async function AidePage() {
  const faq = await apiGet('/api/faq', { fallback: [] });
  return <FaqClient faq={faq} />;
}
