import Link from 'next/link';
import { Rocket, ArrowRight, Clock, Search, MapPin, ShieldCheck, LayoutGrid, Plus } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { CATEGORIES } from '@/lib/constants';
import HeroSearch from '@/components/HeroSearch';
import AnnonceCard from '@/components/AnnonceCard';
import AgenciesSection from '@/components/AgenciesSection';
import { CatIcon } from '@/components/Icons';
import Slider from '@/components/Slider';

export default async function HomePage() {
  const [wilayas, recent, types] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    
    apiGet('/api/annonces?limit=10&sort=recent', { fallback: { items: [], total: 0 } }),
    apiGet('/api/service-types', { fallback: [] }),
  ]);

  return (
    <>
      <section className="hero">
        <div className="hero-clip" aria-hidden="true" />
        <div className="container">
          <div className="grid">
            <div>
              <h1>El <span className="hl">Medina</span></h1>
              <h2>La meilleure plateforme de petites annonces <span className="hl">en Algérie</span></h2>
              <p className="sub"><Rocket size={22} /> Trouvez ce que vous cherchez, en quelques clics !</p>
            </div>
            <div className="hero-photo">
              <img src="/images/hero.jpg" alt="Maqam Echahid, Alger — Plus proche de vous !" />
            </div>
          </div>
          <div className="hero-search-wrap">
            <HeroSearch wilayas={wilayas} />
          </div>
        </div>
        <div style={{ height: 34, background: 'var(--bg)', marginTop: -34 }} />
      </section>

      <div className="container">
        <Slider className="card cat-strip" variant="tile" label="Catégories">
          {CATEGORIES.map((c) => (
            <Link key={c.slug} href={c.slug === 'services' ? '/services' : `/annonces?category=${c.slug}`}>
              <span className={`cat-ic ${c.warm ? 'warm' : ''}`}><CatIcon name={c.icon} /></span>
              {c.name}
            </Link>
          ))}
          <Link href="/annonces">
            <span className="cat-ic"><LayoutGrid size={22} strokeWidth={2.4} /></span>
            Voir plus
          </Link>
        </Slider>
      </div>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <h2 className="section-title">Annonces récentes <span className="count">({recent.total})</span></h2>
            <Link href="/annonces" className="btn btn-outline btn-sm">Voir toutes les annonces <ArrowRight size={15} /></Link>
          </div>
          {recent.items.length ? (
            <Slider className="grid-5" label="Annonces récentes">
              {recent.items.map((a) => <AnnonceCard key={a.id} a={a} />)}
            </Slider>
          ) : (
            <div className="card empty">Aucune annonce pour le moment. <Link href="/publier" className="link-blue">Publiez la première !</Link></div>
          )}

          <div className="card stats-bar" style={{ marginTop: 24, justifyContent: 'space-around' }}>
            <div className="s"><Clock size={30} /><div><b>10 ans</b><span>d’expérience</span></div></div>
            <div className="s"><Search size={30} /><div><b>27 000</b><span>recherches par jour</span></div></div>
            <div className="s big"><MapPin size={24} /> Toutes les wilayas</div>
            <div className="s big"><ShieldCheck size={24} /> Votre confiance, notre priorité</div>
          </div>
        </div>
      </section>

      {types.length > 0 && (
        <section className="section home-services">
          <div className="container">
            <div className="section-head">
              <h2 className="section-title">Services & professionnels</h2>
              <Link href="/services" className="btn btn-outline btn-sm">Voir l’annuaire <ArrowRight size={15} /></Link>
            </div>
            <Slider className="hs-grid" variant="half" label="Services">
              {types.map((t) => (
                <Link key={t.slug} href={`/services?type=${t.slug}`} className="hs-card">
                  <span className="ic"><CatIcon name={t.icon} size={26} /></span>
                  <b>{t.name}</b>
                  <span className="go">Trouver un pro <ArrowRight size={14} /></span>
                </Link>
              ))}
              <Link href="/services?proposer=1" className="hs-card add">
                <span className="ic"><Plus size={26} /></span>
                <b>Proposer un service</b>
                <span className="go">Gratuit <ArrowRight size={14} /></span>
              </Link>
            </Slider>
          </div>
        </section>
      )}

      <AgenciesSection />
    </>
  );
}
