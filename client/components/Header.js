'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Heart, User, Plus, Phone, MapPin, Check, Menu, X, ShieldCheck, MessageSquare, Bell } from 'lucide-react';
import Logo from './Logo';
import NotifBell from './NotifBell';
import { useApp } from './AppProvider';
import { CatIcon } from './Icons';
import { CATEGORIES } from '@/lib/constants';
import { SITE } from '@/lib/format';

export default function Header() {
  const pathname = usePathname();
  const { user, favorites, t, lang, setLang, inbox } = useApp();
  const [open, setOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const ddRef = useRef(null);
  const ddBtn = useRef(null);

  useEffect(() => { setOpen(false); setMobile(false); }, [pathname]);
  useEffect(() => {
    const close = (e) => ddRef.current && !ddRef.current.contains(e.target) && setOpen(false);
    const esc = (e) => { if (e.key === 'Escape') { if (open) ddBtn.current?.focus(); setOpen(false); setMobile(false); } };
    const scroll = () => setScrolled(window.scrollY > 8);
    scroll();
    document.addEventListener('click', close);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', scroll, { passive: true });
    return () => { document.removeEventListener('click', close); document.removeEventListener('keydown', esc); window.removeEventListener('scroll', scroll); };
  }, [open]);
  useEffect(() => { document.body.style.overflow = mobile ? 'hidden' : ''; }, [mobile]);

  if (pathname.startsWith('/admin')) return null;

  const links = [
    { href: '/', label: t('home') },
    { href: '/annonces', label: t('ads') },
    { href: '/services', label: t('services') },
    { href: '/a-propos', label: t('about') },
    { href: '/contact', label: t('contact') },
  ];
  const isActive = (href) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const current = (href) => (isActive(href) ? 'page' : undefined);

  return (
    <>
      <a href="#contenu" className="skip-link">Aller au contenu</a>
      <div className="topbar">
        <div className="container">
          <div className="left">
            <span className="item"><MapPin size={14} aria-hidden="true" /> {t('everywhere')}</span>
            <span className="item hide-sm"><Check size={14} aria-hidden="true" /> {t('free')}</span>
          </div>
          <div className="right">
            {SITE.phone && <a className="item hide-sm" href={`tel:${SITE.phone}`}><Phone size={14} aria-hidden="true" /> {SITE.phone}</a>}
            <div className="langs" role="group" aria-label="Langue">
              <button className={lang === 'fr' ? 'active' : ''} aria-pressed={lang === 'fr'} onClick={() => setLang('fr')} lang="fr">FR</button>
              <button className={lang === 'ar' ? 'active' : ''} aria-pressed={lang === 'ar'} onClick={() => setLang('ar')} lang="ar">العربية</button>
            </div>
          </div>
        </div>
      </div>

      <header className={`site-header ${scrolled ? 'scrolled' : ''}`}>
        <div className="container">
          <Logo tagline={t("tagline")} />

          <nav className="main-nav" aria-label="Navigation principale">
            <ul>
              {links.map(({ href, label }) => (
                <li key={href}><Link href={href} aria-current={current(href)}>{label}</Link></li>
              ))}
              <li className="nav-dd" ref={ddRef}>
                <button ref={ddBtn} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true" aria-controls="menu-categories">
                  {t('categories')} <ChevronDown size={15} aria-hidden="true" className="chev" />
                </button>
                {open && (
                  <div className="nav-dd-panel" id="menu-categories">
                    {CATEGORIES.map((c) => (
                      <Link key={c.slug} href={c.slug === 'services' ? '/services' : `/annonces?category=${c.slug}`}>
                        <span className={`ic ${c.warm ? 'warm' : ''}`}><CatIcon name={c.icon} /></span>
                        {c.name}
                      </Link>
                    ))}
                    <Link href="/annonces" className="all">Toutes les annonces →</Link>
                  </div>
                )}
              </li>
            </ul>
          </nav>

          <div className="hd-actions">
            {user?.role === 'admin' && (
              <Link href="/admin" className="hd-icon" aria-label="Espace admin" title="Espace admin"><ShieldCheck size={20} /></Link>
            )}
            <Link href={user ? '/mon-compte?tab=favoris' : '/connexion'} className="hd-icon" aria-label={`${t('favorites')}${favorites.length ? ` (${favorites.length})` : ''}`} title={t('favorites')}>
              <Heart size={20} />
              {favorites.length > 0 && <span className="count" aria-hidden="true">{favorites.length}</span>}
            </Link>
            {user && <NotifBell />}
            <Link href={user ? '/mon-compte' : '/connexion'} className="hd-login">
              <User size={18} aria-hidden="true" />
              <span className="txt">{user ? user.name : t('login')}</span>
            </Link>
            <Link href="/publier" className="hd-publish">
              <Plus size={18} strokeWidth={3} aria-hidden="true" />
              <span className="txt">{t('publish')}</span>
            </Link>
            <button type="button" className="hd-icon hd-burger" onClick={() => setMobile((m) => !m)} aria-expanded={mobile} aria-controls="menu-mobile" aria-label={mobile ? 'Fermer le menu' : 'Ouvrir le menu'}>
              {mobile ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {mobile && (
          <nav className="hd-mobile" id="menu-mobile" aria-label="Menu mobile">
            {user && (
              <div className="hd-mobile-account">
                <Link href="/mon-compte"><User size={20} aria-hidden="true" /> Mon espace</Link>
                <Link href="/mon-compte?tab=messages"><MessageSquare size={20} aria-hidden="true" /> Messagerie{inbox.messages > 0 && <span className="n">{inbox.messages}</span>}</Link>
                <Link href="/mon-compte?tab=notifications"><Bell size={20} aria-hidden="true" /> Notifications{inbox.notifications > 0 && <span className="n">{inbox.notifications}</span>}</Link>
              </div>
            )}
            {links.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={current(href)}>{label}</Link>
            ))}
            <span className="hd-mobile-title">{t('categories')}</span>
            <div className="hd-mobile-cats">
              {CATEGORIES.map((c) => (
                <Link key={c.slug} href={c.slug === 'services' ? '/services' : `/annonces?category=${c.slug}`}>
                  <CatIcon name={c.icon} /> {c.name}
                </Link>
              ))}
            </div>
            <Link href="/publier" className="hd-publish block"><Plus size={18} strokeWidth={3} aria-hidden="true" /> {t('publish')}</Link>
          </nav>
        )}
      </header>
    </>
  );
}
