'use client';

import { Heart } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useApp } from './AppProvider';

export default function FavButton({ id, className = '' }) {
  const { user, favorites, toggleFavorite, t } = useApp();
  const router = useRouter();
  const on = favorites.includes(id);
  return (
    <button
      type="button"
      className={`fav-btn ${on ? 'on' : ''} ${className}`}
      aria-label={on ? t('Retirer des favoris') : t('Ajouter aux favoris')}
      aria-pressed={on}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!user) return router.push('/connexion');
        toggleFavorite(id);
      }}
    >
      <Heart size={20} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
