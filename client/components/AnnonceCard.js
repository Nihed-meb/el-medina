'use client';

import Link from 'next/link';
import { MapPin, Eye, Star } from 'lucide-react';
import FavButton from './FavButton';
import { useApp } from './AppProvider';
import { BADGE, DEAL_LABEL, OPTIONS, imgSrc, priceParts, timeAgo } from '@/lib/format';

// variant "home"    : badge type d'offre (À vendre / À louer…), comme la page d'accueil
// variant "listing" : badge statut (NOUVEAU / PRO…), catégorie et bouton « Voir l'annonce »
export default function AnnonceCard({ a, variant = 'home' }) {
  const { t } = useApp();
  const p = priceParts(a, t.lang);
  const badge = variant === 'home' ? { label: DEAL_LABEL[a.deal] || 'À vendre', cls: 'tag-yellow' } : BADGE[a.badge];
  return (
    <Link href={`/annonces/${a.id}`} className={`ad-card ${a.sold ? 'is-sold' : ''}`}>
      <div className="media">
        <img src={imgSrc(a.images?.[0])} alt={a.title} loading="lazy" />
        {badge && <span className={`tag ${badge.cls}`}>{t(badge.label)}</span>}
        {a.featured && a.badge !== 'une' && <span className="tag tag-feat"><Star size={12} fill="currentColor" /> {t('En vedette')}</span>}
        {a.images?.length > 1 && <span className="ph-count">{t('{n} photos', { n: a.images.length })}</span>}
        {a.sold && <span className="sold-ribbon">{t('Vendu')}</span>}
        <FavButton id={a.id} />
      </div>
      <div className="body">
        {variant === 'listing' && <span className="cat">{t(a.subName || a.categoryName)}</span>}
        <span className="title">{a.title}</span>
        <span className="price">{p.main}{p.sub && <small>{p.sub}</small>}</span>
        {OPTIONS.some((o) => a.options?.[o.key]) && (
          <span className="opt-chips">{OPTIONS.filter((o) => a.options?.[o.key]).map((o) => <i key={o.key}>{t(o.short)}</i>)}</span>
        )}
        <span className={`loc ${variant === 'listing' ? 'green' : ''}`}><MapPin size={14} /> {t(a.city)}</span>
        <span className="ad-meta">
          <span><Eye size={13} /> {t('{n} vues', { n: a.views || 0 })}</span>
          <span>{timeAgo(a.createdAt, t.lang)}</span>
        </span>
        {variant === 'listing' && (
          <span className="cta"><span className="btn btn-yellow btn-block btn-sm">{t('Voir l’annonce')}</span></span>
        )}
      </div>
    </Link>
  );
}
