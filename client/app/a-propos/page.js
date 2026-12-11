import { pageMeta } from '@/lib/seo';
import Link from 'next/link';
import PageHero from '@/components/PageHero';
import { PHOTOS } from '@/lib/photos';
import { ArrowRight, Handshake, ShieldCheck, Rocket, Users } from 'lucide-react';
import { getT } from '@/lib/i18n-server';

export async function generateMetadata() {
  const t = await getT();
  return pageMeta({ title: t('À propos'), description: t('Découvrez El Medina : la plateforme algérienne de petites annonces gratuites qui rapproche acheteurs, vendeurs et professionnels dans les 58 wilayas.'), path: '/a-propos', lang: t.lang });
}

const VALUES = [
  { icon: Handshake, title: 'Confiance', sub: 'et transparence' },
  { icon: ShieldCheck, title: 'Qualité', sub: 'et professionnalisme' },
  { icon: Rocket, title: 'Innovation', sub: 'continue' },
  { icon: Users, title: 'Proximité', sub: 'avec nos clients' },
];


export default async function AProposPage() {
  const t = await getT();
  return (
    <div className="ab">
      <PageHero
        size="lg"
        kicker={t('À propos de')}
        title="El Medina"
        lead={t('Plus qu’un site d’annonces, une solution de confiance en Algérie.')}
        image={PHOTOS.alger}
        crumbs={[{ label: t('À propos') }]}
      >
        <a href="#histoire" className="ab-cta">{t('Découvrir notre histoire')} <span><ArrowRight size={16} /></span></a>
      </PageHero>

      <div className="container">
        {/* Notre histoire */}
        <section className="ab-story" id="histoire">
          <div className="ab-story-img">
            {/* Photo d'équipe (Unsplash) : remplacez PHOTOS.team dans lib/photos.js par une photo de votre agence */}
            <img src={PHOTOS.team} alt={t('L’équipe El Medina au travail')} />
          </div>
          <div>
            <span className="ab-eyebrow">{t('Notre histoire')}</span>
            <h2>{t('Une vision, un engagement')}</h2>
            <p>{t('El Medina est née d’une vision simple : rendre l’achat, la vente et la location plus accessibles, plus transparents et plus proches de vous. Grâce à une technologie moderne et une équipe passionnée, nous vous accompagnons dans tous vos projets, partout en Algérie.')}</p>
          </div>
        </section>

        {/* Valeurs */}
        <section className="ab-values">
          <h2><span />{t('Nos valeurs')}<span /></h2>
          <div className="ab-values-grid">
            {VALUES.map(({ icon: Icon, title, sub }) => (
              <div key={title}>
                <Icon size={34} />
                <b>{t(title)}</b>
                <small>{t(sub)}</small>
              </div>
            ))}
          </div>
        </section>

        {/* Engagement */}
        <section className="ab-engage">
          <div className="ab-engage-txt">
            <span className="ab-eyebrow">{t('Notre engagement')}</span>
            <h2>{t('Ensemble, construisons votre avenir')}</h2>
            <p>{t('Que vous cherchiez un logement, un véhicule, un emploi ou un service, El Medina est à vos côtés.')}</p>
            <Link href="/contact" className="ab-cta">{t('Nous contacter')} <span><ArrowRight size={16} /></span></Link>
          </div>
          <div className="ab-engage-img">
            <img src={PHOTOS.villaPool} alt={t('Villa moderne avec piscine')} />
          </div>
        </section>
      </div>
    </div>
  );
}
