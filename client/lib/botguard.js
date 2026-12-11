'use client';

import { useRef, useState } from 'react';

/**
 * Protection anti-robots des formulaires publics.
 * - « website » : champ invisible pour un humain (hors écran, ignoré au clavier et par les lecteurs d'écran) ;
 *   un robot qui remplit tous les champs le remplit aussi.
 * - « _ts » : heure d'affichage du formulaire ; l'API refuse en silence un envoi fait en moins de 2 secondes.
 */
export function useBotGuard() {
  const shownAt = useRef(Date.now());
  const [website, setWebsite] = useState('');
  const field = (
    <div className="hp-field" aria-hidden="true">
      <label>Site web<input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" /></label>
    </div>
  );
  return { field, guard: () => ({ website, _ts: shownAt.current }) };
}
