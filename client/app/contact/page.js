import Link from 'next/link';
import { Phone, Mail, Clock, MapPin, Headphones, Briefcase, ShieldAlert, HelpCircle, ArrowRight, Zap } from 'lucide-react';
import { SITE } from '@/lib/format';
import ContactForm from './ContactForm';
import PageHero from '@/components/PageHero';
import { PHOTOS } from '@/lib/photos';

export const metadata = { title: 'Contactez-nous' };

export default function ContactPage() {
  return (
    <>
      <PageHero
        size="lg"
        kicker="Contact"
        title="Parlons de votre projet"
        lead="Une question, un problème avec une annonce, un partenariat ? L’équipe El Medina vous accompagne, partout en Algérie."
        image={PHOTOS.meeting}
        crumbs={[{ label: 'Contact' }]}
      >
        <span className="ct-pill"><Zap size={14} /> Réponse sous 24 h ouvrées</span>
      </PageHero>

      <div className="container">
        <div className="ct-shell">
          <aside className="ct-info">
            <div className="ct-info-deco" aria-hidden="true" />
            <h2>Informations de contact</h2>
            <p>Choisissez le canal qui vous convient : nous répondons à chaque demande.</p>
            <ul>
              {SITE.phone && <li><span className="ic"><Phone size={18} /></span><div><small>Téléphone</small><a href={`tel:${SITE.phone}`}>{SITE.phone}</a></div></li>}
              {SITE.email && <li><span className="ic"><Mail size={18} /></span><div><small>E-mail</small><a href={`mailto:${SITE.email}`}>{SITE.email}</a></div></li>}
              {SITE.hours && <li><span className="ic"><Clock size={18} /></span><div><small>Horaires</small><span>{SITE.hours}</span></div></li>}
              <li><span className="ic"><MapPin size={18} /></span><div><small>Zone</small><span>Partout en Algérie · 58 wilayas</span></div></li>
            </ul>
            <div className="ct-support">
              <Headphones size={22} />
              <div><b>Support dédié</b><span>Particuliers et professionnels</span></div>
            </div>
          </aside>
          <ContactForm />
        </div>

        <section className="ct-help">
          <Link href="/aide" className="ct-help-card">
            <span className="ic"><HelpCircle size={22} /></span>
            <b>Centre d’aide</b>
            <p>Les réponses aux questions les plus fréquentes, disponibles tout de suite.</p>
            <span className="go">Consulter la FAQ <ArrowRight size={15} /></span>
          </Link>
          <Link href="/contact?sujet=pro" className="ct-help-card dark">
            <span className="ic"><Briefcase size={22} /></span>
            <b>Espace professionnel</b>
            <p>Agences et entreprises : présentez toutes vos annonces dans une vitrine à votre nom.</p>
            <span className="go">Devenir partenaire <ArrowRight size={15} /></span>
          </Link>
          <Link href="/contact?sujet=abus" className="ct-help-card">
            <span className="ic red"><ShieldAlert size={22} /></span>
            <b>Signaler un abus</b>
            <p>Annonce suspecte, tentative d’arnaque ? Prévenez-nous, nous intervenons rapidement.</p>
            <span className="go">Faire un signalement <ArrowRight size={15} /></span>
          </Link>
        </section>
      </div>
    </>
  );
}
