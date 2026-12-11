import { pageMeta, JsonLd } from '@/lib/seo';
import { getT } from '@/lib/i18n-server';
import { apiGet } from '@/lib/api';
import FaqClient from './FaqClient';

export async function generateMetadata() {
  const t = await getT();
  return pageMeta({ title: t('Aide — Comment pouvons-nous vous aider ?'), description: t('Questions fréquentes sur El Medina : publier une annonce gratuite, modifier ou supprimer, prix, sécurité, comptes professionnels.'), path: '/aide', lang: t.lang });
}

export default async function AidePage() {
  const [faq, t] = await Promise.all([apiGet('/api/faq', { fallback: [] }), getT()]);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: (Array.isArray(faq) ? faq : []).map((f) => ({ '@type': 'Question', name: t(f.q), acceptedAnswer: { '@type': 'Answer', text: t(f.a) } })),
  };
  return (
    <>
      {ld.mainEntity.length > 0 && <JsonLd data={ld} />}
      <FaqClient faq={faq} />
    </>
  );
}
