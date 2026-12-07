'use client';
import { useApp } from '@/components/AppProvider';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Search, Plus, Minus } from 'lucide-react';

const CATS = [['publier', 'Publier'], ['acheter', 'Acheter'], ['securite', 'Sécurité'], ['pro', 'Pro'], ['compte', 'Compte']];
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function FaqClient({ faq }) {
  const { t } = useApp();
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(faq[0]?.id);

  const list = useMemo(() => faq.filter((f) => (!cat || f.cat === cat) && (!q || norm(`${f.q} ${f.a} ${t(f.q)} ${t(f.a)}`).includes(norm(q)))), [faq, cat, q, t]);
  const label = Object.fromEntries(CATS);

  return (
    <>
      <section className="faq-hero">
        <img src="/images/location-voiture.jpg" alt="" />
        <div className="container">
          <div className="crumbs"><Link href="/">{t('Accueil')}</Link> / <span className="cur">{t('Aide')}</span></div>
          <h1>{t('Comment pouvons-nous vous aider ?')}</h1>
          <label className="search-pill">
            <Search size={20} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ex. supprimer une annonce, prix, arnaque…')} aria-label={t('Rechercher dans l’aide')} />
          </label>
        </div>
      </section>
      <div className="container faq-layout">
        <aside>
          <div className="card faq-cats">
            <button className={!cat ? 'on' : ''} onClick={() => setCat('')}>{t('Toutes les questions')} <span>{faq.length}</span></button>
            {CATS.map(([k, l]) => (
              <button key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{t(l)} <span>{faq.filter((f) => f.cat === k).length}</span></button>
            ))}
          </div>
          <div className="help-box">
            <h4>{t('Besoin d’aide personnalisée ?')}</h4>
            <p>{t('Notre équipe vous répond par e-mail ou par téléphone.')}</p>
            <Link href="/contact" className="btn btn-yellow">{t('Nous contacter')}</Link>
          </div>
        </aside>
        <div>
          {list.map((f) => {
            const isOpen = open === f.id;
            return (
              <div key={f.id} className={`faq-item ${isOpen ? 'open' : ''}`}>
                <button className="q" onClick={() => setOpen(isOpen ? null : f.id)} aria-expanded={isOpen}>
                  <span className="tag tag-soft">{t(label[f.cat])}</span>
                  {t(f.q)}
                  <span className="pm">{isOpen ? <Minus size={16} strokeWidth={3} /> : <Plus size={16} strokeWidth={3} />}</span>
                </button>
                {isOpen && <div className="a">{t(f.a)}</div>}
              </div>
            );
          })}
          {!list.length && <div className="card empty">{t('Aucune question ne correspond.')} <Link href="/contact" className="link-blue">{t('Contactez-nous')}</Link></div>}
        </div>
      </div>
    </>
  );
}
