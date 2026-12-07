import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check } from 'lucide-react';
import { apiGet } from '@/lib/api';
import AnnonceCard from '@/components/AnnonceCard';
import { getT } from '@/lib/i18n-server';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [ag, t] = await Promise.all([apiGet(`/api/agences/${id}`, { fallback: null }), getT()]);
  return { title: ag ? `${ag.name} — ${t('vitrine')}` : t('Agence introuvable') };
}

export default async function AgencePage({ params }) {
  const { id } = await params;
  const [ag, t] = await Promise.all([apiGet(`/api/agences/${id}`, { fallback: null }), getT()]);
  if (!ag) notFound();
  return (
    <>
      <section className="page-head">
        <div className="container row">
          <div>
            <div className="crumbs"><Link href="/">{t('Accueil')}</Link> / <Link href="/agences">{t('Agences')}</Link> / <span className="cur">{ag.name}</span></div>
            <h1>{ag.name}</h1>
            <p className="lead">{t(ag.sector)} · {t(ag.city)}</p>
          </div>
          {ag.verified && <span className="tag tag-yellow" style={{ fontSize: 14, padding: '8px 16px' }}><Check size={14} strokeWidth={3} /> {t('PRO VÉRIFIÉ')}</span>}
        </div>
      </section>
      <div className="container section">
        <h2 className="section-title" style={{ marginBottom: 22 }}>{t('Annonces de la vitrine')} <span className="count">({ag.annonces.length})</span></h2>
        {ag.annonces.length ? (
          <div className="grid-4">{ag.annonces.map((a) => <AnnonceCard key={a.id} a={a} />)}</div>
        ) : <div className="card empty">{t('Aucune annonce pour le moment.')}</div>}
      </div>
    </>
  );
}
