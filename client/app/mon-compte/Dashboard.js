'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  LayoutDashboard, FileText, Wrench, Heart, MessageSquare, UserCog, Lock, LogOut, Plus, Eye, Clock, CheckCircle2,
  XCircle, Pencil, Trash2, ExternalLink, Mail, ShieldCheck, ArrowRight, Sparkles, Bell, BellRing, ArrowUpCircle, BadgeCheck, RotateCcw, Search,
} from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import AnnonceCard from '@/components/AnnonceCard';
import WilayaSelect from '@/components/WilayaSelect';
import { apiGet, apiSend } from '@/lib/api';
import { imgSrc, priceParts, fmtDate as fmtD } from '@/lib/format';
import { Messages, Notifications, NotifIcon, ago } from './Inbox';

const ST = {
  online: { label: 'En ligne', icon: CheckCircle2 },
  pending: { label: 'En attente', icon: Clock },
  rejected: { label: 'Refusée', icon: XCircle },
};
const fmtDate = (d, lang) => fmtD(d, lang, { day: '2-digit', month: 'short', year: 'numeric' });
const nf = (n) => Number(n || 0).toLocaleString('fr-FR');

function Status({ s }) {
  const { t } = useApp();
  const { label, icon: I } = ST[s] || ST.online;
  return <span className={`st ${s}`}><I size={13} aria-hidden="true" /> {t(label)}</span>;
}
function Head({ title, sub, children }) {
  const { t } = useApp();
  return (
    <div className="admin-head">
      <div><h1>{t(title)}</h1>{sub && <p className="sub" style={{ marginBottom: 0 }}>{t(sub)}</p>}</div>
      {children}
    </div>
  );
}
function Empty({ icon: I, title, text, action }) {
  const { t } = useApp();
  return (
    <div className="card us-empty">
      <span className="ic"><I size={26} /></span>
      <b>{t(title)}</b>
      <p>{t(text)}</p>
      {action}
    </div>
  );
}

export default function Dashboard() {
  const { user, ready, logout, favorites, refresh, inbox, t } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const tab = sp.get('tab') || 'dashboard';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => apiSend('/api/me/dashboard', { method: 'GET' }).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message)), []);

  useEffect(() => { if (ready && !user) router.replace('/connexion?next=/mon-compte'); }, [ready, user, router]);
  // Recharge aussi quand un nouveau message ou une notification arrive.
  useEffect(() => { if (user) load(); }, [user, favorites.length, inbox.messages, inbox.notifications, load]);

  const go = (k) => router.push(k === 'dashboard' ? pathname : `${pathname}?tab=${k}`, { scroll: false });
  const doLogout = () => { logout(); router.push('/'); };

  if (!user || !data) return <div className="container empty" style={{ padding: 80 }}>{error || t('Chargement de votre espace…')}</div>;

  const s = data.stats;
  const NAV = [
    ['dashboard', 'Tableau de bord', LayoutDashboard],
    ['annonces', 'Mes annonces', FileText, s.annonces.total],
    ['services', 'Mes services', Wrench, s.services.total],
    ['favoris', 'Mes favoris', Heart, data.favoris.length],
    ['alertes', 'Mes alertes', BellRing],
    ['messages', 'Messagerie', MessageSquare, inbox.messages, true],
    ['notifications', 'Notifications', Bell, inbox.notifications, true],
    ['profil', 'Mon profil', UserCog],
    ['securite', 'Sécurité', Lock],
  ];
  const props = { data, load, go, user };

  return (
    <div className="us">
      <div className="us-wrap">
        <aside className="admin-side us-side" aria-label={t('Menu de mon espace')}>
          <div className="us-profile">
            <span className="av">{user.avatar ? <img src={user.avatar} alt="" referrerPolicy="no-referrer" /> : (user.name || user.username || 'U')[0].toUpperCase()}</span>
            <div><b>{user.name}</b><small>{t(user.type || 'Particulier')} · {t('depuis {y}', { y: new Date(user.createdAt).getFullYear() })}</small></div>
          </div>
          <nav>
            {NAV.map(([k, label, Icon, n, alert]) => (
              <button key={k} type="button" className={tab === k ? 'on' : ''} aria-current={tab === k ? 'page' : undefined} onClick={() => go(k)}>
                <Icon size={18} aria-hidden="true" /> {t(label)}
                {n ? <span className={`badge ${alert ? '' : 'soft'}`}>{n}</span> : null}
              </button>
            ))}
          </nav>
          <div className="us-side-foot">
            <Link href="/publier" className="hd-publish"><Plus size={18} strokeWidth={3} /> {t('Déposer une annonce')}</Link>
            {user.role === 'admin' && <Link href="/admin" className="us-admin-link"><ShieldCheck size={16} /> {t('Espace admin')}</Link>}
            <button type="button" className="us-logout" onClick={doLogout}><LogOut size={16} /> {t('Se déconnecter')}</button>
          </div>
        </aside>

        <section className="admin-main us-main">
          {sp.get('bienvenue') && <div className="msg ok" style={{ marginTop: 0, marginBottom: 16 }}>{t('Bienvenue {name} ! Votre compte a été créé avec Google. Complétez votre profil (téléphone, wilaya) pour inspirer confiance aux acheteurs.', { name: user.name })}</div>}
          {sp.get('publie') && <div className="msg ok" style={{ marginTop: 0, marginBottom: 16 }}>{t('Merci ! Votre annonce a bien été reçue : elle sera visible dès sa validation par notre équipe.')}</div>}
          {tab === 'dashboard' && <Overview {...props} />}
          {tab === 'annonces' && <MyAnnonces {...props} />}
          {tab === 'services' && <MyServices {...props} />}
          {tab === 'favoris' && <Favorites {...props} />}
          {tab === 'alertes' && <MyAlerts />}
          {tab === 'messages' && <Messages />}
          {tab === 'notifications' && <Notifications />}
          {tab === 'profil' && <Profile user={user} onSaved={() => { refresh(); load(); }} />}
          {tab === 'securite' && <Security user={user} onLogout={doLogout} onSaved={refresh} />}
        </section>
      </div>
    </div>
  );
}

