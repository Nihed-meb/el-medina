import { Suspense } from 'react';
import Dashboard from './Dashboard';

export const metadata = { title: 'Mon compte' };

export default function MonComptePage() {
  return <Suspense><Dashboard /></Suspense>;
}
