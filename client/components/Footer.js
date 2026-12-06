'use client';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Logo from './Logo';
import { useApp } from './AppProvider';
import { apiSend } from '@/lib/api';
import { SITE } from '@/lib/format';
import Socials from './Socials';

export default function Footer() {
  const { t } = useApp();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');

  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null;

  const subscribe = async (e) => {
    e.preventDefault();
    try {
      await apiSend('/api/newsletter', { body: { email }, auth: false });
      setMsg('Merci ! Vous recevrez nos alertes.');
      setEmail('');
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <footer className="footer">
      <div className="container">
        <div className="top">
          <div>
            <div className="brand"><Logo tagline="Achetez · Vendez · Trouvez" /></div>
            <p className="desc">{t('footerDesc')}</p>
            <form className="newsletter" onSubmit={subscribe}>
              <input type="email" required placeholder={t('emailAlerts')} value={email} onChange={(e) => setEmail(e.target.value)} aria-label={t('emailAlerts')} />
              <button type="submit">{t('subscribe')}</button>
            </form>
            {msg && <p className="small-msg">{msg}</p>}
          </div>
          <div>
            <h4>{t('categories')}</h4>
            <ul>
              <li><Link href="/annonces?category=vehicules">Véhicules</Link></li>
              <li><Link href="/annonces?category=immobilier">Immobilier</Link></li>
              <li><Link href="/annonces?category=emploi">Emploi</Link></li>
              <li><Link href="/annonces?category=electronique">Électronique</Link></li>
              <li><Link href="/services">Services</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('account')}</h4>
            <ul>
              <li><Link href="/connexion">{t('login')}</Link></li>
              <li><Link href="/mon-compte">{t('myAds')}</Link></li>
              <li><Link href="/mon-compte?tab=favoris">{t('favorites')}</Link></li>
              <li><Link href="/publier">{t('publish')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('help')}</h4>
            <ul>
              <li><Link href="/a-propos">{t('about')}</Link></li>
              <li><Link href="/aide">{t('faq')}</Link></li>
              <li><Link href="/contact">{t('contact')}</Link></li>
              <li><Link href="/confidentialite">{t('privacy')}</Link></li>
              {SITE.phone && <li><a href={`tel:${SITE.phone}`}>{SITE.phone}</a></li>}
            </ul>
          </div>
        </div>
        <div className="bottom">
          <span>© {new Date().getFullYear()} El Medina. {t('rights')}</span>
          <Socials label={t('follow')} />
        </div>
      </div>
    </footer>
  );
}
