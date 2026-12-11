import { pageMeta } from '@/lib/seo';
import PageHero from '@/components/PageHero';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { SITE } from '@/lib/format';
import { getT } from '@/lib/i18n-server';

export async function generateMetadata() {
  const t = await getT();
  return pageMeta({ title: t('Politique de confidentialité'), description: t('Comment El Medina collecte, utilise et protège vos données personnelles, et comment exercer vos droits.'), path: '/confidentialite', lang: t.lang });
}

const SECTIONS = [
  ['donnees', '1. Données collectées', '1. Données collectées', '[Données de compte (nom, téléphone, e-mail), contenu des annonces, messages échangés, données techniques de navigation.]'],
  ['utilisation', '2. Utilisation', '2. Utilisation des données', '[Fonctionnement du service, mise en relation acheteurs et vendeurs, alertes e-mail, sécurité et lutte contre la fraude.]'],
  ['partage', '3. Partage', '3. Partage', '[Avec qui les données sont partagées : prestataires techniques, autorités sur réquisition légale. Préciser que les données ne sont pas vendues, si c’est le cas.]'],
  ['cookies', '4. Cookies', '4. Cookies', '[Cookies utilisés (session, mesure d’audience, publicité) et comment les refuser.]'],
  ['droits', '5. Vos droits', '5. Vos droits', '[Droits d’accès, de rectification et de suppression selon la loi algérienne n° 18-07 relative à la protection des données personnelles, et comment les exercer.]'],
];

export default async function ConfidentialitePage() {
  const t = await getT();
  return (
    <>
      <PageHero size="sm" kicker={t('Vos données')} title={t('Politique de confidentialité')} lead={t('Dernière mise à jour : [DATE]')} image={null} crumbs={[{ label: t('Confidentialité') }]} />
      <div className="container legal">
        <nav className="card toc" aria-label={t('Sommaire')}>
          <span className="eyebrow">{t('Sommaire')}</span>
          {SECTIONS.map(([id, short]) => <a key={id} href={`#${id}`}>{t(short)}</a>)}
          <a href="#contact">{t('6. Nous contacter')}</a>
        </nav>
        <article className="card legal-body">
          <div className="warn"><AlertCircle size={18} /> {t('À faire valider par un juriste : ce texte est une structure à compléter, pas une politique définitive.')}</div>
          {SECTIONS.map(([id, , title, text]) => (
            <section key={id}><h2 id={id}>{t(title)}</h2><p>{t(text)}</p></section>
          ))}
          <h2 id="contact">{t('6. Nous contacter')}</h2>
          <p>{t('Pour toute question sur vos données :')} {SITE.email} {t('ou via notre')} <Link href="/contact">{t('formulaire de contact')}</Link>.</p>
        </article>
      </div>
    </>
  );
}
