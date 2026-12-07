'use client';

import Link from 'next/link';
import WilayaSelect from '@/components/WilayaSelect';
import { Fragment, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, ArrowLeft, ImagePlus } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { CatIcon } from '@/components/Icons';
import { CATEGORIES, catName } from '@/lib/constants';
import { apiGet, apiSend } from '@/lib/api';
import { formatDA, millions, OPTIONS } from '@/lib/format';

const PICKABLE = CATEGORIES.filter((c) => c.image); // les 7 catégories illustrées de la maquette
const STEPS = ['1. Catégorie', '2. Détails', '3. Photos', '4. Publication'];
const DEALS = { vente: 'Vente', location: 'Location', emploi: 'Offre d’emploi', service: 'Service' };

export default function PublishWizard({ wilayas, categories = [] }) {
  const { user, ready } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const editId = sp.get('edit');
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ category: '', sub: '', deal: 'vente', title: '', description: '', price: '', wilaya: '', city: '', phone: '' });
  const [attrs, setAttrs] = useState({});
  const [options, setOptions] = useState({});
  const meta = categories.find((c) => c.slug === form.category);
  const fields = meta?.fields || [];
  const [files, setFiles] = useState([]);
  const [existing, setExisting] = useState([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!editId) return;
    apiGet(`/api/annonces/${editId}`, { fallback: null }).then((a) => {
      if (!a) return;
      setForm({ category: a.category, sub: a.sub || '', deal: a.deal, title: a.title, description: a.description, price: a.price ?? '', wilaya: a.wilaya, city: a.city, phone: a.phone || '' });
      setAttrs(a.attrs || {});
      setOptions(a.options || {});
      setExisting(a.images || []);
    });
  }, [editId]);

  if (ready && !user) {
    return (
      <div className="container">
        <div className="center-head"><h1>Déposer une annonce</h1><p>Gratuit · en ligne en 2 minutes</p></div>
        <div className="card publish-card" style={{ textAlign: 'center' }}>
          <h2>Connectez-vous pour publier</h2>
          <p className="muted" style={{ marginBottom: 20 }}>La création de compte est gratuite et ne prend que quelques secondes.</p>
          <Link href="/connexion?next=/publier" className="btn btn-yellow btn-lg">Se connecter / Créer un compte</Link>
        </div>
      </div>
    );
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const canNext = [
    !!form.category,
    form.title.trim().length >= 3 && !!form.wilaya,
    true,
    true,
  ][step];

  const next = () => {
    setError('');
    if (!canNext) return setError(step === 0 ? 'Choisissez une catégorie.' : 'Indiquez au moins un titre (3 caractères) et une wilaya.');
    setStep((s) => Math.min(s + 1, 3));
  };

  const publish = async () => {
    setSending(true);
    setError('');
    const fd = new FormData();
    Object.entries(form).forEach(([k, v]) => fd.append(k, v));
    fd.append('attrs', JSON.stringify(attrs));
    fd.append('options', JSON.stringify(options));
    files.forEach((f) => fd.append('images', f));
    try {
      const a = await apiSend(editId ? `/api/annonces/${editId}` : '/api/annonces', { method: editId ? 'PUT' : 'POST', body: fd });
      router.push(a.status === 'pending' ? '/mon-compte?publie=1' : `/annonces/${a.id}`);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  };

  const price = Number(form.price);

  return (
    <div className="container">
      <div className="center-head">
        <h1>{editId ? 'Modifier l’annonce' : 'Déposer une annonce'}</h1>
        <p>Gratuit · en ligne en 2 minutes</p>
      </div>
      <div className="steps">{STEPS.map((s, i) => <div key={s} className={i <= step ? 'on' : ''}>{s}</div>)}</div>

      <div className="card publish-card">
        {step === 0 && (
          <>
            <h2>Que voulez-vous publier ?</h2>
            <div className="cat-pick">
              {PICKABLE.map((c) => (
                <button key={c.slug} type="button" className={form.category === c.slug ? 'on' : ''}
                  onClick={() => { if (c.slug !== form.category) setAttrs({}); setForm({ ...form, category: c.slug, sub: c.slug === form.category ? form.sub : '', deal: c.slug === 'emploi' ? 'emploi' : c.slug === 'services' ? 'service' : form.deal === 'emploi' || form.deal === 'service' ? 'vente' : form.deal }); }}>
                  {c.image ? <img src={c.image} alt="" /> : <span className="ph"><CatIcon name={c.icon} /></span>}
                  {c.slug === 'emploi' ? 'Emplois' : c.name}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2>Détails de l’annonce</h2>
            <label className="label">Type d’offre</label>
            <div className="pill-choices">
              {Object.entries(DEALS).map(([k, l]) => (
                <button type="button" key={k} className={form.deal === k ? 'on' : ''} onClick={() => setForm({ ...form, deal: k })}>{l}</button>
              ))}
            </div>
            {meta?.subs?.length > 0 && (
              <>
                <label className="label" htmlFor="pub-sub">Sous-catégorie</label>
                <select id="pub-sub" className="select input" value={form.sub} onChange={set('sub')}>
                  <option value="">Choisir…</option>
                  {meta.subs.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
                </select>
              </>
            )}
            <label className="label">Titre *</label>
            <input className="input" value={form.title} onChange={set('title')} maxLength={120} placeholder="ex. Seat Leon FR 2019" />
            <label className="label">Description</label>
            <textarea className="textarea" value={form.description} onChange={set('description')} placeholder="État, caractéristiques, raison de la vente…" />
            <div className="row-2">
              <div>
                <label className="label">Prix (DA)</label>
                <input className="input" inputMode="numeric" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value.replace(/\D/g, '') })} placeholder="Laisser vide = prix à discuter" />
                {price > 0 && <p className="hint">{formatDA(price)} · soit {millions(price)}</p>}
              </div>
              <div>
                <label className="label">Téléphone</label>
                <input className="input" value={form.phone} onChange={set('phone')} placeholder="05 XX XX XX XX" />
              </div>
            </div>
            {fields.length > 0 && <AttrFields fields={fields} attrs={attrs} setAttrs={setAttrs} />}
            {form.deal !== 'emploi' && (
              <>
                <span className="label">Options</span>
                <div className="feat-pick">
                  {OPTIONS.map((o) => (
                    <button type="button" key={o.key} className={options[o.key] ? 'on' : ''} aria-pressed={!!options[o.key]} onClick={() => setOptions({ ...options, [o.key]: !options[o.key] })}>{o.label}</button>
                  ))}
                </div>
              </>
            )}
            <div className="row-2">
              <div>
                <label className="label">Wilaya *</label>
                <WilayaSelect wilayas={wilayas} value={form.wilaya} onChange={(w) => setForm((f) => ({ ...f, wilaya: w }))} allLabel={null} placeholder="Choisir une wilaya…" />
              </div>
              <div>
                <label className="label">Commune</label>
                <input className="input" value={form.city} onChange={set('city')} placeholder="ex. Hussein Dey" />
              </div>
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2>Photos</h2>
            <label className="dropzone">
              <ImagePlus size={36} style={{ margin: '0 auto 10px' }} />
              <b>Ajoutez jusqu’à 8 photos</b>
              <p>JPG, PNG ou WebP · 5 Mo max par photo</p>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => setFiles(Array.from(e.target.files).slice(0, 8))} />
            </label>
            <div className="previews">
              {(files.length ? files.map((f) => URL.createObjectURL(f)) : existing).map((src, i) => <img key={i} src={src} alt="" />)}
            </div>
            {editId && existing.length > 0 && !files.length && <p className="hint">Les photos actuelles sont conservées si vous n’en ajoutez pas de nouvelles.</p>}
          </>
        )}

        {step === 3 && (
          <>
            <h2>Vérifiez et publiez</h2>
            <dl className="recap">
              <dt>Catégorie</dt><dd>{catName(form.category)}{form.sub && meta ? ` › ${meta.subs.find((x) => x.slug === form.sub)?.name || ''}` : ''} · {DEALS[form.deal]}</dd>
              {fields.filter((f) => attrs[f.key] != null && attrs[f.key] !== '' && !(Array.isArray(attrs[f.key]) && !attrs[f.key].length)).map((f) => (
                <Fragment key={f.key}><dt>{f.label}</dt><dd>{Array.isArray(attrs[f.key]) ? attrs[f.key].join(', ') : `${attrs[f.key]}${f.unit ? ` ${f.unit}` : ''}`}</dd></Fragment>
              ))}
              <dt>Titre</dt><dd>{form.title}</dd>
              <dt>Prix</dt><dd>{price > 0 ? `${formatDA(price)} (${millions(price)})` : form.category === 'services' ? 'Sur devis' : 'Prix à discuter'}</dd>
              <dt>Localisation</dt><dd>{form.city ? `${form.city}, ` : ''}{form.wilaya}</dd>
              {OPTIONS.some((o) => options[o.key]) && <><dt>Options</dt><dd>{OPTIONS.filter((o) => options[o.key]).map((o) => o.label).join(' · ')}</dd></>}
              <dt>Photos</dt><dd>{files.length || existing.length} photo(s)</dd>
            </dl>
          </>
        )}

        {error && <div className="msg err">{error}</div>}

        <div className="publish-foot">
          {step > 0 ? <button className="btn btn-outline" onClick={() => setStep(step - 1)}><ArrowLeft size={16} /> Retour</button> : <span />}
          {step < 3 ? (
            <button className={`btn ${canNext ? 'btn-yellow' : 'btn-soft'} btn-lg`} onClick={next}>Suivant <ArrowRight size={16} /></button>
          ) : (
            <button className="btn btn-yellow btn-lg" onClick={publish} disabled={sending}>{sending ? 'Publication…' : editId ? 'Enregistrer' : 'Publier l’annonce'}</button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Champs propres à la catégorie (marque, année, chambres, caractéristiques…). */
function AttrFields({ fields, attrs, setAttrs }) {
  const setVal = (k, v) => setAttrs((a) => ({ ...a, [k]: v }));
  const toggle = (k, v) => setAttrs((a) => {
    const cur = Array.isArray(a[k]) ? a[k] : [];
    return { ...a, [k]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] };
  });
  const simple = fields.filter((f) => f.type !== 'multi');
  return (
    <>
      <div className="attr-grid">
        {simple.map((f) => (
          <div key={f.key}>
            <label className="label" htmlFor={`attr-${f.key}`}>{f.label}{f.unit ? ` (${f.unit})` : ''}</label>
            {f.type === 'select' ? (
              <select id={`attr-${f.key}`} className="select input" value={attrs[f.key] || ''} onChange={(e) => setVal(f.key, e.target.value)}>
                <option value="">—</option>
                {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
              </select>
            ) : (
              <input id={`attr-${f.key}`} className="input" inputMode="numeric" value={attrs[f.key] ?? ''} placeholder={f.key === 'annee' || f.key === 'anneeConstruction' ? 'ex. 2019' : ''}
                onChange={(e) => setVal(f.key, e.target.value.replace(/\D/g, '').slice(0, 9))} />
            )}
          </div>
        ))}
      </div>
      {fields.filter((f) => f.type === 'multi').map((f) => (
        <div key={f.key}>
          <span className="label">{f.label}</span>
          <div className="feat-pick">
            {f.options.map((o) => {
              const on = (attrs[f.key] || []).includes(o);
              return <button type="button" key={o} className={on ? 'on' : ''} aria-pressed={on} onClick={() => toggle(f.key, o)}>{o}</button>;
            })}
          </div>
        </div>
      ))}
    </>
  );
}
