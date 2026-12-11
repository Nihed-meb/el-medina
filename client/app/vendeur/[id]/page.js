import { pageMeta, clip } from '@/lib/seo';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Store, Star, Eye, CalendarDays, MapPin, BadgeCheck, Circle } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { accountLabel, timeAgo } from '@/lib/format';
import AnnonceCard from '@/components/AnnonceCard';
import { getT } from '@/lib/i18n-server';

const load = (id) => apiGet(`/api/vendeurs/${id}`, { fallback: null });

export async function generateMetadata({ params }) {
  const { id } = await params;
  const [v, t] = await Promise.all([load(id), getT()]);
  if (!v) return { title: t('Vendeur introuvable'), robots: { index: false } };
  return pageMeta({ title: t('{name} — boutique El Medina', { name: v.name }), description: clip(t('Toutes les annonces de {name} sur El Medina : {n} annonces en ligne, avis des acheteurs et contact.', { name: v.name, n: v.items?.length || 0 })), path: `/vendeur/${id}`, image: v.items?.[0]?.images?.[0], type: 'profile', lang: t.lang, absolute: true });
}

/** Boutique publique d'un vendeur : profil, note, statistiques et toutes ses annonces. */
export default async function VendeurPage({ params }) {
  const { id } = await params;
  const [v, t] = await Promise.all([load(id), getT()]);
  if (!v) notFound();
  const active = v.items.filter((a) => !a.sold);
  const sold = v.items.filter((a) => a.sold);
  const pro = /pro/i.test(v.type || '');

  return (
    <div className="container" style={{ paddingTop: 22, paddingBottom: 40 }}>
      <div className="crumbs dark"><Link href="/">{t('Accueil')}</Link> / <Link href="/annonces">{t('Annonces')}</Link> / <span className="cur">{v.name}</span></div>

      <div className="card vd-head">
        <span className="vd-av">{v.avatar ? <img src={v.avatar} alt="" referrerPolicy="no-referrer" /> : v.name[0]}<i className={v.online ? 'on' : ''} aria-hidden="true" /></span>
        <div className="vd-id">
          <span className={`chip ${pro ? 'chip-pro' : ''}`}>{pro ? <><BadgeCheck size={13} /> {t('Professionnel')}</> : accountLabel(v.type, t.lang)}</span>
          <h1>{v.name}</h1>
          <p className="vd-meta">
            {v.city && <span><MapPin size={15} /> {t(v.city)}</span>}
            <span><CalendarDays size={15} /> {t('Membre depuis {d}', { d: t.msg(v.since) })}</span>
            <span className={v.online ? 'green' : ''}><Circle size={9} fill="currentColor" /> {v.online ? t('En ligne') : v.lastSeen ? t('Vu {ago}', { ago: timeAgo(v.lastSeen, t.lang) }) : t('Hors ligne')}</span>
          </p>
        </div>
        <ul className="vd-stats">
          <li><b>{active.length}</b><span>{t(active.length > 1 ? 'annonces en ligne' : 'annonce en ligne')}</span></li>
          <li><b>{v.sold}</b><span>{t(v.sold > 1 ? 'vendus' : 'vendu')}</span></li>
          <li><b>{v.rating.count ? v.rating.avg.toFixed(1) : '—'}</b><span><Star size={13} fill="currentColor" className="vd-star" /> {t('{n} avis', { n: v.rating.count })}</span></li>
          <li><b>{Number(v.views).toLocaleString('fr-FR')}</b><span><Eye size={13} /> {t('vues')}</span></li>
        </ul>
      </div>

      <section className="section" style={{ paddingBottom: 0 }}>
        <div className="section-head"><h2 className="section-title"><Store size={22} style={{ alignSelf: 'center' }} /> {t('Annonces')} <span className="count">({active.length})</span></h2></div>
        {active.length ? (
          <div className="grid-4 vd-grid">{active.map((a) => <AnnonceCard key={a.id} a={a} variant="listing" />)}</div>
        ) : <div className="card empty">{t('Aucune annonce en ligne pour le moment.')}</div>}
      </section>

      {sold.length > 0 && (
        <section className="section" style={{ paddingBottom: 0 }}>
          <div className="section-head"><h2 className="section-title">{t('Déjà vendus')} <span className="count">({sold.length})</span></h2></div>
          <div className="grid-4 vd-grid">{sold.map((a) => <AnnonceCard key={a.id} a={a} />)}</div>
        </section>
      )}

      {v.reviews.length > 0 && (
        <section className="section" style={{ paddingBottom: 0 }}>
          <div className="section-head"><h2 className="section-title">{t('Avis des acheteurs')} <span className="count">({v.rating.count})</span></h2></div>
          <ul className="card vd-reviews">
            {v.reviews.map((r) => (
              <li key={r.id}>
                <div className="rv-top"><b>{r.author}</b><span className="vd-rate">{'★'.repeat(r.rating)}<span>{'★'.repeat(5 - r.rating)}</span></span><span className="muted">{timeAgo(r.createdAt, t.lang)}</span></div>
                <p>{r.comment}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
