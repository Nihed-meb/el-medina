'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BarChart3, LayoutDashboard, FileText, Wrench, Users, Building2, Mail, Bell, HelpCircle, Settings, ShieldCheck, LogOut, ExternalLink } from 'lucide-react';
import { adminApi } from '@/lib/adminApi';
import StatsSection from './StatsSection';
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
  ['settings', 'Paramètres', Settings, SettingsSection],
];

export default function AdminClient() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const tab = sp.get('tab') || 'dashboard';
  const [me, setMe] = useState(null);
  const [counts, setCounts] = useState({});

  // Vérifie la session auprès de l'API (redirige vers /admin/connexion si invalide)
  useEffect(() => { adminApi('/api/admin/me').then(setMe).catch(() => {}); }, []);

  const refreshCounts = () =>
    adminApi('/api/admin/stats')
      .then((s) => setCounts({ annonces: s.annonces.pending, services: s.services.pending, contacts: s.contacts.unread }))
      .catch(() => {});
  useEffect(() => { if (me) refreshCounts(); }, [me, tab]);

  const logout = async () => {
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
    window.location.href = '/admin/connexion?logout=1';
  };

  if (!me) return <div className="admin-loading">Vérification de la session…</div>;

  const go = (k) => router.push(`${pathname}?tab=${k}`, { scroll: false });
  const Section = (NAV.find(([k]) => k === tab) || NAV[0])[3];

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
        <nav className="admin-side" aria-label="Menu administrateur">
          <div className="title"><ShieldCheck size={20} /> Espace admin</div>
          {NAV.map(([k, label, Icon]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>
              <Icon size={18} /> {label}
              {counts[k] > 0 && <span className="badge">{counts[k]}</span>}
            </button>
          ))}
        </nav>
        <div className="admin-main">
          <Section go={go} onChange={refreshCounts} me={me} />
        </div>
      </div>
    </>
  );
}