/* ---------- tableau de bord ---------- */
function Overview({ data, go, user }) {
  const s = data.stats;
  const { inbox, t } = useApp();
  const missing = [!user.phone && 'téléphone', !user.city && 'ville'].filter(Boolean);
  const completion = Math.round(((3 - missing.length) / 3) * 100);
  return (
    <>
      <div className="us-welcome">
        <div>
          <span className="us-hello"><Sparkles size={16} /> {t('Bonjour {name} !', { name: user.name?.split(' ')[0] })}</span>
          <h1>{t('Bienvenue dans votre espace')}</h1>
          <p>{t('Gérez vos annonces, vos services, vos messages et vos notifications au même endroit.')}</p>
        </div>
        <Link href="/publier" className="ab-cta">{t('Déposer une annonce')} <span><Plus size={16} /></span></Link>
      </div>

      <div className="kpi-grid us-kpis">
        <button type="button" className="card kpi" onClick={() => go('annonces')}><span className="ic"><FileText size={22} /></span><div><b>{s.annonces.online}</b><span>{t('annonces en ligne')}</span></div></button>
        <button type="button" className="card kpi" onClick={() => go('annonces')}><span className="ic warm"><Clock size={22} /></span><div><b>{s.annonces.pending}</b><span>{t('en attente de validation')}</span></div></button>
        <div className="card kpi"><span className="ic green"><Eye size={22} /></span><div><b>{nf(s.views)}</b><span>{t('vues au total')}</span></div></div>
        <button type="button" className="card kpi" onClick={() => go('messages')}><span className="ic red"><MessageSquare size={22} /></span><div><b>{inbox.messages}</b><span>{t('messages non lus')}</span></div></button>
      </div>

      <div className="us-grid">
        <div className="card us-card">
          <div className="us-card-head"><h2>{t('Mes dernières annonces')}</h2><button type="button" className="st-link" onClick={() => go('annonces')}>{t('Tout voir')} <ArrowRight size={14} /></button></div>
          {data.annonces.length ? (
            <div className="table-wrap">
              <table className="admin-table">
                <tbody>
                  {data.annonces.slice(0, 5).map((a) => (
                    <tr key={a.id}>
                      <td style={{ width: 76 }}><img className="thumb" src={imgSrc(a.images?.[0])} alt="" /></td>
                      <td><div className="t">{a.title}</div><div className="m">{priceParts(a, t.lang).main} · {fmtDate(a.createdAt, t.lang)}</div></td>
                      <td><span className="us-views"><Eye size={14} /> {nf(a.views)}</span></td>
                      <td>{a.sold ? <span className="st sold"><BadgeCheck size={13} /> {t('Vendu')}</span> : <Status s={a.status} />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="muted us-pad">{t('Vous n’avez pas encore publié d’annonce.')}</p>}
        </div>

        <div className="us-col">
          <div className="card us-card">
            <h2>{t('Profil complété à {n} %', { n: completion })}</h2>
            <div className="us-progress"><span style={{ width: `${completion}%` }} /></div>
            <p className="muted" style={{ fontSize: 14 }}>{missing.length ? t('Ajoutez votre {x} pour inspirer confiance aux acheteurs.', { x: missing.map((m) => t(m)).join(` ${t('et')} `) }) : t('Votre profil est complet. Bravo !')}</p>
            {missing.length > 0 && <button type="button" className="btn btn-outline btn-sm" style={{ marginTop: 12 }} onClick={() => go('profil')}>{t('Compléter mon profil')}</button>}
          </div>
          <div className="card us-card">
            <div className="us-card-head"><h2>{t('Derniers messages')}</h2><button type="button" className="st-link" onClick={() => go('messages')}>{t('Messagerie')} <ArrowRight size={14} /></button></div>
            {data.conversations.length ? data.conversations.slice(0, 3).map((c) => (
              <Link key={c.id} href={`/mon-compte?tab=messages&c=${c.id}`} className={`us-msg-mini ${c.unread ? 'unread' : ''}`}>
                <span className="av">{(c.other.name || '?')[0].toUpperCase()}</span>
                <div><b>{c.other.name}</b><span>{c.last?.mine ? t('Vous : ') : ''}{c.last?.body}</span></div>
                {c.unread > 0 && <span className="mi-badge">{c.unread}</span>}
              </Link>
            )) : <p className="muted">{t('Aucun message pour l’instant.')}</p>}
          </div>
          <div className="card us-card">
            <div className="us-card-head"><h2>{t('Notifications')}</h2><button type="button" className="st-link" onClick={() => go('notifications')}>{t('Tout voir')} <ArrowRight size={14} /></button></div>
            {data.notifications.length ? data.notifications.slice(0, 4).map((n) => (
              <Link key={n.id} href={n.link || '/mon-compte?tab=notifications'} className={`us-notif-mini ${n.read ? '' : 'unread'}`}>
                <NotifIcon type={n.type} />
                <div><b>{t.msg(n.title)}</b><span>{ago(n.createdAt, t.lang)}</span></div>
              </Link>
            )) : <p className="muted">{t('Rien de nouveau.')}</p>}
          </div>
          <div className="card us-card us-quick">
            <h2>{t('Raccourcis')}</h2>
            <Link href="/publier"><Plus size={16} /> {t('Nouvelle annonce')}</Link>
            <Link href="/services?proposer=1"><Wrench size={16} /> {t('Proposer un service')}</Link>
            <button type="button" onClick={() => go('favoris')}><Heart size={16} /> {t('Mes favoris')} ({data.favoris.length})</button>
            <Link href="/contact"><Mail size={16} /> {t('Contacter le support')}</Link>
          </div>
        </div>
      </div>
    </>
  );
}

/* ---------- mes annonces ---------- */
function MyAnnonces({ data, load }) {
  const { t } = useApp();
  const [filter, setFilter] = useState('');
  const list = data.annonces.filter((a) => !filter || a.status === filter);
  const remove = async (a) => {
    if (!confirm(t('Supprimer définitivement l’annonce « {title} » ?', { title: a.title }))) return;
    try { await apiSend(`/api/annonces/${a.id}`, { method: 'DELETE' }); load(); } catch (e) { alert(e.message); }
  };
  const act = async (a, path, body) => {
    try { await apiSend(`/api/annonces/${a.id}/${path}`, { body }); load(); } catch (e) { alert(e.message); }
  };
  const canBump = (a) => new Date(a.nextBump).getTime() <= Date.now();
  const s = data.stats.annonces;
  return (
    <>
      <Head title="Mes annonces" sub={t('{n} annonce(s) · {o} en ligne', { n: s.total, o: s.online })}>
        <Link href="/publier" className="hd-publish"><Plus size={18} strokeWidth={3} /> {t('Nouvelle annonce')}</Link>
      </Head>
      <div className="st-seg us-filter" role="group" aria-label={t('Filtrer par statut')}>
        {[['', `${t('Toutes')} (${s.total})`], ['online', `${t('En ligne')} (${s.online})`], ['pending', `${t('En attente')} (${s.pending})`], ['rejected', `${t('Refusées')} (${s.rejected})`]].map(([k, l]) => (
          <button key={k} type="button" aria-pressed={filter === k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {list.length ? (
        <div className="card">
          <div className="table-wrap">
            <table className="admin-table us-table">
              <thead><tr><th>{t('Annonce')}</th><th>{t('Prix')}</th><th>{t('Statistiques')}</th><th>{t('Statut')}</th><th style={{ textAlign: 'right' }}>{t('Actions')}</th></tr></thead>
              <tbody>
                {list.map((a) => (
                  <tr key={a.id}>
                    <td><div className="us-cell"><img className="thumb" src={imgSrc(a.images?.[0])} alt="" /><div><div className="t">{a.title}</div><div className="m">{t(a.categoryName)} · {t(a.city || a.wilaya)} · {fmtDate(a.createdAt, t.lang)}</div></div></div></td>
                    <td><b>{priceParts(a, t.lang).main}</b></td>
                    <td><span className="us-views"><Eye size={14} /> {nf(a.views)}</span> <span className="us-views"><Heart size={14} /> {a.favCount}</span></td>
                    <td>{a.sold ? <span className="st sold"><BadgeCheck size={13} /> {t('Vendu')}</span> : <Status s={a.status} />}</td>
                    <td>
                      <div className="us-actions">
                        {a.status === 'online' && <Link href={`/annonces/${a.id}`} className="icon-act" title={t('Voir l’annonce')} aria-label={`${t('Voir')} ${a.title}`}><ExternalLink size={16} /></Link>}
                        {a.status === 'online' && !a.sold && (
                          <button type="button" className="icon-act" disabled={!canBump(a)} onClick={() => act(a, 'bump')}
                            title={canBump(a) ? t('Remonter en tête des annonces (gratuit, 1 fois / 7 jours)') : t('Remontée possible le {date}', { date: fmtD(a.nextBump, t.lang) })} aria-label={`${t('Remonter')} ${a.title}`}><ArrowUpCircle size={16} /></button>
                        )}
                        {a.status === 'online' && (
                          <button type="button" className="icon-act" onClick={() => act(a, 'sold', { sold: !a.sold })}
                            title={a.sold ? t('Remettre en vente') : t('Marquer comme vendu')} aria-label={`${a.sold ? t('Remettre en vente') : t('Marquer comme vendu')} ${a.title}`}>{a.sold ? <RotateCcw size={16} /> : <BadgeCheck size={16} />}</button>
                        )}
                        <Link href={`/publier?edit=${a.id}`} className="icon-act" title={t('Modifier')} aria-label={`${t('Modifier')} ${a.title}`}><Pencil size={16} /></Link>
                        <button type="button" className="icon-act danger" title={t('Supprimer')} aria-label={`${t('Supprimer')} ${a.title}`} onClick={() => remove(a)}><Trash2 size={16} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <Empty icon={FileText} title={filter ? 'Aucune annonce avec ce statut' : 'Aucune annonce pour le moment'} text="Publiez votre première annonce gratuitement : elle sera en ligne en 2 minutes." action={<Link href="/publier" className="btn btn-yellow">{t('Déposer une annonce')}</Link>} />
      )}
    </>
  );
}

/* ---------- mes alertes ---------- */
function MyAlerts() {
  const { t } = useApp();
  const [list, setList] = useState(null);
  const [error, setError] = useState('');
  const load = useCallback(() => apiSend('/api/me/alerts', { method: 'GET' }).then(setList).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const remove = async (x) => {
    if (!confirm(t('Supprimer l’alerte « {label} » ?', { label: x.label }))) return;
    try { await apiSend(`/api/me/alerts/${x.id}`, { method: 'DELETE' }); load(); } catch (e) { alert(e.message); }
  };
  if (!list) return <div className="card empty">{error || t('Chargement…')}</div>;
  return (
    <>
      <Head title="Mes alertes" sub="Une notification vous prévient dès qu’une nouvelle annonce correspond à votre recherche">
        <Link href="/annonces" className="hd-publish"><Search size={18} strokeWidth={3} /> {t('Nouvelle recherche')}</Link>
      </Head>
      {list.length ? (
        <ul className="card us-alerts">
          {list.map((x) => (
            <li key={x.id}>
              <span className="ic"><BellRing size={18} /></span>
              <div><b>{x.label}</b><small>{t('Créée le {date}', { date: fmtDate(x.createdAt, t.lang) })} · {x.count} {t(x.count > 1 ? 'annonces en ligne' : 'annonce en ligne')}</small></div>
              <Link href={`/annonces?${new URLSearchParams(x.query)}`} className="btn btn-outline btn-sm">{t('Voir')}</Link>
              <button type="button" className="icon-act danger" title={t('Supprimer')} aria-label={`${t('Supprimer')} ${x.label}`} onClick={() => remove(x)}><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      ) : (
        <Empty icon={BellRing} title="Aucune alerte" text="Lancez une recherche dans les annonces puis cliquez sur « Créer une alerte » pour être prévenu des nouveautés." action={<Link href="/annonces" className="btn btn-yellow">{t('Rechercher des annonces')}</Link>} />
      )}
    </>
  );
}

/* ---------- mes services ---------- */
function MyServices({ data, load }) {
  const { t } = useApp();
  const remove = async (x) => {
    if (!confirm(t('Supprimer le service « {title} » ?', { title: x.title }))) return;
    try { await apiSend(`/api/services/${x.id}`, { method: 'DELETE' }); load(); } catch (e) { alert(e.message); }
  };
  return (
    <>
      <Head title="Mes services" sub="Vos prestations visibles dans l’annuaire des professionnels">
        <Link href="/services?proposer=1" className="hd-publish"><Plus size={18} strokeWidth={3} /> {t('Proposer un service')}</Link>
      </Head>
      {data.services.length ? (
        <div className="card">
          <div className="table-wrap">
            <table className="admin-table us-table">
              <thead><tr><th>{t('Service')}</th><th>{t('Type')}</th><th>{t('Vues')}</th><th>{t('Statut')}</th><th style={{ textAlign: 'right' }}>{t('Actions')}</th></tr></thead>
              <tbody>
                {data.services.map((x) => (
                  <tr key={x.id}>
                    <td><div className="us-cell"><img className="thumb" src={imgSrc(x.image)} alt="" /><div><div className="t">{x.title}</div><div className="m">{t(x.city || x.wilaya)} · {fmtDate(x.createdAt, t.lang)}</div></div></div></td>
                    <td>{t(x.typeName)}</td>
                    <td><span className="us-views"><Eye size={14} /> {nf(x.views)}</span></td>
                    <td><Status s={x.status} /></td>
                    <td><div className="us-actions"><button type="button" className="icon-act danger" title={t('Supprimer')} aria-label={`${t('Supprimer')} ${x.title}`} onClick={() => remove(x)}><Trash2 size={16} /></button></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <Empty icon={Wrench} title="Aucun service publié" text="Artisan, prestataire ou entreprise ? Présentez vos services gratuitement dans l’annuaire." action={<Link href="/services?proposer=1" className="btn btn-yellow">{t('Proposer un service')}</Link>} />
      )}
    </>
  );
}

/* ---------- favoris ---------- */
function Favorites({ data }) {
  const { t } = useApp();
  return (
    <>
      <Head title="Mes favoris" sub={t('{n} annonce(s) sauvegardée(s)', { n: data.favoris.length })} />
      {data.favoris.length ? (
        <div className="us-fav-grid">{data.favoris.map((a) => <AnnonceCard key={a.id} a={a} />)}</div>
      ) : (
        <Empty icon={Heart} title="Aucun favori" text="Cliquez sur le ♥ d’une annonce pour la retrouver ici." action={<Link href="/annonces" className="btn btn-yellow">{t('Parcourir les annonces')}</Link>} />
      )}
    </>
  );
}

/* ---------- profil ---------- */
function Profile({ user, onSaved }) {
  const { t } = useApp();
  const [f, setF] = useState({ name: user.name || '', phone: user.phone || '', city: user.city || '' });
  const [wilayas, setWilayas] = useState([]);
  const [msg, setMsg] = useState(null);
  useEffect(() => { apiGet('/api/wilayas', { fallback: [] }).then(setWilayas); }, []);
  const save = async (e) => {
    e.preventDefault();
    try { await apiSend('/api/auth/me', { method: 'PUT', body: f }); setMsg({ ok: true, t: t('Profil mis à jour.') }); onSaved(); }
    catch (err) { setMsg({ ok: false, t: err.message }); }
  };
  return (
    <>
      <Head title="Mon profil" sub="Ces informations sont visibles par les acheteurs sur vos annonces" />
      <form className="card us-form" onSubmit={save}>
        <div className="us-form-grid">
          <div><label className="label" htmlFor="p-name">{t('Nom affiché')}</label><input id="p-name" className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required /></div>
          <div><label className="label" htmlFor="p-phone">{t('Téléphone')}</label><input id="p-phone" className="input" inputMode="tel" placeholder="05 XX XX XX XX" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></div>
          <div><label className="label">{t('Wilaya')}</label><WilayaSelect wilayas={wilayas} value={f.city} onChange={(w) => setF({ ...f, city: w })} allLabel={null} placeholder={t('Choisir votre wilaya…')} /></div>
          <div><label className="label" htmlFor="p-mail">{t('E-mail')}</label><input id="p-mail" className="input" value={user.email} disabled /><p className="hint">{t('Nom d’utilisateur :')} @{user.username}</p></div>
        </div>
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} role="status">{msg.t}</div>}
        <button className="btn btn-yellow" style={{ marginTop: 20 }}>{t('Enregistrer les modifications')}</button>
      </form>
    </>
  );
}

/* ---------- sécurité ---------- */
function Security({ user, onLogout, onSaved }) {
  const { t } = useApp();
  const first = !user.hasPassword;
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [msg, setMsg] = useState(null);
  const save = async (e) => {
    e.preventDefault();
    if (f.next !== f.confirm) return setMsg({ ok: false, t: t('Les deux mots de passe ne correspondent pas.') });
    try { await apiSend('/api/auth/password', { method: 'PUT', body: { current: f.current, next: f.next } }); setMsg({ ok: true, t: first ? t('Mot de passe défini : vous pouvez aussi vous connecter avec votre e-mail.') : t('Mot de passe modifié.') }); setF({ current: '', next: '', confirm: '' }); onSaved(); }
    catch (err) { setMsg({ ok: false, t: err.message }); }
  };
  return (
    <>
      <Head title="Sécurité" sub="Protégez l’accès à votre compte" />
      <form className="card us-form" onSubmit={save} style={{ maxWidth: 620 }}>
        <h2>{first ? t('Définir un mot de passe') : t('Changer le mot de passe')}</h2>
        {first ? (
          <p className="muted" style={{ fontSize: 14 }}>{t('Vous vous connectez avec Google. Définissez un mot de passe si vous voulez aussi pouvoir vous connecter avec votre e-mail ({email}).', { email: user.email })}</p>
        ) : (
          <>
            <label className="label" htmlFor="s-cur">{t('Mot de passe actuel')}</label>
            <input id="s-cur" className="input" type="password" autoComplete="current-password" required value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} />
          </>
        )}
        <label className="label" htmlFor="s-new">{t('Nouveau mot de passe')}</label>
        <input id="s-new" className="input" type="password" autoComplete="new-password" minLength={8} required value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} />
        <p className="hint">{t('8 caractères minimum')}</p>
        <label className="label" htmlFor="s-conf">{t('Confirmer le nouveau mot de passe')}</label>
        <input id="s-conf" className="input" type="password" autoComplete="new-password" required value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} />
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`} role="status">{msg.t}</div>}
        <button className="btn btn-yellow" style={{ marginTop: 20 }}>{first ? t('Définir le mot de passe') : t('Mettre à jour')}</button>
      </form>
      <div className="card us-form us-google" style={{ maxWidth: 620, marginTop: 18 }}>
        <h2>{t('Connexion Google')}</h2>
        {user.google
          ? <p className="muted"><span className="us-g-ok">{t('Connecté')}</span> {t('Votre compte est lié à Google ({email}). Vous pouvez utiliser « Continuer avec Google » sur la page de connexion.', { email: user.email })}</p>
          : <p className="muted">{t('Non lié. Utilisez « Continuer avec Google » sur la page de connexion avec l’adresse {email} : votre compte sera lié automatiquement.', { email: user.email })}</p>}
      </div>
      <div className="card us-form" style={{ maxWidth: 620, marginTop: 18 }}>
        <h2>{t('Session')}</h2>
        <p className="muted">{t('Déconnectez-vous si vous utilisez un appareil partagé.')}</p>
        <button type="button" className="btn btn-outline" style={{ marginTop: 14 }} onClick={onLogout}><LogOut size={16} /> {t('Se déconnecter')}</button>
      </div>
    </>
  );
}
