'use client';

import Link from 'next/link';
import { Fragment, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, Clock, Gauge, Fuel, Phone, ShieldCheck, Ruler, BedDouble, Bath, FileText, Eye, Check, Flag, MessageSquare, Tag, Settings2, Briefcase, CalendarDays, Circle, Star, Truck, Repeat, Percent, Store, BadgeCheck } from 'lucide-react';
import FavButton from '@/components/FavButton';
import ContactModal from '@/components/ContactModal';
import { apiGet } from '@/lib/api';
import { BADGE, OPTIONS, imgSrc, priceParts, timeAgo, accountLabel, waLink } from '@/lib/format';
import { Stars, MapBox, Reviews, ReportModal, ShareBar, WhatsAppIcon } from './Extras';
import { rememberViewed } from '@/lib/recent';

const OPT_ICON = { livraison: Truck, echange: Repeat, negociable: Percent };

const nf = (v) => (typeof v === 'number' ? v.toLocaleString('fr-FR') : v);
const ICONS = { annee: CalendarDays, km: Gauge, carburant: Fuel, boite: Settings2, marque: Tag, surface: Ruler, chambres: BedDouble, sdb: Bath, anneeConstruction: CalendarDays, contrat: FileText, recruteur: Briefcase, niveau: Briefcase, heures: Clock, etat: Tag, age: CalendarDays };
const SHORT = {
  annee: (v) => `Année ${v}`, km: (v) => `${nf(v)} km`, surface: (v) => `${nf(v)} m²`, chambres: (v) => `${v} chambre${v > 1 ? 's' : ''}`,
  sdb: (v) => `${v} salle${v > 1 ? 's' : ''} de bains`, anneeConstruction: (v) => `Construit en ${v}`,
};
/** Valeur affichée d'un attribut (y compris les anciennes valeurs texte). */
const show = (f, v) => (Array.isArray(v) ? v.join(', ') : `${nf(v)}${f?.unit && typeof v === 'number' ? ` ${f.unit}` : ''}`);

