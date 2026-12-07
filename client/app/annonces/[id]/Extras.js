'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Flag, Star, Trash2, X, MapPin, ExternalLink } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { apiGet, apiSend } from '@/lib/api';
import { timeAgo } from '@/lib/format';

/** Étoiles en lecture seule (note sur 5, demi-étoiles arrondies). */
export function Stars({ value = 0, size = 16 }) {
  return (
    <span className="stars" aria-label={`${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={value >= n - 0.25 ? 'on' : ''} fill={value >= n - 0.25 ? 'currentColor' : 'none'} />
      ))}
    </span>
  );
}

/** Carte OpenStreetMap centrée sur la wilaya (pas de clé ni de script tiers). */
export function MapBox({ coords, city, wilaya, precise = false }) {
  if (!coords) return null;
  const [lat, lon] = coords;
  const d = precise ? 0.03 : 0.12;
  const bbox = [lon - d, lat - d * 0.7, lon + d, lat + d * 0.7].map((n) => n.toFixed(4)).join('%2C');
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`;
  const link = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=12/${lat}/${lon}`;
  return (
    <div className="card map-card" id="carte">
      <div className="map-head">
        <h2><MapPin size={20} /> Emplacement</h2>
        <a href={link} target="_blank" rel="noopener noreferrer">Voir la carte <ExternalLink size={14} /></a>
      </div>
      <p className="muted">{city}{wilaya && wilaya !== city ? `, ${wilaya}` : ''}{precise ? '' : ' · position approximative (wilaya)'}</p>
      <iframe title={`Carte : ${city}`} src={src} loading="lazy" referrerPolicy="no-referrer" />
    </div>
  );
}

/** Avis : note + commentaire. Les visiteurs peuvent publier en tant qu'invité. */
export function Reviews({ annonceId, ownerId }) {
  const { user } = useApp();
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
    if (!form.rating) return setState({ ok: false, text: 'Choisissez une note de 1 à 5 étoiles.' });
    setBusy(true);
    try {
      await apiSend(`/api/annonces/${annonceId}/reviews`, { body: { rating: form.rating, comment: form.comment, ...(user ? {} : { name: form.name }) } });
      setForm({ rating: 0, comment: '', name: '' });
      setState({ ok: true, text: 'Merci ! Votre avis est publié.' });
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
        <h2>Avis</h2>
        {data?.count > 0 && <span className="rv-sum"><Stars value={data.avg} /> <b>{data.avg.toFixed(1)}</b> <span className="muted">({data.count} avis)</span></span>}
      </div>

      {!isOwner && !already && (
        <form className="rv-form" onSubmit={submit}>
          <h3>Écrire un avis</h3>
          <div className="rv-pick" role="radiogroup" aria-label="Votre note" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={form.rating === n} aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
                className={(hover || form.rating) >= n ? 'on' : ''} onMouseEnter={() => setHover(n)} onClick={() => setForm({ ...form, rating: n })}>
                <Star size={26} fill={(hover || form.rating) >= n ? 'currentColor' : 'none'} />
              </button>
            ))}
          </div>
          {!user && (
            <>
              <label className="label" htmlFor="rv-name">Votre nom (publier en tant qu’invité)</label>
              <input id="rv-name" className="input" maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </>
          )}
          <label className="label" htmlFor="rv-comment">Votre avis compte</label>
          <textarea id="rv-comment" className="textarea" rows={4} minLength={10} maxLength={500} required value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} placeholder="Votre expérience avec ce vendeur ou cette annonce…" />
          <div className="rv-foot">
            <span className="muted">Minimum 10 caractères · {form.comment.length}/500</span>
            <button className="btn btn-yellow" disabled={busy}>{busy ? 'Envoi…' : 'Soumettre l’avis'}</button>
          </div>
          {!user && <p className="hint"><Link href="/connexion">Connectez-vous</Link> pour publier avec votre compte.</p>}
          {state && <div className={`msg ${state.ok ? 'ok' : 'err'}`} role="status">{state.text}</div>}
        </form>
      )}
      {state?.ok && already && <div className="msg ok" role="status">{state.text}</div>}

      {data && data.items.length === 0 && <p className="muted">Aucun avis pour le moment. Soyez le premier à donner le vôtre.</p>}
      <ul className="rv-list">
        {data?.items.map((r) => (
          <li key={r.id}>
            <span className="av">{r.avatar ? <img src={r.avatar} alt="" referrerPolicy="no-referrer" /> : r.author[0]}</span>
            <div>
              <div className="rv-top"><b>{r.author}</b>{r.guest && <span className="chip">Invité</span>}<Stars value={r.rating} size={14} /><span className="muted">{timeAgo(r.createdAt)}</span></div>
              <p>{r.comment}</p>
            </div>
            {(r.mine || user?.role === 'admin') && <button type="button" className="rv-del" onClick={() => remove(r.id)} aria-label="Supprimer l’avis"><Trash2 size={16} /></button>}
          </li>
        ))}
      </ul>
    </div>
  );
}

const REASONS = ['Arnaque ou fraude', 'Annonce en double', 'Mauvaise catégorie', 'Contenu interdit ou choquant', 'Produit déjà vendu', 'Autre'];

/** « Signaler un abus » : arrive dans la boîte de contact de l'administration. */
export function ReportModal({ annonce, onClose }) {
  const { user } = useApp();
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
      await apiSend(`/api/annonces/${annonce.id}/report`, { body: { reason: form.reason, message: form.message, ...(user ? {} : { email: form.email }) } });
      setState({ ok: true });
    } catch (err) { setState({ ok: false, text: err.message }); }
    setBusy(false);
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal cm" role="dialog" aria-modal="true" aria-labelledby="rp-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cm-close" onClick={onClose} aria-label="Fermer"><X size={18} /></button>
        {state?.ok ? (
          <div className="cm-done">
            <span className="ic"><CheckCircle2 size={34} /></span>
            <h3 id="rp-title">Signalement envoyé</h3>
            <p className="muted">Merci. Notre équipe va examiner cette annonce rapidement.</p>
            <div className="cm-actions"><button type="button" className="btn btn-yellow" onClick={onClose}>Fermer</button></div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <span className="cm-kicker rp"><Flag size={15} /> Signaler un abus</span>
            <h3 id="rp-title">{annonce.title}</h3>
            <fieldset className="rp-reasons">
              <legend className="label">Motif</legend>
              {REASONS.map((r, i) => (
                <label key={r} className={`check-row ${form.reason === r ? 'on' : ''}`}>
                  <input ref={i === 0 ? first : undefined} type="radio" name="reason" value={r} checked={form.reason === r} onChange={() => setForm({ ...form, reason: r })} required /> {r}
                </label>
              ))}
            </fieldset>
            {!user && (
              <>
                <label className="label" htmlFor="rp-email">Votre e-mail</label>
                <input id="rp-email" className="input" type="email" required maxLength={120} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} autoComplete="email" />
              </>
            )}
            <label className="label" htmlFor="rp-msg">Précisions (facultatif)</label>
            <textarea id="rp-msg" className="textarea" rows={3} maxLength={1000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
            {state && <div className="msg err" role="alert">{state.text}</div>}
            <div className="cm-actions">
              <button type="button" className="btn btn-outline" onClick={onClose}>Annuler</button>
              <button className="btn btn-yellow" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer le signalement'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
