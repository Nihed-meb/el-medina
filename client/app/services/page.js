import { pageMeta } from '@/lib/seo';
import { Suspense } from 'react';
import Link from 'next/link';
import { Plus, Home, Building2, Car, Briefcase, ArrowRight } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { PHOTOS } from '@/lib/photos';
import { getT } from '@/lib/i18n-server';
import PageHero from '@/components/PageHero';
import ServicesClient from './ServicesClient';

export async function generateMetadata() {
  const t = await getT();
  return pageMeta({ title: t('Services et professionnels'), description: t('Trouvez un professionnel près de chez vous en Algérie : ménage, déménagement, travaux, cours, réparation… Comparez et demandez un devis gratuit.'), path: '/services', lang: t.lang });
}

// Raccourcis vers les annonces : l'essentiel, sans détour.
const QUICK = [
  { icon: Home, title: 'Acheter un bien', href: '/annonces?category=immobilier&deal=vente' },
  { icon: Building2, title: 'Louer un logement', href: '/annonces?category=immobilier&deal=location' },
  { icon: Car, title: 'Véhicules', href: '/annonces?category=vehicules' },
  { icon: Briefcase, title: 'Emploi', href: '/annonces?category=emploi' },
];

export default async function ServicesPage() {
  const [wilayas, types, t] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    apiGet('/api/service-types', { fallback: [] }),
    getT(),
  ]);

  return (
    <div className="sv">
      <PageHero
        kicker={t('Services')}
        title={<>{t('Des professionnels')} <span className="hl">{t('près de chez vous')}</span></>}
        lead={t('Artisans, nettoyage, sécurité, transport, cours… Trouvez un pro de confiance et demandez un devis gratuit, ou proposez vos services.')}
        image={PHOTOS.villaNight}
        crumbs={[{ label: t('Services') }]}
      >
        <a href="?proposer=1" className="ab-cta">{t('Proposer un service')} <span><Plus size={16} /></span></a>
      </PageHero>

      <Suspense fallback={<div className="container empty">…</div>}>
        <ServicesClient wilayas={wilayas} types={types} />
      </Suspense>

      <div className="container">
        <section className="sv-quick" aria-labelledby="sv-quick-title">
          <h2 id="sv-quick-title">{t('Vous cherchez plutôt une annonce ?')}</h2>
          <div className="sv-quick-grid">
            {QUICK.map(({ icon: Icon, title, href }) => (
              <Link key={title} href={href}><span className="ic"><Icon size={22} /></span>{t(title)}<ArrowRight size={16} className="go" /></Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
