export default function manifest() {
  return {
    name: 'El Medina — Petites annonces en Algérie',
    short_name: 'El Medina',
    description: 'Achetez, vendez, trouvez partout en Algérie : véhicules, immobilier, emploi, services…',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0b1f4d',
    lang: 'fr',
    icons: [{ src: '/images/logo-icon.png', sizes: 'any', type: 'image/png' }],
  };
}
