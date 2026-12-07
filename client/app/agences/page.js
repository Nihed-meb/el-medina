import { getT } from '@/lib/i18n-server';
import PageHero from '@/components/PageHero';
import { PHOTOS } from '@/lib/photos';
import Link from 'next/link';
import { apiGet } from '@/lib/api';
import { AgencyCard } from '@/components/AgenciesSection';

export async function generateMetadata() {
  const t = await getT();
  return { title: t('Nos agences et partenaires') };
}

export default async function AgencesPage() {
  const [agences, t] = await Promise.all([apiGet('/api/agences', { fallback: [] }), getT()]);
  return (
    <>
      <PageHero kicker={t('Partenaires')} title={t('Nos agences et partenaires')} lead={t('Des professionnels vérifiés, partout en Algérie.')} image={PHOTOS.buildingBalcony} crumbs={[{ label: t('Agences') }]} />
      <div className="container section">
        <div className="grid-4">{agences.map((ag) => <AgencyCard key={ag.id} ag={ag} t={t} />)}</div>
      </div>
    </>
  );
}
