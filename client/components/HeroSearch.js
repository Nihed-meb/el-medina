'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { LayoutGrid, Search, MapPin, Globe2 } from 'lucide-react';
import { CATEGORIES } from '@/lib/constants';
import Dropdown from './Dropdown';
import { CatIcon } from './Icons';

export default function HeroSearch({ wilayas = [] }) {
  const router = useRouter();
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [wilaya, setWilaya] = useState('');

  const catOptions = useMemo(() => [
    { value: '', label: 'Toutes catégories', icon: LayoutGrid },
    ...CATEGORIES.map((c) => ({ value: c.slug, label: c.name, icon: (p) => <CatIcon name={c.icon} {...p} /> })),
  ], []);

  const wilayaOptions = useMemo(() => [
    { value: '', label: 'Toutes les wilayas', icon: Globe2 },
    ...wilayas.map((w, i) => ({ value: w, label: w, hint: String(i + 1).padStart(2, '0') })),
  ], [wilayas]);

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
        label="Catégorie"
        value={category}
        onChange={setCategory}
        options={catOptions}
        placeholder="Toutes catégories"
        layout="grid"
      />
      <label className="field grow">
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Que recherchez-vous ?" aria-label="Recherche" />
      </label>
      <Dropdown
        className="sel"
        icon={MapPin}
        label="Wilaya"
        value={wilaya}
        onChange={setWilaya}
        options={wilayaOptions}
        placeholder="Toutes les wilayas"
        searchable
        searchPlaceholder="Rechercher une wilaya ou un code…"
      />
      <button className="btn btn-yellow" type="submit"><Search size={20} strokeWidth={2.6} /> Rechercher</button>
    </form>
  );
}
