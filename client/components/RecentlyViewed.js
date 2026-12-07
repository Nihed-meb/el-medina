'use client';

import { useEffect, useState } from 'react';
import { History } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { viewedIds } from '@/lib/recent';
import AnnonceCard from './AnnonceCard';
import Slider from './Slider';
import { useApp } from './AppProvider';

/** « Vus récemment » : les dernières annonces consultées sur cet appareil. */
export default function RecentlyViewed({ exclude }) {
  const { t } = useApp();
  const [items, setItems] = useState([]);
  useEffect(() => {
    const ids = viewedIds().filter((id) => id !== exclude);
    if (!ids.length) return;
    apiGet(`/api/annonces?ids=${ids.join(',')}&limit=12`, { fallback: { items: [] } })
      .then((r) => setItems(ids.map((id) => r.items.find((a) => a.id === id)).filter(Boolean)));
  }, [exclude]);
  if (!items.length) return null;
  return (
    <section className="section" style={{ paddingTop: 0 }}>
      <div className="container">
        <div className="section-head">
          <h2 className="section-title"><History size={22} style={{ alignSelf: 'center' }} /> {t('Vus récemment')}</h2>
        </div>
        <Slider className="grid-5" label="Vus récemment">
          {items.slice(0, 10).map((a) => <AnnonceCard key={a.id} a={a} />)}
        </Slider>
      </div>
    </section>
  );
}
