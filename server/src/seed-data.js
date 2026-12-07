import bcrypt from 'bcryptjs';
import { guessSub, numAttr } from './taxonomy.js';

export const WILAYAS = [
  'Adrar', 'Chlef', 'Laghouat', 'Oum El Bouaghi', 'Batna', 'Béjaïa', 'Biskra', 'Béchar', 'Blida', 'Bouira',
  'Tamanrasset', 'Tébessa', 'Tlemcen', 'Tiaret', 'Tizi Ouzou', 'Alger', 'Djelfa', 'Jijel', 'Sétif', 'Saïda',
  'Skikda', 'Sidi Bel Abbès', 'Annaba', 'Guelma', 'Constantine', 'Médéa', 'Mostaganem', "M'Sila", 'Mascara', 'Ouargla',
  'Oran', 'El Bayadh', 'Illizi', 'Bordj Bou Arréridj', 'Boumerdès', 'El Tarf', 'Tindouf', 'Tissemsilt', 'El Oued', 'Khenchela',
  'Souk Ahras', 'Tipaza', 'Mila', 'Aïn Defla', 'Naâma', 'Aïn Témouchent', 'Ghardaïa', 'Relizane', 'Timimoun', 'Bordj Badji Mokhtar',
  'Ouled Djellal', 'Béni Abbès', 'In Salah', 'In Guezzam', 'Touggourt', 'Djanet', "El M'Ghair", 'El Meniaa',
];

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

export const SERVICE_TYPES = [
  { slug: 'nettoyage', name: 'Nettoyage', icon: 'brush' },
  { slug: 'securite', name: 'Sécurité & caméras', icon: 'video' },
  { slug: 'artisans', name: 'Artisans & réparations', icon: 'wrench' },
  { slug: 'transport', name: 'Transport & déménagement', icon: 'truck' },
  { slug: 'cours', name: 'Cours & formation', icon: 'book' },
  { slug: 'evenements', name: 'Événements', icon: 'party' },
];

// Compte administrateur de démonstration (changez le mot de passe dans l'espace admin).
const ADMIN = (id = 4) => ({
  id, username: 'admin', name: 'Administrateur', email: 'admin@elmedina.test', phone: '', city: 'Alger', type: 'Professionnel',
  role: 'admin', passwordHash: bcrypt.hashSync('admin1234', 10), favorites: [], createdAt: new Date().toISOString(),
});

// Complète une base créée avant l'ajout de l'espace admin.
/** Ancienne table « messages » (formulaire de contact) → conversations. */
function migrateMessages(data) {
  if (!data.messages?.length) return false;
  data.conversations ||= [];
  let id = data.conversations.reduce((m, c) => Math.max(m, c.id), 0);
  for (const m of data.messages) {
    const a = data.annonces.find((x) => x.id === m.annonceId);
    const from = data.users.find((u) => u.email === m.fromEmail);
    data.conversations.push({
      id: ++id, kind: 'annonce', refId: m.annonceId, subject: a?.title || 'Annonce supprimée',
      userIds: [m.toUserId, from && from.id !== m.toUserId ? from.id : null],
      guest: from ? null : { name: m.fromName, email: m.fromEmail },
      items: [{ id: 1, from: from?.id || 0, body: m.body, at: m.createdAt }],
      readAt: m.read ? { [m.toUserId]: m.createdAt } : {}, hiddenFor: [], createdAt: m.createdAt, lastAt: m.createdAt,
    });
  }
  data.messages = [];
  return true;
}

/** Sous-catégories et attributs numériques pour les annonces créées avant leur ajout. */
function migrateAnnonces(data) {
  let changed = false;
  for (const a of data.annonces || []) {
    if (a.sub === undefined) { a.sub = guessSub(a); changed = true; }
    const at = a.attrs || (a.attrs = {});
    for (const k of ['annee', 'km', 'surface']) {
      if (typeof at[k] === 'string') { const n = numAttr(at[k]); if (n != null) at[k] = n; else delete at[k]; changed = true; }
    }
    if (typeof at.pieces === 'string') { // « F3 » = 2 chambres
      const n = Number((at.pieces.match(/\d+/) || [])[0]);
      if (n && at.chambres == null) at.chambres = Math.max(n - 1, 1);
      delete at.pieces; changed = true;
    }
  }
  return changed;
}

export function migrate(data) {
  let changed = false;
  for (const k of ['conversations', 'notifications', 'reviews']) if (!Array.isArray(data[k])) { data[k] = []; changed = true; }
  if (migrateAnnonces(data)) changed = true;
  if (migrateMessages(data)) changed = true;
  if (!data.settings) { data.settings = { moderation: true }; changed = true; }
  if (!data.users.some((u) => u.role === 'admin')) {
    data.users.push(ADMIN(data.users.reduce((m, u) => Math.max(m, u.id), 0) + 1));
    changed = true;
  }
  return changed;
}

