import Link from 'next/link';

export default function Logo({ tagline = 'Achetez · Vendez · Trouvez', light = false }) {
  return (
    <Link href="/" className={`logo ${light ? 'logo-light' : ''}`} aria-label="El Medina — accueil">
      <img src={light ? '/images/logo-icon-white.png' : '/images/logo-icon.png'} alt="" width={102} height={50} />
      <span>
        <span className="name">El Medina</span>
        <span className="tagline">{tagline}</span>
      </span>
    </Link>
  );
}
