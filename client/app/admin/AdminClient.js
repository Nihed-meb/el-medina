'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BarChart3, LayoutDashboard, FileText, Wrench, Users, Building2, Mail, Bell, HelpCircle, Settings, ShieldCheck, LogOut, ExternalLink, ChevronDown } from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import StatsSection from './StatsSection';
import SecuritySection from './SecuritySection';
import { Dashboard, Annonces, Services, UsersSection, Agences, Contacts, Newsletter, Faq, SettingsSection } from './sections';

const NAV = [
  ['dashboard', 'Tableau de bord', LayoutDashboard, Dashboard],
  ['stats', 'Statistiques', BarChart3, StatsSection],
  ['annonces', 'Annonces', FileText, Annonces],
  ['services', 'Services', Wrench, Services],
  ['users', 'Utilisateurs', Users, UsersSection],
  ['agences', 'Agences', Building2, Agences],
  ['contacts', 'Messages de contact', Mail, Contacts],
  ['newsletter', 'Newsletter & alertes', Bell, Newsletter],
  ['faq', 'FAQ', HelpCircle, Faq],
  ['securite', 'Sécurité', ShieldCheck, SecuritySection],
  ['settings', 'Paramètres', Settings, SettingsSection],
];

export default function AdminClient() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const tab = sp.get('tab') || 'dashboard';
  const [me, setMe] = useState(null);
  const [counts, setCounts] = useState({});
  const [navOpen, setNavOpen] = useState(false);
  const mainRef = useRef(null);

  // Téléphone : chaque cellule reçoit le titre de sa colonne (data-label) pour l'affichage en cartes.
  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;
    const apply = () => root.querySelectorAll('table.admin-table').forEach((tb) => {
      const heads = [...tb.querySelectorAll('thead th')].map((th) => th.textContent.trim());
      if (!heads.length) return;
      tb.querySelectorAll('tbody tr').forEach((tr) => [...tr.children].forEach((td, i) => {
        const l = heads[i] || '';
        if (td.getAttribute('data-label') !== l) td.setAttribute('data-label', l);
      }));
    });
    apply();
    const mo = new MutationObserver(apply);
    mo.observe(root, { childList: true, subtree: true });
    return () => mo.disconnect();
  });

  // Vérifie la session auprès de l'API (redirige vers /admin/connexion si invalide)
  useEffect(() => { adminApi('/api/admin/me').then(setMe).catch(() => {}); }, []);

  const refreshCounts = () =>
    adminApi('/api/admin/stats')
      .then((s) => setCounts({ annonces: s.annonces.pending, services: s.services.pending, contacts: s.contacts.unread }))
      .catch(() => {});
  useEffect(() => { if (me) refreshCounts(); }, [me, tab]);

  // Déconnexion automatique après 30 min sans activité (le serveur l'impose aussi de son côté).
  useEffect(() => {
    if (!me) return;
    const IDLE = 30 * 60 * 1000;
    let last = Date.now();
    const bump = () => { last = Date.now(); };
    const evs = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    evs.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const t = setInterval(async () => {
      if (Date.now() - last < IDLE) return;
      clearInterval(t);
      await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
      window.location.href = `/admin/connexion?expired=idle&next=${encodeURIComponent(window.location.pathname + window.location.search)}`;
    }, 30000);
    return () => { clearInterval(t); evs.forEach((e) => window.removeEventListener(e, bump)); };
  }, [me]);

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    window.location.href = '/admin/connexion?logout=1';
  };

  if (!me) return <div className="admin-loading">Vérification de la session…</div>;

  const go = (k) => { setNavOpen(false); router.push(`${pathname}?tab=${k}`, { scroll: false }); };
  const cur = NAV.find(([k]) => k === tab) || NAV[0];
  const Section = cur[3];
  const CurIcon = cur[2];
  const pending = Object.values(counts).reduce((n, x) => n + (x || 0), 0);

  return (
    <>
      <header className="admin-top">
        <Link href="/admin" className="brand"><img src="/images/logo-icon.png" alt="" /><b>El Medina</b><span>Admin</span></Link>
        <div className="right">
          <Link href="/" target="_blank" className="mini"><ExternalLink size={13} /> Voir le site</Link>
          <span className="who"><span className="av">{me.name[0]}</span><span><b>{me.name}</b><small>@{me.username}</small></span></span>
          <button className="mini danger" onClick={logout}><LogOut size={13} /> Déconnexion</button>
        </div>
      </header>
      <div className="admin">
        <nav className={`admin-side ${navOpen ? 'nav-open' : ''}`} aria-label="Menu administrateur">
          <div className="title"><ShieldCheck size={20} /> Espace admin</div>
          <button type="button" className="side-toggle" aria-expanded={navOpen} onClick={() => setNavOpen((o) => !o)}>
            <CurIcon size={18} aria-hidden="true" /> <span>{cur[1]}</span>
            {pending > 0 && !navOpen && <span className="badge">{pending}</span>}
            <span className="side-toggle-more">Menu <ChevronDown size={16} aria-hidden="true" /></span>
          </button>
          {NAV.map(([k, label, Icon]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>
              <Icon size={18} /> {label}
              {counts[k] > 0 && <span className="badge">{counts[k]}</span>}
            </button>
          ))}
        </nav>
        <div className="admin-main" ref={mainRef}>
          <Section go={go} onChange={refreshCounts} me={me} />
        </div>
      </div>
    </>
  );
}