export default function AnnonceDetail({ a }) {
  const [idx, setIdx] = useState(0);
  const [tab, setTab] = useState('description');
  const [phone, setPhone] = useState(null);
  const [msgOpen, setMsgOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const fields = a.fields || [];
  const fieldOf = (k) => fields.find((f) => f.key === k);
  const plain = Object.entries(a.attrs || {}).filter(([k, v]) => !Array.isArray(v) && v !== '' && v != null);
  const features = Object.entries(a.attrs || {}).filter(([, v]) => Array.isArray(v) && v.length);
  const s = a.seller;
  const images = a.images?.length ? a.images : [null];
  const p = priceParts(a);
  const badge = BADGE[a.badge];
  const go = (d) => setIdx((i) => (i + d + images.length) % images.length);
  const date = new Date(a.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  useEffect(() => { rememberViewed(a.id); }, [a.id]);
  const wa = phone && waLink(phone, `Bonjour, votre annonce « ${a.title} » sur El Medina est-elle toujours disponible ?`);

  const showPhone = async () => {
    const r = await apiGet(`/api/annonces/${a.id}/phone`, { fallback: { phone: 'Indisponible' } });
    setPhone(r.phone);
  };

  return (
    <>
      <div className="card detail" style={{ marginTop: 14 }}>
        <div className="gallery">
          <div className="thumbs">
            {images.map((src, i) => (
              <button key={i} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} aria-label={`Photo ${i + 1}`}>
                <img src={imgSrc(src)} alt="" />
              </button>
            ))}
          </div>
          <div className="main-img">
            <img src={imgSrc(images[idx])} alt={a.title} />
            {badge && <span className={`tag ${badge.cls}`}>{badge.label}</span>}
            <button className="nav-arrow l" onClick={() => go(-1)} aria-label="Photo précédente"><ChevronLeft size={20} /></button>
            <button className="nav-arrow r" onClick={() => go(1)} aria-label="Photo suivante"><ChevronRight size={20} /></button>
            <span className="counter">{idx + 1} / {images.length}</span>
          </div>
        </div>

        <div>
          <div className="d-chips">
            {s && <span className={`chip ${/pro/i.test(s.type) ? 'chip-pro' : ''}`}>{accountLabel(s.type)}</span>}
            {a.featured && <span className="chip chip-feat"><Star size={13} fill="currentColor" /> En vedette</span>}
            <span className="chip-plain"><Clock size={14} /> {timeAgo(a.createdAt)}</span>
            <span className="chip-plain"><Eye size={14} /> {a.views || 0} vues</span>
          </div>
          {a.sold && <div className="sold-banner"><BadgeCheck size={18} /> Cet article a été vendu{a.soldAt ? ` ${timeAgo(a.soldAt)}` : ''}. Découvrez les annonces similaires ci-dessous.</div>}
          <h1 className="d-title">{a.title}</h1>
          <div className="d-meta">
            <Link href={`/annonces?category=${a.category}`}>{a.categoryName}</Link>
            {a.sub && <> › <Link href={`/annonces?category=${a.category}&sub=${a.sub}`}>{a.subName}</Link></>}
            <span>· Réf. EM-{String(a.id).padStart(5, '0')} · Publiée le {date}</span>
          </div>
          <div className="d-price">{p.main}{p.sub && <small>soit {p.sub}</small>}</div>
          {OPTIONS.some((o) => a.options?.[o.key]) && (
            <div className="d-options">
              {OPTIONS.filter((o) => a.options?.[o.key]).map((o) => { const I = OPT_ICON[o.key]; return <span key={o.key}><I size={16} /> {o.label}</span>; })}
            </div>
          )}
          <div className="d-attrs">
            <div><MapPin size={18} /> {a.city}{a.coords && <a href="#carte" className="d-maplink">Voir la carte</a>}</div>
            {plain.slice(0, 5).map(([k, v]) => {
              const I = ICONS[k] || Tag;
              return <div key={k}><I size={18} /> {SHORT[k] && typeof v === 'number' ? SHORT[k](v) : show(fieldOf(k), v)}</div>;
            })}
          </div>

          {!a.sold && (phone ? (
            <div className="d-call">
              {/\d{6,}/.test(phone.replace(/\D/g, '')) ? (
                <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="btn btn-yellow btn-lg"><Phone size={18} /> {phone}</a>
              ) : <span className="btn btn-soft btn-lg"><Phone size={18} /> {phone}</span>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-lg btn-wa"><WhatsAppIcon /> WhatsApp</a>}
            </div>
          ) : (
            <button className="btn btn-yellow btn-lg btn-block" onClick={showPhone}><Phone size={18} /> Afficher le numéro</button>
          ))}
          <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
            {!a.sold && <button className="btn btn-navy btn-lg" style={{ flex: 1 }} onClick={() => setMsgOpen(true)}><MessageSquare size={18} /> Envoyer un message</button>}
            <FavButton id={a.id} className="static" />
          </div>
          <ShareBar title={a.title} />
          <button type="button" className="report-link" onClick={() => setReportOpen(true)}><Flag size={15} /> Signaler un abus</button>

          {s && (
            <div className="seller-card">
              <div className="sc-top">
                <span className="av">{s.avatar ? <img src={s.avatar} alt="" referrerPolicy="no-referrer" /> : s.name[0]}<i className={s.online ? 'on' : ''} aria-hidden="true" /></span>
                <div>
                  <b>{s.name}</b>
                  {s.rating?.count > 0 ? <a href="#avis" className="sc-rating"><Stars value={s.rating.avg} size={14} /> {s.rating.avg.toFixed(1)} ({s.rating.count})</a> : <span className="muted">Pas encore d’avis</span>}
                </div>
              </div>
              <ul className="sc-facts">
                <li><span>Membre depuis</span><b>{timeAgo(s.createdAt).replace('il y a ', '') || s.since}</b></li>
                <li><span>Type de compte</span><b>{accountLabel(s.type)}</b></li>
                <li><span>Statut</span><b className={s.online ? 'green' : ''}><Circle size={9} fill="currentColor" /> {s.online ? 'En ligne' : s.lastSeen ? `Vu ${timeAgo(s.lastSeen)}` : 'Hors ligne'}</b></li>
              </ul>
              <Link href={`/vendeur/${s.id}`} className="btn btn-outline btn-block btn-sm"><Store size={15} /> Voir la boutique du vendeur ({s.annonces})</Link>
            </div>
          )}
          <div className="safety">
            <ShieldCheck size={18} /> <span>Ne versez jamais d’acompte avant d’avoir vu le bien. <Link href="/aide">Nos conseils</Link></span>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="tabs" role="tablist">
          {[['description', 'Description'], ['caracteristiques', 'Caractéristiques'], ['vendeur', 'Vendeur']].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        <div className="tab-body">
          {tab === 'description' && (a.description || 'Aucune description.')}
          {tab === 'caracteristiques' && (
            <>
              <dl className="recap">
                <dt>Catégorie</dt><dd>{a.categoryName}{a.subName ? ` › ${a.subName}` : ''}</dd>
                <dt>Localisation</dt><dd>{a.city}{a.wilaya && a.wilaya !== a.city ? `, ${a.wilaya}` : ''}</dd>
                {plain.map(([k, v]) => (<Fragment key={k}><dt>{fieldOf(k)?.label || k}</dt><dd>{show(fieldOf(k), v)}</dd></Fragment>))}
                <dt>Vues</dt><dd>{a.views}</dd>
              </dl>
              {features.map(([k, v]) => (
                <div key={k} className="feat-list">
                  <h3>{fieldOf(k)?.label || 'Caractéristiques'}</h3>
                  <ul>{v.map((x) => <li key={x}><Check size={16} /> {x}</li>)}</ul>
                </div>
              ))}
            </>
          )}
          {tab === 'vendeur' && s && `${s.name} — compte ${accountLabel(s.type).toLowerCase()}, membre depuis ${s.since}. ${s.annonces} annonce(s) en ligne.`}
        </div>
      </div>

      {features.length > 0 && tab !== 'caracteristiques' && (
        <div className="card feat-card">
          {features.map(([k, v]) => (
            <div key={k} className="feat-list">
              <h3>{fieldOf(k)?.label || 'Caractéristiques'}</h3>
              <ul>{v.map((x) => <li key={x}><Check size={16} /> {x}</li>)}</ul>
            </div>
          ))}
        </div>
      )}

      <div className={`detail-more ${a.featuredList?.length ? '' : 'solo'}`}>
        <div>
          <MapBox coords={a.coords} city={a.city} wilaya={a.wilaya} precise={a.preciseLocation} />
          <Reviews annonceId={a.id} ownerId={a.ownerId} />
        </div>
        {a.featuredList?.length > 0 && (
          <aside className="card feat-side">
            <h2>Annonces en vedette</h2>
            {a.featuredList.map((f) => {
              const fp = priceParts(f);
              return (
                <Link key={f.id} href={`/annonces/${f.id}`} className="fs-item">
                  <img src={imgSrc(f.images?.[0])} alt="" loading="lazy" />
                  <span><b>{f.title}</b><small><MapPin size={12} /> {f.city}</small><em>{fp.main}</em></span>
                </Link>
              );
            })}
          </aside>
        )}
      </div>

      {reportOpen && <ReportModal annonce={a} onClose={() => setReportOpen(false)} />}
      {msgOpen && <ContactModal target={{ annonceId: a.id }} title={a.title} defaultText={`Bonjour, votre annonce « ${a.title} » est-elle toujours disponible ?`} onClose={() => setMsgOpen(false)} />}
    </>
  );
}
