'use client';

import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, ShieldAlert, KeyRound, Smartphone, LogOut, Eye, EyeOff, Copy, Download, Check, Clock, History, LogIn, Lock, UserX, UserCog, Ban, ShieldHalf, ChevronDown, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { adminApi } from '@/lib/adminApi';

const fmt = (d) => (d ? new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');

/** Force indicative du mot de passe (le serveur fait la vérification réelle). */
function strength(pw) {
  if (!pw) return { score: 0, label: '' };
  let s = 0;
  if (pw.length >= 10) s++;
  if (pw.length >= 14) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (pw.length < 10) s = Math.min(s, 1);
  const score = Math.min(4, Math.max(1, s));
  return { score, label: ['', 'Faible', 'Moyen', 'Bon', 'Excellent'][score] };
}

const LOG = {
  admin_login: [LogIn, 'Connexion à l’admin', 'ok'],
  admin_login_fail: [ShieldAlert, 'Échec de connexion admin', 'warn'],
  admin_lock: [Lock, 'Compte admin bloqué (trop d’essais)', 'bad'],
  user_lock: [Lock, 'Compte utilisateur bloqué (trop d’essais)', 'warn'],
  password_change: [KeyRound, 'Mot de passe modifié', 'ok'],
  '2fa_on': [ShieldCheck, 'Double authentification activée', 'ok'],
  '2fa_off': [ShieldAlert, 'Double authentification désactivée', 'warn'],
  backup_code_used: [KeyRound, 'Code de secours utilisé', 'warn'],
  backup_codes_new: [KeyRound, 'Nouveaux codes de secours', 'ok'],
  sessions_revoked: [LogOut, 'Autres appareils déconnectés', 'ok'],
  user_deleted: [UserX, 'Utilisateur supprimé', 'warn'],
  user_role: [UserCog, 'Rôle modifié', 'warn'],
  user_blocked: [Ban, 'Utilisateur suspendu / réactivé', 'warn'],
  abuse_block: [ShieldHalf, 'Trafic abusif bloqué', 'bad'],
};

function PwInput({ id, value, onChange, autoComplete, show }) {
  return <input id={id} className="input" type={show ? 'text' : 'password'} required maxLength={128} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} />;
}

