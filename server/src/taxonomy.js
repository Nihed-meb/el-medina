// Sous-catégories, champs propres à chaque catégorie et coordonnées des wilayas (carte).
// Reprend la structure du site d'origine elmedina.net (filtres « Plus de filtres »).

const s = (slug, name) => ({ slug, name });

export const SUBCATEGORIES = {
  vehicules: [
    s('voitures', 'Voitures'), s('voitures-a-louer', 'Voitures à louer'), s('motos', 'Motos'), s('camions', 'Camions'),
    s('fourgonnettes', 'Fourgonnettes'), s('construction', 'Engins de construction'), s('bateaux', 'Bateaux'), s('avions', 'Avions'),
    s('pieces-auto', 'Pièces automobiles'), s('pieces-moto', 'Pièces moto'),
  ],
  immobilier: [
    s('maisons', 'Maisons'), s('appartements', 'Appartements'), s('commerciale', 'Locaux commerciaux'), s('terrains', 'Terrains'),
    s('bureaux', 'Bureaux'), s('locations', 'Propriétés à louer'),
  ],
  mode: [s('vetements-femmes', 'Vêtements pour femmes'), s('vetements-hommes', 'Vêtements pour hommes'), s('sacs-femmes', 'Sacs pour femmes'), s('bijoux', 'Bijoux')],
  electronique: [s('telephones', 'Téléphones'), s('ordinateurs', 'Ordinateurs'), s('jeux-consoles', 'Jeux et consoles'), s('logiciels', 'Logiciels')],
  emploi: [
    s('informatique', 'Emplois en informatique'), s('comptabilite', 'Comptabilité'), s('marketing', 'Emplois en marketing'), s('stages', 'Stages'),
    s('construction', 'Travaux de construction'), s('nettoyage', 'Travaux de nettoyage'),
  ],
  services: [
    s('domicile', 'Services à domicile'), s('nettoyage', 'Services de nettoyage'), s('beaute', 'Beauté'), s('decoration', 'Décoration et aménagement'),
    s('industrie', 'Industrie et fabrication'), s('jardinage', 'Jardinage'), s('location-vehicule', 'Location de véhicule'),
    s('informatique', 'Maintenance informatique'), s('mariages', 'Mariages'), s('sante', 'Médecine et santé'), s('automobile', 'Services automobiles'),
    s('construction', 'Services de construction'), s('finance', 'Services financiers'), s('transport', 'Transport et déménagement'),
  ],
  animaux: [s('chiens', 'Chiens'), s('chats', 'Chats'), s('oiseaux', 'Oiseaux'), s('petits', 'Petits animaux'), s('poissons', 'Poissons')],
};

const BRANDS = ['Audi', 'BMW', 'Chery', 'Chevrolet', 'Citroën', 'Dacia', 'Fiat', 'Ford', 'Geely', 'Hyundai', 'Kia', 'Mercedes-Benz', 'Nissan', 'Peugeot', 'Renault', 'Seat', 'Skoda', 'Suzuki', 'Toyota', 'Volkswagen', 'Autre'];

/**
 * Champs par catégorie. type : select (une valeur), number (filtre min / max), multi (cases à cocher).
 * filter : 'in' (liste de valeurs), 'range' (min / max), 'min' (au moins), 'all' (toutes les cases cochées).
 */
