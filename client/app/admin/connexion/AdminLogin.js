'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ShieldCheck, Eye, EyeOff, Lock, User, ArrowLeft } from 'lucide-react';

export default function AdminLogin() {
  const sp = useSearchParams();
  const next = sp.get('next')?.startsWith('/admin') ? sp.get('next') : '/admin';
  const [form, setForm] = useState({ login: '', password: '' });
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

        {sp.get('expired') && !error && <div className="msg warn-msg">Votre session a expiré. Reconnectez-vous.</div>}
        {sp.get('logout') && !error && <div className="msg ok">Vous êtes déconnecté.</div>}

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

        {error && <div className="msg err">{error}</div>}
        <button className="btn btn-yellow btn-lg btn-block" style={{ marginTop: 22 }} disabled={busy}>{busy ? 'Vérification…' : 'Se connecter'}</button>
        <p className="hint" style={{ textAlign: 'center', marginTop: 16 }}>Session valable 8 heures · verrouillage après 5 essais incorrects</p>
        <Link href="/" className="back"><ArrowLeft size={15} /> Retour au site</Link>
      </form>
    </div>
  );
}
