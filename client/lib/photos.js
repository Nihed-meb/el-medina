// Photos réelles (Unsplash, licence libre : usage commercial autorisé, sans attribution obligatoire).
// https://unsplash.com/license — pour utiliser vos propres photos, remplacez simplement l'URL.
const u = (id, w = 1600) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

export const PHOTOS = {
  alger: u('1652614706616-a49396a2ee29'),          // vue d'Alger et de la baie
  algerSunset: u('1642215104060-86e252b2cb69'),    // Alger au coucher du soleil
  villaNight: u('1748063578185-3d68121b11ff'),     // maison moderne éclairée
  houseNight: u('1631739645757-b4208e024dad', 1400), // maison éclairée la nuit
  villaPool: u('1613977257365-aaae5a9817ff', 1200), // villa avec piscine
  building: u('1545324418-cc1a3fa10c00', 1200),     // immeuble d'habitation
  buildingBalcony: u('1760235674447-fe0cc115b697', 1200),
  team: u('1522071820081-009f0129c71c', 1200),      // équipe au travail
  meeting: u('1542744173-8e7e53415bb0', 1200),      // réunion
  alertCard: u('1642215104060-86e252b2cb69', 700),  // Alger au coucher du soleil (encart « Créer une alerte »)
};
