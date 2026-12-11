'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronRight, Heart, User, Plus, Phone, MapPin, Check, Menu, X, ShieldCheck, MessageSquare, Bell } from 'lucide-react';
import Logo from './Logo';
import NotifBell from './NotifBell';
import { useApp } from './AppProvider';
import { CatIcon } from './Icons';
import { CATEGORIES } from '@/lib/constants';
import { SITE } from '@/lib/format';
import { LANGS } from '@/lib/i18n';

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
  // Menu mobile : tiroir plein écran posé sur un fond assombri, rendu dans <body>
  // (l'en-tête a un backdrop-filter). La page derrière est bloquée, y compris sur iPhone.
  const hdRef = useRef(null);
  useEffect(() => {
    if (!mobile) return;
    const y = window.scrollY;
    const b = document.body.style;
    const prev = { position: b.position, top: b.top, width: b.width, overflow: b.overflow };
    Object.assign(b, { position: 'fixed', top: `-${y}px`, width: '100%', overflow: 'hidden' });
    // iPhone : seul le contenu du menu défile, jamais la page derrière.
    const block = (e) => { const s = e.target.closest?.('.mm-body'); if (!s || s.scrollHeight <= s.clientHeight) e.preventDefault(); };
    document.addEventListener('touchmove', block, { passive: false });
    return () => { document.removeEventListener('touchmove', block); Object.assign(b, prev); window.scrollTo(0, y); };
  }, [mobile]);
  const closeMobile = () => setMobile(false);

  if (pathname.startsWith('/admin')) return null;

  const links = [
    { href: '/', label: t('Accueil') },
    { href: '/annonces', label: t('Annonces') },
    { href: '/services', label: t('Services') },
    { href: '/a-propos', label: t('À propos') },
    { href: '/contact', label: t('Contact') },
  ];
  const isActive = (href) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const current = (href) => (isActive(href) ? 'page' : undefined);

  return (
    <>
      <a href="#contenu" className="skip-link">{t('Aller au contenu')}</a>
      <div className="topbar">
        <div className="container">
          <div className="left">
            <span className="item"><MapPin size={14} aria-hidden="true" /> {t('Partout en Algérie · toutes les wilayas')}</span>
            <span className="item hide-sm"><Check size={14} aria-hidden="true" /> {t('Publication 100 % gratuite')}</span>
          </div>
          <div className="right">
            {SITE.phone && <a className="item hide-sm" href={`tel:${SITE.phone}`}><Phone size={14} aria-hidden="true" /> {SITE.phone}</a>}
            <div className="langs" role="group" aria-label={t('Langue')}>
              {LANGS.map((l) => (
                <button key={l.code} type="button" className={lang === l.code ? 'active' : ''} aria-pressed={lang === l.code} onClick={() => setLang(l.code)} lang={l.code} title={l.name}>
                  {l.code === 'ar' ? l.name : l.short}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <header ref={hdRef} className={`site-header ${scrolled ? 'scrolled' : ''}`}>
        <div className="container">
          <Logo tagline={t('Achetez · Vendez · Trouvez')} homeLabel={t('El Medina — accueil')} />

          <nav className="main-nav" aria-label={t('Navigation principale')}>
            <ul>
              {links.map(({ href, label }) => (
                <li key={href}><Link href={href} aria-current={current(href)}>{label}</Link></li>
              ))}
              <li className="nav-dd" ref={ddRef}>
                <button ref={ddBtn} type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="true" aria-controls="menu-categories">
                  {t('Catégories')} <ChevronDown size={15} aria-hidden="true" className="chev" />
                </button>
                {open && (
                  <div className="nav-dd-panel" id="menu-categories">
                    {CATEGORIES.map((c) => (
                      <Link key={c.slug} href={c.slug === 'services' ? '/services' : `/annonces?category=${c.slug}`}>
                        <span className={`ic ${c.warm ? 'warm' : ''}`}><CatIcon name={c.icon} /></span>
                        {t(c.name)}
                      </Link>
                    ))}
                    <Link href="/annonces" className="all">{t('Toutes les annonces')} {lang === 'ar' ? '←' : '→'}</Link>
                  </div>
                )}
              </li>
            </ul>
          </nav>

          <div className="hd-actions">
            {user?.role === 'admin' && (
              <Link href="/admin" className="hd-icon" aria-label={t('Espace admin')} title={t('Espace admin')}><ShieldCheck size={20} /></Link>
            )}
            <Link href={user ? '/mon-compte?tab=favoris' : '/connexion'} className="hd-icon" aria-label={`${t('Favoris')}${favorites.length ? ` (${favorites.length})` : ''}`} title={t('Favoris')}>
              <Heart size={20} />
              {favorites.length > 0 && <span className="count" aria-hidden="true">{favorites.length}</span>}
            </Link>
            {user && <NotifBell />}
            <Link href={user ? '/mon-compte' : '/connexion'} className="hd-login" aria-label={user ? `${t('Mon espace')} (${user.name})` : t('Se connecter')} title={user ? user.name : t('Se connecter')}>
              <User size={18} aria-hidden="true" />
              <span className="txt">{user ? user.name : t('Se connecter')}</span>
            </Link>
            <Link href="/publier" className="hd-publish">
              <Plus size={18} strokeWidth={3} aria-hidden="true" />
              <span className="txt">{t('Publier une annonce')}</span>
            </Link>
            <button type="button" className="hd-icon hd-burger" onClick={() => setMobile((m) => !m)} aria-expanded={mobile} aria-controls="menu-mobile" aria-label={mobile ? t('Fermer le menu') : t('Ouvrir le menu')}>
              {mobile ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {mobile && typeof document !== 'undefined' && createPortal(
          <div className="mm-root" lang={lang}>
            <button type="button" className="mm-backdrop" onClick={closeMobile} aria-label={t('Fermer le menu')} tabIndex={-1} />
            <nav className="mm-panel" id="menu-mobile" aria-label={t('Menu mobile')} role="dialog" aria-modal="true">
              <div className="mm-head">
                <Logo homeLabel={t('El Medina — accueil')} />
                <button type="button" className="mm-close" onClick={closeMobile} aria-label={t('Fermer le menu')}><X size={22} /></button>
              </div>
              <div className="mm-body">
                {user && (
                  <div className="hd-mobile-account">
                    <Link href="/mon-compte" onClick={closeMobile}><User size={20} aria-hidden="true" /> {t('Mon espace')}</Link>
                    <Link href="/mon-compte?tab=messages" onClick={closeMobile}><MessageSquare size={20} aria-hidden="true" /> {t('Messagerie')}{inbox.messages > 0 && <span className="n">{inbox.messages}</span>}</Link>
                    <Link href="/mon-compte?tab=notifications" onClick={closeMobile}><Bell size={20} aria-hidden="true" /> {t('Notifications')}{inbox.notifications > 0 && <span className="n">{inbox.notifications}</span>}</Link>
                  </div>
                )}
                <div className="mm-links">
                  {links.map(({ href, label }) => (
                    <Link key={href} href={href} aria-current={current(href)} onClick={closeMobile}>{label}<ChevronRight size={18} aria-hidden="true" className="mm-go" /></Link>
                  ))}
                  {!user && <Link href="/connexion" onClick={closeMobile}>{t('Se connecter')}<ChevronRight size={18} aria-hidden="true" className="mm-go" /></Link>}
                </div>
                <span className="hd-mobile-title">{t('Catégories')}</span>
                <div className="hd-mobile-cats">
                  {CATEGORIES.map((c) => (
                    <Link key={c.slug} href={c.slug === 'services' ? '/services' : `/annonces?category=${c.slug}`} onClick={closeMobile}>
                      <CatIcon name={c.icon} /> <span>{t(c.name)}</span>
                    </Link>
                  ))}
                </div>
                <span className="hd-mobile-title">{t('Langue')}</span>
                <div className="mm-langs" role="group" aria-label={t('Langue')}>
                  {LANGS.map((l) => (
                    <button key={l.code} type="button" className={lang === l.code ? 'active' : ''} aria-pressed={lang === l.code} onClick={() => setLang(l.code)} lang={l.code}>{l.name}</button>
                  ))}
                </div>
              </div>
              <div className="mm-foot">
                <Link href="/publier" className="hd-publish block" onClick={closeMobile}><Plus size={18} strokeWidth={3} aria-hidden="true" /> {t('Publier une annonce')}</Link>
              </div>
            </nav>
          </div>,
          document.body
        )}
      </header>
    </>
  );
}
