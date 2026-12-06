import { apiGet } from '@/lib/api';
import FaqClient from './FaqClient';

export const metadata = { title: 'Aide — Comment pouvons-nous vous aider ?' };

export default async function AidePage() {
  const faq = await apiGet('/api/faq', { fallback: [] });
  return <FaqClient faq={faq} />;
}
