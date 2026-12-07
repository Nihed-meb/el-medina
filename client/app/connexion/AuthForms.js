'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { User, UserPlus, Mail, Lock, Phone, Eye, EyeOff, Loader2, ArrowRight, ArrowLeft, Home, ShieldCheck, Headphones, MessageSquareText } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { apiGet, apiSend } from '@/lib/api';
import { signInWithGoogle } from '@/lib/google';

function Field({ icon: Icon, type = 'text', label, ...rest }) {
  const { t } = useApp();
  const [show, setShow] = useState(false);
  const isPass = type === 'password';
  return (
    <div className="au-field">
      <Icon size={20} className="au-ic" />
      <input type={isPass && show ? 'text' : type} placeholder={label} aria-label={label} {...rest} />
      {isPass && (
        <button type="button" className="au-eye" tabIndex={-1} onClick={() => setShow((s) => !s)} aria-label={show ? t('Masquer le mot de passe') : t('Afficher le mot de passe')}>
          {show ? <Eye size={20} /> : <EyeOff size={20} />}
        </button>
      )}
    </div>
  );
}

const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

export default function AuthForms() {
  const { login, t } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const next = sp.get('next') || '/mon-compte';
  const [signup, setSignup] = useState(false);
  const [l, setL] = useState({ login: '', password: '' });
  const [r, setR] = useState({ username: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [gBusy, setGBusy] = useState(false);
  const [otp, setOtp] = useState(null); // { email, to } : code envoyé par SMS, en attente de saisie
  const [smsOtp, setSmsOtp] = useState(false); // le serveur envoie un code par SMS : mobile obligatoire

  useEffect(() => { if (sp.get('mode') === 'inscription') setSignup(true); }, [sp]);
  useEffect(() => { setInfo(''); setErr(''); }, [signup]);
  useEffect(() => { apiGet('/api/auth/config', { fallback: {} }).then((c) => setSmsOtp(c?.otp === 'sms')); }, []);

  const done = (res) => {
    if (res.otp) { setOtp({ email: res.email, to: res.to }); return; }
    login(res.token, res.user);
    router.push(next);
  };
  const run = (fn) => async (e) => {
    e.preventDefault();
    setErr(''); setInfo(''); setBusy(true);
    try { done(await fn()); } catch (ex) { setErr(ex.message); }
    setBusy(false);
  };
  const onLogin = run(() => apiSend('/api/auth/login', { body: l, auth: false }));
  const onRegister = run(() => apiSend('/api/auth/register', { body: { ...r, phone: r.phone ? `+213 ${r.phone}` : '', lang: t.lang }, auth: false }));
  const google = async () => {
    setErr(''); setInfo(''); setGBusy(true);
    try {
      const r = await signInWithGoogle();
      login(r.token, r.user);
      router.push(r.created ? '/mon-compte?bienvenue=1' : next);
    } catch (ex) { setErr(t.msg(ex.message)); }
    setGBusy(false);
  };
  const ti = (forSignup) => (signup === forSignup ? 0 : -1);

  return (
    <div className="au-card">
      <aside className="au-brand">
        <img className="au-brand-bg" src="/images/hero.jpg" alt="" />
        <div className="au-brand-in">
          <div className="au-logo">
            <img src="/images/logo-icon-white.png" alt="" />
            <b>El Medina</b>
            <span>{t('Achetez • Vendez • Trouvez')}</span>
          </div>
          <h2>{t('Votre plateforme d’annonces')} <span className="hl">{t('en Algérie')}</span></h2>
          <p>{t('Trouvez ce que vous cherchez, simplement et en toute confiance.')}</p>
          <ul>
            <li><Home size={26} />{t('Annonces fiables')}</li>
            <li><ShieldCheck size={26} />{t('Sécurité garantie')}</li>
            <li><Headphones size={26} />{t('Support dédié')}</li>
          </ul>
          <p className="au-brand-foot">{t('Achetez · Vendez · Trouvez, partout en Algérie')}</p>
        </div>
      </aside>

      <div className="au-main">
        <div className={`au-tabs ${signup ? 'right' : ''}`} role="tablist">
          <span className="au-tab-ind" aria-hidden="true" />
          <button type="button" role="tab" aria-selected={!signup} className={!signup ? 'on' : ''} onClick={() => setSignup(false)}><User size={22} fill="currentColor" /> {t('Connexion')}</button>
          <button type="button" role="tab" aria-selected={signup} className={signup ? 'on' : ''} onClick={() => setSignup(true)}><UserPlus size={22} /> {t('Inscription')}</button>
        </div>

        <div className="au-viewport">
          <div className={`au-track ${signup ? 'signup' : ''}`}>
            {/* Connexion */}
            <form className="au-pane" onSubmit={onLogin} aria-hidden={signup}>
              <h1>{t('Bon retour !')} <span className="wave">👋</span></h1>
              <p className="au-sub">{t('Connectez-vous à votre compte')}</p>
              <Field icon={Mail} label={t('Adresse e-mail ou nom d’utilisateur')} required autoComplete="username" value={l.login} onChange={(e) => setL({ ...l, login: e.target.value })} tabIndex={ti(false)} />
              <Field icon={Lock} type="password" label={t('Mot de passe')} required autoComplete="current-password" value={l.password} onChange={(e) => setL({ ...l, password: e.target.value })} tabIndex={ti(false)} />
              <div className="au-row">
                <label><input type="checkbox" defaultChecked tabIndex={ti(false)} /> {t('Se souvenir de moi')}</label>
                <button type="button" className="au-link" tabIndex={ti(false)} onClick={() => setInfo(t('Contactez-nous via la page Contact pour réinitialiser votre mot de passe.'))}>{t('Mot de passe oublié ?')}</button>
              </div>
              {!signup && info && <div className="msg ok">{info}</div>}
              {!signup && err && <div className="msg err">{err}</div>}
              <button className="au-submit" disabled={busy} tabIndex={ti(false)}>
                {busy && !signup ? <Loader2 size={20} className="spin" /> : <>{t('Se connecter')} <ArrowRight size={20} /></>}
              </button>
              <div className="au-or"><span>{t('ou continuer avec')}</span></div>
              <button type="button" className="au-google" onClick={google} disabled={gBusy} tabIndex={ti(false)}>{gBusy ? <Loader2 size={20} className="spin" /> : <GoogleIcon />} {t('Continuer avec Google')}</button>
              <p className="au-switch">{t('Vous n’avez pas de compte ?')} <button type="button" onClick={() => setSignup(true)} tabIndex={ti(false)}>{t('Créer un compte')} <ArrowRight size={17} /></button></p>
            </form>

            {/* Inscription : formulaire, puis code reçu par e-mail */}
            {otp ? (
              <OtpStep email={otp.email} to={otp.to} onBack={() => setOtp(null)} onDone={(res) => { login(res.token, res.user); router.push(next); }} />
            ) : (
            <form className="au-pane" onSubmit={onRegister} aria-hidden={!signup}>
              <h1>{t('Bienvenue !')} <span className="wave">✨</span></h1>
              <p className="au-sub">{t('Créez votre compte gratuitement')}</p>
              <Field icon={User} label={t('Nom d’utilisateur')} required autoComplete="username" value={r.username} onChange={(e) => setR({ ...r, username: e.target.value })} tabIndex={ti(true)} />
              <Field icon={Mail} type="email" label={t('Adresse e-mail')} required autoComplete="email" value={r.email} onChange={(e) => setR({ ...r, email: e.target.value })} tabIndex={ti(true)} />
              <div className="au-field">
                <Phone size={20} className="au-ic" />
                <span className="au-prefix">+213</span>
                <input inputMode="tel" placeholder={smsOtp ? t('5 XX XX XX XX (code envoyé par SMS)') : t('5 XX XX XX XX (facultatif)')} aria-label={t('Téléphone')} required={smsOtp} autoComplete="tel-national" value={r.phone} onChange={(e) => setR({ ...r, phone: e.target.value })} tabIndex={ti(true)} />
              </div>
              <Field icon={Lock} type="password" label={t('Mot de passe (8 caractères min.)')} required minLength={8} autoComplete="new-password" value={r.password} onChange={(e) => setR({ ...r, password: e.target.value })} tabIndex={ti(true)} />
              {signup && info && <div className="msg ok">{info}</div>}
              {signup && err && <div className="msg err">{err}</div>}
              <button className="au-submit" disabled={busy} tabIndex={ti(true)}>
                {busy && signup ? <Loader2 size={20} className="spin" /> : <>{t('Créer mon compte')} <ArrowRight size={20} /></>}
              </button>
              <div className="au-or"><span>{t('ou continuer avec')}</span></div>
              <button type="button" className="au-google" onClick={google} disabled={gBusy} tabIndex={ti(true)}>{gBusy ? <Loader2 size={20} className="spin" /> : <GoogleIcon />} {t('S’inscrire avec Google')}</button>
              <p className="au-switch">{t('Déjà inscrit ?')} <button type="button" onClick={() => setSignup(false)} tabIndex={ti(true)}>{t('Se connecter')} <ArrowRight size={17} /></button></p>
              <p className="au-terms">{t('En créant un compte, vous acceptez nos')} <Link href="/confidentialite">{t('conditions')}</Link> {t('et notre')} <Link href="/confidentialite">{t('politique de confidentialité')}</Link>.</p>
            </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Étape 2 de l'inscription : saisie du code à 6 chiffres envoyé par e-mail. */
function OtpStep({ email, to, onBack, onDone }) {
  const { t } = useApp();
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(60);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const verify = async (e) => {
    e?.preventDefault();
    if (code.length !== 6 || busy) return;
    setErr(''); setInfo(''); setBusy(true);
    try { onDone(await apiSend('/api/auth/register/verify', { body: { email, code }, auth: false })); }
    catch (ex) { setErr(ex.message); setCode(''); setBusy(false); }
  };
  const resend = async () => {
    setErr(''); setInfo('');
    try {
      await apiSend('/api/auth/register/resend', { body: { email, lang: t.lang }, auth: false });
      setInfo(t('Un nouveau code vient de vous être envoyé par SMS.'));
      setWait(60);
    } catch (ex) { setErr(ex.message); }
  };

  return (
    <form className="au-pane au-otp" onSubmit={verify}>
      <span className="au-otp-ic"><MessageSquareText size={30} /></span>
      <h1>{t('Vérifiez votre téléphone')}</h1>
      <p className="au-sub">{t('Nous avons envoyé un code à 6 chiffres par SMS au')} <b dir="ltr">{to}</b></p>
      <input
        className="au-otp-input"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        autoFocus
        aria-label={t('Code de vérification')}
        placeholder="••••••"
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
      />
      <p className="au-otp-hint">{t('Le code est valable 10 minutes.')}</p>
      {info && <div className="msg ok">{info}</div>}
      {err && <div className="msg err" role="alert">{err}</div>}
      <button className="au-submit" disabled={busy || code.length !== 6}>
        {busy ? <Loader2 size={20} className="spin" /> : <>{t('Vérifier et créer mon compte')} <ArrowRight size={20} /></>}
      </button>
      <div className="au-otp-acts">
        <button type="button" onClick={onBack}><ArrowLeft size={16} /> {t('Modifier mes informations')}</button>
        <button type="button" onClick={resend} disabled={wait > 0}>{wait > 0 ? t('Renvoyer le code ({s} s)', { s: wait }) : t('Renvoyer le code')}</button>
      </div>
    </form>
  );
}
