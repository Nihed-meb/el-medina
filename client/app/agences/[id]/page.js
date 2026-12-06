import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Check } from 'lucide-react';
import { apiGet } from '@/lib/api';
import AnnonceCard from '@/components/AnnonceCard';

export async function generateMetadata({ params }) {
  const { id } = await params;
  const ag = await apiGet(`/api/agences/${id}`, { fallback: null });
  return { title: ag ? `${ag.name} — vitrine` : 'Agence introuvable' };
}

export default async function AgencePage({ params }) {
  const { id } = await params;
  const ag = await apiGet(`/api/agences/${id}`, { fallback: null });
  if (!ag) notFound();
  return (
    <>
      <section className="page-head">
        <div className="container row">
          <div>
            <div className="crumbs"><Link href="/">Accueil</Link> / <Link href="/agences">Agences</Link> / <span className="cur">{ag.name}</span></div>
            <h1>{ag.name}</h1>
            <p className="lead">{ag.sector} · {ag.city}</p>
          </div>
          {ag.verified && <span className="tag tag-yellow" style={{ fontSize: 14, padding: '8px 16px' }}><Check size={14} strokeWidth={3} /> PRO VÉRIFIÉ</span>}
        </div>
      </section>
      <div className="container section">
        <h2 className="section-title" style={{ marginBottom: 22 }}>Annonces de la vitrine <span className="count">({ag.annonces.length})</span></h2>
        {ag.annonces.length ? (
          <div className="grid-4">{ag.annonces.map((a) => <AnnonceCard key={a.id} a={a} />)}</div>
        ) : <div className="card empty">Aucune annonce pour le moment.</div>}
      </div>
    </>
  );
}
