import { headers } from 'next/headers';
import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { getLang } from '@/lib/i18n-server';
import { makeT } from '@/lib/i18n';
import { SITE_URL, SITE_NAME, OG_IMAGE, OG_LOCALE, JsonLd, abs } from '@/lib/seo';

export const viewport = { themeColor: '#0b1f4d', width: 'device-width', initialScale: 1 };

export async function generateMetadata() {
  const lang = await getLang();
  const t = makeT(lang);
  const title = t('El Medina — Petites annonces gratuites en Algérie');
  const description = t('La meilleure plateforme de petites annonces en Algérie. Achetez, vendez, trouvez : véhicules, immobilier, emploi, mode, services… partout dans les 58 wilayas.');
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: title, template: '%s · El Medina' },
    description,
    applicationName: SITE_NAME,
    keywords: ['petites annonces Algérie', 'annonces gratuites', 'voiture occasion Algérie', 'immobilier Algérie', 'appartement à vendre Alger', 'location Algérie', 'emploi Algérie', 'services Algérie', 'El Medina', 'إعلانات مبوبة الجزائر', 'بيع وشراء الجزائر'],
    openGraph: { type: 'website', siteName: SITE_NAME, title, description, url: SITE_URL, locale: OG_LOCALE[lang] || 'fr_DZ', images: [{ url: OG_IMAGE, alt: SITE_NAME }] },
    twitter: { card: 'summary_large_image', title, description, images: [OG_IMAGE] },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
    icons: { icon: '/images/logo-icon.png', apple: '/images/logo-icon.png' },
    formatDetection: { telephone: false },
    ...(process.env.GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION } } : {}),
  };
}

// Données structurées communes : l'organisation et le moteur de recherche interne (boîte de recherche Google).
const SITE_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: SITE_NAME, url: SITE_URL, logo: abs('/images/logo-full.png'), areaServed: { '@type': 'Country', name: 'Algérie' } },
    {
      '@type': 'WebSite', '@id': `${SITE_URL}/#site`, name: SITE_NAME, url: SITE_URL, inLanguage: ['fr', 'ar', 'en'], publisher: { '@id': `${SITE_URL}/#org` },
      potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/annonces?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
    },
  ],
};

export default async function RootLayout({ children }) {
  // Espace admin : uniquement en français, de gauche à droite (la langue choisie sur le site ne s'y applique pas).
  const admin = (await headers()).get('x-admin') === '1';
  const lang = admin ? 'fr' : await getLang();
  return (
    // suppressHydrationWarning : certaines extensions de navigateur (ex. bbai-tooltip-injected)
    // ajoutent des attributs sur <html>/<body> avant React. Ne concerne que les attributs de ces deux balises.
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        <JsonLd data={SITE_LD} />
      </head>
      <body suppressHydrationWarning>
        <AppProvider initialLang={lang}>
          <Header />
          <main id="contenu" tabIndex={-1}>{children}</main>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