/* ---------- mot de passe ---------- */
function PasswordCard({ onDone }) {
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const st = strength(f.next);
  const rules = [
    [f.next.length >= 10, '10 caractères minimum'],
    [/[A-Za-z]/.test(f.next) && /[^A-Za-z]/.test(f.next), 'Des lettres et au moins un chiffre ou symbole'],
    [f.next && f.next === f.confirm, 'Les deux saisies sont identiques'],
  ];
  const submit = async (e) => {
    e.preventDefault();
    if (f.next !== f.confirm) return setMsg({ ok: false, t: 'Les deux nouveaux mots de passe ne correspondent pas.' });
    setBusy(true); setMsg(null);
    try {
      await adminApi('/api/admin/password', { method: 'PUT', body: { current: f.current, next: f.next } });
      setF({ current: '', next: '', confirm: '' });
      setMsg({ ok: true, t: 'Mot de passe modifié. Vos autres appareils ont été déconnectés ; cette session reste ouverte.' });
      onDone();
    } catch (err) { setMsg({ ok: false, t: err.message }); }
    setBusy(false);
  };
  return (
    <form className="card form-card sec-card" onSubmit={submit}>
      <div className="sec-card-head">
        <span className="sec-ic"><KeyRound size={20} /></span>
        <div><h2>Changer mon mot de passe</h2><p className="muted">Les autres sessions ouvertes (site et admin) seront fermées.</p></div>
        <button type="button" className="btn btn-outline btn-sm sec-eye" onClick={() => setShow((s) => !s)}>{show ? <EyeOff size={16} /> : <Eye size={16} />} {show ? 'Masquer' : 'Afficher'}</button>
      </div>
      <label className="label" htmlFor="pw-cur">Mot de passe actuel</label>
      <PwInput id="pw-cur" show={show} autoComplete="current-password" value={f.current} onChange={(v) => setF({ ...f, current: v })} />
      <div className="sec-2col">
        <div>
          <label className="label" htmlFor="pw-new">Nouveau mot de passe</label>
          <PwInput id="pw-new" show={show} autoComplete="new-password" value={f.next} onChange={(v) => setF({ ...f, next: v })} />
        </div>
        <div>
          <label className="label" htmlFor="pw-conf">Confirmer le nouveau mot de passe</label>
          <PwInput id="pw-conf" show={show} autoComplete="new-password" value={f.confirm} onChange={(v) => setF({ ...f, confirm: v })} />
        </div>
      </div>
      {f.next && (
        <div className={`pw-meter s${st.score}`} aria-live="polite">
          <div className="pw-bars"><i /><i /><i /><i /></div><span>{st.label}</span>
        </div>
      )}
      <ul className="pw-rules">
        {rules.map(([ok, t]) => <li key={t} className={ok ? 'ok' : ''}><Check size={14} /> {t}</li>)}
      </ul>
      <p className="hint">Astuce : une phrase de plusieurs mots est plus sûre et plus facile à retenir (ex. « Tulipe-Rouge-Sur-Le-Balcon-7 »). Les mots de passe courants sont refusés.</p>
      {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`}>{msg.t}</div>}
      <button className="btn btn-yellow" style={{ marginTop: 18 }} disabled={busy || !rules.every(([ok]) => ok) || !f.current}>{busy ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}</button>
    </form>
  );
}

/* ---------- codes de secours ---------- */
function BackupCodes({ codes, onClose }) {
  const [copied, setCopied] = useState(false);
  const text = `El Medina — codes de secours administrateur\nChaque code ne sert qu'une fois.\n\n${codes.join('\n')}\n`;
  const download = () => {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: 'el-medina-codes-de-secours.txt' }).click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="sec-backup">
      <p><b>Notez ces codes de secours maintenant</b> : ils ne seront plus affichés. Chacun permet de se connecter une seule fois si votre téléphone est perdu ou indisponible.</p>
      <ol className="sec-codes">{codes.map((c) => <li key={c}><code>{c}</code></li>)}</ol>
      <div className="sec-actions">
        <button type="button" className="btn btn-outline btn-sm" onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true))}>{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copiés' : 'Copier'}</button>
        <button type="button" className="btn btn-outline btn-sm" onClick={download}><Download size={16} /> Télécharger</button>
        <button type="button" className="btn btn-yellow btn-sm" onClick={onClose}>J’ai mis mes codes à l’abri</button>
      </div>
    </div>
  );
}

