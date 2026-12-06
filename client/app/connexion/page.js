import { Suspense } from 'react';
import { ShieldCheck, Users, Star } from 'lucide-react';
import AuthForms from './AuthForms';

export const metadata = { title: 'Connexion / Inscription' };

export default function ConnexionPage() {
  return (
    <div className="au-page">
      <div className="container au-container">
        <Suspense><AuthForms /></Suspense>
        <div className="au-trust">
          <div><span><ShieldCheck size={20} /></span> Transactions sécurisées</div>
          <div><span><Users size={20} /></span> Plus de 10 000 utilisateurs</div>
          <div><span><Star size={20} /></span> Une expérience de confiance</div>
        </div>
      </div>
    </div>
  );
}
