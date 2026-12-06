import { Suspense } from 'react';
import Link from 'next/link';
import { Plus, Home, Building2, Car, Briefcase, ArrowRight } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { PHOTOS } from '@/lib/photos';
import PageHero from '@/components/PageHero';
import ServicesClient from './ServicesClient';

export const metadata = { title: 'Services et professionnels' };

// Raccourcis vers les annonces : l'essentiel, sans détour.
const QUICK = [
  { icon: Home, title: 'Acheter un bien', href: '/annonces?category=immobilier&deal=vente' },
  { icon: Building2, title: 'Louer un logement', href: '/annonces?category=immobilier&deal=location' },
  { icon: Car, title: 'Véhicules', href: '/annonces?category=vehicules' },
  { icon: Briefcase, title: 'Emploi', href: '/annonces?category=emploi' },
];

export default async function ServicesPage() {
  const [wilayas, types] = await Promise.all([
    apiGet('/api/wilayas', { fallback: [] }),
    apiGet('/api/service-types', { fallback: [] }),
  ]);

  return (
    <div className="sv">
      <PageHero
        kicker="Services"
        title={<>Des professionnels <span className="hl">près de chez vous</span></>}
        lead="Artisans, nettoyage, sécurité, transport, cours… Trouvez un pro de confiance et demandez un devis gratuit, ou proposez vos services."
        image={PHOTOS.villaNight}
        crumbs={[{ label: 'Services' }]}
      >
        <a href="?proposer=1" className="ab-cta">Proposer un service <span><Plus size={16} /></span></a>
      </PageHero>

      <Suspense fallback={<div className="container empty">Chargement…</div>}>
        <ServicesClient wilayas={wilayas} types={types} />
      </Suspense>

      <div className="container">
        <section className="sv-quick" aria-labelledby="sv-quick-title">
          <h2 id="sv-quick-title">Vous cherchez plutôt une annonce ?</h2>
          <div className="sv-quick-grid">
            {QUICK.map(({ icon: Icon, title, href }) => (
              <Link key={title} href={href}><span className="ic"><Icon size={22} /></span>{title}<ArrowRight size={16} className="go" /></Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
