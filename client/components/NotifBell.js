'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, MessageSquare } from 'lucide-react';
import { useApp } from './AppProvider';
import { apiSend } from '@/lib/api';
import { NotifIcon, ago } from '@/app/mon-compte/Inbox';

/** Cloche du header : compteur non lu + aperçu des dernières notifications. */
export default function NotifBell() {
  const { inbox, refreshInbox } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const ref = useRef(null);
  const btn = useRef(null);

  const load = () => apiSend('/api/me/notifications', { method: 'GET' }).then((d) => setItems(d.items.slice(0, 6))).catch(() => setItems([]));
  useEffect(() => { if (open) load(); }, [open, inbox.notifications]);
  useEffect(() => {
    if (!open) return;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    const esc = (e) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const go = async (n) => {
    setOpen(false);
    if (!n.read) await apiSend('/api/me/notifications/read', { body: { id: n.id } }).catch(() => {});
    refreshInbox();
    router.push(n.link || '/mon-compte?tab=notifications');
  };
  const readAll = async () => { await apiSend('/api/me/notifications/read', { body: {} }).catch(() => {}); refreshInbox(); load(); };
  const n = inbox.notifications;

  return (
    <div className="nb" ref={ref}>
      <button ref={btn} type="button" className="hd-icon" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true" aria-controls="nb-panel" aria-label={`Notifications${n ? ` (${n} non lues)` : ''}`} title="Notifications">
        <Bell size={20} />
        {n > 0 && <span className="count" aria-hidden="true">{n > 99 ? '99+' : n}</span>}
      </button>
      {open && (
        <div className="nb-panel" id="nb-panel" role="dialog" aria-label="Notifications">
          <div className="nb-head">
            <b>Notifications</b>
            {n > 0 && <button type="button" onClick={readAll}><CheckCheck size={15} /> Tout lire</button>}
          </div>
          <ul>
            {items === null ? <li className="nb-empty">Chargement…</li> : items.length === 0 ? <li className="nb-empty">Aucune notification pour l’instant.</li> : items.map((x) => (
              <li key={x.id}>
                <button type="button" className={`nb-item ${x.read ? '' : 'unread'}`} onClick={() => go(x)}>
                  <NotifIcon type={x.type} />
                  <span><b>{x.title}</b>{x.body && <span className="nb-body">{x.body}</span>}<time dateTime={x.createdAt}>{ago(x.createdAt)}</time></span>
                </button>
              </li>
            ))}
          </ul>
          <div className="nb-foot">
            <Link href="/mon-compte?tab=messages" onClick={() => setOpen(false)}><MessageSquare size={15} /> Messagerie{inbox.messages ? ` (${inbox.messages})` : ''}</Link>
            <Link href="/mon-compte?tab=notifications" onClick={() => setOpen(false)}>Tout voir</Link>
          </div>
        </div>
      )}
    </div>
  );
}
