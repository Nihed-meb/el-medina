import './globals.css';
import { AppProvider } from '@/components/AppProvider';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata = {
  title: { default: 'El Medina — Petites annonces gratuites en Algérie', template: '%s · El Medina' },
  description: 'La meilleure plateforme de petites annonces en Algérie. Achetez, vendez, trouvez : véhicules, immobilier, emploi, mode, services… partout dans les 58 wilayas.',
  icons: { icon: '/images/logo-icon.png' },
};

export default function RootLayout({ children }) {
  return (
    // suppressHydrationWarning : certaines extensions de navigateur (ex. bbai-tooltip-injected)
    // ajoutent des attributs sur <html>/<body> avant React. Ne concerne que les attributs de ces deux balises.
    <html lang="fr" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body suppressHydrationWarning>
        <AppProvider>
          <Header />
          <main id="contenu" tabIndex={-1}>{children}</main>
          <Footer />
        </AppProvider>
      </body>
    </html>
  );
}
