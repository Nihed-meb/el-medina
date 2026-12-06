'use client';

import { Children, useCallback, useEffect, useRef, useState } from 'react';

/**
 * Grille sur ordinateur, carrousel glissant (scroll-snap + points) sur téléphone.
 * className : classes de la grille d'origine (ex. « grid-5 », « cat-strip card »).
 * variant : largeur des diapositives sur mobile — 'card' (≈ 78 %), 'half' (≈ 46 %), 'tile' (≈ 26 %).
 */
export default function Slider({ className = '', variant = 'card', label, children }) {
  const ref = useRef(null);
  const [pages, setPages] = useState(0);
  const [index, setIndex] = useState(0);
  const count = Children.count(children);

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el || !el.children.length) return;
    if (getComputedStyle(el).overflowX !== 'auto') { setPages(0); return; } // mode grille
    const step = el.children[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(el).columnGap) || 0);
    const visible = Math.max(1, Math.floor((el.clientWidth + 1) / step));
    setPages(Math.max(0, el.children.length - visible + 1));
    setIndex(Math.round(Math.abs(el.scrollLeft) / step));
  }, []);

  useEffect(() => {
    const el = ref.current;
    measure();
    el?.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => { el?.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); };
  }, [measure, count]);

  const go = (k) => {
    const el = ref.current;
    const step = el.children[0].getBoundingClientRect().width + (parseFloat(getComputedStyle(el).columnGap) || 0);
    const dir = getComputedStyle(el).direction === 'rtl' ? -1 : 1;
    el.scrollTo({ left: dir * k * step, behavior: 'smooth' });
  };

  return (
    <div className="slider">
      <div ref={ref} className={`slider-track slide-${variant} ${className}`} role="region" aria-label={label} tabIndex={-1}>
        {children}
      </div>
      {pages > 1 && (
        <div className="slider-dots" role="tablist" aria-label={label ? `${label} : navigation` : 'Navigation du carrousel'}>
          {Array.from({ length: pages }, (_, k) => (
            <button key={k} type="button" role="tab" aria-selected={k === index} aria-label={`Aller à l’élément ${k + 1}`} className={k === index ? 'on' : ''} onClick={() => go(k)} />
          ))}
        </div>
      )}
    </div>
  );
}