/* ---------- double authentification ---------- */
function TwoFactorCard({ info, reload }) {
  const [mode, setMode] = useState(null); // null | 'setup-pw' | 'setup' | 'disable' | 'backup'
  const [pw, setPw] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const reset = () => { setMode(null); setPw(''); setCode(''); setSetup(null); setMsg(null); };
  const run = async (fn) => {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg({ ok: false, t: e.message }); }
    setBusy(false);
  };

  const start = (e) => { e.preventDefault(); run(async () => { setSetup(await adminApi('/api/admin/2fa/setup', { method: 'POST', body: { password: pw } })); setPw(''); setMode('setup'); }); };
  const enable = (e) => { e.preventDefault(); run(async () => { const r = await adminApi('/api/admin/2fa/enable', { method: 'POST', body: { code } }); reset(); setCodes(r.backupCodes); reload(); }); };
  const disable = (e) => { e.preventDefault(); run(async () => { await adminApi('/api/admin/2fa/disable', { method: 'POST', body: { password: pw, code } }); reset(); reload(); }); };
  const newCodes = (e) => { e.preventDefault(); run(async () => { const r = await adminApi('/api/admin/2fa/backup', { method: 'POST', body: { password: pw } }); reset(); setCodes(r.backupCodes); reload(); }); };

  const codeInput = (
    <input id="tf-code" className="input a2f-code" required autoComplete="one-time-code" inputMode="numeric" maxLength={9} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="123456" />
  );
  const pwInput = <input id="tf-pw" className="input" type="password" required autoComplete="current-password" maxLength={128} value={pw} onChange={(e) => setPw(e.target.value)} />;

  return (
    <div className="card form-card sec-card">
      <div className="sec-card-head">
        <span className={`sec-ic ${info.twoFactor ? 'on' : 'off'}`}><Smartphone size={20} /></span>
        <div>
          <h2>Double authentification <span className={`sec-pill ${info.twoFactor ? 'on' : 'off'}`}>{info.twoFactor ? 'Activée' : 'Désactivée'}</span></h2>
          <p className="muted">{info.twoFactor ? `Un code à 6 chiffres de votre téléphone est demandé à chaque connexion. Codes de secours restants : ${info.backupLeft}.` : 'Même si quelqu’un vole votre mot de passe, il ne pourra pas entrer sans le code affiché sur votre téléphone. Fortement recommandé.'}</p>
        </div>
      </div>

      {codes && <BackupCodes codes={codes} onClose={() => setCodes(null)} />}

      {!codes && !mode && (
        <div className="sec-actions">
          {!info.twoFactor && <button type="button" className="btn btn-yellow" onClick={() => setMode('setup-pw')}><ShieldCheck size={18} /> Activer la double authentification</button>}
          {info.twoFactor && <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setMode('backup')}><KeyRound size={16} /> Nouveaux codes de secours</button>
            <button type="button" className="btn btn-outline btn-sm danger" onClick={() => setMode('disable')}>Désactiver</button>
          </>}
        </div>
      )}

      {mode === 'setup-pw' && (
        <form className="sec-step" onSubmit={start}>
          <p>Pour commencer, installez sur votre téléphone une application d’authentification gratuite : <b>Google Authenticator</b>, <b>Microsoft Authenticator</b> ou <b>Authy</b>. Puis confirmez votre mot de passe.</p>
          <label className="label" htmlFor="tf-pw">Mot de passe actuel</label>{pwInput}
          {msg && <div className="msg err">{msg.t}</div>}
          <div className="sec-actions"><button className="btn btn-yellow" disabled={busy}>Continuer</button><button type="button" className="btn btn-outline" onClick={reset}>Annuler</button></div>
        </form>
      )}

      {mode === 'setup' && setup && (
        <form className="sec-step" onSubmit={enable}>
          <ol className="sec-howto">
            <li>Dans l’application, touchez <b>+</b> puis <b>« Saisir une clé de configuration »</b> (ou « Entrer la clé manuellement »).</li>
            <li>Nom du compte : <b>El Medina Admin</b>. Clé :
              <div className="sec-secret"><code>{setup.secret}</code>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => navigator.clipboard?.writeText(setup.secret.replace(/\s/g, '')).then(() => setCopied(true))}>{copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copiée' : 'Copier'}</button>
              </div>
              <span className="hint">Type : « Basé sur l’heure ». Sur téléphone, vous pouvez aussi <a href={setup.otpauth}>ouvrir directement l’application</a>.</span>
            </li>
            <li>Entrez le code à 6 chiffres que l’application affiche :</li>
          </ol>
          <label className="label" htmlFor="tf-code">Code à 6 chiffres</label>{codeInput}
          {msg && <div className="msg err">{msg.t}</div>}
          <div className="sec-actions"><button className="btn btn-yellow" disabled={busy || code.length !== 6}>Activer</button><button type="button" className="btn btn-outline" onClick={reset}>Annuler</button></div>
        </form>
      )}

      {mode === 'disable' && (
        <form className="sec-step" onSubmit={disable}>
          <div className="msg warn-msg">Sans double authentification, votre mot de passe seul protégera l’espace admin.</div>
          <label className="label" htmlFor="tf-pw">Mot de passe actuel</label>{pwInput}
          <label className="label" htmlFor="tf-code">Code de l’application (ou code de secours)</label>{codeInput}
          {msg && <div className="msg err">{msg.t}</div>}
          <div className="sec-actions"><button className="btn btn-outline danger" disabled={busy}>Désactiver</button><button type="button" className="btn btn-outline" onClick={reset}>Annuler</button></div>
        </form>
      )}

      {mode === 'backup' && (
        <form className="sec-step" onSubmit={newCodes}>
          <p>Les anciens codes de secours ne fonctionneront plus.</p>
          <label className="label" htmlFor="tf-pw">Mot de passe actuel</label>{pwInput}
          {msg && <div className="msg err">{msg.t}</div>}
          <div className="sec-actions"><button className="btn btn-yellow" disabled={busy}>Générer</button><button type="button" className="btn btn-outline" onClick={reset}>Annuler</button></div>
        </form>
      )}
    </div>
  );
}

