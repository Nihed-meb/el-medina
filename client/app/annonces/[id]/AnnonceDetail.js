'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect, useState } from 'react';
import { useApp } from '@/components/AppProvider';
import { ChevronLeft, ChevronRight, MapPin, Clock, Gauge, Fuel, Phone, ShieldCheck, Ruler, BedDouble, Bath, FileText, Eye, Check, Flag, MessageSquare, Tag, Settings2, Briefcase, CalendarDays, Circle, Star, Truck, Repeat, Percent, Store, BadgeCheck, Pencil, Trash2, RotateCcw, LayoutDashboard } from 'lucide-react';
import FavButton from '@/components/FavButton';
import ContactModal from '@/components/ContactModal';
import { apiGet, apiSend } from '@/lib/api';
import Confirm from '@/components/ConfirmDialog';
import { BADGE, OPTIONS, imgSrc, priceParts, timeAgo, accountLabel, waLink, fmtDate, fmtNum } from '@/lib/format';
import { Stars, MapBox, Reviews, ReportModal, ShareBar, WhatsAppIcon } from './Extras';
import { rememberViewed } from '@/lib/recent';

const OPT_ICON = { livraison: Truck, echange: Repeat, negociable: Percent };

const nf = (v, lang) => (typeof v === 'number' ? fmtNum(v, lang) : v);
const ICONS = { annee: CalendarDays, km: Gauge, carburant: Fuel, boite: Settings2, marque: Tag, surface: Ruler, chambres: BedDouble, sdb: Bath, anneeConstruction: CalendarDays, contrat: FileText, recruteur: Briefcase, niveau: Briefcase, heures: Clock, etat: Tag, age: CalendarDays };
const SHORT = {
  annee: (v, t) => t('Année {v}', { v }), km: (v, t) => `${nf(v, t.lang)} ${t('km')}`, surface: (v, t) => `${nf(v, t.lang)} ${t('m²')}`,
  chambres: (v, t) => t(v > 1 ? '{v} chambres' : '{v} chambre', { v }),
  sdb: (v, t) => t(v > 1 ? '{v} salles de bains' : '{v} salle de bains', { v }), anneeConstruction: (v, t) => t('Construit en {v}', { v }),
};
/** Valeur affichée d'un attribut (y compris les anciennes valeurs texte). */
const show = (f, v, t) => (Array.isArray(v) ? v.map((x) => t(x)).join(', ') : `${typeof v === 'number' ? nf(v, t.lang) : t(v)}${f?.unit && typeof v === 'number' ? ` ${t(f.unit)}` : ''}`);

/** Panneau réservé au propriétaire : modifier, marquer vendu, supprimer. */
function OwnerPanel({ a }) {
  const { t } = useApp();
  const router = useRouter();
  const [sold, setSold] = useState(!!a.sold);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const online = (a.status || 'online') === 'online';
  const toggleSold = async () => {
    setErr('');
    try { const r = await apiSend(`/api/annonces/${a.id}/sold`, { body: { sold: !sold } }); setSold(!!r.sold); router.refresh(); }
    catch (e) { setErr(e.message); }
  };
  const remove = async () => {
    setBusy(true); setErr('');
    try { await apiSend(`/api/annonces/${a.id}`, { method: 'DELETE' }); router.replace('/mon-compte?tab=annonces'); }
    catch (e) { setErr(e.message); setBusy(false); setAsk(false); }
  };
  return (
    <div className="owner-panel">
      <b><LayoutDashboard size={16} /> {t('C’est votre annonce')}</b>
      <div className="owner-btns">
        <Link href={`/publier?edit=${a.id}`} className="btn btn-outline btn-sm"><Pencil size={15} /> {t('Modifier')}</Link>
        {online && <button type="button" className="btn btn-outline btn-sm" onClick={toggleSold}>{sold ? <><RotateCcw size={15} /> {t('Remettre en vente')}</> : <><BadgeCheck size={15} /> {t('Marquer comme vendu')}</>}</button>}
        <button type="button" className="btn btn-danger-soft btn-sm" onClick={() => setAsk(true)}><Trash2 size={15} /> {t('Supprimer')}</button>
      </div>
      <Link href="/mon-compte?tab=annonces" className="owner-link">{t('Gérer toutes mes annonces')}</Link>
      {err && <div className="msg err" role="alert">{err}</div>}
      {ask && <Confirm title={t('Supprimer définitivement l’annonce « {title} » ?', { title: a.title })} text={t('Les photos, les avis et les statistiques associés seront aussi effacés. Cette action est irréversible.')} busy={busy} onOk={remove} onClose={() => setAsk(false)} />}
    </div>
  );
}

