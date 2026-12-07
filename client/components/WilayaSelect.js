'use client';

import { useMemo, useState } from 'react';
import { MapPin, Globe2 } from 'lucide-react';
import Dropdown from './Dropdown';
import { useApp } from './AppProvider';

/**
 * Liste de choix des wilayas (même design que la recherche de l'accueil).
 * - contrôlée : value + onChange
 * - ou non contrôlée dans un <form> : name (+ defaultValue) → champ caché envoyé avec le formulaire
 * allLabel : texte de l'option « toutes » ; null pour l'obliger à choisir.
 */
export default function WilayaSelect({ wilayas = [], value, onChange, name, defaultValue = '', allLabel = 'Toutes les wilayas', placeholder, label, variant = 'field', required = false }) {
  const { t } = useApp();
  const [inner, setInner] = useState(defaultValue);
  const v = value !== undefined ? value : inner;
  const set = (x) => { if (value === undefined) setInner(x); onChange?.(x); };

  const options = useMemo(() => [
    ...(allLabel ? [{ value: '', label: t(allLabel), icon: Globe2 }] : []),
    ...wilayas.map((w, i) => ({ value: w, label: t(w), alt: w, hint: String(i + 1).padStart(2, '0') })),
  ], [wilayas, allLabel, t]);

  return (
    <>
      <Dropdown
        className={variant === 'field' ? 'dd-field' : 'sel'}
        icon={MapPin}
        label={label && t(label)}
        value={v}
        onChange={set}
        options={options}
        placeholder={t(placeholder || allLabel || 'Choisir une wilaya')}
        searchable
        searchPlaceholder={t('Rechercher une wilaya ou un code…')}
      />
      {name && <input type="text" name={name} value={v} required={required} onChange={() => {}} className="dd-hidden-input" tabIndex={-1} aria-hidden="true" />}
    </>
  );
}
