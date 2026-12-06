'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Search, Plus, Minus } from 'lucide-react';

const CATS = [['publier', 'Publier'], ['acheter', 'Acheter'], ['securite', 'Sécurité'], ['pro', 'Pro'], ['compte', 'Compte']];
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function FaqClient({ faq }) {
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(faq[0]?.id);

  const list = useMemo(() => faq.filter((f) => (!cat || f.cat === cat) && (!q || norm(f.q + ' ' + f.a).includes(norm(q)))), [faq, cat, q]);
  const label = Object.fromEntries(CATS);

  return (
    <>
      <section className="faq-hero">
        <img src="/images/location-voiture.jpg" alt="" />
        <div className="container">
          <div className="crumbs"><Link href="/">Accueil</Link> / <span className="cur">Aide</span></div>
          <h1>Comment pouvons-nous vous aider ?</h1>
          <label className="search-pill">
            <Search size={20} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ex. supprimer une annonce, prix, arnaque…" aria-label="Rechercher dans l’aide" />
          </label>
        </div>
      </section>
      <div className="container faq-layout">
        <aside>
          <div className="card faq-cats">
            <button className={!cat ? 'on' : ''} onClick={() => setCat('')}>Toutes les questions <span>{faq.length}</span></button>
            {CATS.map(([k, l]) => (
              <button key={k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{l} <span>{faq.filter((f) => f.cat === k).length}</span></button>
            ))}
          </div>
          <div className="help-box">
            <h4>Besoin d’aide personnalisée ?</h4>
            <p>Notre équipe vous répond par e-mail ou par téléphone.</p>
            <Link href="/contact" className="btn btn-yellow">Nous contacter</Link>
          </div>
        </aside>
        <div>
          {list.map((f) => {
            const isOpen = open === f.id;
            return (
              <div key={f.id} className={`faq-item ${isOpen ? 'open' : ''}`}>
                <button className="q" onClick={() => setOpen(isOpen ? null : f.id)} aria-expanded={isOpen}>
                  <span className="tag tag-soft">{label[f.cat]}</span>
                  {f.q}
                  <span className="pm">{isOpen ? <Minus size={16} strokeWidth={3} /> : <Plus size={16} strokeWidth={3} />}</span>
                </button>
                {isOpen && <div className="a">{f.a}</div>}
              </div>
            );
          })}
          {!list.length && <div className="card empty">Aucune question ne correspond. <Link href="/contact" className="link-blue">Contactez-nous</Link></div>}
        </div>
      </div>
    </>
  );
}