/* ---------- niveau de sécurité ---------- */
const DAY = 864e5;
function checks(info) {
  const recentPw = info.passwordChangedAt && Date.now() - new Date(info.passwordChangedAt).getTime() < 180 * DAY;
  const suspicious = info.log.some((e) => ['admin_login_fail', 'admin_lock'].includes(e.type) && Date.now() - new Date(e.at).getTime() < 7 * DAY);
  return [
    [info.twoFactor, 'Double authentification activée', 'Activez-la : c’est la protection la plus efficace.', 'sec-2fa'],
    [!!recentPw, 'Mot de passe changé il y a moins de 6 mois', info.passwordChangedAt ? 'Votre mot de passe a plus de 6 mois : changez-le.' : 'Le mot de passe d’origine n’a jamais été changé.', 'sec-pw'],
    [info.twoFactor && info.backupLeft >= 3, 'Codes de secours disponibles', info.twoFactor ? `Il ne reste que ${info.backupLeft} code(s) : générez-en de nouveaux.` : 'Disponibles après l’activation de la double authentification.', 'sec-2fa'],
    [!suspicious, 'Aucune tentative de connexion suspecte (7 jours)', 'Des mots de passe incorrects ont été saisis récemment : vérifiez le journal.', 'sec-journal'],
  ];
}
const LEVELS = [['À renforcer', 'bad'], ['À renforcer', 'bad'], ['Moyen', 'warn'], ['Bon', 'ok'], ['Excellent', 'ok']];

