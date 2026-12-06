import PageHero from '@/components/PageHero';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { SITE } from '@/lib/format';

export const metadata = { title: 'Politique de confidentialité' };

const SECTIONS = [
  ['donnees', '1. Données collectées', '1. Données collectées', '[Données de compte (nom, téléphone, e-mail), contenu des annonces, messages échangés, données techniques de navigation.]'],
  ['utilisation', '2. Utilisation', '2. Utilisation des données', '[Fonctionnement du service, mise en relation acheteurs et vendeurs, alertes e-mail, sécurité et lutte contre la fraude.]'],
  ['partage', '3. Partage', '3. Partage', '[Avec qui les données sont partagées : prestataires techniques, autorités sur réquisition légale. Préciser que les données ne sont pas vendues, si c’est le cas.]'],
  ['cookies', '4. Cookies', '4. Cookies', '[Cookies utilisés (session, mesure d’audience, publicité) et comment les refuser.]'],
  ['droits', '5. Vos droits', '5. Vos droits', '[Droits d’accès, de rectification et de suppression selon la loi algérienne n° 18-07 relative à la protection des données personnelles, et comment les exercer.]'],
];

export default function ConfidentialitePage() {
  return (
    <>
      <PageHero size="sm" kicker="Vos données" title="Politique de confidentialité" lead="Dernière mise à jour : [DATE]" image={null} crumbs={[{ label: 'Confidentialité' }]} />
      <div className="container legal">
        <nav className="card toc" aria-label="Sommaire">
          <span className="eyebrow">Sommaire</span>
          {SECTIONS.map(([id, short]) => <a key={id} href={`#${id}`}>{short}</a>)}
          <a href="#contact">6. Nous contacter</a>
        </nav>
        <article className="card legal-body">
          <div className="warn"><AlertCircle size={18} /> À faire valider par un juriste : ce texte est une structure à compléter, pas une politique définitive.</div>
          {SECTIONS.map(([id, , title, text]) => (
            <section key={id}><h2 id={id}>{title}</h2><p>{text}</p></section>
          ))}
          <h2 id="contact">6. Nous contacter</h2>
          <p>Pour toute question sur vos données : {SITE.email} ou via notre <Link href="/contact">formulaire de contact</Link>.</p>
        </article>
      </div>
    </>
  );
}