export const FIELDS = {
  vehicules: [
    { key: 'marque', label: 'Marque', type: 'select', options: BRANDS, filter: 'in' },
    { key: 'annee', label: 'Année', type: 'number', min: 1950, max: new Date().getFullYear() + 1, filter: 'range' },
    { key: 'km', label: 'Kilométrage', type: 'number', unit: 'km', min: 0, filter: 'range' },
    { key: 'carburant', label: 'Carburant', type: 'select', options: ['Essence', 'Diesel', 'GPL', 'Hybride', 'Électrique'], filter: 'in' },
    { key: 'boite', label: 'Boîte de vitesses', type: 'select', options: ['Manuelle', 'Automatique'], filter: 'in' },
    { key: 'features', label: 'Caractéristiques du véhicule', type: 'multi', filter: 'all', options: ['ABS', 'Alerte d’angle mort', 'Caméra à 360 degrés', 'Contrôle de traction', 'Démarrage sans clé', 'Kit d’outils complet', 'Siège à mémoire', 'Sièges chauffants', 'Sièges refroidissants', 'Système de navigation', 'Système de sonorisation'] },
  ],
  immobilier: [
    { key: 'chambres', label: 'Chambres', type: 'number', min: 0, max: 30, filter: 'min' },
    { key: 'sdb', label: 'Salles de bains', type: 'number', min: 0, max: 20, filter: 'min' },
    { key: 'surface', label: 'Superficie', type: 'number', unit: 'm²', min: 0, filter: 'range' },
    { key: 'anneeConstruction', label: 'Année de construction', type: 'number', min: 1850, max: new Date().getFullYear() + 3, filter: 'range' },
    { key: 'features', label: 'Caractéristiques de la propriété', type: 'multi', filter: 'all', options: ['Ascenseur', 'Balcon', 'Chauffage central', 'Climatisation', 'Cuisine équipée', 'Garage', 'Internet haut débit', 'Jardin'] },
  ],
  mode: [
    { key: 'etat', label: 'État', type: 'select', options: ['Neuf', 'Comme neuf', 'Bon état', 'Usagé'], filter: 'in' },
    { key: 'features', label: 'Caractéristiques', type: 'multi', filter: 'all', options: ['Commande sécurisée', 'Livraison gratuite', 'Paiement sécurisé'] },
  ],
  electronique: [
    { key: 'etat', label: 'État', type: 'select', options: ['Neuf', 'Comme neuf', 'Bon état', 'Usagé'], filter: 'in' },
    { key: 'features', label: 'Caractéristiques', type: 'multi', filter: 'all', options: ['Commande sécurisée', 'Garantie 1 an', 'Livraison gratuite', 'Paiement sécurisé', 'Retours faciles'] },
  ],
  emploi: [
    { key: 'contrat', label: 'Type de contrat', type: 'select', options: ['CDI', 'CDD', 'Indépendant'], filter: 'in' },
    { key: 'recruteur', label: 'Type de recruteur', type: 'select', options: ['Employeur direct', 'Cabinet de recrutement'], filter: 'in' },
    { key: 'niveau', label: 'Niveau d’emploi', type: 'select', options: ['Apprentissage', 'Débutant / diplômé', 'Expérimenté', 'Encadrement', 'Stage'], filter: 'in' },
    { key: 'heures', label: 'Horaires', type: 'select', options: ['Temps plein', 'Temps partiel', 'Week-ends'], filter: 'in' },
  ],
  services: [],
  animaux: [
    { key: 'age', label: 'Âge', type: 'select', options: ['Moins de 6 mois', '6 à 12 mois', '1 à 3 ans', 'Plus de 3 ans'], filter: 'in' },
    { key: 'features', label: 'Caractéristiques de l’animal', type: 'multi', filter: 'all', options: ['Vacciné', 'Identifié (puce)', 'Stérilisé', 'Avec pedigree', 'Vermifugé'] },
  ],
};

