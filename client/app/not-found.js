import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container center-head" style={{ padding: '90px 24px' }}>
      <h1 style={{ fontSize: 80, color: 'var(--yellow)' }}>404</h1>
      <h2 className="h2">Page introuvable</h2>
      <p>Cette page ou cette annonce n’existe pas (ou plus).</p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 26 }}>
        <Link href="/" className="btn btn-yellow btn-lg">Retour à l’accueil</Link>
        <Link href="/annonces" className="btn btn-outline btn-lg">Voir les annonces</Link>
      </div>
    </div>
  );
}
