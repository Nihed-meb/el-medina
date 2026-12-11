'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Flag, Star, Trash2, X, MapPin, ExternalLink, Share2, Link2, Facebook } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { apiGet, apiSend } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { useBotGuard } from '@/lib/botguard';

/** Étoiles en lecture seule (note sur 5, demi-étoiles arrondies). */
export function Stars({ value = 0, size = 16 }) {
  const { t } = useApp();
  return (
    <span className="stars" aria-label={t('{v} sur 5', { v: value })}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={value >= n - 0.25 ? 'on' : ''} fill={value >= n - 0.25 ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

/** Carte OpenStreetMap centrée sur la wilaya (pas de clé ni de script tiers). */
export function MapBox({ coords, city, wilaya, precise = false }) {
  const { t } = useApp();
  if (!coords) return null;
  const [lat, lon] = coords;
  const d = precise ? 0.03 : 0.12;
  const bbox = [lon - d, lat - d * 0.7, lon + d, lat + d * 0.7].map((n) => n.toFixed(4)).join('%2C');
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;
  const link = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=12/${lat}/${lon}`;
  return (
    <div className="card map-card" id="carte">
      <div className="map-head">
        <h2><MapPin size={20} /> {t('Emplacement')}</h2>
        <a href={link} target="_blank" rel="noopener noreferrer">{t('Voir la carte')} <ExternalLink size={14} /></a>
      </div>
      <p className="muted">{city}{wilaya && wilaya !== city ? `, ${wilaya}` : ''}{precise ? '' : ` · ${t('position approximative (wilaya)')}`}</p>
      <iframe title={t('Carte : {city}', { city })} src={src} loading="lazy" referrerPolicy="no-referrer" />
    </div>
  );
}

/** Avis : note + commentaire. Les visiteurs peuvent publier en tant qu'invité. */
export function Reviews({ annonceId, ownerId }) {
  const { user, t } = useApp();
  const bot = useBotGuard();
  const [data, setData] = useState(null);
  const [form, setForm] = useState({ rating: 0, comment: '', name: '' });
  const [hover, setHover] = useState(0);
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => apiGet(`/api/annonces/${annonceId}/reviews`, { fallback: { items: [], count: 0, avg: 0 } }).then(setData), [annonceId]);
  useEffect(() => { load(); }, [load]);

  const isOwner = user && user.id === ownerId;
  const already = data?.items.some((r) => r.mine);

  const submit = async (e) => {
    e.preventDefault();
    setState(null);
    if (!form.rating) return setState({ ok: false, text: t('Choisissez une note de 1 à 5 étoiles.') });
    setBusy(true);
    try {
      await apiSend(`/api/annonces/${annonceId}/reviews`, { body: { rating: form.rating, comment: form.comment, ...(user ? {} : { name: form.name }), ...bot.guard() } });
      setForm({ rating: 0, comment: '', name: '' });
      setState({ ok: true, text: t('Merci ! Votre avis est publié.') });
      load();
    } catch (err) { setState({ ok: false, text: err.message }); }
    setBusy(false);
  };

  const remove = async (id) => {
    if (!confirm('Supprimer cet avis ?')) return;
    try { await apiSend(`/api/reviews/${id}`, { method: 'DELETE' }); load(); } catch (err) { alert(err.message); }
  };

  return (
    <div className="card reviews" id="avis">
      <div className="rv-head">
        <h2>{t('Avis')}</h2>
        {data?.count > 0 && <span className="rv-sum"><Stars value={data.avg} /> <b>{data.avg.toFixed(1)}</b> <span className="muted">({t('{n} avis', { n: data.count })})</span></span>}
      </div>

      {!isOwner && !already && (
        <form className="rv-form" onSubmit={submit}>
          {bot.field}
          <h3>{t('Écrire un avis')}</h3>
          <div className="rv-pick" role="radiogroup" aria-label={t('Votre note')} onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={form.rating === n} aria-label={t(n > 1 ? '{n} étoiles' : '{n} étoile', { n })}
                className={(hover || form.rating) >= n ? 'on' : ''} onMouseEnter={() => setHover(n)} onClick={() => setForm({ ...form, rating: n })}>
                <Star size={26} fill={(hover || form.rating) >= n ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
          {!user && (
            <>
              <label className="label" htmlFor="rv-name">{t('Votre nom (publier en tant qu’invité)')}</label>
              <input id="rv-name" className="input" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </>
          )}
          <label className="label" htmlFor="rv-comment">{t('Votre avis compte')}</label>
          <textarea id="rv-comment" className="textarea" rows={4} minLength={10} maxLength={500} required value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} placeholder={t('Votre expérience avec ce vendeur ou cette annonce…')} />
          <div className="rv-foot">
            <span className="muted">{t('Minimum 10 caractères')} · {form.comment.length}/500</span>
            <button className="btn btn-yellow" disabled={busy}>{busy ? t('Envoi…') : t('Soumettre l’avis')}</button>
          </div>
          {!user && <p className="hint"><Link href="/connexion">{t('Connectez-vous')}</Link> {t('pour publier avec votre compte.')}</p>}
          {state && <div className={`msg ${state.ok ? 'ok' : 'err'}`} role="status">{state.text}</div>}
        </form>
      )}
      {state?.ok && already && <div className="msg ok" role="status">{state.text}</div>}

      {data && data.items.length === 0 && <p className="muted">{t('Aucun avis pour le moment. Soyez le premier à donner le vôtre.')}</p>}
      <ul className="rv-list">
        {data?.items.map((r) => (
          <li key={r.id}>
            <span className="av">{r.avatar ? <img src={r.avatar} alt="" referrerPolicy="no-referrer" /> : r.author[0]}</span>
            <div>
              <div className="rv-top"><b>{r.guest && r.author === 'Invité' ? t('Invité') : r.author}</b>{r.guest && <span className="chip">{t('Invité')}</span>}<Stars value={r.rating} size={14} /><span className="muted">{timeAgo(r.createdAt, t.lang)}</span></div>
              <p>{r.comment}</p>
            </div>
            {(r.mine || user?.role === 'admin') && <button type="button" className="rv-del" onClick={() => remove(r.id)} aria-label={t('Supprimer l’avis')}><Trash2 size={16} /></button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

const REASONS = ['Arnaque ou fraude', 'Annonce en double', 'Mauvaise catégorie', 'Contenu interdit ou choquant', 'Produit déjà vendu', 'Autre'];

/** « Signaler un abus » : arrive dans la boîte de contact de l'administration. */
export function ReportModal({ annonce, onClose }) {
  const { user, t } = useApp();
  const bot = useBotGuard();
  const [form, setForm] = useState({ reason: '', message: '', email: '' });
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const first = useRef(null);

  useEffect(() => {
    first.current?.focus();
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [onClose]);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiSend(`/api/annonces/${annonce.id}/report`, { body: { reason: form.reason, message: form.message, ...(user ? {} : { email: form.email }), ...bot.guard() } });
      setState({ ok: true });
    } catch (err) { setState({ ok: false, text: err.message }); }
    setBusy(false);
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal cm" role="dialog" aria-modal="true" aria-labelledby="rp-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cm-close" onClick={onClose} aria-label={t('Fermer')}><X size={18} /></button>
        {state?.ok ? (
          <div className="cm-done">
            <span className="ic"><CheckCircle2 size={34} /></span>
            <h3 id="rp-title">{t('Signalement envoyé')}</h3>
            <p className="muted">{t('Merci. Notre équipe va examiner cette annonce rapidement.')}</p>
            <div className="cm-actions"><button type="button" className="btn btn-yellow" onClick={onClose}>{t('Fermer')}</button></div>
          </div>
        ) : (
          <form onSubmit={submit}>
            {bot.field}
            <span className="cm-kicker rp"><Flag size={15} /> {t('Signaler un abus')}</span>
            <h3 id="rp-title">{annonce.title}</h3>
            <fieldset className="rp-reasons">
              <legend className="label">{t('Motif')}</legend>
              {REASONS.map((r, i) => (
                <label key={r} className={`check-row ${form.reason === r ? 'on' : ''}`}>
                  <input ref={i === 0 ? first : undefined} type="radio" name="reason" value={r} checked={form.reason === r} onChange={() => setForm({ ...form, reason: r })} required /> {t(r)}
                </label>
              ))}
            </fieldset>
            {!user && (
              <>
                <label className="label" htmlFor="rp-email">{t('Votre e-mail')}</label>
                <input id="rp-email" className="input" type="email" required maxLength={120} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
              </>
            )}
            <label className="label" htmlFor="rp-msg">{t('Précisions (facultatif)')}</label>
            <textarea id="rp-msg" className="textarea" rows={3} maxLength={1000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            {state && <div className="msg err" role="alert">{state.text}</div>}
            <div className="cm-actions">
              <button type="button" className="btn btn-outline" onClick={onClose}>{t('Annuler')}</button>
              <button className="btn btn-yellow" disabled={busy}>{busy ? t('Envoi…') : t('Envoyer le signalement')}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/** Logo WhatsApp (absent de lucide). */
export function WhatsAppIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.17-1.5A9.9 9.9 0 1 0 12.04 2Zm0 18.1a8.2 8.2 0 0 1-4.18-1.15l-.3-.18-3.07.89.9-2.99-.2-.31a8.2 8.2 0 1 1 6.85 3.74Zm4.5-6.14c-.25-.12-1.46-.72-1.69-.8-.23-.08-.39-.12-.55.12-.17.25-.64.8-.78.97-.14.16-.29.18-.53.06a6.7 6.7 0 0 1-3.32-2.9c-.25-.43.25-.4.72-1.33.08-.16.04-.3-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.74 2.74 0 0 0-.86 2.04 4.76 4.76 0 0 0 1 2.53 10.9 10.9 0 0 0 4.17 3.68c1.55.67 2.16.73 2.94.61.47-.07 1.46-.6 1.67-1.18.2-.58.2-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

/** Partager l'annonce : WhatsApp, Facebook, copier le lien (et partage natif du téléphone). */
export function ShareBar({ title }) {
  const { t } = useApp();
  const [url, setUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [native, setNative] = useState(false);
  useEffect(() => { setUrl(window.location.href.split('#')[0]); setNative(typeof navigator.share === 'function'); }, []);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* presse-papiers refusé */ }
  };
  const enc = encodeURIComponent;
  return (
    <div className="share-bar" aria-label={t('Partager l’annonce')}>
      <span>{t('Partager :')}</span>
      <a href={`https://wa.me/?text=${enc(`${title} ${url}`)}`} target="_blank" rel="noopener noreferrer" className="sh-wa" aria-label={t('Partager sur WhatsApp')}><WhatsAppIcon size={17} /></a>
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${enc(url)}`} target="_blank" rel="noopener noreferrer" className="sh-fb" aria-label={t('Partager sur Facebook')}><Facebook size={17} /></a>
      <button type="button" onClick={copy} aria-label={t('Copier le lien')}>{copied ? <CheckCircle2 size={17} /> : <Link2 size={17} />}</button>
      {native && <button type="button" onClick={() => navigator.share({ title, url }).catch(() => {})} aria-label={t('Plus d’options de partage')}><Share2 size={17} /></button>}
      {copied && <em role="status">{t('Lien copié')}</em>}
    </div>
  );
}
