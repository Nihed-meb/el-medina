import Link from 'next/link';
import { Check, ArrowRight } from 'lucide-react';
import { apiGet } from '@/lib/api';
import Slider from './Slider';

export function AgencyCard({ ag }) {
  return (
    <div className="agency-card">
      <div className="media">
        <img src={ag.image} alt={ag.name} loading="lazy" />
        {ag.verified && <span className="tag tag-yellow" style={{ borderRadius: 6, fontSize: 11, fontWeight: 800 }}><Check size={12} strokeWidth={3} /> PRO VÉRIFIÉ</span>}
      </div>
      <div className="body">
        <h3>{ag.name}</h3>
        <p className="meta">{ag.sector} · {ag.city}</p>
        <Link href={`/agences/${ag.id}`} className="link-blue">Voir la vitrine <ArrowRight size={15} /></Link>
      </div>
    </div>
  );
}

export default async function AgenciesSection() {
  const agences = await apiGet('/api/agences', { fallback: [] });
  if (!agences.length) return null;
  return (
    <section className="section">
      <div className="container agencies-wrap">
        <div className="section-head" style={{ alignItems: 'flex-end' }}>
          <div>
            <span className="eyebrow">Professionnels</span>
            <h2 className="h2">Nos agences et partenaires</h2>
          </div>
          <Link href="/agences" className="link-blue"><span className="only-lg">Voir toutes les agences</span><span className="only-sm">Tout voir</span> <ArrowRight size={15} /></Link>
        </div>
        <Slider className="grid-4" label="Agences et partenaires">
          {agences.slice(0, 4).map((ag) => <AgencyCard key={ag.id} ag={ag} />)}
        </Slider>
      </div>
    </section>
  );
}
