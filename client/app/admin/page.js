import { Suspense } from 'react';
import AdminClient from './AdminClient';

export const metadata = { title: 'Espace admin', robots: { index: false, follow: false } };

export default function AdminPage() {
  return <Suspense><AdminClient /></Suspense>;
}
