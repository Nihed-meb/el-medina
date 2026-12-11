'use client';
import { useApp } from '@/components/AppProvider';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MessageCircle, AlertTriangle, ShieldAlert, Briefcase, Send, CheckCircle2, Loader2 } from 'lucide-react';
import { apiSend } from '@/lib/api';
import { useBotGuard } from '@/lib/botguard';

const SUBJECTS = [
  { value: 'Question', icon: MessageCircle, hint: 'Information générale' },
  { value: 'Problème avec une annonce', icon: AlertTriangle, hint: 'Publication, modification' },
  { value: 'Signaler un abus', icon: ShieldAlert, hint: 'Arnaque, contenu suspect' },
  { value: 'Partenariat pro', icon: Briefcase, hint: 'Agences et entreprises' },
];
const MAX = 2000;
const EMPTY = { name: '', email: '', phone: '', subject: 'Question', message: '' };

function Form() {
  const sp = useSearchParams();
  const { t } = useApp();
  const bot = useBotGuard();
  const [f, setF] = useState(EMPTY);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const s = sp.get('sujet');
    if (s === 'pro') setF((x) => ({ ...x, subject: 'Partenariat pro' }));
    if (s === 'abus') setF((x) => ({ ...x, subject: 'Signaler un abus' }));
  }, [sp]);

  const set = (k) => (e) => setF({ ...f, [k]: k === 'message' ? e.target.value.slice(0, MAX) : e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    if (!consent) return setError(t('Merci d’accepter que vos données soient utilisées pour traiter votre demande.'));
    setBusy(true);
    setError('');
    try {
      const message = f.phone ? `${f.message}\n\nTéléphone : ${f.phone}` : f.message;
      await apiSend('/api/contact', { body: { name: f.name, email: f.email, subject: f.subject, message, ...bot.guard() }, auth: false });
      setSent(true);
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  if (sent) {
    return (
      <div className="ct-form ct-sent">
        <span className="ok-ic"><CheckCircle2 size={44} /></span>
        <h2>{t('Message envoyé !')}</h2>
        <p>{t('Merci {name}. Notre équipe vous répondra à {email} sous 24 h ouvrées.', { name: f.name.split(' ')[0], email: f.email })}</p>
        <button className="btn btn-outline" onClick={() => { setF(EMPTY); setConsent(false); setSent(false); }}>{t('Envoyer un autre message')}</button>
      </div>
    );
  }

  return (
    <form className="ct-form" onSubmit={submit} noValidate={false}>
            {bot.field}
      <h2>{t('Envoyez-nous un message')}</h2>
      <p className="muted">{t('Tous les champs marqués * sont obligatoires.')}</p>

      <span className="ct-label">{t('Sujet de votre demande')}</span>
      <div className="ct-subjects" role="radiogroup" aria-label={t('Sujet')}>
        {SUBJECTS.map(({ value, icon: Icon, hint }) => (
          <button type="button" role="radio" aria-checked={f.subject === value} key={value} className={f.subject === value ? 'on' : ''} onClick={() => setF({ ...f, subject: value })}>
            <span className="ic"><Icon size={18} /></span>
            <b>{t(value)}</b>
            <small>{t(hint)}</small>
          </button>
        ))}
      </div>

      <div className="ct-grid">
        <div className="fl">
          <input id="c-name" placeholder=" " required value={f.name} onChange={set('name')} autoComplete="name" />
          <label htmlFor="c-name">{t('Nom complet *')}</label>
        </div>
        <div className="fl">
          <input id="c-mail" type="email" placeholder=" " required value={f.email} onChange={set('email')} autoComplete="email" />
          <label htmlFor="c-mail">{t('Adresse e-mail *')}</label>
        </div>
        <div className="fl full">
          <input id="c-phone" type="tel" placeholder=" " value={f.phone} onChange={set('phone')} autoComplete="tel" />
          <label htmlFor="c-phone">{t('Téléphone (facultatif)')}</label>
        </div>
        <div className="fl full">
          <textarea id="c-msg" placeholder=" " required value={f.message} onChange={set('message')} rows={6} />
          <label htmlFor="c-msg">{t('Votre message *')}</label>
          <span className="count">{f.message.length} / {MAX}</span>
        </div>
      </div>

      <label className="ct-consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t('J’accepte que mes données soient utilisées pour traiter ma demande, conformément à la')} <a href="/confidentialite">{t('politique de confidentialité')}</a>.</span>
      </label>

      {error && <div className="msg err">{error}</div>}

      <button className="btn btn-yellow btn-lg ct-submit" disabled={busy}>
        {busy ? <><Loader2 size={18} className="spin" /> {t('Envoi en cours…')}</> : <><Send size={18} /> {t('Envoyer le message')}</>}
      </button>
    </form>
  );
}

export default function ContactForm() {
  return <Suspense><Form /></Suspense>;
}
