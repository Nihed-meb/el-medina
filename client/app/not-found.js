import Link from 'next/link';
import { getT } from '@/lib/i18n-server';

export default async function NotFound() {
  const t = await getT();
  return (
    <div className="container center-head" style={{ padding: '90px 24px' }}>
      <h1 style={{ fontSize: 80, color: 'var(--yellow)' }}>404</h1>
      <h2 className="h2">{t('Page introuvable')}</h2>
      <p>{t('Cette page ou cette annonce n’existe pas (ou plus).')}</p>
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 26 }}>
        <Link href="/" className="btn btn-yellow btn-lg">{t('Retour à l’accueil')}</Link>
        <Link href="/annonces" className="btn btn-outline btn-lg">{t('Voir les annonces')}</Link>
      </div>
    </div>
  );
}
