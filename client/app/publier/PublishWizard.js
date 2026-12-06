'use client';

import Link from 'next/link';
import WilayaSelect from '@/components/WilayaSelect';
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, ArrowLeft, ImagePlus } from 'lucide-react';
import { useApp } from '@/components/AppProvider';
import { CatIcon } from '@/components/Icons';
import { CATEGORIES, catName } from '@/lib/constants';
import { apiGet, apiSend } from '@/lib/api';
import { formatDA, millions } from '@/lib/format';

const PICKABLE = CATEGORIES.filter((c) => c.image); // les 7 catégories illustrées de la maquette
const STEPS = ['1. Catégorie', '2. Détails', '3. Photos', '4. Publication'];
const DEALS = { vente: 'Vente', location: 'Location', emploi: 'Offre d’emploi', service: 'Service' };

export default function PublishWizard({ wilayas }) {
  const { user, ready } = useApp();
  const router = useRouter();
  const sp = useSearchParams();
  const editId = sp.get('edit');
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ category: '', deal: 'vente', title: '', description: '', price: '', wilaya: '', city: '', phone: '' });
  const [files, setFiles] = useState([]);
  const [existing, setExisting] = useState([]);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!editId) return;
    apiGet(`/api/annonces/${editId}`, { fallback: null }).then((a) => {
      if (!a) return;
      setForm({ category: a.category, deal: a.deal, title: a.title, description: a.description, price: a.price ?? '', wilaya: a.wilaya, city: a.city, phone: a.phone || '' });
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
                  onClick={() => setForm({ ...form, category: c.slug, deal: c.slug === 'emploi' ? 'emploi' : c.slug === 'services' ? 'service' : form.deal === 'emploi' || form.deal === 'service' ? 'vente' : form.deal })}>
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
              <dt>Catégorie</dt><dd>{catName(form.category)} · {DEALS[form.deal]}</dd>
              <dt>Titre</dt><dd>{form.title}</dd>
              <dt>Prix</dt><dd>{price > 0 ? `${formatDA(price)} (${millions(price)})` : form.category === 'services' ? 'Sur devis' : 'Prix à discuter'}</dd>
              <dt>Localisation</dt><dd>{form.city ? `${form.city}, ` : ''}{form.wilaya}</dd>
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
