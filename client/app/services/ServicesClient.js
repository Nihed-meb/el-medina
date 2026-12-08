'use client';

import Link from 'next/link';
import WilayaSelect from '@/components/WilayaSelect';
import { useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Search, MapPin, ChevronDown, Plus, Eye, LayoutGrid, ShieldCheck, Mail, Video, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import Confirm from '@/components/ConfirmDialog';
import { CatIcon } from '@/components/Icons';
import ContactModal from '@/components/ContactModal';
import Slider from '@/components/Slider';
import { useApp } from '@/components/AppProvider';
import { apiGet, apiSend } from '@/lib/api';

export default function ServicesClient({ wilayas, types }) {
  const router = useRouter();
  const { t, user } = useApp();
  const [del, setDel] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const [delErr, setDelErr] = useState('');
  const pathname = usePathname();
  const sp = useSearchParams();
  const [items, setItems] = useState(null);
  const [q, setQ] = useState(sp.get('q') || '');
  const [wilaya, setWilaya] = useState(sp.get('wilaya') || '');
  const [proposeOpen, setProposeOpen] = useState(false);
  const [contact, setContact] = useState(null);
  const type = sp.get('type') || '';
  useEffect(() => { if (sp.get('proposer') === '1') setProposeOpen(true); }, [sp]);

  const update = (patch) => {
    const p = new URLSearchParams(sp.toString());
    Object.entries(patch).forEach(([k, v]) => (v ? p.set(k, v) : p.delete(k)));
    router.push(`${pathname}?${p}`, { scroll: false });
  };

  const reload = () => apiGet(`/api/services?${sp}`, { fallback: [] }).then(setItems);
  useEffect(() => { setItems(null); reload(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [sp]);

  return (
    <>
      <section id="annuaire" className="container sv-dir-head sv-dir-head--page">
        <form className="search-bar modern" onSubmit={(e) => { e.preventDefault(); update({ q, wilaya }); }} role="search" aria-label={t('Rechercher un professionnel')}>
          <label className="field grow">
            <Search size={18} aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Quel service recherchez-vous ?')} aria-label={t('Service recherché')} />
          </label>
          <WilayaSelect wilayas={wilayas} value={wilaya} onChange={setWilaya} variant="bar" label="Wilaya" />
          <button className="btn btn-yellow" type="submit"><Search size={20} strokeWidth={2.6} /> {t('Rechercher')}</button>
        </form>
      </section>

      <div className="container" style={{ paddingTop: 24 }}>
        <div className="chips chips-scroll">
          <button className={`chip ${!type ? 'on' : ''}`} onClick={() => update({ type: '' })}><span className="ic"><LayoutGrid size={16} /></span> {t('Tous')}</button>
          {types.map((ty) => (
            <button key={ty.slug} className={`chip ${type === ty.slug ? 'on' : ''}`} onClick={() => update({ type: ty.slug })}>
              <span className="ic"><CatIcon name={ty.icon} size={16} /></span> {t(ty.name)}
            </button>
          ))}
        </div>

        <section className="section">
          <div className="section-head">
            <h2 className="section-title">{t('Professionnels')} <span className="count">({items?.length ?? '…'})</span></h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="muted">{t('Trier par')}</span>
              <select className="select" style={{ width: 'auto', fontWeight: 600 }} value={sp.get('sort') || 'recent'} onChange={(e) => update({ sort: e.target.value })}>
                <option value="recent">{t('Plus récents')}</option>
                <option value="popular">{t('Plus consultés')}</option>
              </select>
            </div>
          </div>

          <Slider className="grid-4" label="Professionnels">
            {(items || []).map((s) => (
              <div key={s.id} className="ad-card svc-card">
                {s.image ? (
                  <div className="media"><img src={s.image} alt={s.title} /><span className="tag tag-yellow">{t(s.typeName)}</span></div>
                ) : (
                  <div className="media empty"><span className="tag tag-yellow">{t(s.typeName)}</span><div><Video size={40} fill="currentColor" />{t('Photo à ajouter')}</div></div>
                )}
                <div className="body">
                  <span className="title" style={{ fontSize: 17 }}>{s.title}</span>
                  <span className="price">{t(s.priceLabel)}</span>
                  <div className="row"><span className="loc"><MapPin size={14} /> {t(s.city)}</span><span className="loc"><Eye size={14} /> {t('{n} vues', { n: s.views })}</span></div>
                  {user && user.id === s.ownerId ? (
                    <div className="svc-owner">
                      <span>{t('Votre service')}</span>
                      <Link href="/mon-compte?tab=services" className="icon-act" title={t('Modifier')} aria-label={`${t('Modifier')} ${s.title}`}><Pencil size={16} /></Link>
                      <button type="button" className="icon-act danger" title={t('Supprimer')} aria-label={`${t('Supprimer')} ${s.title}`} onClick={() => { setDelErr(''); setDel(s); }}><Trash2 size={16} /></button>
                    </div>
                  ) : (
                    <button className="btn btn-outline btn-block btn-sm" style={{ marginTop: 10 }} onClick={() => setContact(s)}><MessageSquare size={16} /> {t('Demander un devis')}</button>
                  )}
                </div>
              </div>
            ))}
            <div className="cta-card">
              <span className="plus"><Plus size={30} /></span>
              <h3>{t('Vous êtes prestataire ?')}</h3>
              <p>{t('Publiez votre service gratuitement et recevez des demandes de toute l’Algérie.')}</p>
              <button className="btn btn-yellow" onClick={() => setProposeOpen(true)}>{t('Proposer un service')}</button>
            </div>
          </Slider>
          {items && items.length === 0 && <p className="empty">{t('Aucun service ne correspond à votre recherche.')}</p>}

          <div className="card trust">
            <div><span className="ic"><ShieldCheck size={24} /></span><div><b>{t('Prestataires identifiés')}</b><span>{t('Signalez tout abus en un clic')}</span></div></div>
            <div><span className="ic"><Mail size={24} /></span><div><b>{t('Devis gratuit')}</b><span>{t('Échangez avec le prestataire dans votre messagerie')}</span></div></div>
            <div><span className="ic"><MapPin size={24} /></span><div><b>{t('Partout en Algérie')}</b><span>{t('Des pros près de chez vous')}</span></div></div>
          </div>
        </section>
      </div>

      {del && (
        <Confirm title={t('Supprimer le service « {title} » ?', { title: del.title })} text={t('Le service disparaîtra de l’annuaire. Cette action est irréversible.')} busy={delBusy}
          onClose={() => setDel(null)}
          onOk={async () => {
            setDelBusy(true); setDelErr('');
            try { await apiSend(`/api/services/${del.id}`, { method: 'DELETE' }); setDel(null); reload(); }
            catch (e) { setDelErr(e.message); } finally { setDelBusy(false); }
          }}>
          {delErr && <div className="msg err" role="alert">{delErr}</div>}
        </Confirm>
      )}
      {proposeOpen && <ProposeModal types={types} wilayas={wilayas} onClose={() => setProposeOpen(false)} onDone={reload} />}
      {contact && <ContactModal target={{ serviceId: contact.id }} title={contact.title} heading={t('Demander un devis')} defaultText={t('Bonjour, je souhaite un devis pour « {title} ».', { title: contact.title })} onClose={() => setContact(null)} />}
    </>
  );
}

function ProposeModal({ types, wilayas, onClose, onDone }) {
  const { user, t } = useApp();
  const [state, setState] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    try {
      await apiSend('/api/services', { body: new FormData(e.currentTarget) });
      setState({ ok: true, text: t('Service publié !') });
      onDone();
    } catch (err) {
      setState({ ok: false, text: err.message });
    }
  };
  return (
    <div className="modal-back" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h3>{t('Proposer un service')}</h3>
        {!user ? (
          <>
            <p className="muted">{t('Connectez-vous pour publier votre service gratuitement.')}</p>
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>{t('Fermer')}</button>
              <Link className="btn btn-yellow" href="/connexion">{t('Se connecter')}</Link>
            </div>
          </>
        ) : (
          <>
            <label className="label">{t('Intitulé du service')}</label>
            <input className="input" name="title" required />
            <label className="label">{t('Type')}</label>
            <select className="select" name="type" required>{types.map((ty) => <option key={ty.slug} value={ty.slug}>{t(ty.name)}</option>)}</select>
            <label className="label">{t('Wilaya')}</label>
            <WilayaSelect wilayas={wilayas} name="wilaya" required allLabel={null} placeholder="Choisir une wilaya…" />
            <label className="label">{t('Ville / commune')}</label>
            <input className="input" name="city" />
            <label className="label">{t('Photo (optionnel)')}</label>
            <input type="file" name="image" accept="image/jpeg,image/png,image/webp" />
            {state && <div className={`msg ${state.ok ? 'ok' : 'err'}`}>{state.text}</div>}
            <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
              <button type="button" className="btn btn-outline" onClick={onClose}>{t('Fermer')}</button>
              {!state?.ok && <button className="btn btn-yellow" type="submit">{t('Publier')}</button>}
            </div>
          </>
        )}
      </form>
    </div>
  );
}
