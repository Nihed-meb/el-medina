import PageHero from '@/components/PageHero';
import { PHOTOS } from '@/lib/photos';
import Link from 'next/link';
import { apiGet } from '@/lib/api';
import { AgencyCard } from '@/components/AgenciesSection';

export const metadata = { title: 'Nos agences et partenaires' };

export default async function AgencesPage() {
  const agences = await apiGet('/api/agences', { fallback: [] });
  return (
    <>
      <PageHero kicker="Partenaires" title="Nos agences et partenaires" lead="Des professionnels vérifiés, partout en Algérie." image={PHOTOS.buildingBalcony} crumbs={[{ label: 'Agences' }]} />
      <div className="container section">
        <div className="grid-4">{agences.map((ag) => <AgencyCard key={ag.id} ag={ag} />)}</div>
      </div>
    </>
  );
}
