'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';
import { useApp } from './AppProvider';

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Liste de choix moderne.
 * options : [{ value, label, icon?, hint? }]  (value '' = « tous »)
 * layout  : 'list' | 'grid'
 */
export default function Dropdown({ icon: Icon, value, onChange, options, placeholder, searchable = false, searchPlaceholder, layout = 'list', label, className = '' }) {
  const { t } = useApp();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const listRef = useRef(null);
  const inputRef = useRef(null);

  const current = options.find((o) => o.value === value);
  const filtered = useMemo(
    () => (q ? options.filter((o) => norm(`${o.label} ${o.alt || ''} ${o.hint || ''}`).includes(norm(q))) : options),
    [q, options],
  );

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  useEffect(() => {
    if (!open) { setQ(''); return; }
    setActive(Math.max(0, filtered.findIndex((o) => o.value === value)));
    if (searchable) setTimeout(() => inputRef.current?.focus(), 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => { setActive(0); }, [q]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const pick = (o) => { onChange(o.value); setOpen(false); };

  const onKey = (e) => {
    if (!open && ['ArrowDown', 'Enter', ' '].includes(e.key) && e.target.tagName === 'BUTTON') { e.preventDefault(); setOpen(true); return; }
    if (!open) return;
    const step = layout === 'grid' && !q ? 2 : 1;
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + step, filtered.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - step, 0)); }
    else if (e.key === 'ArrowRight' && layout === 'grid') { e.preventDefault(); setActive((a) => Math.min(a + 1, filtered.length - 1)); }
    else if (e.key === 'ArrowLeft' && layout === 'grid') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (filtered[active]) pick(filtered[active]); }
  };

  return (
    <div className={`dd ${open ? 'open' : ''} ${className}`} ref={ref} onKeyDown={onKey}>
      <button type="button" className="dd-trigger" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} aria-label={label}>
        {Icon && <span className="dd-ic"><Icon size={18} /></span>}
        <span className="dd-text">
          {label && <small>{label}</small>}
          <span className={current?.value ? '' : 'ph'}>{current?.value ? current.label : placeholder}</span>
        </span>
        {current?.value ? (
          <span className="dd-clear" role="button" tabIndex={-1} aria-label={t('Effacer')} onClick={(e) => { e.stopPropagation(); onChange(''); }}><X size={14} /></span>
        ) : null}
        <ChevronDown size={18} className="dd-chev" />
      </button>

      {open && (
        <div className={`dd-panel ${layout === "grid" ? "dd-grid" : "dd-list-layout"}`}>
          {searchable && (
            <div className="dd-search">
              <Search size={16} />
              <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder || t('Rechercher…')} aria-label={searchPlaceholder || t('Rechercher…')} />
            </div>
          )}
          <ul className="dd-list" role="listbox" ref={listRef}>
            {filtered.map((o, i) => {
              const OIcon = o.icon;
              const selected = o.value === value;
              return (
                <li
                  key={o.value || 'all'}
                  data-i={i}
                  role="option"
                  aria-selected={selected}
                  className={`${selected ? 'sel' : ''} ${i === active ? 'act' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(o)}
                >
                  {OIcon ? <span className="o-ic"><OIcon size={17} /></span> : o.hint ? <span className="o-code">{o.hint}</span> : null}
                  <span className="o-label">{o.label}</span>
                  {selected && <Check size={16} className="o-check" />}
                </li>
              );
            })}
            {!filtered.length && <li className="dd-empty">{t('Aucun résultat')}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