const day = (n) => new Date(Date.now() - n * 86400000).toISOString();

export function buildSeed() {
  const demo = {
    id: 1,
    username: 'demo',
    name: 'Compte Démo',
    email: 'demo@elmedina.test',
    phone: '+213 5 00 00 00 00',
    city: 'Alger Centre',
    type: 'Particulier',
    passwordHash: bcrypt.hashSync('demo1234', 10),
    favorites: [1, 4, 8],
    createdAt: day(400),
  };

  const annonces = [
    { id: 1, title: 'SEAT Arona', category: 'vehicules', deal: 'vente', badge: 'une', price: 5550000, city: 'Hussein Dey', wilaya: 'Alger', images: ['/images/seat-arona.jpg'], attrs: { annee: '2021', km: '45 000', carburant: 'Essence' }, ownerId: 2, status: 'online', createdAt: day(1) },
    { id: 2, title: 'Seat Leon FR', category: 'vehicules', deal: 'vente', badge: 'nouveau', price: 3450000, city: 'Sétif', wilaya: 'Sétif', images: ['/images/seat-leon.jpg'], attrs: { annee: '2019', km: '98 000', carburant: 'Diesel' }, ownerId: 1, status: 'online', createdAt: day(2) },
    { id: 3, title: 'Appartement à Alger', category: 'immobilier', deal: 'location', badge: 'nouveau', price: null, priceLabel: 'Prix à discuter', city: 'Bordj El Kiffan', wilaya: 'Alger', images: ['/images/appartement.jpg'], attrs: { surface: '95 m²', pieces: 'F3' }, ownerId: 1, status: 'online', createdAt: day(3) },
    { id: 4, title: 'GAM Assurances — Recrutement', category: 'emploi', deal: 'emploi', badge: 'urgent', price: 45000, pricePeriod: 'par mois', city: 'Alger Centre', wilaya: 'Alger', images: ['/images/gam.jpg'], attrs: { contrat: 'CDI' }, ownerId: 3, agenceId: 1, status: 'online', createdAt: day(4) },
    { id: 5, title: 'Location de voiture', category: 'vehicules', deal: 'location', badge: 'pro', price: null, priceLabel: 'Prix à discuter', city: 'Akbou', wilaya: 'Béjaïa', images: ['/images/location-voiture.jpg'], attrs: {}, ownerId: 3, agenceId: 3, status: 'online', createdAt: day(5) },
    { id: 6, title: 'Collection grande taille femme', category: 'mode', deal: 'vente', badge: 'nouveau', price: null, priceLabel: 'Prix à discuter', city: 'Chéraga', wilaya: 'Alger', images: ['/images/femme.jpg'], attrs: {}, ownerId: 2, status: 'online', createdAt: day(6) },
    { id: 7, title: 'Mode homme — Diagonale', category: 'mode', deal: 'vente', badge: 'pro', price: null, priceLabel: 'Prix à discuter', city: 'Kouba', wilaya: 'Alger', images: ['/images/diagonale.jpg'], attrs: {}, ownerId: 1, agenceId: 2, status: 'online', createdAt: day(7) },
    { id: 9, title: 'iPhone 13 Pro 256 Go', category: 'electronique', deal: 'vente', badge: 'nouveau', price: 145000, city: 'Bab Ezzouar', wilaya: 'Alger', images: [], attrs: {}, ownerId: 1, status: 'pending', createdAt: day(0) },
    { id: 8, title: 'Services de nettoyage d’excellence', category: 'services', deal: 'service', badge: 'pro', price: null, priceLabel: 'Sur devis', city: 'Alger Centre', wilaya: 'Alger', images: ['/images/nettoyage.jpg'], attrs: {}, ownerId: 3, agenceId: 4, status: 'online', createdAt: day(8) },
  ].map((a) => ({ description: '', views: Math.floor(50 + Math.random() * 500), ...a }));

  annonces.forEach((a) => {
    if (!a.description) a.description = `${a.title} — annonce publiée sur El Medina à ${a.city}. Contactez le vendeur pour plus d’informations.`;
  });

  return {
    users: [
      demo,
      { id: 2, username: 'vendeur', name: 'Vendeur Particulier', email: 'vendeur@elmedina.test', phone: '', city: 'Alger', type: 'Particulier', passwordHash: bcrypt.hashSync('demo1234', 10), favorites: [], createdAt: day(900) },
      ADMIN(),
      { id: 3, username: 'pro', name: 'Compte Pro', email: 'pro@elmedina.test', phone: '', city: 'Alger', type: 'Professionnel', passwordHash: bcrypt.hashSync('demo1234', 10), favorites: [], createdAt: day(1200) },
    ],
    annonces,
    services: [
      { id: 1, title: 'Services de nettoyage d’excellence', type: 'nettoyage', priceLabel: 'Sur devis', city: 'Alger Centre', wilaya: 'Alger', image: '/images/nettoyage.jpg', views: 477, ownerId: 3, createdAt: day(2) },
      { id: 2, title: 'Installation de caméras de surveillance', type: 'securite', priceLabel: 'Sur devis', city: 'Oran', wilaya: 'Oran', image: null, views: 285, ownerId: 3, createdAt: day(5) },
    ],
    agences: [
      { id: 1, name: 'GAM Assurances', sector: 'Assurances', city: 'Alger Centre', image: '/images/gam.jpg', verified: true },
      { id: 2, name: 'Diagonale', sector: 'Mode homme', city: 'Kouba', image: '/images/diagonale.jpg', verified: true },
      { id: 3, name: 'Location de voiture Akbou', sector: 'Véhicules', city: 'Akbou', image: '/images/location-voiture.jpg', verified: true },
      { id: 4, name: 'Nettoyage d’excellence', sector: 'Services', city: 'Alger Centre', image: '/images/nettoyage.jpg', verified: true },
    ],
    faq: [
      { id: 1, cat: 'publier', q: 'Publier une annonce est-il vraiment gratuit ?', a: 'Oui. La publication, la recherche et la messagerie sont entièrement gratuites sur El Medina.' },
      { id: 2, cat: 'publier', q: 'Comment modifier ou supprimer mon annonce ?', a: 'Connectez-vous, ouvrez « Mon compte » puis « Mes annonces » : chaque annonce a un bouton Modifier et Supprimer.' },
      { id: 3, cat: 'publier', q: 'Faut-il indiquer le prix en DA ou en millions ?', a: 'Saisissez le prix en dinars (DA). El Medina affiche automatiquement l’équivalent en millions (1 million = 10 000 DA).' },
      { id: 4, cat: 'acheter', q: 'Comment contacter un vendeur ?', a: 'Sur la page de l’annonce, cliquez sur « Afficher le numéro » ou « Envoyer un message ».' },
      { id: 5, cat: 'acheter', q: 'Comment être prévenu des nouvelles annonces ?', a: 'Depuis la page des annonces, cliquez sur « Créer une alerte » ou inscrivez votre e-mail en bas de page.' },
      { id: 6, cat: 'securite', q: 'Comment éviter les arnaques ?', a: 'Ne versez jamais d’acompte avant d’avoir vu le bien, rencontrez le vendeur dans un lieu public et vérifiez les documents.' },
      { id: 7, cat: 'securite', q: 'Comment signaler une annonce suspecte ?', a: 'Utilisez le formulaire de contact avec le sujet « Signaler un abus » en précisant le lien de l’annonce.' },
      { id: 8, cat: 'pro', q: 'Je suis une agence : comment créer mon espace pro ?', a: 'Contactez-nous avec le sujet « Partenariat pro » : nous créons votre vitrine à votre nom.' },
      { id: 9, cat: 'compte', q: 'J’ai oublié mon mot de passe, que faire ?', a: 'Cliquez sur « Mot de passe oublié ? » sur la page de connexion et suivez les instructions reçues par e-mail.' },
    ],
    messages: [
      { id: 1, annonceId: 2, fromName: 'Karim', fromEmail: 'karim@example.test', toUserId: 1, body: 'Bonjour, la Leon est-elle toujours disponible ?', createdAt: day(1) },
      { id: 2, annonceId: 7, fromName: 'Sofiane', fromEmail: 'sofiane@example.test', toUserId: 1, body: 'Avez-vous la taille L ?', createdAt: day(2) },
    ],
    contacts: [
      { id: 1, name: 'Amine', email: 'amine@example.test', subject: 'Signaler un abus', message: 'L’annonce « Location de voiture » demande un acompte par téléphone avant visite.', read: false, createdAt: day(1) },
      { id: 2, name: 'Agence Immo Sahel', email: 'contact@sahel.test', subject: 'Partenariat pro', message: 'Nous souhaitons ouvrir une vitrine pour nos 40 biens à Alger.', read: false, createdAt: day(2) },
    ],
    settings: { moderation: true },
    newsletter: [],
    alerts: [],
  };
}
