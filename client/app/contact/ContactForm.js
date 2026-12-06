'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { MessageCircle, AlertTriangle, ShieldAlert, Briefcase, Send, CheckCircle2, Loader2 } from 'lucide-react';
import { apiSend } from '@/lib/api';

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
    if (!consent) return setError('Merci d’accepter que vos données soient utilisées pour traiter votre demande.');
    setBusy(true);
    setError('');
    try {
      const message = f.phone ? `${f.message}\n\nTéléphone : ${f.phone}` : f.message;
      await apiSend('/api/contact', { body: { name: f.name, email: f.email, subject: f.subject, message }, auth: false });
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
        <h2>Message envoyé !</h2>
        <p>Merci {f.name.split(' ')[0]}. Notre équipe vous répondra à <b>{f.email}</b> sous 24 h ouvrées.</p>
        <button className="btn btn-outline" onClick={() => { setF(EMPTY); setConsent(false); setSent(false); }}>Envoyer un autre message</button>
      </div>
    );
  }

  return (
    <form className="ct-form" onSubmit={submit} noValidate={false}>
      <h2>Envoyez-nous un message</h2>
      <p className="muted">Tous les champs marqués * sont obligatoires.</p>

      <span className="ct-label">Sujet de votre demande</span>
      <div className="ct-subjects" role="radiogroup" aria-label="Sujet">
        {SUBJECTS.map(({ value, icon: Icon, hint }) => (
          <button type="button" role="radio" aria-checked={f.subject === value} key={value} className={f.subject === value ? 'on' : ''} onClick={() => setF({ ...f, subject: value })}>
            <span className="ic"><Icon size={18} /></span>
            <b>{value}</b>
            <small>{hint}</small>
          </button>
        ))}
      </div>

      <div className="ct-grid">
        <div className="fl">
          <input id="c-name" placeholder=" " required value={f.name} onChange={set('name')} autoComplete="name" />
          <label htmlFor="c-name">Nom complet *</label>
        </div>
        <div className="fl">
          <input id="c-mail" type="email" placeholder=" " required value={f.email} onChange={set('email')} autoComplete="email" />
          <label htmlFor="c-mail">Adresse e-mail *</label>
        </div>
        <div className="fl full">
          <input id="c-phone" type="tel" placeholder=" " value={f.phone} onChange={set('phone')} autoComplete="tel" />
          <label htmlFor="c-phone">Téléphone (facultatif)</label>
        </div>
        <div className="fl full">
          <textarea id="c-msg" placeholder=" " required value={f.message} onChange={set('message')} rows={6} />
          <label htmlFor="c-msg">Votre message *</label>
          <span className="count">{f.message.length} / {MAX}</span>
        </div>
      </div>

      <label className="ct-consent">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>J’accepte que mes données soient utilisées pour traiter ma demande, conformément à la <a href="/confidentialite">politique de confidentialité</a>.</span>
      </label>

      {error && <div className="msg err">{error}</div>}

      <button className="btn btn-yellow btn-lg ct-submit" disabled={busy}>
        {busy ? <><Loader2 size={18} className="spin" /> Envoi en cours…</> : <><Send size={18} /> Envoyer le message</>}
      </button>
    </form>
  );
}

export default function ContactForm() {
  return <Suspense><Form /></Suspense>;
}
