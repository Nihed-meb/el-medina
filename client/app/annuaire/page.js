import { redirect } from 'next/navigation';

// L'annuaire fait maintenant partie de la page Services.
export default async function AnnuairePage({ searchParams }) {
  const sp = new URLSearchParams(Object.entries((await searchParams) || {}).filter(([, v]) => typeof v === 'string'));
  redirect(`/services${sp.size ? `?${sp}` : ''}`);
}
