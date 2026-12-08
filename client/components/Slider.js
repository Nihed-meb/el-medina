'use client';

import { Children, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from './AppProvider';

/**
 * Grille sur ordinateur, carrousel glissant (scroll-snap + points) sur téléphone.
 * className : classes de la grille d'origine (ex. « grid-5 », « cat-strip card »).
 * variant : largeur des diapositives sur mobile — 'card' (≈ 78 %), 'half' (≈ 46 %), 'tile' (≈ 26 %), 'auto' (largeur du contenu).
 * arrows : flèches précédent / suivant (téléphone, quand tout ne tient pas à l'écran).
 * dots : points de navigation (par défaut oui, sauf variant 'auto').
 */
export default function Slider({ className = '', variant = 'card', label: rawLabel, arrows = false, dots, children }) {
  const { t } = useApp();
  const label = rawLabel && t(rawLabel);
  const ref = useRef(null);
  const [pages, setPages] = useState(0);
  const [index, setIndex] = useState(0);
  const [edges, setEdges] = useState({ start: true, end: true });
  const count = Children.count(children);
  const showDots = dots ?? variant !== 'auto';

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el || !el.children.length) return;
    if (getComputedStyle(el).overflowX !== 'auto') { setPages(0); setEdges({ start: true, end: true }); return; } // mode grille
    const step = el.children[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(el).columnGap) || 0);
    const visible = Math.max(1, Math.floor((el.clientWidth + 1) / step));
    setPages(Math.max(0, el.children.length - visible + 1));
    const pos = Math.abs(el.scrollLeft);
    setIndex(Math.round(pos / step));
    setEdges({ start: pos < 4, end: pos + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = ref.current;
    // Le contenu a changé (ex. résultats chargés) : on repart du début, sinon l'aimantation
    // garde la dernière carte affichée et la liste s'ouvre défilée jusqu'au bout.
    if (el && el.scrollLeft !== 0) el.scrollTo({ left: 0, behavior: 'instant' });
    measure();
    el?.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => { el?.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); };
  }, [measure, count]);

  const rtl = () => getComputedStyle(ref.current).direction === 'rtl';
  const go = (k) => {
    const el = ref.current;
    const step = el.children[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(el).columnGap) || 0);
    el.scrollTo({ left: (rtl() ? -1 : 1) * k * step, behavior: 'smooth' });
  };
  // Flèches : avance d'environ 80 % de la largeur visible.
  const nudge = (d) => {
    const el = ref.current;
    el.scrollBy({ left: (rtl() ? -1 : 1) * d * Math.max(120, el.clientWidth * 0.8), behavior: 'smooth' });
  };
  const scrollable = !(edges.start && edges.end);

  return (
    <div className={`slider ${arrows ? 'has-arrows' : ''}`}>
      <div className="slider-frame">
        <div ref={ref} className={`slider-track slide-${variant} ${className}`} role="region" aria-label={label} tabIndex={-1}>
          {children}
        </div>
        {arrows && scrollable && (
          <>
            <button type="button" className="slider-arrow prev" onClick={() => nudge(-1)} disabled={edges.start} aria-label={t('Précédent')}><ChevronLeft size={20} /></button>
            <button type="button" className="slider-arrow next" onClick={() => nudge(1)} disabled={edges.end} aria-label={t('Suivant')}><ChevronRight size={20} /></button>
          </>
        )}
      </div>
      {showDots && pages > 1 && (
        <div className="slider-dots" role="tablist" aria-label={label ? t('{label} : navigation', { label }) : t('Navigation du carrousel')}>
          {Array.from({ length: pages }, (_, k) => (
            <button key={k} type="button" role="tab" aria-selected={k === index} aria-label={t('Aller à l’élément {n}', { n: k + 1 })} className={k === index ? 'on' : ''} onClick={() => go(k)} />
          ))}
        </div>
      )}
    </div>
  );
}
