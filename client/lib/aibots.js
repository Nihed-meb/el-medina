// Robots d'IA qui aspirent les sites pour entraîner des modèles ou en copier le contenu.
// Refusés dans robots.txt ET bloqués par le middleware (pour ceux qui ignorent robots.txt).
// Les moteurs de recherche (Google, Bing…) et les assistants qui citent le site avec un lien
// (recherche ChatGPT, Perplexity, Claude quand un utilisateur pose une question) restent autorisés.
export const AI_TRAINERS = [
  'GPTBot', 'ClaudeBot', 'anthropic-ai', 'Claude-Web', 'CCBot', 'Google-Extended', 'GoogleOther', 'Applebot-Extended',
  'Bytespider', 'meta-externalagent', 'Meta-ExternalFetcher', 'FacebookBot', 'cohere-ai', 'cohere-training-data-crawler',
  'Diffbot', 'omgili', 'omgilibot', 'ImagesiftBot', 'Timpibot', 'PanguBot', 'Kangaroo Bot', 'Scrapy', 'img2dataset',
  'AI2Bot', 'Ai2Bot-Dolma', 'YouBot', 'DuckAssistBot', 'iaskspider', 'ICC-Crawler', 'Webzio-Extended', 'VelenPublicWebCrawler',
  'Sidetrade indexer bot', 'FriendlyCrawler', 'Amazonbot', 'NovaAct', 'Brightbot', 'SemrushBot-OCOB', 'Crawlspace', 'QualifiedBot',
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const AI_TRAINERS_RE = new RegExp(AI_TRAINERS.map(esc).join('|'), 'i');

/** Fausse piste : adresse cachée dans chaque page, interdite dans robots.txt. Seul un robot qui
 *  ignore les règles la visite ; il est alors banni et reçoit de fausses données. */
export const TRAP_PATH = '/api/v1/export';
