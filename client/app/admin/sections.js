'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FileText, Clock, Users, Mail, Eye, Building2, Bell, Download, Plus } from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import { CATEGORIES } from '@/lib/constants';
import { imgSrc, priceParts } from '@/lib/format';

/* ---------- utilitaires ---------- */
function useAdmin(path) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const reload = useCallback(() => {
    adminApi(path).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message));
  }, [path]);
  useEffect(() => { reload(); }, [reload]);
  return [data, reload, error];
}

const STATUS_LABEL = { online: 'En ligne', pending: 'En attente', rejected: 'Refusée' };
const fmtDate = (d) => new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

async function act(fn, after) {
  try { await fn(); after?.(); } catch (e) { alert(e.message); }
}

function Head({ title, sub, children }) {
  return (
    <div className="admin-head">
      <div><h1>{title}</h1>{sub && <p className="sub" style={{ marginBottom: 0 }}>{sub}</p>}</div>
      {children}
    </div>
  );
}

function Loading({ error }) {
  return <div className="card empty">{error || 'Chargement…'}</div>;
}

function downloadCsv(name, rows) {
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- tableau de bord ---------- */
export function Dashboard({ go }) {
  const [s, , error] = useAdmin('/api/admin/stats');
  if (!s) return <Loading error={error} />;
  const max = Math.max(1, ...s.byCategory.map((c) => c.count));
  return (
    <>
      <Head title="Tableau de bord" sub="Vue d’ensemble de l’activité d’El Medina" />
      <div className="kpi-grid">
        <div className="card kpi"><span className="ic"><FileText size={22} /></span><div><b>{s.annonces.total}</b><span>annonces ({s.annonces.online} en ligne)</span></div></div>
        <button className="card kpi" style={{ border: 0, textAlign: 'left' }} onClick={() => go('annonces')}><span className="ic warm"><Clock size={22} /></span><div><b>{s.annonces.pending + s.services.pending}</b><span>à valider</span></div></button>
        <div className="card kpi"><span className="ic green"><Users size={22} /></span><div><b>{s.users.total}</b><span>utilisateurs (+{s.users.week} cette semaine)</span></div></div>
        <button className="card kpi" style={{ border: 0, textAlign: 'left' }} onClick={() => go('contacts')}><span className="ic red"><Mail size={22} /></span><div><b>{s.contacts.unread}</b><span>messages non lus</span></div></button>
        <div className="card kpi"><span className="ic"><Eye size={22} /></span><div><b>{s.views.toLocaleString('fr-FR')}</b><span>vues d’annonces</span></div></div>
        <div className="card kpi"><span className="ic warm"><Building2 size={22} /></span><div><b>{s.agences}</b><span>agences partenaires</span></div></div>
        <div className="card kpi"><span className="ic green"><Bell size={22} /></span><div><b>{s.newsletter + s.alerts}</b><span>inscrits newsletter / alertes</span></div></div>
        <div className="card kpi"><span className="ic"><FileText size={22} /></span><div><b>{s.annonces.week}</b><span>nouvelles annonces (7 j)</span></div></div>
      </div>
      <div className="grid-2" style={{ gridTemplateColumns: '1fr 1.4fr', alignItems: 'start' }}>
        <div className="card">
          <h3 style={{ padding: '20px 20px 0', fontSize: 17 }}>Annonces par catégorie</h3>
          <div className="bars">
            {s.byCategory.map((c) => (
              <div className="b" key={c.slug}><span>{c.name}</span><span className="track"><span className="fill" style={{ width: `${(c.count / max) * 100}%` }} /></span><b>{c.count}</b></div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3 style={{ padding: '20px 20px 6px', fontSize: 17 }}>Dernières annonces</h3>
          <div className="table-wrap">
            <table className="admin-table">
              <tbody>
                {s.latest.map((a) => (
                  <tr key={a.id}>
                    <td><img className="thumb" src={imgSrc(a.images?.[0])} alt="" /></td>
                    <td><div className="t">{a.title}</div><div className="m">{a.ownerName} · {fmtDate(a.createdAt)}</div></td>
                    <td><span className={`st ${a.status}`}>{STATUS_LABEL[a.status]}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      {s.settings?.moderation && <p className="hint" style={{ marginTop: 16 }}>Modération activée : les nouvelles annonces et services attendent votre validation avant d’apparaître sur le site.</p>}
    </>
  );
}

/* ---------- annonces ---------- */
export function Annonces({ onChange }) {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [category, setCategory] = useState('');
  const params = new URLSearchParams({ q, status, category });
  const [list, reload, error] = useAdmin(`/api/admin/annonces?${params}`);
  const done = () => { reload(); onChange(); };
  const patch = (id, body) => act(() => adminApi(`/api/admin/annonces/${id}`, { method: 'PATCH', body }), done);
  const del = (a) => confirm(`Supprimer définitivement « ${a.title} » ?`) && act(() => adminApi(`/api/admin/annonces/${a.id}`, { method: 'DELETE' }), done);

  return (
    <>
      <Head title="Annonces" sub="Validez, mettez en avant ou supprimez les annonces" />
      <div className="card admin-filters">
        <input className="input" placeholder="Rechercher (titre, ville, auteur)…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Toutes catégories</option>
          {CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      </div>
      {!list ? <Loading error={error} /> : (
        <div className="card table-wrap">
          <table className="admin-table">
            <thead><tr><th></th><th>Annonce</th><th>Prix</th><th>Auteur</th><th>Statut</th><th>Mise en avant</th><th>Actions</th></tr></thead>
            <tbody>
              {list.map((a) => (
                <tr key={a.id}>
                  <td><img className="thumb" src={imgSrc(a.images?.[0])} alt="" /></td>
                  <td><Link href={`/annonces/${a.id}`} target="_blank" className="t">{a.title}</Link><div className="m">{a.categoryName} · {a.city} · {fmtDate(a.createdAt)} · {a.views} vues</div></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{priceParts(a).main}</td>
                  <td>{a.ownerName}</td>
                  <td><span className={`st ${a.status}`}>{STATUS_LABEL[a.status]}</span></td>
                  <td>
                    <select className="select" style={{ height: 34, fontSize: 13, width: 130 }} value={a.badge || ''} onChange={(e) => patch(a.id, { badge: e.target.value })}>
                      <option value="">Aucune</option><option value="une">À la une</option><option value="nouveau">Nouveau</option><option value="urgent">Urgent</option><option value="pro">Pro</option>
                    </select>
                  </td>
                  <td>
                    <div className="row-actions">
                      {a.status !== 'online' && <button className="mini ok" onClick={() => patch(a.id, { status: 'online' })}>Valider</button>}
                      {a.status !== 'rejected' && <button className="mini warn" onClick={() => patch(a.id, { status: 'rejected' })}>Refuser</button>}
                      {(() => { const f = a.featured === true || a.badge === 'une'; return <button className={`mini ${f ? '' : 'ok'}`} onClick={() => patch(a.id, { featured: !f })}>{f ? '★ Retirer vedette' : '☆ En vedette'}</button>; })()}
                      <button className="mini danger" onClick={() => del(a)}>Supprimer</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!list.length && <div className="empty">Aucune annonce.</div>}
        </div>
      )}
    </>
  );
}

/* ---------- services ---------- */
export function Services({ onChange }) {
  const [list, reload, error] = useAdmin('/api/admin/services');
  const done = () => { reload(); onChange(); };
  return (
    <>
      <Head title="Services" sub="Modérez les services proposés par les prestataires" />
      {!list ? <Loading error={error} /> : (
        <div className="card table-wrap">
          <table className="admin-table">
            <thead><tr><th></th><th>Service</th><th>Prestataire</th><th>Vues</th><th>Statut</th><th>Actions</th></tr></thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id}>
                  <td><img className="thumb" src={imgSrc(s.image)} alt="" /></td>
                  <td><div className="t">{s.title}</div><div className="m">{s.typeName} · {s.city} · {fmtDate(s.createdAt)}</div></td>
                  <td>{s.ownerName}</td>
                  <td>{s.views}</td>
                  <td><span className={`st ${s.status}`}>{STATUS_LABEL[s.status]}</span></td>
                  <td>
                    <div className="row-actions">
                      {s.status !== 'online' && <button className="mini ok" onClick={() => act(() => adminApi(`/api/admin/services/${s.id}`, { method: 'PATCH', body: { status: 'online' } }), done)}>Valider</button>}
                      {s.status !== 'rejected' && <button className="mini warn" onClick={() => act(() => adminApi(`/api/admin/services/${s.id}`, { method: 'PATCH', body: { status: 'rejected' } }), done)}>Refuser</button>}
                      <button className="mini danger" onClick={() => confirm('Supprimer ce service ?') && act(() => adminApi(`/api/admin/services/${s.id}`, { method: 'DELETE' }), done)}>Supprimer</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* ---------- utilisateurs ---------- */
export function UsersSection() {
  const [q, setQ] = useState('');
  const [list, reload, error] = useAdmin(`/api/admin/users?q=${encodeURIComponent(q)}`);
  const patch = (u, body) => act(() => adminApi(`/api/admin/users/${u.id}`, { method: 'PATCH', body }), reload);
  return (
    <>
      <Head title="Utilisateurs" sub="Gérez les comptes, les rôles et les suspensions">
        {list && <button className="btn btn-outline btn-sm" onClick={() => downloadCsv('utilisateurs.csv', [['Nom d’utilisateur', 'Nom', 'E-mail', 'Téléphone', 'Type', 'Rôle', 'Annonces', 'Inscrit le'], ...list.map((u) => [u.username, u.name, u.email, u.phone, u.type, u.role, u.annonces, fmtDate(u.createdAt)])])}><Download size={15} /> Exporter CSV</button>}
      </Head>
      <div className="card admin-filters"><input className="input" placeholder="Rechercher (nom, e-mail, téléphone)…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {!list ? <Loading error={error} /> : (
        <div className="card table-wrap">
          <table className="admin-table">
            <thead><tr><th>Utilisateur</th><th>Contact</th><th>Type</th><th>Annonces</th><th>Inscrit le</th><th>Statut</th><th>Actions</th></tr></thead>
            <tbody>
              {list.map((u) => (
                <tr key={u.id}>
                  <td><div className="t">{u.name}</div><div className="m">@{u.username}</div></td>
                  <td><div>{u.email}</div><div className="m">{u.phone || '—'}</div></td>
                  <td>
                    <select className="select" style={{ height: 34, fontSize: 13, width: 140 }} value={u.type} onChange={(e) => patch(u, { type: e.target.value })}>
                      <option>Particulier</option><option>Professionnel</option>
                    </select>
                  </td>
                  <td>{u.annonces}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtDate(u.createdAt)}</td>
                  <td>
                    {u.role === 'admin' && <span className="st admin">Admin</span>}{' '}
                    {u.blocked ? <span className="st blocked">Suspendu</span> : <span className="st online">Actif</span>}
                  </td>
                  <td>
                    <div className="row-actions">
                      <button className={`mini ${u.blocked ? 'ok' : 'warn'}`} onClick={() => patch(u, { blocked: !u.blocked })}>{u.blocked ? 'Réactiver' : 'Suspendre'}</button>
                      <button className="mini dark" onClick={() => confirm(u.role === 'admin' ? `Retirer les droits admin de ${u.name} ?` : `Donner les droits admin à ${u.name} ?`) && patch(u, { role: u.role === 'admin' ? 'user' : 'admin' })}>{u.role === 'admin' ? 'Retirer admin' : 'Rendre admin'}</button>
                      <button className="mini danger" onClick={() => confirm(`Supprimer le compte de ${u.name} et toutes ses annonces ? Action définitive.`) && act(() => adminApi(`/api/admin/users/${u.id}`, { method: 'DELETE' }), reload)}>Supprimer</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/* ---------- agences ---------- */
export function Agences() {
  const [list, reload, error] = useAdmin('/api/agences');
  const [edit, setEdit] = useState(null); // null = fermé, {} = nouvelle, {id…} = modification
  const [msg, setMsg] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (!fd.get('image')?.size) fd.delete('image');
    fd.set('verified', e.currentTarget.verified.checked ? 'true' : 'false');
    try {
      await adminApi(edit.id ? `/api/admin/agences/${edit.id}` : '/api/admin/agences', { method: edit.id ? 'PUT' : 'POST', body: fd });
      setEdit(null); setMsg(''); reload();
    } catch (err) { setMsg(err.message); }
  };

  return (
    <>
      <Head title="Agences partenaires" sub="Vitrines des professionnels affichées sur le site">
        <button className="btn btn-yellow btn-sm" onClick={() => setEdit({})}><Plus size={15} /> Nouvelle agence</button>
      </Head>
      {!list ? <Loading error={error} /> : (
        <div className="card table-wrap">
          <table className="admin-table">
            <thead><tr><th></th><th>Agence</th><th>Secteur</th><th>Ville</th><th>Vérifiée</th><th>Actions</th></tr></thead>
            <tbody>
              {list.map((ag) => (
                <tr key={ag.id}>
                  <td><img className="thumb" src={imgSrc(ag.image)} alt="" /></td>
                  <td><Link href={`/agences/${ag.id}`} target="_blank" className="t">{ag.name}</Link></td>
                  <td>{ag.sector}</td>
                  <td>{ag.city}</td>
                  <td>{ag.verified ? <span className="st online">Pro vérifié</span> : <span className="st pending">Non</span>}</td>
                  <td>
                    <div className="row-actions">
                      <button className="mini" onClick={() => setEdit(ag)}>Modifier</button>
                      <button className="mini danger" onClick={() => confirm(`Supprimer l’agence ${ag.name} ?`) && act(() => adminApi(`/api/admin/agences/${ag.id}`, { method: 'DELETE' }), reload)}>Supprimer</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <div className="modal-back" onClick={() => setEdit(null)}>
          <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <h3>{edit.id ? 'Modifier l’agence' : 'Nouvelle agence'}</h3>
            <label className="label">Nom *</label>
            <input className="input" name="name" required defaultValue={edit.name} />
            <label className="label">Secteur</label>
            <input className="input" name="sector" defaultValue={edit.sector} placeholder="ex. Immobilier" />
            <label className="label">Ville</label>
            <input className="input" name="city" defaultValue={edit.city} />
            <label className="label">Image {edit.id && '(laisser vide pour garder l’actuelle)'}</label>
            <input type="file" name="image" accept="image/jpeg,image/png,image/webp" />
            <label className="switch" style={{ marginTop: 18 }}><input type="checkbox" name="verified" defaultChecked={edit.verified ?? true} /> Badge « Pro vérifié »</label>
            {msg && <div className="msg err">{msg}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
              <button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Annuler</button>
              <button className="btn btn-yellow">Enregistrer</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

/* ---------- messages de contact ---------- */
export function Contacts({ onChange }) {
  const [list, reload, error] = useAdmin('/api/admin/contacts');
  const done = () => { reload(); onChange(); };
  return (
    <>
      <Head title="Messages de contact" sub="Questions, signalements et demandes de partenariat reçus via le formulaire" />
      {!list ? <Loading error={error} /> : !list.length ? <div className="card empty">Aucun message.</div> : (
        <div className="card">
          {list.map((c) => (
            <div key={c.id} className={`contact-item ${c.read ? '' : 'unread'}`}>
              <div className="top">
                <div><b>{c.name}</b> <span className="muted">· <a href={`mailto:${c.email}`} className="link-blue" style={{ fontWeight: 500 }}>{c.email}</a></span></div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className={`st ${c.subject === 'Signaler un abus' ? 'rejected' : c.subject === 'Partenariat pro' ? 'admin' : 'pending'}`}>{c.subject}</span>
                  <span className="m muted" style={{ fontSize: 12.5 }}>{fmtDate(c.createdAt)}</span>
                </div>
              </div>
              <p style={{ whiteSpace: 'pre-line' }}>{c.message}</p>
              <div className="row-actions">
                <a className="mini dark" href={`mailto:${c.email}?subject=${encodeURIComponent('Re : ' + c.subject)}`}>Répondre par e-mail</a>
                <button className="mini" onClick={() => act(() => adminApi(`/api/admin/contacts/${c.id}`, { method: 'PATCH', body: { read: !c.read } }), done)}>{c.read ? 'Marquer non lu' : 'Marquer lu'}</button>
                <button className="mini danger" onClick={() => confirm('Supprimer ce message ?') && act(() => adminApi(`/api/admin/contacts/${c.id}`, { method: 'DELETE' }), done)}>Supprimer</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------- newsletter & alertes ---------- */
export function Newsletter() {
  const [news, reloadNews] = useAdmin('/api/admin/newsletter');
  const [alerts, reloadAlerts] = useAdmin('/api/admin/alerts');
  const describe = (q = {}) => Object.entries(q).filter(([k]) => k !== 'page').map(([k, v]) => `${k} : ${v}`).join(' · ') || 'Toutes les annonces';
  return (
    <>
      <Head title="Newsletter & alertes" sub="Personnes inscrites aux e-mails du site" />
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <div className="admin-head" style={{ padding: '20px 20px 0' }}>
            <h3 style={{ fontSize: 17 }}>Newsletter ({news?.length ?? '…'})</h3>
            {news?.length > 0 && <button className="mini" onClick={() => downloadCsv('newsletter.csv', [['E-mail', 'Inscrit le'], ...news.map((n) => [n.email, fmtDate(n.createdAt)])])}><Download size={13} /> CSV</button>}
          </div>
          <table className="admin-table"><tbody>
            {(news || []).map((n) => (
              <tr key={n.id}><td>{n.email}</td><td className="m">{fmtDate(n.createdAt)}</td><td><button className="mini danger" onClick={() => act(() => adminApi(`/api/admin/newsletter/${n.id}`, { method: 'DELETE' }), reloadNews)}>Retirer</button></td></tr>
            ))}
          </tbody></table>
          {news && !news.length && <div className="empty">Aucun inscrit pour l’instant.</div>}
        </div>
        <div className="card">
          <div className="admin-head" style={{ padding: '20px 20px 0' }}>
            <h3 style={{ fontSize: 17 }}>Alertes de recherche ({alerts?.length ?? '…'})</h3>
            {alerts?.length > 0 && <button className="mini" onClick={() => downloadCsv('alertes.csv', [['E-mail', 'Recherche', 'Créée le'], ...alerts.map((a) => [a.email, describe(a.query), fmtDate(a.createdAt)])])}><Download size={13} /> CSV</button>}
          </div>
          <table className="admin-table"><tbody>
            {(alerts || []).map((a) => (
              <tr key={a.id}><td><div>{a.email}</div><div className="m">{describe(a.query)}</div></td><td className="m">{fmtDate(a.createdAt)}</td><td><button className="mini danger" onClick={() => act(() => adminApi(`/api/admin/alerts/${a.id}`, { method: 'DELETE' }), reloadAlerts)}>Retirer</button></td></tr>
            ))}
          </tbody></table>
          {alerts && !alerts.length && <div className="empty">Aucune alerte pour l’instant.</div>}
        </div>
      </div>
    </>
  );
}

/* ---------- FAQ ---------- */
const FAQ_CATS = { publier: 'Publier', acheter: 'Acheter', securite: 'Sécurité', pro: 'Pro', compte: 'Compte' };
export function Faq() {
  const [list, reload, error] = useAdmin('/api/faq');
  const [edit, setEdit] = useState(null);
  const [msg, setMsg] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await adminApi(edit.id ? `/api/admin/faq/${edit.id}` : '/api/admin/faq', { method: edit.id ? 'PUT' : 'POST', body });
      setEdit(null); setMsg(''); reload();
    } catch (err) { setMsg(err.message); }
  };
  return (
    <>
      <Head title="FAQ" sub="Questions affichées sur la page Aide">
        <button className="btn btn-yellow btn-sm" onClick={() => setEdit({ cat: 'publier' })}><Plus size={15} /> Nouvelle question</button>
      </Head>
      {!list ? <Loading error={error} /> : (
        <div className="card table-wrap">
          <table className="admin-table">
            <thead><tr><th>Rubrique</th><th>Question / réponse</th><th>Actions</th></tr></thead>
            <tbody>
              {list.map((f) => (
                <tr key={f.id}>
                  <td><span className="tag tag-soft">{FAQ_CATS[f.cat]}</span></td>
                  <td><div className="t">{f.q}</div><div className="m">{f.a}</div></td>
                  <td><div className="row-actions">
                    <button className="mini" onClick={() => setEdit(f)}>Modifier</button>
                    <button className="mini danger" onClick={() => confirm('Supprimer cette question ?') && act(() => adminApi(`/api/admin/faq/${f.id}`, { method: 'DELETE' }), reload)}>Supprimer</button>
                  </div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <div className="modal-back" onClick={() => setEdit(null)}>
          <form className="modal" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
            <h3>{edit.id ? 'Modifier la question' : 'Nouvelle question'}</h3>
            <label className="label">Rubrique</label>
            <select className="select" name="cat" defaultValue={edit.cat}>{Object.entries(FAQ_CATS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <label className="label">Question *</label>
            <input className="input" name="q" required defaultValue={edit.q} />
            <label className="label">Réponse *</label>
            <textarea className="textarea" name="a" required defaultValue={edit.a} />
            {msg && <div className="msg err">{msg}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 22 }}>
              <button type="button" className="btn btn-outline" onClick={() => setEdit(null)}>Annuler</button>
              <button className="btn btn-yellow">Enregistrer</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

/* ---------- paramètres ---------- */
export function SettingsSection() {
  const [settings, reload, error] = useAdmin('/api/admin/settings');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [msg, setMsg] = useState(null);
  const changePw = async (e) => {
    e.preventDefault();
    try {
      await adminApi('/api/admin/password', { method: 'PUT', body: pw });
      setMsg({ ok: true, t: 'Mot de passe modifié.' });
      setPw({ current: '', next: '' });
    } catch (err) { setMsg({ ok: false, t: err.message }); }
  };
  if (!settings) return <Loading error={error} />;
  return (
    <>
      <Head title="Paramètres" sub="Réglages du site et de votre compte administrateur" />
      <div className="card form-card" style={{ maxWidth: 720, marginBottom: 20 }}>
        <h2 style={{ fontSize: 20 }}>Modération</h2>
        <label className="switch" style={{ marginTop: 16 }}>
          <input type="checkbox" checked={!!settings.moderation} onChange={(e) => act(() => adminApi('/api/admin/settings', { method: 'PUT', body: { moderation: e.target.checked } }), reload)} />
          <span><b>Valider les annonces avant publication</b><br /><span className="muted" style={{ fontSize: 14 }}>Si activé, les nouvelles annonces et services restent « en attente » jusqu’à votre validation.</span></span>
        </label>
      </div>
      <form className="card form-card" style={{ maxWidth: 720 }} onSubmit={changePw}>
        <h2 style={{ fontSize: 20 }}>Changer mon mot de passe</h2>
        <label className="label">Mot de passe actuel</label>
        <input className="input" type="password" required autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
        <label className="label">Nouveau mot de passe (8 caractères min.)</label>
        <input className="input" type="password" required minLength={8} autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
        {msg && <div className={`msg ${msg.ok ? 'ok' : 'err'}`}>{msg.t}</div>}
        <button className="btn btn-yellow" style={{ marginTop: 20 }}>Enregistrer</button>
      </form>
    </>
  );
}
