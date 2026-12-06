import { Suspense } from 'react';
import AdminLogin from './AdminLogin';

export const metadata = { title: 'Connexion administrateur', robots: { index: false, follow: false } };

export default function AdminLoginPage() {
  return <Suspense><AdminLogin /></Suspense>;
}
