'use client';

import Link from 'next/link';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft, Bell, BellOff, CheckCheck, CheckCircle2, ExternalLink, Heart, Inbox as InboxIcon, Mail, MailOpen, MessageSquare,
  PartyPopper, Search, Send, ShieldAlert, Trash2, UserPlus, Wrench, XCircle, FileText, Info, BellRing } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { apiSend } from '@/lib/api';
import { imgSrc } from '@/lib/format';

/* ---------- dates ---------- */
const DAY = 86400000;
const startOfDay = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x.getTime(); };
export function ago(iso) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'à l’instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 7 * 86400) return `il y a ${Math.floor(s / 86400)} j`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
const shortTime = (iso) => {
  const d = new Date(iso);
  return startOfDay(d) === startOfDay(Date.now()) ? d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
};
const dayLabel = (iso) => {
  const diff = Math.round((startOfDay(Date.now()) - startOfDay(iso)) / DAY);
  if (diff === 0) return 'Aujourd’hui';
  if (diff === 1) return 'Hier';
  return new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
};
const initial = (n) => (n || '?').trim()[0]?.toUpperCase() || '?';
const usePoll = (fn, ms) => {
  useEffect(() => {
    const id = setInterval(() => document.visibilityState === 'visible' && fn(), ms);
    return () => clearInterval(id);
  }, [fn, ms]);
};

/* =====================================================================
   Messagerie
   ===================================================================== */
