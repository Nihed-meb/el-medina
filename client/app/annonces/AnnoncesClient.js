'use client';

import Link from 'next/link';
import WilayaSelect from '@/components/WilayaSelect';
import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, LayoutGrid, List, ArrowRight, SlidersHorizontal } from 'lucide-react';
import AnnonceCard from '@/components/AnnonceCard';
import { PHOTOS } from '@/lib/photos';
import { apiGet, apiSend } from '@/lib/api';
import { OPTIONS } from '@/lib/format';
import { useApp } from '@/components/AppProvider';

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
  const { t } = useApp();

  const selected = useMemo(() => (sp.get('category') || '').split(',').filter(Boolean), [sp]);
  const total = categories.reduce((s, c) => s + c.count, 0);
  // Une seule catégorie cochée : sous-catégories et filtres détaillés (marque, année, chambres…).
  const current = selected.length === 1 ? categories.find((c) => c.slug === selected[0]) : null;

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
    const tm = setTimeout(() => {
      if (min !== (sp.get('min') || '') || max !== (sp.get('max') || '')) update({ min, max });
    }, 600);
    return () => clearTimeout(tm);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max]);

  const toggleCat = (slug) => {
    const next = selected.includes(slug) ? selected.filter((s) => s !== slug) : [...selected, slug];
    // Les filtres propres à une catégorie n'ont plus de sens quand la sélection change.
    const reset = {};
    for (const k of sp.keys()) if (k === 'sub' || k === 'features' || /^(f|min|max)_/.test(k)) reset[k] = '';
    update({ ...reset, category: next.join(',') });
  };


  return (
    <>
      <section className="page-head">
        <div className="container row">
          <div>
            <div className="crumbs"><Link href="/">{t('Accueil')}</Link> / <span className="cur">{t('Annonces')}</span></div>
            <h1>{current ? t(current.name) : t('Toutes les annonces')}</h1>
            <p className="lead">{t('{n} annonces disponibles partout en Algérie', { n: data ? data.total : '…' })}</p>
          </div>
          <form className="search-pill" onSubmit={(e) => { e.preventDefault(); update({ q }); }} role="search">
            <Search size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Rechercher dans les annonces…')} aria-label={t('Rechercher')} />
          </form>
        </div>
      </section>

      <div className="container listing">
        <button type="button" className="filters-toggle" aria-expanded={showFilters} aria-controls="filtres" onClick={() => setShowFilters((v) => !v)}>
          <SlidersHorizontal size={18} aria-hidden="true" /> {showFilters ? t('Masquer les filtres') : t('Filtres')}
          {(selected.length || sp.get('wilaya') || sp.get('min') || sp.get('max') || sp.get('sub') || OPTIONS.some((o) => sp.get(o.key))) ? <span className="dot" aria-label={t('filtres actifs')} /> : null}
        </button>
        <aside id="filtres" className={showFilters ? 'open' : ''}>
          <div className="card filter-card">
            <h3>{t('Catégories')} <button type="button" onClick={() => { setQ(''); setMin(''); setMax(''); router.push(pathname); }}>{t('Effacer les filtres')}</button></h3>
            <label className={`check-row ${!selected.length ? 'on' : ''}`}>
              <input type="checkbox" checked={!selected.length} onChange={() => update({ category: '' })} />
              {t('Toutes les catégories')} <span className="n">{total}</span>
            </label>
            {categories.map((c) => (
              <label key={c.slug} className={`check-row ${selected.includes(c.slug) ? 'on' : ''}`}>
                <input type="checkbox" checked={selected.includes(c.slug)} onChange={() => toggleCat(c.slug)} />
                {t(c.name)} <span className="n">{c.count}</span>
              </label>
            ))}
          </div>

          {current && <CategoryFilters cat={current} facets={data?.facets} sp={sp} update={update} />}

          <div className="card filter-card">
            <h3>{t('Wilaya')}</h3>
            <WilayaSelect wilayas={wilayas} value={sp.get('wilaya') || ''} onChange={(w) => update({ wilaya: w })} allLabel={t('Toute l’Algérie')} />
          </div>

          <div className="card filter-card">
            <h3>{t('Prix (DA)')}</h3>
            <div className="row-2">
              <input className="input" inputMode="numeric" placeholder="Min" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ''))} />
              <input className="input" inputMode="numeric" placeholder="Max" value={max} onChange={(e) => setMax(e.target.value.replace(/\D/g, ''))} />
            </div>
            <p className="hint">{t('1 million = 10 000 DA')}</p>
            <label className="check-row" style={{ paddingLeft: 0, marginTop: 6 }}>
              <input type="checkbox" checked={sp.get('withPrice') === '1'} onChange={(e) => update({ withPrice: e.target.checked ? '1' : '' })} />
              {t('Uniquement avec prix')}
            </label>
          </div>

          <div className="card filter-card">
            <h3>{t('Options')}</h3>
            {OPTIONS.map((o) => (
              <label key={o.key} className={`check-row ${sp.get(o.key) === '1' ? 'on' : ''}`}>
                <input type="checkbox" checked={sp.get(o.key) === '1'} onChange={(e) => update({ [o.key]: e.target.checked ? '1' : '' })} />
                {t(o.label)}
              </label>
            ))}
          </div>

          <div className="alert-card">
            <img src={PHOTOS.alertCard} alt="" />
            <div>
              <h4>{t('Ne ratez plus la bonne affaire')}</h4>
              <p>{t('Recevez un e-mail dès qu’une annonce correspond à cette recherche.')}</p>
              <button className="btn btn-yellow btn-sm" onClick={() => setAlertOpen(true)}>{t('Créer une alerte')}</button>
            </div>
          </div>
        </aside>

        <div>
          <div className="card toolbar">
            <span className="tb-count"><b>{data?.total ?? '…'}</b> <span className="muted">{t(data?.total === 1 ? 'résultat' : 'résultats')}</span></span>
            <div className="right">
              <label className="muted tb-sort" htmlFor="tri" style={{ fontSize: 14 }}>{t('Trier par')}</label>
              <select id="tri" className="select" value={sp.get('sort') || 'pertinent'} onChange={(e) => update({ sort: e.target.value })}>
                <option value="pertinent">{t('Le plus pertinent')}</option>
                <option value="recent">{t('Plus récentes')}</option>
                <option value="vues">{t('Les plus vues')}</option>
                <option value="price-asc">{t('Prix croissant')}</option>
                <option value="price-desc">{t('Prix décroissant')}</option>
              </select>
              <div className="view-toggle">
                <button className={view === 'grid' ? 'on' : ''} onClick={() => setView('grid')} aria-label={t('Grille')}><LayoutGrid size={16} /></button>
                <button className={view === 'list' ? 'on' : ''} onClick={() => setView('list')} aria-label={t('Liste')}><List size={16} /></button>
              </div>
            </div>
          </div>

          {!data ? (
            <div className="card empty">{t('Chargement…')}</div>
          ) : data.items.length === 0 ? (
            <div className="card empty">{t('Aucune annonce ne correspond à votre recherche.')}</div>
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
              {data.page < data.pages && <button onClick={() => update({ page: data.page + 1 })}>{t('Suivant')} <ArrowRight size={14} /></button>}
            </div>
          )}
        </div>
      </div>

      {alertOpen && <AlertModal query={Object.fromEntries(sp.entries())} label={alertLabel(sp, categories, t)} onClose={() => setAlertOpen(false)} />}
    </>
  );
}

