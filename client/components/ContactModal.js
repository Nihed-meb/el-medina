'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, MessageSquare, Send, X } from 'lucide-react';
import { useApp } from './AppProvider';
import { apiSend } from '@/lib/api';
import { useBotGuard } from '@/lib/botguard';

/**
 * Premier message à un vendeur / prestataire.
 * target : { annonceId } ou { serviceId }. Connecté : la conversation s'ouvre dans « Mon espace › Messages ».
 */
export default function ContactModal({ target, title, heading, defaultText = '', onClose }) {
  const { user, t } = useApp();
  const bot = useBotGuard();
  const [form, setForm] = useState({ name: '', email: '', body: defaultText });
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const first = useRef(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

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
      const r = await apiSend('/api/messages', { body: { ...target, body: form.body, ...(user ? {} : { name: form.name, email: form.email }), ...bot.guard() } });
      setState({ ok: true, conversationId: r.conversationId });
    } catch (err) {
      setState({ ok: false, text: err.message });
    } finally { setBusy(false); }
  };

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal cm" role="dialog" aria-modal="true" aria-labelledby="cm-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="cm-close" onClick={onClose} aria-label={t('Fermer')}><X size={18} /></button>
        {state?.ok ? (
          <div className="cm-done">
            <span className="ic"><CheckCircle2 size={34} /></span>
            <h3 id="cm-title">{t('Message envoyé !')}</h3>
            {user ? (
              <>
                <p className="muted">{t('La réponse arrivera dans votre messagerie. Vous serez aussi notifié(e).')}</p>
                <div className="cm-actions">
                  <button type="button" className="btn btn-outline" onClick={onClose}>{t('Fermer')}</button>
                  <Link className="btn btn-yellow" href={`/mon-compte?tab=messages${state.conversationId ? `&c=${state.conversationId}` : ''}`}><MessageSquare size={17} /> {t('Voir la conversation')}</Link>
                </div>
              </>
            ) : (
              <>
                <p className="muted">{t('Le destinataire vous répondra par e-mail. Créez un compte pour suivre tous vos échanges dans votre messagerie.')}</p>
                <div className="cm-actions">
                  <button type="button" className="btn btn-outline" onClick={onClose}>{t('Fermer')}</button>
                  <Link className="btn btn-yellow" href="/connexion">{t('Créer un compte')}</Link>
                </div>
              </>
            )}
          </div>
        ) : (
          <form onSubmit={submit}>
            {bot.field}
            <span className="cm-kicker"><MessageSquare size={15} /> {heading || t('Contacter le vendeur')}</span>
            <h3 id="cm-title">{title}</h3>
            {!user && (
              <div className="cm-row">
                <div><label className="label" htmlFor="cm-name">{t('Votre nom')}</label><input id="cm-name" ref={first} className="input" required maxLength={80} value={form.name} onChange={set('name')} autoComplete="name" /></div>
                <div><label className="label" htmlFor="cm-email">{t('Votre e-mail')}</label><input id="cm-email" className="input" type="email" required maxLength={120} value={form.email} onChange={set('email')} autoComplete="email" /></div>
              </div>
            )}
            <label className="label" htmlFor="cm-body">{t('Message')}</label>
            <textarea id="cm-body" ref={user ? first : undefined} className="textarea" required maxLength={2000} rows={5} value={form.body} onChange={set('body')} />
            {!user && <p className="cm-hint"><Link href="/connexion">{t('Connectez-vous')}</Link> {t('pour retrouver la conversation dans votre messagerie.')}</p>}
            {state && <div className="msg err" role="alert">{state.text}</div>}
            <div className="cm-actions">
              <button type="button" className="btn btn-outline" onClick={onClose}>{t('Annuler')}</button>
              <button className="btn btn-yellow" type="submit" disabled={busy}><Send size={17} /> {busy ? t('Envoi…') : t('Envoyer')}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