function Hero({ info }) {
  const list = checks(info);
  const score = list.filter(([ok]) => ok).length;
  const [label, tone] = LEVELS[score];
  const go = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return (
    <div className={`card sec-hero ${tone}`}>
      <div className="sec-hero-main">
        <span className="sec-hero-ic">{tone === 'ok' ? <ShieldCheck size={30} /> : <ShieldAlert size={30} />}</span>
        <div>
          <span className="sec-hero-k">Niveau de sécurité du compte</span>
          <b className="sec-hero-v">{label}</b>
          <div className="sec-hero-bar" aria-label={`${score} sur ${list.length}`}>{list.map(([ok], i) => <i key={i} className={i < score ? 'on' : ''} />)}</div>
          <span className="sec-hero-n">{score} / {list.length} recommandations suivies</span>
        </div>
      </div>
      <ul className="sec-checks">
        {list.map(([ok, t, fix, target]) => (
          <li key={t} className={ok ? 'ok' : 'todo'}>
            {ok ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
            <div><b>{t}</b>{!ok && <button type="button" onClick={() => go(target)}>{fix}</button>}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- journal ---------- */
const FILTERS = [
  ['all', 'Tout', () => true],
  ['login', 'Connexions', (e) => ['admin_login', 'admin_login_fail', 'admin_lock', 'user_lock', 'backup_code_used'].includes(e.type)],
  ['alert', 'Alertes', (e) => ['warn', 'bad'].includes(LOG[e.type]?.[2])],
  ['account', 'Mon compte', (e) => ['password_change', '2fa_on', '2fa_off', 'backup_codes_new', 'sessions_revoked'].includes(e.type)],
  ['users', 'Utilisateurs', (e) => ['user_deleted', 'user_role', 'user_blocked'].includes(e.type)],
];
const dayLabel = (d) => {
  const t = new Date(d); t.setHours(0, 0, 0, 0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today - t) / DAY);
  if (diff === 0) return 'Aujourd’hui';
  if (diff === 1) return 'Hier';
  return t.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};
const hour = (d) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

function Journal({ log }) {
  const [filter, setFilter] = useState('all');
  const [max, setMax] = useState(12);
  const fn = FILTERS.find(([k]) => k === filter)[2];
  const items = log.filter(fn);
  const shown = items.slice(0, max);
  let lastDay = '';
  return (
    <div className="card sec-log" id="sec-journal">
      <div className="sec-card-head">
        <span className="sec-ic"><History size={20} /></span>
        <div><h2>Journal de sécurité</h2><p className="muted">Connexions, tentatives refusées et actions sensibles.</p></div>
      </div>
      <div className="sec-filters" role="tablist">
        {FILTERS.map(([k, t, f]) => (
          <button key={k} type="button" role="tab" aria-selected={filter === k} className={filter === k ? 'on' : ''} onClick={() => { setFilter(k); setMax(12); }}>
            {t} <span>{log.filter(f).length}</span>
          </button>
        ))}
      </div>
      {items.length === 0 ? <p className="muted sec-empty">Aucun événement dans cette catégorie.</p> : (
        <ul>
          {shown.map((e) => {
            const [Icon, label, tone] = LOG[e.type] || [History, e.type, ''];
            const day = dayLabel(e.at);
            const head = day !== lastDay ? (lastDay = day) : null;
            return (
              <li key={e.id} className={`${tone}${head ? ' first' : ''}`} data-day={head || undefined}>
                <span className="sec-log-ic"><Icon size={16} /></span>
                <div className="sec-log-body">
                  <b>{label}</b>{e.username && <span className="muted"> · @{e.username}</span>}
                  {e.detail && <span className="sec-log-detail">{e.detail}</span>}
                  <span className="sec-log-meta"><span>{e.device}</span>{e.ip && <bdi dir="ltr">{e.ip}</bdi>}</span>
                </div>
                <time className="sec-log-time" dateTime={e.at}>{hour(e.at)}</time>
              </li>
            );
          })}
        </ul>
      )}
      {items.length > max && (
        <button type="button" className="btn btn-outline sec-more" onClick={() => setMax((m) => m + 20)}>
          <ChevronDown size={16} /> Afficher plus ({items.length - max} restants)
        </button>
      )}
    </div>
  );
}

/* ---------- page ---------- */
export default function SecuritySection() {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');
  const [revoked, setRevoked] = useState(false);
  const reload = useCallback(() => adminApi('/api/admin/security').then(setInfo).catch((e) => setError(e.message)), []);
  useEffect(() => { reload(); }, [reload]);
  if (!info) return <div className="card empty">{error || 'Chargement…'}</div>;

  const revoke = async () => {
    if (!confirm('Déconnecter tous vos autres appareils (site et admin) ? Cette session reste ouverte.')) return;
    try { await adminApi('/api/admin/sessions/revoke', { method: 'POST' }); setRevoked(true); reload(); } catch (e) { alert(e.message); }
  };

  return (
    <div className="sec-page">
      <div className="admin-head"><div><h1>Sécurité</h1><p className="sub" style={{ marginBottom: 0 }}>Protégez l’accès à l’espace administrateur</p></div></div>

      <Hero info={info} />

      <div className="sec-status">
        <div><LogIn size={18} /><span>Dernière connexion<b>{fmt(info.lastAdminLogin)}</b></span></div>
        <div><KeyRound size={18} /><span>Mot de passe modifié<b>{info.passwordChangedAt ? fmt(info.passwordChangedAt) : 'Jamais'}</b></span></div>
        <div><Clock size={18} /><span>Déconnexion automatique<b>Après {info.idleMinutes} min d’inactivité</b></span></div>
        <div><ShieldHalf size={18} /><span>Codes de secours<b>{info.twoFactor ? `${info.backupLeft} restant${info.backupLeft > 1 ? 's' : ''}` : '—'}</b></span></div>
      </div>

      <div className="sec-grid">
        <div id="sec-pw"><PasswordCard onDone={reload} /></div>
        <div className="sec-col">
          <div id="sec-2fa"><TwoFactorCard info={info} reload={reload} /></div>
          <div className="card form-card sec-card">
            <div className="sec-card-head">
              <span className="sec-ic"><LogOut size={20} /></span>
              <div><h2>Appareils connectés</h2><p className="muted">Ordinateur partagé, téléphone perdu ? Fermez toutes les autres sessions ouvertes avec votre compte.</p></div>
            </div>
            {revoked && <div className="msg ok">Tous les autres appareils ont été déconnectés.</div>}
            <div className="sec-actions"><button type="button" className="btn btn-outline" onClick={revoke}><LogOut size={16} /> Déconnecter les autres appareils</button></div>
          </div>
        </div>
      </div>

      <Journal log={info.log} />
    </div>
  );
}
