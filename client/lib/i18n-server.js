// Langue côté serveur (Server Components) : cookie « em_lang » posé par le sélecteur de langue.
import { cookies } from 'next/headers';
import { isLang, makeT } from './i18n';

export async function getLang() {
  const v = (await cookies()).get('em_lang')?.value;
  return isLang(v) ? v : 'fr';
}
export async function getT() {
  return makeT(await getLang());
}