/** Coordonnées approximatives des chefs-lieux (carte OpenStreetMap de la fiche annonce). */
export const WILAYA_COORDS = {
  Adrar: [27.874, -0.294], Chlef: [36.165, 1.334], Laghouat: [33.8, 2.865], 'Oum El Bouaghi': [35.877, 7.113], Batna: [35.556, 6.174],
  'Béjaïa': [36.751, 5.056], Biskra: [34.85, 5.728], 'Béchar': [31.617, -2.217], Blida: [36.47, 2.828], Bouira: [36.375, 3.902],
  Tamanrasset: [22.785, 5.523], 'Tébessa': [35.404, 8.124], Tlemcen: [34.878, -1.315], Tiaret: [35.371, 1.317], 'Tizi Ouzou': [36.712, 4.046],
  Alger: [36.754, 3.059], Djelfa: [34.673, 3.263], Jijel: [36.82, 5.766], 'Sétif': [36.19, 5.414], 'Saïda': [34.83, 0.152],
  Skikda: [36.876, 6.909], 'Sidi Bel Abbès': [35.19, -0.631], Annaba: [36.9, 7.767], Guelma: [36.462, 7.426], Constantine: [36.365, 6.615],
  'Médéa': [36.264, 2.754], Mostaganem: [35.931, 0.089], "M'Sila": [35.706, 4.542], Mascara: [35.396, 0.14], Ouargla: [31.949, 5.325],
  Oran: [35.697, -0.633], 'El Bayadh': [33.683, 1.02], Illizi: [26.483, 8.467], 'Bordj Bou Arréridj': [36.073, 4.761], 'Boumerdès': [36.766, 3.477],
  'El Tarf': [36.767, 8.314], Tindouf: [27.674, -8.147], Tissemsilt: [35.607, 1.811], 'El Oued': [33.368, 6.867], Khenchela: [35.436, 7.143],
  'Souk Ahras': [36.286, 7.951], Tipaza: [36.589, 2.448], Mila: [36.45, 6.264], 'Aïn Defla': [36.264, 1.968], 'Naâma': [33.267, -0.317],
  'Aïn Témouchent': [35.297, -1.14], 'Ghardaïa': [32.49, 3.674], Relizane: [35.737, 0.556], Timimoun: [29.263, 0.241], 'Bordj Badji Mokhtar': [21.328, 0.955],
  'Ouled Djellal': [34.42, 5.07], 'Béni Abbès': [30.13, -2.17], 'In Salah': [27.197, 2.484], 'In Guezzam': [19.567, 5.767], Touggourt: [33.1, 6.067],
  Djanet: [24.555, 9.485], "El M'Ghair": [33.95, 5.917], 'El Meniaa': [30.583, 2.883],
};

export const fieldsOf = (category) => FIELDS[category] || [];
export const subName = (category, sub) => SUBCATEGORIES[category]?.find((x) => x.slug === sub)?.name || '';

/** Nettoie les attributs envoyés par le formulaire selon le schéma de la catégorie. */
export function readAttrs(category, raw) {
  let input = raw;
  if (typeof raw === 'string') { try { input = JSON.parse(raw); } catch { input = {}; } }
  if (!input || typeof input !== 'object' || Array.isArray(input)) input = {};
  const out = {};
  for (const f of fieldsOf(category)) {
    const v = input[f.key];
    if (f.type === 'multi') {
      const list = (Array.isArray(v) ? v : []).filter((x) => f.options.includes(x));
      if (list.length) out[f.key] = [...new Set(list)];
    } else if (f.type === 'select') {
      if (f.options.includes(v)) out[f.key] = v;
    } else if (f.type === 'number') {
      const n = Number(String(v ?? '').replace(/[\s ]/g, ''));
      if (v !== '' && v != null && Number.isFinite(n) && n >= (f.min ?? -Infinity) && n <= (f.max ?? Infinity)) out[f.key] = Math.round(n);
    }
  }
  return out;
}

/** Valeur numérique d'un attribut, y compris les anciennes valeurs texte (« 45 000 », « 95 m² »). */
export const numAttr = (v) => (typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d]/g, '')) || null);

/** Sous-catégorie déduite pour les annonces créées avant leur ajout. */
export function guessSub(a) {
  const t = (a.title || '').toLowerCase();
  switch (a.category) {
    case 'vehicules': return a.deal === 'location' ? 'voitures-a-louer' : /moto/.test(t) ? 'motos' : 'voitures';
    case 'immobilier': return /appart|f\d/.test(t) ? 'appartements' : /terrain/.test(t) ? 'terrains' : /villa|maison/.test(t) ? 'maisons' : /bureau/.test(t) ? 'bureaux' : /local|commerc/.test(t) ? 'commerciale' : a.deal === 'location' ? 'locations' : 'maisons';
    case 'mode': return /homme/.test(t) ? 'vetements-hommes' : /sac/.test(t) ? 'sacs-femmes' : /bijou/.test(t) ? 'bijoux' : 'vetements-femmes';
    case 'electronique': return /phone|téléphone|samsung|xiaomi/.test(t) ? 'telephones' : /pc|ordinateur|laptop|macbook/.test(t) ? 'ordinateurs' : /ps\d|xbox|console|jeu/.test(t) ? 'jeux-consoles' : '';
    case 'services': return /nettoyage/.test(t) ? 'nettoyage' : '';
    case 'emploi': return /informatique|développeur|dev/.test(t) ? 'informatique' : /compta/.test(t) ? 'comptabilite' : '';
    default: return '';
  }
}
