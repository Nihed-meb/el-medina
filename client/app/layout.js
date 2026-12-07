import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { getLang } from '@/lib/i18n-server';
import { makeT } from '@/lib/i18n';

export async function generateMetadata() {
  const t = makeT(await getLang());
  return {
    title: { default: t('El Medina — Petites annonces gratuites en Algérie'), template: '%s · El Medina' },
    description: t('La meilleure plateforme de petites annonces en Algérie. Achetez, vendez, trouvez : véhicules, immobilier, emploi, mode, services… partout dans les 58 wilayas.'),
    icons: { icon: '/images/logo-icon.png' },
  };
}

export default async function RootLayout({ children }) {
  const lang = await getLang();
  return (
    // suppressHydrationWarning : certaines extensions de navigateur (ex. bbai-tooltip-injected)
    // ajoutent des attributs sur <html>/<body> avant React. Ne concerne que les attributs de ces deux balises.
    <html lang={lang} dir={lang === 'ar' ? 'rtl' : 'ltr'} suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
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
