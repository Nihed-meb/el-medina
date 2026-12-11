import Link from 'next/link';
import { Rocket, ArrowRight, Clock, Search, MapPin, ShieldCheck, LayoutGrid, Plus } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { CATEGORIES } from '@/lib/constants';
import HeroSearch from '@/components/HeroSearch';
import AnnonceCard from '@/components/AnnonceCard';
import AgenciesSection from '@/components/AgenciesSection';
import { CatIcon } from '@/components/Icons';
import Slider from '@/components/Slider';
import RecentlyViewed from '@/components/RecentlyViewed';
import { getT } from '@/lib/i18n-server';

// Accueil : adresse canonique du site (les autres pages déclarent la leur).
export const metadata = { alternates: { canonical: '/' } };

export default async function HomePage({ searchParams }) {
  const deleted = (await searchParams)?.compte === 'supprime';
  const [wilayas, recent, types, cats, t] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    apiGet('/api/annonces?limit=10&sort=recent', { fallback: { items: [], total: 0 } }),
    apiGet('/api/service-types', { fallback: [] }),
    apiGet('/api/categories', { fallback: [] }),
    getT(),
  ]);
  // « Catégories en vedette » du site d'origine : 4 sous-catégories les plus fournies par catégorie.
  const showcase = ['vehicules', 'immobilier', 'mode', 'electronique', 'animaux', 'emploi']
    .map((slug) => cats.find((c) => c.slug === slug))
    .filter((c) => c?.subs?.length)
    .map((c) => ({ ...c, top: [...c.subs].sort((a, b) => b.count - a.count).slice(0, 4) }));

  return (
    <>
      {deleted && <div className="container"><div className="msg ok" role="status" style={{ margin: '16px 0 0' }}>{t('Votre compte a bien été supprimé. Merci d’avoir utilisé El Medina.')}</div></div>}
      <section className="hero">
        <div className="hero-clip" aria-hidden="true" />
        <div className="container">
          <div className="grid">
            <div>
              <h1>El <span className="hl">Medina</span></h1>
              <h2>{t('La meilleure plateforme de petites annonces')} <span className="hl">{t('en Algérie')}</span></h2>
              <p className="sub"><Rocket size={22} /> {t('Trouvez ce que vous cherchez, en quelques clics !')}</p>
            </div>
            <div className="hero-photo">
              <img src="/images/hero.jpg" alt={t('Maqam Echahid, Alger — Plus proche de vous !')} />
            </div>
          </div>
          <div className="hero-search-wrap">
            <HeroSearch wilayas={wilayas} />
          </div>
        </div>
        <div style={{ height: 34, background: 'var(--bg)', marginTop: -34 }} />
      </section>

      <div className="container">
        <Slider className="card cat-strip" variant="tile" label="Catégories" arrows dots={false}>
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={c.slug === 'services' ? '/services' : `/annonces?category=${c.slug}`}>
              <span className={`cat-ic ${c.warm ? 'warm' : ''}`}><CatIcon name={c.icon} /></span>
              {t(c.name)}
            </Link>
          ))}
          <Link href="/annonces">
            <span className="cat-ic"><LayoutGrid size={22} strokeWidth={2.4} /></span>
            {t('Voir plus')}
          </Link>
        </Slider>
      </div>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title">{t('Annonces récentes')} <span className="count">({recent.total})</span></h2>
            <Link href="/annonces" className="btn btn-outline btn-sm"><span className="only-lg">{t('Voir toutes les annonces')}</span><span className="only-sm">{t('Tout voir')}</span> <ArrowRight size={15} /></Link>
          </div>
          {recent.items.length ? (
            <Slider className="grid-5" label="Annonces récentes">
              {recent.items.map((a) => <AnnonceCard key={a.id} a={a} />)}
            </Slider>
          ) : (
            <div className="card empty">{t('Aucune annonce pour le moment.')} <Link href="/publier" className="link-blue">{t('Publiez la première !')}</Link></div>
          )}

          <div className="card stats-bar" style={{ marginTop: 24, justifyContent: 'space-around' }}>
            <div className="s"><Clock size={30} /><div><b>{t('10 ans')}</b><span>{t('d’expérience')}</span></div></div>
            <div className="s"><Search size={30} /><div><b>27&nbsp;000</b><span>{t('recherches par jour')}</span></div></div>
            <div className="s big"><MapPin size={24} /> {t('Toutes les wilayas')}</div>
            <div className="s big"><ShieldCheck size={24} /> {t('Votre confiance, notre priorité')}</div>
          </div>
        </div>
      </section>

      <RecentlyViewed />

      {showcase.length > 0 && (
        <section className="section home-cats" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="section-head">
              <h2 className="section-title">{t('Catégories en vedette')}</h2>
            </div>
            <Slider className="hc-grid" variant="card" label="Catégories en vedette">
              {showcase.map((c) => (
                <div key={c.slug} className="card hc-card">
                  <Link href={`/annonces?category=${c.slug}`} className="hc-head">
                    {c.image ? <img src={c.image} alt="" loading="lazy" /> : <span className="cat-ic"><CatIcon name={c.icon} /></span>}
                    <b>{t(c.slug === 'emploi' ? 'Emplois' : c.name)}</b>
                  </Link>
                  <ul>
                    {c.top.map((x) => (
                      <li key={x.slug}><Link href={`/annonces?category=${c.slug}&sub=${x.slug}`}>{t(x.name)}<span>{x.count}</span></Link></li>
                    ))}
                  </ul>
                  <Link href={`/annonces?category=${c.slug}`} className="hc-all">{t('Tout voir')} <ArrowRight size={14} /></Link>
                </div>
              ))}
            </Slider>
          </div>
        </section>
      )}

      {types.length > 0 && (
        <section className="section home-services">
          <div className="container">
            <div className="section-head">
              <h2 className="section-title">{t('Services & professionnels')}</h2>
              <Link href="/services" className="btn btn-outline btn-sm"><span className="only-lg">{t('Voir l’annuaire')}</span><span className="only-sm">{t('Tout voir')}</span> <ArrowRight size={15} /></Link>
            </div>
            <Slider className="hs-grid" variant="half" label="Services" arrows>
              {types.map((ty) => (
                <Link key={ty.slug} href={`/services?type=${ty.slug}`} className="hs-card">
                  <span className="ic"><CatIcon name={ty.icon} size={26} /></span>
                  <b>{t(ty.name)}</b>
                  <span className="go">{t('Trouver un pro')} <ArrowRight size={14} /></span>
                </Link>
              ))}
              <Link href="/services?proposer=1" className="hs-card add">
                <span className="ic"><Plus size={26} /></span>
                <b>{t('Proposer un service')}</b>
                <span className="go">{t('Gratuit')} <ArrowRight size={14} /></span>
              </Link>
            </Slider>
          </div>
        </section>
      )}

      <AgenciesSection />
    </>
  );
}