export default function AnnonceDetail({ a }) {
  const { t, user } = useApp();
  const mine = !!user && user.id === a.ownerId;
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
  const p = priceParts(a, t.lang);
  const badge = BADGE[a.badge];
  const go = (d) => setIdx((i) => (i + d + images.length) % images.length);
  const date = fmtDate(a.createdAt, t.lang);

  useEffect(() => { rememberViewed(a.id); }, [a.id]);
  const wa = phone && waLink(phone, t('Bonjour, votre annonce « {title} » sur El Medina est-elle toujours disponible ?', { title: a.title }));

  const showPhone = async () => {
    const r = await apiGet(`/api/annonces/${a.id}/phone`, { fallback: { phone: 'Indisponible' } });
    setPhone(t(r.phone));
  };

  return (
    <>
      <div className="card detail" style={{ marginTop: 14 }}>
        <div className="gallery">
          <div className="thumbs">
            {images.map((src, i) => (
              <button key={i} className={i === idx ? 'on' : ''} onClick={() => setIdx(i)} aria-label={t('Photo {n}', { n: i + 1 })}>
                <img src={imgSrc(src)} alt="" />
              </button>
            ))}
          </div>
          <div className="main-img">
            <img src={imgSrc(images[idx])} alt={a.title} />
            {badge && <span className={`tag ${badge.cls}`}>{t(badge.label)}</span>}
            <button className="nav-arrow l" onClick={() => go(-1)} aria-label={t('Photo précédente')}><ChevronLeft size={20} /></button>
            <button className="nav-arrow r" onClick={() => go(1)} aria-label={t('Photo suivante')}><ChevronRight size={20} /></button>
            <span className="counter">{idx + 1} / {images.length}</span>
          </div>
        </div>

        <div>
          <div className="d-chips">
            {s && <span className={`chip ${/pro/i.test(s.type) ? 'chip-pro' : ''}`}>{accountLabel(s.type, t.lang)}</span>}
            {a.featured && <span className="chip chip-feat"><Star size={13} fill="currentColor" /> {t('En vedette')}</span>}
            <span className="chip-plain"><Clock size={14} /> {timeAgo(a.createdAt, t.lang)}</span>
            <span className="chip-plain"><Eye size={14} /> {t('{n} vues', { n: a.views || 0 })}</span>
          </div>
          {a.sold && <div className="sold-banner"><BadgeCheck size={18} /> {t('Cet article a été vendu.')} {t('Découvrez les annonces similaires ci-dessous.')}</div>}
          <h1 className="d-title">{a.title}</h1>
          <div className="d-meta">
            <Link href={`/annonces?category=${a.category}`}>{t(a.categoryName)}</Link>
            {a.sub && <> › <Link href={`/annonces?category=${a.category}&sub=${a.sub}`}>{t(a.subName)}</Link></>}
            <span>· {t('Réf.')} EM-{String(a.id).padStart(5, '0')} · {t('Publiée le {date}', { date })}</span>
          </div>
          <div className="d-price">{p.main}{p.sub && <small>{t('soit {v}', { v: p.sub })}</small>}</div>
          {OPTIONS.some((o) => a.options?.[o.key]) && (
            <div className="d-options">
              {OPTIONS.filter((o) => a.options?.[o.key]).map((o) => { const I = OPT_ICON[o.key]; return <span key={o.key}><I size={16} /> {t(o.label)}</span>; })}
            </div>
          )}
          <div className="d-attrs">
            <div><MapPin size={18} /> {t(a.city)}{a.coords && <a href="#carte" className="d-maplink">{t('Voir la carte')}</a>}</div>
            {plain.slice(0, 5).map(([k, v]) => {
              const I = ICONS[k] || Tag;
              return <div key={k}><I size={18} /> {SHORT[k] && typeof v === 'number' ? SHORT[k](v, t) : show(fieldOf(k), v, t)}</div>;
            })}
          </div>

          {mine && <OwnerPanel a={a} />}
          {!mine && !a.sold && (phone ? (
            <div className="d-call">
              {/\d{6,}/.test(phone.replace(/\D/g, '')) ? (
                <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="btn btn-yellow btn-lg"><Phone size={18} /> {phone}</a>
              ) : <span className="btn btn-soft btn-lg"><Phone size={18} /> {phone}</span>}
              {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-lg btn-wa"><WhatsAppIcon /> WhatsApp</a>}
            </div>
          ) : (
            <button className="btn btn-yellow btn-lg btn-block" onClick={showPhone}><Phone size={18} /> {t('Afficher le numéro')}</button>
          ))}
          {!mine && (
            <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
              {!a.sold && <button className="btn btn-navy btn-lg" style={{ flex: 1 }} onClick={() => setMsgOpen(true)}><MessageSquare size={18} /> {t('Envoyer un message')}</button>}
              <FavButton id={a.id} className="static" />
            </div>
          )}
          <ShareBar title={a.title} />
          {!mine && <button type="button" className="report-link" onClick={() => setReportOpen(true)}><Flag size={15} /> {t('Signaler un abus')}</button>}

          {s && (
            <div className="seller-card">
              <div className="sc-top">
                <span className="av">{s.avatar ? <img src={s.avatar} alt="" referrerPolicy="no-referrer" /> : s.name[0]}<i className={s.online ? 'on' : ''} aria-hidden="true" /></span>
                <div>
                  <b>{s.name}</b>
                  {s.rating?.count > 0 ? <a href="#avis" className="sc-rating"><Stars value={s.rating.avg} size={14} /> {s.rating.avg.toFixed(1)} ({s.rating.count})</a> : <span className="muted">{t('Pas encore d’avis')}</span>}
                </div>
              </div>
              <ul className="sc-facts">
                <li><span>{t('Membre depuis')}</span><b>{s.createdAt ? fmtDate(s.createdAt, t.lang, { month: 'long', year: 'numeric' }) : s.since}</b></li>
                <li><span>{t('Type de compte')}</span><b>{accountLabel(s.type, t.lang)}</b></li>
                <li><span>{t('Statut')}</span><b className={s.online ? 'green' : ''}><Circle size={9} fill="currentColor" /> {s.online ? t('En ligne') : s.lastSeen ? t('Vu {when}', { when: timeAgo(s.lastSeen, t.lang) }) : t('Hors ligne')}</b></li>
              </ul>
              <Link href={`/vendeur/${s.id}`} className="btn btn-outline btn-block btn-sm"><Store size={15} /> {t('Voir la boutique du vendeur')} ({s.annonces})</Link>
            </div>
          )}
          <div className="safety">
            <ShieldCheck size={18} /> <span>{t('Ne versez jamais d’acompte avant d’avoir vu le bien.')} <Link href="/aide">{t('Nos conseils')}</Link></span>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 20 }}>
        <div className="tabs" role="tablist">
          {[['description', 'Description'], ['caracteristiques', 'Caractéristiques'], ['vendeur', 'Vendeur']].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(l)}</button>
          ))}
        </div>
        <div className="tab-body">
          {tab === 'description' && (a.description || t('Aucune description.'))}
          {tab === 'caracteristiques' && (
            <>
              <dl className="recap">
                <dt>{t('Catégorie')}</dt><dd>{t(a.categoryName)}{a.subName ? ` › ${t(a.subName)}` : ''}</dd>
                <dt>{t('Localisation')}</dt><dd>{t(a.city)}{a.wilaya && a.wilaya !== a.city ? `, ${t(a.wilaya)}` : ''}</dd>
                {plain.map(([k, v]) => (<Fragment key={k}><dt>{t(fieldOf(k)?.label || k)}</dt><dd>{show(fieldOf(k), v, t)}</dd></Fragment>))}
                <dt>{t('Vues')}</dt><dd>{a.views}</dd>
              </dl>
              {features.map(([k, v]) => (
                <div key={k} className="feat-list">
                  <h3>{t(fieldOf(k)?.label || 'Caractéristiques')}</h3>
                  <ul>{v.map((x) => <li key={x}><Check size={16} /> {t(x)}</li>)}</ul>
                </div>
              ))}
            </>
          )}
          {tab === 'vendeur' && s && t('{name} — compte {type}, membre depuis {since}. {n} annonce(s) en ligne.', { name: s.name, type: accountLabel(s.type, t.lang).toLowerCase(), since: s.since, n: s.annonces })}
        </div>
      </div>

      {features.length > 0 && tab !== 'caracteristiques' && (
        <div className="card feat-card">
          {features.map(([k, v]) => (
            <div key={k} className="feat-list">
              <h3>{t(fieldOf(k)?.label || 'Caractéristiques')}</h3>
              <ul>{v.map((x) => <li key={x}><Check size={16} /> {t(x)}</li>)}</ul>
            </div>
          ))}
        </div>
      )}

      <div className={`detail-more ${a.featuredList?.length ? '' : 'solo'}`}>
        <div>
          <MapBox coords={a.coords} city={t(a.city)} wilaya={t(a.wilaya)} precise={a.preciseLocation} />
          <Reviews annonceId={a.id} ownerId={a.ownerId} />
        </div>
        {a.featuredList?.length > 0 && (
          <aside className="card feat-side">
            <h2>{t('Annonces en vedette')}</h2>
            {a.featuredList.map((f) => {
              const fp = priceParts(f, t.lang);
              return (
                <Link key={f.id} href={`/annonces/${f.id}`} className="fs-item">
                  <img src={imgSrc(f.images?.[0])} alt="" loading="lazy" />
                  <span><b>{f.title}</b><small><MapPin size={12} /> {t(f.city)}</small><em>{fp.main}</em></span>
                </Link>
              );
            })}
          </aside>
        )}
      </div>

      {reportOpen && <ReportModal annonce={a} onClose={() => setReportOpen(false)} />}
      {msgOpen && <ContactModal target={{ annonceId: a.id }} title={a.title} defaultText={t('Bonjour, votre annonce « {title} » est-elle toujours disponible ?', { title: a.title })} onClose={() => setMsgOpen(false)} />}
    </>
  );
}
