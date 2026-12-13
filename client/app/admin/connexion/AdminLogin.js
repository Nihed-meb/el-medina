'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ShieldCheck, Eye, EyeOff, Lock, User, ArrowLeft, Smartphone, KeyRound } from 'lucide-react';

export default function AdminLogin() {
  const sp = useSearchParams();
  const next = sp.get('next')?.startsWith('/admin') ? sp.get('next') : '/admin';
  const [form, setForm] = useState({ login: '', password: '', code: '' });
  // Étape 2 : code de l'application d'authentification (si la double authentification est activée).
  const [step2, setStep2] = useState(false);
  const [backup, setBackup] = useState(false);
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form), credentials: 'same-origin' });
      const data = await res.json().catch(() => ({}));
      if (data.need2fa) {
        const first = !step2;
        setStep2(true);
        setBusy(false);
        if (first) { setError(''); setTimeout(() => document.getElementById('a-code')?.focus(), 50); return; }
      }
      if (!res.ok) throw new Error(data.error || 'Connexion impossible');
      window.location.href = next; // rechargement complet : le middleware voit le nouveau cookie
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="admin-login">
      <form className="admin-login-card" onSubmit={submit}>
        <div className="brand">
          <img src="/images/logo-icon.png" alt="" />
          <div><b>El Medina</b><span>Espace administrateur</span></div>
        </div>
        <span className="shield"><ShieldCheck size={26} /></span>
        <h1>Connexion sécurisée</h1>
        <p className="muted">Réservé à l’équipe El Medina.</p>

        {sp.get('expired') && !error && !step2 && <div className="msg warn-msg">{sp.get('expired') === 'idle' ? 'Session fermée après 30 minutes d’inactivité. Reconnectez-vous.' : 'Votre session a expiré. Reconnectez-vous.'}</div>}
        {sp.get('logout') && !error && <div className="msg ok">Vous êtes déconnecté.</div>}

        {!step2 ? (
          <>
            <label className="label" htmlFor="a-login">Identifiant ou e-mail</label>
            <div className="input-icon">
              <User size={18} />
              <input id="a-login" className="input" required autoFocus autoComplete="username" value={form.login} onChange={(e) => setForm({ ...form, login: e.target.value })} />
            </div>
            <label className="label" htmlFor="a-pass">Mot de passe</label>
            <div className="input-icon">
              <Lock size={18} />
              <input id="a-pass" className="input" type={show ? 'text' : 'password'} required autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <button type="button" className="eye" onClick={() => setShow((s) => !s)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </>
        ) : (
          <div className="a2f">
            <span className="a2f-ic">{backup ? <KeyRound size={22} /> : <Smartphone size={22} />}</span>
            <p><b>Double authentification</b><br />{backup ? 'Entrez un de vos codes de secours (ex. ABCD-EFGH). Chaque code ne sert qu’une fois.' : 'Ouvrez votre application d’authentification et entrez le code à 6 chiffres affiché pour El Medina Admin.'}</p>
            <label className="label" htmlFor="a-code">{backup ? 'Code de secours' : 'Code à 6 chiffres'}</label>
            <input id="a-code" className="input a2f-code" required autoComplete="one-time-code" inputMode={backup ? 'text' : 'numeric'} maxLength={backup ? 9 : 6} pattern={backup ? undefined : '[0-9]{6}'}
              value={form.code} onChange={(e) => setForm({ ...form, code: backup ? e.target.value.toUpperCase() : e.target.value.replace(/\D/g, '') })} />
            <button type="button" className="a2f-switch" onClick={() => { setBackup((b) => !b); setForm((f) => ({ ...f, code: '' })); setError(''); }}>
              {backup ? 'Utiliser l’application d’authentification' : 'Téléphone indisponible ? Utiliser un code de secours'}
            </button>
            <button type="button" className="a2f-switch" onClick={() => { setStep2(false); setForm({ login: form.login, password: '', code: '' }); setError(''); }}>Changer de compte</button>
          </div>
        )}

        {error && <div className="msg err">{error}</div>}
        <button className="btn btn-yellow btn-lg btn-block" style={{ marginTop: 22 }} disabled={busy}>{busy ? 'Vérification…' : step2 ? 'Valider le code' : 'Se connecter'}</button>
        <p className="hint" style={{ textAlign: 'center', marginTop: 16 }}>Session de 8 h max · fermée après 30 min d’inactivité · blocage après 5 essais incorrects</p>
        <Link href="/" className="back"><ArrowLeft size={15} /> Retour au site</Link>
      </form>
    </div>
  );
}
