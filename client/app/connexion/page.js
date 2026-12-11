import { PRIVATE } from '@/lib/seo';
import { getT } from '@/lib/i18n-server';
import { Suspense } from 'react';
import { ShieldCheck, Users, Star } from 'lucide-react';
import AuthForms from './AuthForms';

export async function generateMetadata() {
  const t = await getT();
  return { title: t('Connexion / Inscription'), ...PRIVATE };
}

export default async function ConnexionPage() {
  const t = await getT();
  return (
    <div className="au-page">
      <div className="container au-container">
        <Suspense><AuthForms /></Suspense>
        <div className="au-trust">
          <div><span><ShieldCheck size={20} /></span> {t('Transactions sécurisées')}</div>
          <div><span><Users size={20} /></span> {t('Plus de 10 000 utilisateurs')}</div>
          <div><span><Star size={20} /></span> {t('Une expérience de confiance')}</div>
        </div>
      </div>
    </div>
  );
}