/** Résumé lisible d'une recherche : « Voitures · Alger · moins de 2 000 000 DA ». */
function alertLabel(sp, categories, t) {
  const cat = categories.find((c) => c.slug === sp.get('category'));
  const sub = cat?.subs?.find((x) => x.slug === sp.get('sub'));
  const parts = [sp.get('q') && `« ${sp.get('q')} »`, t(sub?.name || cat?.name), t(sp.get('wilaya')),
    sp.get('min') && t('dès {n} DA', { n: Number(sp.get('min')).toLocaleString('fr-FR') }), sp.get('max') && t('jusqu’à {n} DA', { n: Number(sp.get('max')).toLocaleString('fr-FR') }),
    ...OPTIONS.filter((o) => sp.get(o.key) === '1').map((o) => t(o.short))];
  return parts.filter(Boolean).join(' · ') || t('Toutes les annonces');
}

function AlertModal({ query, label, onClose }) {
  const { user, t } = useApp();
  const pathname = usePathname();
  const sp = useSearchParams();
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await apiSend('/api/alerts', { body: { query, label } });
      setState({ ok: true, text: t('Alerte créée ! Vous recevrez une notification à chaque nouvelle annonce correspondante.') });
    } catch (err) {
      setState({ ok: false, text: err.message });
    }
    setBusy(false);
  };
  const next = encodeURIComponent(`${pathname}?${sp}`);
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h3>{t('Créer une alerte')}</h3>
        <p className="muted">{t('Soyez prévenu dès qu’une nouvelle annonce correspond à cette recherche :')}</p>
        <p className="alert-sum"><b>{label}</b></p>
        {!user && <p className="hint">{t('Connectez-vous pour enregistrer vos alertes et les retrouver dans « Mon compte ».')}</p>}
        {state && <div className={`msg ${state.ok ? 'ok' : 'err'}`} role="status">{state.text}</div>}
        <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>{t('Fermer')}</button>
          {user ? (
            !state?.ok && <button className="btn btn-yellow" type="submit" disabled={busy}>{busy ? t('Création…') : t('Créer l’alerte')}</button>
          ) : (
            <Link href={`/connexion?next=${next}`} className="btn btn-yellow">{t('Se connecter')}</Link>
          )}
        </div>
        {state?.ok && <p className="hint"><Link href="/mon-compte?tab=alertes">{t('Gérer mes alertes')}</Link></p>}
      </form>
    </div>
  );
}

