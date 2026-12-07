import Link from 'next/link';
import { ArrowRight, ShieldCheck, Plus, MessageSquare, Camera, Handshake, Star, Sparkles, Eye } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { PHOTOS } from '@/lib/photos';
import { imgSrc, priceParts } from '@/lib/format';
import HeroSearch from '@/components/HeroSearch';
import AnnonceCard from '@/components/AnnonceCard';
import { CatIcon } from '@/components/Icons';
import Slider from '@/components/Slider';

const POPULAR = [
  { label: 'Voitures', href: '/annonces?category=vehicules&sub=voitures' },
  { label: 'Appartements', href: '/annonces?category=immobilier&sub=appartements' },
  { label: 'Téléphones', href: '/annonces?category=electronique&sub=telephones' },
  { label: 'Location', href: '/annonces?deal=location' },
  { label: 'Emplois', href: '/annonces?category=emploi' },
];

const STEPS = [
  { icon: Camera, title: 'Publiez en 2 minutes', text: 'Quelques photos, un prix, votre wilaya : votre annonce est en ligne gratuitement.' },
  { icon: MessageSquare, title: 'Échangez en sécurité', text: 'Messagerie intégrée, numéro masqué jusqu’au clic, notifications en temps réel.' },
  { icon: Handshake, title: 'Concluez près de chez vous', text: 'Rencontrez l’acheteur ou le vendeur dans votre ville, sans intermédiaire.' },
];

const nf = (n) => Number(n || 0).toLocaleString('fr-FR');

