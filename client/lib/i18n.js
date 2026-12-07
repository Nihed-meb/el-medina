// Traductions du site : français (langue source), arabe et anglais.
// Les textes sont repérés par leur version française : t('Annonces récentes') → « أحدث الإعلانات » / « Latest listings ».
// Un texte absent du dictionnaire reste en français (jamais de clé brute à l'écran).
import { D } from './i18n-dict';

export const LANGS = [
  { code: 'fr', short: 'FR', name: 'Français', locale: 'fr-FR' },
  { code: 'en', short: 'EN', name: 'English', locale: 'en-GB' },
  { code: 'ar', short: 'ع', name: 'العربية', locale: 'ar-DZ' },
];
export const isLang = (l) => l === 'fr' || l === 'ar' || l === 'en';
export const localeOf = (lang) => LANGS.find((l) => l.code === lang)?.locale || 'fr-FR';
export const numLocale = (lang) => (lang === 'en' ? 'en-US' : 'fr-FR');
const COL = { ar: 0, en: 1 };

const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m)) : s);

export function translate(lang, fr, vars) {
  if (typeof fr !== 'string') return fr;
  const row = lang !== 'fr' ? D[fr] : null;
  return fill((row && row[COL[lang]]) || fr, vars);
}

// Messages dynamiques venant de l'API (« « Golf 7 » est en ligne. ») : modèles du dictionnaire avec {variables}.
let patterns = null;
const SPECIAL = new Set('.*+?^${}()|[]\\/'.split(''));
const esc = (s) => [...s].map((c) => (SPECIAL.has(c) ? `\\${c}` : c)).join('');
function compile() {
  patterns = Object.keys(D).filter((k) => /\{\w+\}/.test(k)).map((k) => {
    const names = [];
    // « {a} et {b} » → littéraux échappés + groupes de capture.
    const parts = k.split(/\{(\w+)\}/);
    const src = parts.map((p, i) => (i % 2 ? (names.push(p), '(.+?)') : esc(p))).join('');
    return { k, re: new RegExp(`^${src}$`), names };
  });
}
/** Traduit un texte exact ou un message construit à partir d'un modèle du dictionnaire. */
export function translateMsg(lang, text) {
  if (lang === 'fr' || typeof text !== 'string' || !text) return text;
  if (D[text]) return translate(lang, text);
  if (!patterns) compile();
  for (const p of patterns) {
    const m = text.match(p.re);
    if (m) return translate(lang, p.k, Object.fromEntries(p.names.map((n, i) => [n, translate(lang, m[i + 1])])));
  }
  return text;
}

export const makeT = (lang) => {
  const t = (fr, vars) => translate(lang, fr, vars);
  t.msg = (text) => translateMsg(lang, text);
  t.lang = lang;
  return t;
};
