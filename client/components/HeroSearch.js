'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useApp } from './AppProvider';
import { LayoutGrid, Search, MapPin, Globe2 } from 'lucide-react';
import { CATEGORIES } from '@/lib/constants';
import Dropdown from './Dropdown';
import { CatIcon } from './Icons';

export default function HeroSearch({ wilayas = [] }) {
  const router = useRouter();
  const { t } = useApp();
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [wilaya, setWilaya] = useState('');

  const catOptions = useMemo(() => [
    { value: '', label: t('Toutes catégories'), icon: LayoutGrid },
    ...CATEGORIES.map((c) => ({ value: c.slug, label: t(c.name), alt: c.name, icon: (p) => <CatIcon name={c.icon} {...p} /> })),
  ], [t]);

  const wilayaOptions = useMemo(() => [
    { value: '', label: t('Toutes les wilayas'), icon: Globe2 },
    ...wilayas.map((w, i) => ({ value: w, label: t(w), alt: w, hint: String(i + 1).padStart(2, '0') })),
  ], [wilayas, t]);

  const submit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (category) params.set('category', category);
    if (q) params.set('q', q);
    if (wilaya) params.set('wilaya', wilaya);
    router.push(`/annonces?${params}`);
  };

  return (
    <form className="search-bar modern" onSubmit={submit} role="search">
      <Dropdown
        className="sel"
        icon={LayoutGrid}
        label={t('Catégorie')}
        value={category}
        onChange={setCategory}
        options={catOptions}
        placeholder={t('Toutes catégories')}
        layout="grid"
      />
      <label className="field grow">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Que recherchez-vous ?')} aria-label={t('Recherche')} />
      </label>
      <Dropdown
        className="sel"
        icon={MapPin}
        label={t('Wilaya')}
        value={wilaya}
        onChange={setWilaya}
        options={wilayaOptions}
        placeholder={t('Toutes les wilayas')}
        searchable
        searchPlaceholder={t('Rechercher une wilaya ou un code…')}
      />
      <button className="btn btn-yellow" type="submit"><Search size={20} strokeWidth={2.6} /> {t('Rechercher')}</button>
    </form>
  );
}