export default async function HomePage() {
  const [wilayas, recent, featured, cats, popular] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    apiGet('/api/annonces?limit=5&sort=recent', { fallback: { items: [], total: 0 } }),
    apiGet('/api/annonces?limit=10&featured=1', { fallback: { items: [], total: 0 } }),
    apiGet('/api/categories', { fallback: [] }),
    apiGet('/api/annonces?limit=50&sort=vues', { fallback: { items: [] } }),
  ]);

  // Couverture de chaque catégorie : la photo de son annonce la plus vue (vraies photos du site).
  const cover = {};
  for (const a of popular.items) if (a.images?.[0] && !cover[a.category]) cover[a.category] = a.images[0];
  const tiles = cats
    .filter((c) => c.slug !== 'divers')
    .map((c) => ({ ...c, cover: cover[c.slug], top: [...(c.subs || [])].filter((x) => x.count).sort((a, b) => b.count - a.count).slice(0, 3) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
  // Annonce mise en avant dans le hero : en vedette ou très vue, avec photo et prix plausible.
  const plausible = (a) => a.images?.length && (a.price == null || a.price < 2e9);
  const spotlight = featured.items.find(plausible) || popular.items.find(plausible);
  const sp = spotlight && priceParts(spotlight);
  // Sélection « À la une » : les annonces en vedette, complétées par les plus vues (jamais une rangée presque vide).
  const seen = new Set();
  const selection = [...featured.items, ...popular.items]
    .filter((a) => plausible(a) && !seen.has(a.id) && seen.add(a.id))
    .slice(0, 5);

  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="ph-hero">
        <div className="ph-glow" aria-hidden="true" />
        <div className="container ph-grid">
          <div className="ph-copy">
            <span className="ph-eyebrow"><Sparkles size={15} /> Petites annonces gratuites · 58 wilayas</span>
            <h1>Achetez, vendez, trouvez <span className="hl">près de chez vous.</span></h1>
            <p className="ph-lead">Voitures, immobilier, emplois, services : publiez gratuitement et trouvez la bonne affaire en quelques clics, partout en Algérie.</p>
            <div className="ph-actions">
              <Link href="/publier" className="btn btn-yellow btn-lg"><Plus size={18} /> Publier une annonce</Link>
              <Link href="/annonces" className="btn ph-ghost btn-lg">Parcourir les annonces <ArrowRight size={17} /></Link>
            </div>
            <ul className="ph-trust">
              <li><b>{nf(recent.total)}</b><span>annonces en ligne</span></li>
              <li><b>58</b><span>wilayas couvertes</span></li>
              <li><b>100&nbsp;%</b><span>gratuit</span></li>
            </ul>
          </div>

          <div className="ph-visual" aria-hidden="true">
            <img className="ph-photo" src={PHOTOS.alger} alt="" />
            {spotlight && (
              <Link href={`/annonces/${spotlight.id}`} className="ph-float ph-ad" tabIndex={-1}>
                <img src={imgSrc(spotlight.images?.[0])} alt="" />
                <span>
                  <small>{spotlight.featured ? <><Star size={12} fill="currentColor" /> En vedette</> : <><Eye size={12} /> Populaire</>}</small>
                  <b>{spotlight.title}</b>
                  <em>{sp.main}</em>
                </span>
              </Link>
            )}
            <div className="ph-float ph-badge"><ShieldCheck size={20} /><span><b>Messagerie sécurisée</b><small>Numéro masqué jusqu’au clic</small></span></div>
          </div>
        </div>

        <div className="container ph-search">
          <HeroSearch wilayas={wilayas} />
          <div className="ph-popular">
            <span>Recherches populaires :</span>
            {POPULAR.map((p) => <Link key={p.label} href={p.href}>{p.label}</Link>)}
          </div>
        </div>
      </section>

      {/* ---------- Catégories ---------- */}
      <section className="section ph-section">
        <div className="container">
          <div className="ph-head">
            <div>
              <span className="eyebrow">Explorer</span>
              <h2>Parcourez par catégorie</h2>
            </div>
            <Link href="/annonces" className="ph-link">Toutes les annonces <ArrowRight size={16} /></Link>
          </div>
          <Slider className="ph-cats" variant="half" label="Catégories">
            {tiles.map((c) => (
              <div key={c.slug} className="ph-cat">
                <Link href={c.slug === 'services' ? '/services' : `/annonces?category=${c.slug}`} className="ph-cat-media">
                  {c.cover ? <img src={imgSrc(c.cover)} alt="" loading="lazy" /> : <span className="ph-cat-ic"><CatIcon name={c.icon} size={34} /></span>}
                  <span className="ph-cat-name"><b>{c.slug === 'emploi' ? 'Emplois' : c.name}</b><small>{c.count} annonce{c.count > 1 ? 's' : ''}</small></span>
                </Link>
                {c.top.length > 0 && (
                  <div className="ph-cat-subs">
                    {c.top.map((x) => <Link key={x.slug} href={`/annonces?category=${c.slug}&sub=${x.slug}`}>{x.name}</Link>)}
                  </div>
                )}
              </div>
            ))}
          </Slider>
        </div>
      </section>

      {/* ---------- En vedette ---------- */}
      {selection.length > 0 && (
        <section className="section ph-section ph-featured">
          <div className="container">
            <div className="ph-head">
              <div>
                <span className="eyebrow">Sélection</span>
                <h2>À la une</h2>
              </div>
              <Link href="/annonces?sort=pertinent" className="ph-link">Tout voir <ArrowRight size={16} /></Link>
            </div>
            <Slider className="grid-5" label="À la une">
              {selection.map((a) => <AnnonceCard key={a.id} a={a} variant="listing" />)}
            </Slider>
          </div>
        </section>
      )}

      {/* ---------- Récentes ---------- */}
      <section className="section ph-section">
        <div className="container">
          <div className="ph-head">
            <div>
              <span className="eyebrow">Nouveautés</span>
              <h2>Annonces récentes</h2>
            </div>
            <Link href="/annonces?sort=recent" className="ph-link">Voir les {nf(recent.total)} annonces <ArrowRight size={16} /></Link>
          </div>
          {recent.items.length ? (
            <Slider className="grid-5" label="Annonces récentes">
              {recent.items.map((a) => <AnnonceCard key={a.id} a={a} />)}
            </Slider>
          ) : (
            <div className="card empty">Aucune annonce pour le moment. <Link href="/publier" className="link-blue">Publiez la première !</Link></div>
          )}
        </div>
      </section>

      {/* ---------- Comment ça marche ---------- */}
      <section className="section ph-section">
        <div className="container">
          <div className="ph-how">
            <div className="ph-how-copy">
              <span className="eyebrow light">Simple et gratuit</span>
              <h2>Vendez en trois étapes</h2>
              <p>Pas de commission, pas d’abonnement : publiez autant d’annonces que vous le souhaitez.</p>
              <Link href="/publier" className="btn btn-yellow btn-lg"><Plus size={18} /> Déposer mon annonce</Link>
            </div>
            <ol className="ph-steps">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <span className="n">{i + 1}</span>
                  <s.icon size={24} className="ic" />
                  <b>{s.title}</b>
                  <p>{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

    </>
  );
}