/** Filtres détaillés d'une catégorie : sous-catégories puis champs (listes, intervalles, cases). */
function CategoryFilters({ cat, facets, sp, update }) {
  const { t } = useApp();
  const subs = (sp.get('sub') || '').split(',').filter(Boolean);
  const list = (k) => (sp.get(k) || '').split(',').filter(Boolean);
  const toggleIn = (k, v) => {
    const cur = list(k);
    update({ [k]: (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).join(',') });
  };
  const count = (key, v) => facets?.[key]?.[v] ?? 0;
  return (
    <>
      {cat.subs?.length > 0 && (
        <div className="card filter-card">
          <h3>{t(cat.name)}</h3>
          <label className={`check-row ${!subs.length ? 'on' : ''}`}>
            <input type="checkbox" checked={!subs.length} onChange={() => update({ sub: '' })} />
            {t('N’importe lequel')} <span className="n">{cat.count}</span>
          </label>
          {cat.subs.map((x) => (
            <label key={x.slug} className={`check-row ${subs.includes(x.slug) ? 'on' : ''}`}>
              <input type="checkbox" checked={subs.includes(x.slug)} onChange={() => toggleIn('sub', x.slug)} />
              {t(x.name)} <span className="n">{facets ? count('sub', x.slug) : x.count}</span>
            </label>
          ))}
        </div>
      )}
      {(cat.fields || []).map((f) => {
        // Longues listes (marques, équipements) : seulement les valeurs présentes ; carte masquée si aucune.
        const long = f.options?.length > 8;
        const key = f.type === 'multi' ? f.key : `f_${f.key}`;
        const visible = (f.options || []).filter((o) => !long || count(f.key, o) > 0 || list(key).includes(o));
        if ((f.type === 'select' || f.type === 'multi') && !visible.length) return null;
        return (
        <div className="card filter-card" key={f.key}>
          <h3>{t(f.label)}{f.unit ? ` (${t(f.unit)})` : ''}</h3>
          {f.type === 'number' && f.filter === 'min' && (
            <div className="min-pills" role="group" aria-label={t(f.label)}>
              {['', '1', '2', '3', '4', '5'].map((v) => (
                <button key={v || 'all'} type="button" className={(sp.get(`min_${f.key}`) || '') === v ? 'on' : ''} onClick={() => update({ [`min_${f.key}`]: v })}>{v ? `${v}+` : t('Tous')}</button>
              ))}
            </div>
          )}
          {f.type === 'number' && f.filter === 'range' && <RangeFilter f={f} sp={sp} update={update} />}
          {(f.type === 'select' || f.type === 'multi') && (
            <div className={visible.length > 8 ? 'check-scroll' : ''}>
              {visible.map((o) => {
                const on = list(key).includes(o);
                const n = count(f.key, o);
                return (
                  <label key={o} className={`check-row ${on ? 'on' : ''}`}>
                    <input type="checkbox" checked={on} onChange={() => toggleIn(key, o)} />
                    {t(o)} <span className="n">{n}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
        );
      })}
    </>
  );
}

function RangeFilter({ f, sp, update }) {
  const { t } = useApp();
  const [lo, setLo] = useState(sp.get(`min_${f.key}`) || '');
  const [hi, setHi] = useState(sp.get(`max_${f.key}`) || '');
  useEffect(() => { setLo(sp.get(`min_${f.key}`) || ''); setHi(sp.get(`max_${f.key}`) || ''); }, [sp, f.key]);
  const apply = () => {
    if (lo !== (sp.get(`min_${f.key}`) || '') || hi !== (sp.get(`max_${f.key}`) || '')) update({ [`min_${f.key}`]: lo, [`max_${f.key}`]: hi });
  };
  const onKey = (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } };
  return (
    <div className="row-2">
      <input className="input" inputMode="numeric" placeholder="Min" aria-label={`${t(f.label)} minimum`} value={lo} onChange={(e) => setLo(e.target.value.replace(/\D/g, ''))} onBlur={apply} onKeyDown={onKey} />
      <input className="input" inputMode="numeric" placeholder="Max" aria-label={`${t(f.label)} maximum`} value={hi} onChange={(e) => setHi(e.target.value.replace(/\D/g, ''))} onBlur={apply} onKeyDown={onKey} />
    </div>
  );
}
