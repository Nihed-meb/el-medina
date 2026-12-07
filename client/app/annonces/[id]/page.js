import Link from 'next/link';
import { notFound } from 'next/navigation';
import { apiGet } from '@/lib/api';
import { imgSrc, priceParts } from '@/lib/format';
import AnnonceDetail from './AnnonceDetail';
import AgenciesSection from '@/components/AgenciesSection';
import RecentlyViewed from '@/components/RecentlyViewed';
import { getT } from '@/lib/i18n-server';

async function load(id) {
  return apiGet(`/api/annonces/${id}`, { fallback: null });
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [a, t] = await Promise.all([load(id), getT()]);
  return { title: a ? `${a.title} — ${t(a.city)}` : t('Annonce introuvable') };
}

export default async function AnnoncePage({ params }) {
  const { id } = await params;
  const [a, t] = await Promise.all([load(id), getT()]);
  if (!a) notFound();

  return (
    <>
      <div className="container" style={{ paddingTop: 22 }}>
        <div className="crumbs dark">
          <Link href="/">{t('Accueil')}</Link> / <Link href={`/annonces?category=${a.category}`}>{t(a.categoryName)}</Link> / <span className="cur">{a.title}</span>
        </div>
        <AnnonceDetail a={a} />

        {a.similar.length > 0 && (
          <section className="section" style={{ paddingBottom: 0 }}>
            <h2 className="h2" style={{ marginBottom: 20 }}>{t('Annonces similaires')}</h2>
            <div className="grid-5">
              {a.similar.map((s) => {
                const p = priceParts(s, t.lang);
                return (
                  <Link key={s.id} href={`/annonces/${s.id}`} className="ad-card compact" style={{ padding: 12 }}>
                    <div className="media" style={{ borderRadius: 10 }}><img src={imgSrc(s.images?.[0])} alt={s.title} /></div>
                    <div className="body" style={{ padding: '12px 2px 4px' }}>
                      <span className="cat">{t(s.categoryName)} · {t(s.city)}</span>
                      <span className="title" style={{ fontWeight: 700 }}>{s.title}</span>
                      <span className="price">{p.main}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>
      <div style={{ height: 28 }} />
      <RecentlyViewed exclude={a.id} />
      <AgenciesSection />
    </>
  );
}
