// Doit rester aligné avec server/src/seed-data.js
export const CATEGORIES = [
  { slug: 'vehicules', name: 'Véhicules', icon: 'car', image: '/images/cat-vehicules.jpg' },
  { slug: 'immobilier', name: 'Immobilier', icon: 'home', image: '/images/cat-immobilier.jpg' },
  { slug: 'mode', name: 'Mode', icon: 'shirt', image: '/images/cat-mode.jpg' },
  { slug: 'electronique', name: 'Électronique', icon: 'laptop', image: '/images/cat-electronique.jpg' },
  { slug: 'emploi', name: 'Emploi', icon: 'briefcase', image: '/images/cat-emploi.jpg' },
  { slug: 'services', name: 'Services', icon: 'wrench', image: '/images/cat-services.jpg' },
  { slug: 'maison-jardin', name: 'Maison & Jardin', icon: 'cart' },
  { slug: 'animaux', name: 'Animaux', icon: 'paw', image: '/images/cat-animaux.jpg' },
  { slug: 'divers', name: 'Divers', icon: 'handshake' },
];

export const catName = (slug) => CATEGORIES.find((c) => c.slug === slug)?.name || slug;
