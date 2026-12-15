'use client';

import { TRAP_PATH } from '@/lib/aibots';

import Link from 'next/link';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Logo from './Logo';
import { useApp } from './AppProvider';
import { apiSend } from '@/lib/api';
import { useBotGuard } from '@/lib/botguard';
import { SITE } from '@/lib/format';
import Socials from './Socials';

export default function Footer() {
  const { t } = useApp();
  const bot = useBotGuard();
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');

  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null;

  const subscribe = async (e) => {
    e.preventDefault();
    try {
      await apiSend('/api/newsletter', { body: { email, ...bot.guard() }, auth: false });
      setMsg(t('Merci ! Vous recevrez nos alertes.'));
      setEmail('');
    } catch (err) {
      setMsg(err.message);
    }
  };

  return (
    <footer className="footer">
      {/* Fausse piste pour robots : invisible, hors navigation clavier et lecteurs d'écran, interdite dans robots.txt. */}
      <a href={`${TRAP_PATH}?format=json`} rel="nofollow noindex" tabIndex={-1} aria-hidden="true" className="hp-field">Export</a>
      <div className="container">
        <div className="top">
          <div>
            <div className="brand"><Logo tagline={t('Achetez · Vendez · Trouvez')} homeLabel={t('El Medina — accueil')} /></div>
            <p className="desc">{t('La plateforme de petites annonces gratuites, partout en Algérie. Plus proche de vous.')}</p>
            <form className="newsletter" onSubmit={subscribe}>
            {bot.field}
              <input type="email" required placeholder={t('Votre e-mail pour les alertes')} value={email} onChange={(e) => setEmail(e.target.value)} aria-label={t('Votre e-mail pour les alertes')} />
              <button type="submit">{t('S’inscrire')}</button>
            </form>
            {msg && <p className="small-msg">{msg}</p>}
          </div>
          <div>
            <h4>{t('Catégories')}</h4>
            <ul>
              <li><Link href="/annonces?category=vehicules">{t('Véhicules')}</Link></li>
              <li><Link href="/annonces?category=immobilier">{t('Immobilier')}</Link></li>
              <li><Link href="/annonces?category=emploi">{t('Emploi')}</Link></li>
              <li><Link href="/annonces?category=electronique">{t('Électronique')}</Link></li>
              <li><Link href="/services">{t('Services')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('Mon compte')}</h4>
            <ul>
              <li><Link href="/connexion">{t('Se connecter')}</Link></li>
              <li><Link href="/mon-compte">{t('Mes annonces')}</Link></li>
              <li><Link href="/mon-compte?tab=favoris">{t('Favoris')}</Link></li>
              <li><Link href="/publier">{t('Publier une annonce')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('Aide')}</h4>
            <ul>
              <li><Link href="/a-propos">{t('À propos')}</Link></li>
              <li><Link href="/aide">{t('FAQ')}</Link></li>
              <li><Link href="/contact">{t('Contact')}</Link></li>
              <li><Link href="/confidentialite">{t('Confidentialité')}</Link></li>
              {SITE.phone && <li><a href={`tel:${SITE.phone}`}>{SITE.phone}</a></li>}
            </ul>
          </div>
        </div>
        <div className="bottom">
          <span>© {new Date().getFullYear()} El Medina. {t('Tous droits réservés.')}</span>
          <Socials label={t('Suivez-nous :')} />
        </div>
      </div>
    </footer>
  );
}
