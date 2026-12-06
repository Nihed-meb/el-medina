import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { PHOTOS } from '@/lib/photos';
import { ArrowRight, Handshake, ShieldCheck, Rocket, Users } from 'lucide-react';

export const metadata = { title: 'À propos' };

const VALUES = [
  { icon: Handshake, title: 'Confiance', sub: 'et transparence' },
  { icon: ShieldCheck, title: 'Qualité', sub: 'et professionnalisme' },
  { icon: Rocket, title: 'Innovation', sub: 'continue' },
  { icon: Users, title: 'Proximité', sub: 'avec nos clients' },
];


export default function AProposPage() {
  return (
    <div className="ab">
      <PageHero
        size="lg"
        kicker="À propos de"
        title="El Medina"
        lead="Plus qu’un site d’annonces, une solution de confiance en Algérie."
        image={PHOTOS.alger}
        crumbs={[{ label: 'À propos' }]}
      >
        <a href="#histoire" className="ab-cta">Découvrir notre histoire <span><ArrowRight size={16} /></span></a>
      </PageHero>

      <div className="container">
        {/* Notre histoire */}
        <section className="ab-story" id="histoire">
          <div className="ab-story-img">
            {/* Photo d'équipe (Unsplash) : remplacez PHOTOS.team dans lib/photos.js par une photo de votre agence */}
            <img src={PHOTOS.team} alt="L’équipe El Medina au travail" />
          </div>
          <div>
            <span className="ab-eyebrow">Notre histoire</span>
            <h2>Une vision, un engagement</h2>
            <p>
              El Medina est née d’une vision simple : rendre l’achat, la vente et la location plus accessibles,
              plus transparents et plus proches de vous. Grâce à une technologie moderne et une équipe passionnée,
              nous vous accompagnons dans tous vos projets, partout en Algérie.
            </p>
          </div>
        </section>

        {/* Valeurs */}
        <section className="ab-values">
          <h2><span />Nos valeurs<span /></h2>
          <div className="ab-values-grid">
            {VALUES.map(({ icon: Icon, title, sub }) => (
              <div key={title}>
                <Icon size={34} />
                <b>{title}</b>
                <small>{sub}</small>
              </div>
            ))}
          </div>
        </section>

        {/* Engagement */}
        <section className="ab-engage">
          <div className="ab-engage-txt">
            <span className="ab-eyebrow">Notre engagement</span>
            <h2>Ensemble, construisons votre avenir</h2>
            <p>Que vous cherchiez un logement, un véhicule, un emploi ou un service, El Medina est à vos côtés.</p>
            <Link href="/contact" className="ab-cta">Nous contacter <span><ArrowRight size={16} /></span></Link>
          </div>
          <div className="ab-engage-img">
            <img src={PHOTOS.villaPool} alt="Villa moderne avec piscine" />
          </div>
        </section>
      </div>
    </div>
  );
}
