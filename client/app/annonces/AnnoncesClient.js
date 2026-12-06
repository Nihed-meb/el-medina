'use client';

import Link from 'next/link';
import WilayaSelect from '@/components/WilayaSelect';
import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, LayoutGrid, List, ArrowRight, SlidersHorizontal } from 'lucide-react';
import AnnonceCard from '@/components/AnnonceCard';
import { PHOTOS } from '@/lib/photos';
import { apiGet, apiSend } from '@/lib/api';

export default function AnnoncesClient({ wilayas, categories }) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [data, setData] = useState(null);
  const [view, setView] = useState('grid');
  const [q, setQ] = useState(sp.get('q') || '');
  const [min, setMin] = useState(sp.get('min') || '');
  const [max, setMax] = useState(sp.get('max') || '');
  const [alertOpen, setAlertOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const selected = useMemo(() => (sp.get('category') || '').split(',').filter(Boolean), [sp]);
  const total = categories.reduce((s, c) => s + c.count, 0);

  const update = (patch) => {
    const p = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v === '' || v == null ? p.delete(k) : p.set(k, v)));
    if (!('page' in patch)) p.delete('page');
    router.push(`${pathname}?${p}`, { scroll: false });
  };

  useEffect(() => {
    const p = new URLSearchParams(sp.toString());
    p.set('limit', '8');
    setData(null);
    apiGet(`/api/annonces?${p}`, { fallback: { items: [], total: 0, pages: 1, page: 1 } }).then(setData);
  }, [sp]);

  // Prix : on applique après une courte pause de saisie
  useEffect(() => {
    const t = setTimeout(() => {
      if (min !== (sp.get('min') || '') || max !== (sp.get('max') || '')) update({ min, max });
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max]);

  const toggleCat = (slug) => {
    const next = selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug];
    update({ category: next.join(',') });
  };


  return (
    <>
      <section className="page-head">
        <div className="container row">
          <div>
            <div className="crumbs"><Link href="/">Accueil</Link> / <span className="cur">Annonces</span></div>
            <h1>Toutes les annonces</h1>
            <p className="lead">{data ? data.total : '…'} annonces disponibles partout en Algérie</p>
          </div>
          <form className="search-pill" onSubmit={(e) => { e.preventDefault(); update({ q }); }} role="search">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher dans les annonces…" aria-label="Rechercher" />
          </form>
        </div>
      </section>

      <div className="container listing">
        <button type="button" className="filters-toggle" aria-expanded={showFilters} aria-controls="filtres" onClick={() => setShowFilters((v) => !v)}>
          <SlidersHorizontal size={18} aria-hidden="true" /> {showFilters ? 'Masquer les filtres' : 'Filtres'}
          {(selected.length || sp.get('wilaya') || sp.get('min') || sp.get('max')) ? <span className="dot" aria-label="filtres actifs" /> : null}
        </button>
        <aside id="filtres" className={showFilters ? 'open' : ''}>
          <div className="card filter-card">
            <h3>Catégories <button type="button" onClick={() => { setQ(''); setMin(''); setMax(''); router.push(pathname); }}>Effacer les filtres</button></h3>
            <label className={`check-row ${!selected.length ? 'on' : ''}`}>
              <input type="checkbox" checked={!selected.length} onChange={() => update({ category: '' })} />
              Toutes les catégories <span className="n">{total}</span>
            </label>
            {categories.map((c) => (
              <label key={c.slug} className={`check-row ${selected.includes(c.slug) ? 'on' : ''}`}>
                <input type="checkbox" checked={selected.includes(c.slug)} onChange={() => toggleCat(c.slug)} />
                {c.name} <span className="n">{c.count}</span>
              </label>
            ))}
          </div>

          <div className="card filter-card">
            <h3>Wilaya</h3>
            <WilayaSelect wilayas={wilayas} value={sp.get('wilaya') || ''} onChange={(w) => update({ wilaya: w })} allLabel="Toute l’Algérie" />
          </div>

          <div className="card filter-card">
            <h3>Prix (DA)</h3>
            <div className="row-2">
              <input className="input" inputMode="numeric" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} />
              <input className="input" inputMode="numeric" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} />
            </div>
            <p className="hint">1 million = 10 000 DA</p>
            <label className="check-row" style={{ paddingLeft: 0, marginTop: 6 }}>
              <input type="checkbox" checked={sp.get('withPrice') === '1'} onChange={(e) => update({ withPrice: e.target.checked ? '1' : '' })} />
              Uniquement avec prix
            </label>
          </div>

          <div className="alert-card">
            <img src={PHOTOS.alertCard} alt="" />
            <div>
              <h4>Ne ratez plus la bonne affaire</h4>
              <p>Recevez un e-mail dès qu’une annonce correspond à cette recherche.</p>
              <button className="btn btn-yellow btn-sm" onClick={() => setAlertOpen(true)}>Créer une alerte</button>
            </div>
          </div>
        </aside>

        <div>
          <div className="card toolbar">
            <span className="tb-count"><b>{data?.total ?? '…'}</b> <span className="muted">résultat{data?.total === 1 ? '' : 's'}</span></span>
            <div className="right">
              <label className="muted tb-sort" htmlFor="tri" style={{ fontSize: 14 }}>Trier par</label>
              <select id="tri" className="select" value={sp.get('sort') || 'recent'} onChange={(e) => update({ sort: e.target.value })}>
                <option value="recent">Plus récentes</option>
                <option value="price-asc">Prix croissant</option>
                <option value="price-desc">Prix décroissant</option>
              </select>
              <div className="view-toggle">
                <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')} aria-label="Grille"><LayoutGrid size={16} /></button>
                <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')} aria-label="Liste"><List size={16} /></button>
              </div>
            </div>
          </div>

          {!data ? (
            <div className="card empty">Chargement…</div>
          ) : data.items.length === 0 ? (
            <div className="card empty">Aucune annonce ne correspond à votre recherche.</div>
          ) : (
            <div className={`listing-grid ${view}`}>
              {data.items.map((a) => <AnnonceCard key={a.id} a={a} variant="listing" />)}
            </div>
          )}

          {data && data.pages > 1 && (
            <div className="pagination">
              {Array.from({ length: data.pages }, (_, i) => i + 1).map((n) => (
                <button key={n} className={n === data.page ? 'on' : ''} onClick={() => update({ page: n })}>{n}</button>
              ))}
              {data.page < data.pages && <button onClick={() => update({ page: data.page + 1 })}>Suivant <ArrowRight size={14} /></button>}
            </div>
          )}
        </div>
      </div>

      {alertOpen && <AlertModal query={Object.fromEntries(sp.entries())} onClose={() => setAlertOpen(false)} />}
    </>
  );
}

function AlertModal({ query, onClose }) {
  const [email, setEmail] = useState('');
  const [state, setState] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    try {
      await apiSend('/api/alerts', { body: { email, query }, auth: false });
      setState({ ok: true, text: 'Alerte créée ! Vous serez prévenu par e-mail.' });
    } catch (err) {
      setState({ ok: false, text: err.message });
    }
  };
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h3>Créer une alerte</h3>
        <p className="muted">Recevez les nouvelles annonces correspondant à votre recherche actuelle.</p>
        <label className="label">E-mail</label>
        <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        {state && <div className={`msg ${state.ok ? 'ok' : 'err'}`}>{state.text}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>Fermer</button>
          <button className="btn btn-yellow" type="submit">Créer l’alerte</button>
        </div>
      </form>
    </div>
  );
}
