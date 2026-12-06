import Link from 'next/link';
import { PHOTOS } from '@/lib/photos';

/**
 * Bandeau d'en-tête commun à toutes les pages intérieures.
 * crumbs : [{ href?, label }] (« Accueil » est ajouté automatiquement)
 */
export default function PageHero({ kicker, title, lead, image = PHOTOS.alger, crumbs = [], children, size = 'md' }) {
  return (
    <section className={`phero phero-${size}`}>
      {image && <div className="phero-photo" aria-hidden="true"><img src={image} alt="" /></div>}
      <div className="container phero-in">
        <nav className="phero-crumbs" aria-label="Fil d’Ariane">
          <ol>
            <li><Link href="/">Accueil</Link></li>
            {crumbs.map((c, i) => (
              <li key={i}>{c.href ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}</li>
            ))}
          </ol>
        </nav>
        {kicker && <span className="phero-kicker">{kicker}</span>}
        <h1>{title}</h1>
        {lead && <p className="phero-lead">{lead}</p>}
        {children && <div className="phero-actions">{children}</div>}
      </div>
    </section>
  );
}