export function Messages() {
  const { refreshInbox } = useApp();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const activeId = Number(sp.get('c')) || null;
  const [list, setList] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  const loadList = useCallback(() => apiSend('/api/me/conversations', { method: 'GET' }).then((l) => { setList(l); setError(''); }).catch((e) => setError(e.message)), []);
  useEffect(() => { loadList(); }, [loadList]);
  usePoll(loadList, 15000);

  const onThreadChange = useCallback(() => { loadList(); refreshInbox(); }, [loadList, refreshInbox]);
  const open = (id) => router.replace(`${pathname}?tab=messages${id ? `&c=${id}` : ''}`, { scroll: false });
  const shown = useMemo(() => (list || []).filter((c) => !q || `${c.other.name} ${c.subject} ${c.last?.body}`.toLowerCase().includes(q.toLowerCase())), [list, q]);
  const unread = (list || []).reduce((n, c) => n + c.unread, 0);

  return (
    <>
      <div className="admin-head">
        <div><h1>Messagerie</h1><p className="sub" style={{ marginBottom: 0 }}>{list ? `${list.length} conversation(s) · ${unread} message(s) non lu(s)` : 'Chargement…'}</p></div>
      </div>

      {list && list.length === 0 ? (
        <div className="card us-empty">
          <span className="ic"><MessageSquare size={26} /></span>
          <b>Aucune conversation</b>
          <p>Les acheteurs intéressés par vos annonces vous écriront ici. Vous pouvez aussi contacter un vendeur depuis une annonce ou demander un devis à un professionnel.</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link href="/annonces" className="btn btn-yellow">Parcourir les annonces</Link>
            <Link href="/services" className="btn btn-outline">Trouver un professionnel</Link>
          </div>
        </div>
      ) : (
        <div className={`card msg-app ${activeId ? 'has-thread' : ''}`}>
          <div className="msg-list">
            <label className="msg-search">
              <Search size={16} aria-hidden="true" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une conversation" aria-label="Rechercher une conversation" />
            </label>
            {error && <p className="msg err" style={{ margin: 12 }}>{error}</p>}
            {!list ? <p className="muted msg-pad">Chargement…</p> : shown.length === 0 ? <p className="muted msg-pad">Aucun résultat.</p> : (
              <ul>
                {shown.map((c) => (
                  <li key={c.id}>
                    <button type="button" className={`msg-item ${c.id === activeId ? 'on' : ''} ${c.unread ? 'unread' : ''}`} onClick={() => open(c.id)} aria-current={c.id === activeId ? 'true' : undefined}>
                      <span className="av">{initial(c.other.name)}{c.image && <img src={imgSrc(c.image)} alt="" />}</span>
                      <span className="mi-main">
                        <span className="mi-top"><b>{c.other.name}</b><time dateTime={c.lastAt}>{shortTime(c.lastAt)}</time></span>
                        <span className="mi-subject">{c.subject}</span>
                        <span className="mi-last">{c.last?.mine && <span className="me">Vous : </span>}{c.last?.body}</span>
                      </span>
                      {c.unread > 0 && <span className="mi-badge" aria-label={`${c.unread} non lu(s)`}>{c.unread}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="msg-thread">
            {activeId ? (
              <Thread key={activeId} id={activeId} onBack={() => open(null)} onChange={onThreadChange} />
            ) : (
              <div className="msg-placeholder">
                <span className="ic"><InboxIcon size={30} /></span>
                <b>Sélectionnez une conversation</b>
                <p className="muted">Vos échanges avec les acheteurs, vendeurs et professionnels s’affichent ici.</p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Thread({ id, onBack, onChange }) {
  const [c, setC] = useState(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef(null);
  const input = useRef(null);
  const count = useRef(0);

  const load = useCallback(async () => {
    try {
      const d = await apiSend(`/api/me/conversations/${id}`, { method: 'GET' });
      setC(d);
      setError('');
      if (d.items.length !== count.current) { count.current = d.items.length; onChange(); }
    } catch (e) { setError(e.message); }
  }, [id, onChange]);
  useEffect(() => { load(); }, [load]);
  usePoll(load, 8000);
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [c?.items.length]);

  const send = async (e) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await apiSend(`/api/me/conversations/${id}/messages`, { body: { body } });
      setText('');
      await load();
      input.current?.focus();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const markUnread = async () => { await apiSend(`/api/me/conversations/${id}/read`, { body: { read: false } }).catch(() => {}); onChange(); onBack(); };
  const remove = async () => {
    if (!confirm('Supprimer cette conversation de votre messagerie ?')) return;
    await apiSend(`/api/me/conversations/${id}`, { method: 'DELETE' }).catch((err) => alert(err.message));
    onChange();
    onBack();
  };

  if (!c) return <div className="msg-placeholder"><p className="muted">{error || 'Chargement…'}</p></div>;

  let lastDay = '';
  return (
    <>
      <header className="msg-thread-head">
        <button type="button" className="icon-act msg-back" onClick={onBack} aria-label="Retour aux conversations"><ArrowLeft size={18} /></button>
        <span className="av">{initial(c.other.name)}</span>
        <div className="mt-who">
          <b>{c.other.name}{c.other.guest && <span className="mt-tag">Visiteur</span>}</b>
          <Link href={c.link} className="mt-subject">{c.kind === 'service' ? 'Service' : 'Annonce'} : {c.subject} <ExternalLink size={12} /></Link>
        </div>
        <div className="mt-actions">
          <button type="button" className="icon-act" onClick={markUnread} title="Marquer comme non lu" aria-label="Marquer comme non lu"><MailOpen size={16} /></button>
          <button type="button" className="icon-act danger" onClick={remove} title="Supprimer la conversation" aria-label="Supprimer la conversation"><Trash2 size={16} /></button>
        </div>
      </header>

      <div className="msg-scroll" ref={scroller} aria-live="polite">
        {c.items.map((m) => {
          const day = dayLabel(m.at);
          const sep = day !== lastDay;
          lastDay = day;
          return (
            <Fragment key={m.id}>
              {sep && <div className="msg-day"><span>{day}</span></div>}
              <div className={`bubble ${m.mine ? 'mine' : ''}`}>
                <p>{m.body}</p>
                <time dateTime={m.at}>{new Date(m.at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</time>
              </div>
            </Fragment>
          );
        })}
      </div>

      {c.other.guest ? (
        <div className="msg-guest">
          <Info size={18} aria-hidden="true" />
          <p>Ce visiteur n’a pas de compte El Medina : répondez-lui par e-mail.</p>
          <a className="btn btn-yellow btn-sm" href={`mailto:${c.other.email}?subject=${encodeURIComponent(`Re : ${c.subject} (El Medina)`)}`}><Mail size={15} /> Répondre par e-mail</a>
        </div>
      ) : c.other.deleted ? (
        <div className="msg-guest"><Info size={18} aria-hidden="true" /><p>Ce compte a été supprimé : vous ne pouvez plus lui répondre.</p></div>
      ) : (
        <form className="msg-compose" onSubmit={send}>
          <textarea
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Écrire un message…"
            title="Entrée pour envoyer, Maj+Entrée pour aller à la ligne"
            aria-label="Votre message"
            maxLength={2000}
            rows={1}
          />
          <button type="submit" className="msg-send" disabled={!text.trim() || busy} aria-label="Envoyer"><Send size={18} /></button>
        </form>
      )}
      {error && <p className="msg err" role="alert" style={{ margin: '0 16px 12px' }}>{error}</p>}
    </>
  );
}

/* =====================================================================
   Notifications
   ===================================================================== */
const NT = {
  message: { icon: MessageSquare, cls: 'blue' },
  approved: { icon: CheckCircle2, cls: 'green' },
  rejected: { icon: XCircle, cls: 'red' },
  annonce: { icon: FileText, cls: 'blue' },
  service: { icon: Wrench, cls: 'blue' },
  favorite: { icon: Heart, cls: 'pink' },
  welcome: { icon: PartyPopper, cls: 'yellow' },
  moderation: { icon: ShieldAlert, cls: 'yellow' },
  user: { icon: UserPlus, cls: 'blue' },
  contact: { icon: Mail, cls: 'blue' },
  system: { icon: Bell, cls: 'blue' },
  alert: { icon: BellRing, cls: 'yellow' },
};
const group = (iso) => {
  const diff = (startOfDay(Date.now()) - startOfDay(iso)) / DAY;
  return diff < 1 ? 'Aujourd’hui' : diff < 7 ? 'Cette semaine' : 'Plus ancien';
};

export function NotifIcon({ type }) {
  const { icon: I, cls } = NT[type] || NT.system;
  return <span className={`nt-ic ${cls}`}><I size={18} aria-hidden="true" /></span>;
}

export function Notifications() {
  const { refreshInbox } = useApp();
  const router = useRouter();
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');

  const load = useCallback(() => apiSend('/api/me/notifications', { method: 'GET' }).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  usePoll(load, 20000);

  const act = async (path, opts) => { await apiSend(path, opts).catch((e) => alert(e.message)); await load(); refreshInbox(); };
  const openItem = async (n) => {
    if (!n.read) await apiSend('/api/me/notifications/read', { body: { id: n.id } }).catch(() => {});
    refreshInbox();
    if (n.link) router.push(n.link); else load();
  };

  const items = (data?.items || []).filter((n) => filter === 'all' || !n.read);
  const groups = items.reduce((acc, n) => { (acc[group(n.createdAt)] ||= []).push(n); return acc; }, {});

  return (
    <>
      <div className="admin-head">
        <div><h1>Notifications</h1><p className="sub" style={{ marginBottom: 0 }}>{data ? `${data.unread} non lue(s)` : 'Chargement…'}</p></div>
        {data?.items.length > 0 && (
          <div className="nt-tools">
            <button type="button" className="btn btn-outline btn-sm" disabled={!data.unread} onClick={() => act('/api/me/notifications/read', { body: {} })}><CheckCheck size={16} /> Tout marquer comme lu</button>
            <button type="button" className="btn btn-danger-soft btn-sm" disabled={data.items.length === data.unread} onClick={() => act('/api/me/notifications/lues', { method: 'DELETE' })}><Trash2 size={15} /> Effacer les lues</button>
          </div>
        )}
      </div>

      <div className="st-seg us-filter" role="group" aria-label="Filtrer les notifications">
        <button type="button" aria-pressed={filter === 'all'} className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>Toutes ({data?.items.length ?? 0})</button>
        <button type="button" aria-pressed={filter === 'unread'} className={filter === 'unread' ? 'on' : ''} onClick={() => setFilter('unread')}>Non lues ({data?.unread ?? 0})</button>
      </div>

      {error && <div className="msg err">{error}</div>}
      {data && items.length === 0 ? (
        <div className="card us-empty">
          <span className="ic"><BellOff size={26} /></span>
          <b>{filter === 'unread' ? 'Tout est lu' : 'Aucune notification'}</b>
          <p>Vous serez prévenu(e) ici des nouveaux messages, de la validation de vos annonces et de l’activité sur votre compte.</p>
        </div>
      ) : Object.entries(groups).map(([g, list]) => (
        <section key={g} className="nt-group">
          <h2>{g}</h2>
          <ul className="card nt-list">
            {list.map((n) => (
              <li key={n.id} className={n.read ? '' : 'unread'}>
                <button type="button" className="nt-item" onClick={() => openItem(n)}>
                  <NotifIcon type={n.type} />
                  <span className="nt-main">
                    <b>{n.title}</b>
                    {n.body && <span className="nt-body">{n.body}</span>}
                    <time dateTime={n.createdAt}>{ago(n.createdAt)}</time>
                  </span>
                  {!n.read && <span className="nt-dot" aria-label="Non lue" />}
                </button>
                <div className="nt-acts">
                  {!n.read && <button type="button" className="icon-act" title="Marquer comme lue" aria-label="Marquer comme lue" onClick={() => act('/api/me/notifications/read', { body: { id: n.id } })}><CheckCheck size={15} /></button>}
                  <button type="button" className="icon-act danger" title="Supprimer" aria-label="Supprimer la notification" onClick={() => act(`/api/me/notifications/${n.id}`, { method: 'DELETE' })}><Trash2 size={15} /></button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
