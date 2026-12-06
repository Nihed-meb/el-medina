'use client';

import Link from 'next/link';
import { Fragment, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin, Clock, Plus, Fuel, Phone, ShieldCheck, Ruler, Home, FileText } from 'lucide-react';
import FavButton from '@/components/FavButton';
import ContactModal from '@/components/ContactModal';
import { apiGet } from '@/lib/api';
import { BADGE, imgSrc, priceParts } from '@/lib/format';

const ATTRS = {
  annee: { icon: Clock, fmt: (v) => `Année ${v}` },
  km: { icon: Plus, fmt: (v) => `${v} km` },
  carburant: { icon: Fuel, fmt: (v) => v },
  surface: { icon: Ruler, fmt: (v) => v },
  pieces: { icon: Home, fmt: (v) => v },
  contrat: { icon: FileText, fmt: (v) => v },
};

export default function AnnonceDetail({ a }) {
  const [idx, setIdx] = useState(0);
  const [tab, setTab] = useState('description');
  const [phone, setPhone] = useState(null);
  const [msgOpen, setMsgOpen] = useState(false);
  const images = a.images?.length ? a.images : [null];
  const p = priceParts(a);
  const badge = BADGE[a.badge];
  const go = (d) => setIdx((i) => (i + d + images.length) % images.length);
  const date = new Date(a.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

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
          <div className="d-meta">
            <Link href={`/annonces?category=${a.category}`}>{a.categoryName}</Link> · <span>Réf. EM-{String(a.id).padStart(5, '0')}</span> · <span>Publiée le {date}</span>
          </div>
          <h1 className="d-title">{a.title}</h1>
          <div className="d-price">{p.main}{p.sub && <small>soit {p.sub}</small>}</div>
          <div className="d-attrs">
            <div><MapPin size={18} /> {a.city}</div>
            {Object.entries(a.attrs || {}).map(([k, v]) => {
              const m = ATTRS[k];
              if (!m) return null;
              const I = m.icon;
              return <div key={k}><I size={18} /> {m.fmt(v)}</div>;
            })}
          </div>

          {phone ? (
            <a href={`tel:${phone.replace(/\s/g, '')}`} className="btn btn-yellow btn-lg btn-block"><Phone size={18} /> {phone}</a>
          ) : (
            <button className="btn btn-yellow btn-lg btn-block" onClick={showPhone}><Phone size={18} /> Afficher le numéro</button>
          )}
          <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
            <button className="btn btn-yellow btn-lg" style={{ flex: 1 }} onClick={() => setMsgOpen(true)}>Envoyer un message</button>
            <FavButton id={a.id} className="static" />
          </div>

          {a.seller && (
            <div className="seller-box">
              <span className="av">{a.seller.name[0]}</span>
              <div>
                <b>{a.seller.name}</b>
                <span>{a.seller.type} · membre depuis {a.seller.since}</span>
              </div>
              <Link href={`/annonces?owner=${a.seller.id}`}>Ses annonces</Link>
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
            <dl className="recap">
              <dt>Catégorie</dt><dd>{a.categoryName}</dd>
              <dt>Localisation</dt><dd>{a.city}{a.wilaya && a.wilaya !== a.city ? `, ${a.wilaya}` : ''}</dd>
              {Object.entries(a.attrs || {}).map(([k, v]) => (<Fragment key={k}><dt style={{ textTransform: 'capitalize' }}>{k}</dt><dd>{v}</dd></Fragment>))}
              <dt>Vues</dt><dd>{a.views}</dd>
            </dl>
          )}
          {tab === 'vendeur' && a.seller && `${a.seller.name} — ${a.seller.type}, membre depuis ${a.seller.since}.`}
        </div>
      </div>

      {msgOpen && <ContactModal target={{ annonceId: a.id }} title={a.title} defaultText={`Bonjour, votre annonce « ${a.title} » est-elle toujours disponible ?`} onClose={() => setMsgOpen(false)} />}
    </>
  );
}
