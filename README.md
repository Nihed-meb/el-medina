# El Medina — refonte (Next.js + Node.js)

Refonte du site [elmedina.net](https://elmedina.net/) d'après la maquette `El-Medina-refonte-design.pdf`.

- **Frontend** : React 19 + Next.js 15 (App Router), dossier `client/`
- **Backend** : Node.js + Express (API REST, JWT, upload de photos), dossier `server/`
- **Données** : fichier JSON `server/data/db.json`, créé automatiquement au premier lancement avec les annonces de démonstration

## Lancer le projet

```powershell
npm run install:all
npm run dev
```

- Site : http://localhost:3000
- API : http://localhost:4000/api/health

Comptes de démonstration :
- Utilisateur : `demo` / `demo1234` (les comptes `vendeur` et `pro` ont le même mot de passe)
- **Administrateur : `admin` / `admin1234`** → http://localhost:3000/admin/connexion (changez ce mot de passe dans Paramètres)

Réinitialiser les données : `npm run seed --prefix server`.

## Pages (une par écran de la maquette)

| URL | Page |
| --- | --- |
| `/` | Accueil : recherche, catégories, annonces récentes, agences |
| `/annonces` | Toutes les annonces : filtres catégorie / ville / prix, tri, grille ou liste, pagination, alertes |
| `/annonces/[id]` | Détail : galerie, prix en DA et en millions, numéro, message au vendeur, favoris, annonces similaires |
| `/services` | Services : filtres par type, « Proposer un service » |
| `/publier` | Déposer une annonce en 4 étapes (aussi utilisé pour modifier : `/publier?edit=ID`) |
| `/connexion` | Connexion / inscription |
| `/mon-compte` | Mes annonces, favoris, messages reçus, paramètres |
| `/a-propos`, `/contact`, `/aide`, `/confidentialite` | Pages d'information, formulaire de contact, FAQ |
| `/agences`, `/agences/[id]` | Agences partenaires et leur vitrine |
| `/admin` | **Espace admin** (comptes administrateurs uniquement) |

## Espace admin

- **Tableau de bord** : chiffres clés, annonces par catégorie, dernières annonces
- **Annonces** : recherche et filtres, valider / refuser, mise en avant (À la une, Urgent…), suppression
- **Services** : valider / refuser / supprimer
- **Utilisateurs** : suspendre / réactiver, donner ou retirer les droits admin, type Particulier / Pro, suppression, export CSV
- **Agences** : créer, modifier (avec image), badge « Pro vérifié », supprimer
- **Messages de contact** : lus / non lus, répondre par e-mail, supprimer
- **Newsletter & alertes** : listes des inscrits, export CSV
- **FAQ** : ajouter, modifier, supprimer les questions de la page Aide
- **Paramètres** : modération (validation des annonces avant publication, activée par défaut), changement du mot de passe admin

### Connexion et authentification admin

- Page de connexion dédiée : `/admin/connexion` (séparée de la connexion du site ; seuls les comptes `role: admin` sont acceptés).
- Session dans un cookie `em_admin` **httpOnly** (illisible en JavaScript), `SameSite=Strict`, `Secure` en production, signé (JWT) et valable **8 heures**.
- `client/middleware.js` redirige toute page `/admin` vers la connexion sans cookie ; l'API revérifie la signature, l'expiration, le rôle et la suspension du compte à **chaque** requête `/api/admin/*`.
- **Verrouillage** : 5 essais incorrects → 15 minutes de blocage (par adresse IP et identifiant).
- Session expirée ou cookie falsifié → retour automatique à la page de connexion. Bouton **Déconnexion** dans la barre du haut.

Avec la modération activée, une annonce publiée par un utilisateur reste « en attente » (invisible sur le site) jusqu'à sa validation. Un compte suspendu ne peut plus se connecter.

## Base de données (MongoDB Atlas)

L'API lit sa configuration dans `server/.env` (non versionné ; modèle : `server/.env.example`).

- `MONGODB_URI` défini → stockage **MongoDB** (base `MONGODB_DB`, par défaut `elmedina`). Une collection par type (users, annonces, services, agences, faq, messages, contacts, newsletter, alerts) + `settings`.
- `MONGODB_URI` vide → stockage JSON local `server/data/db.json`.
- À la première connexion sur une base vide, le contenu de `data/db.json` (ou les données de démo) est importé automatiquement.
- `npm run seed --prefix server` réinitialise la base active (⚠️ efface MongoDB si elle est configurée).
- Le démarrage affiche le mode : `API El Medina → http://localhost:4000 (stockage : mongodb)`.
- Les images envoyées sont stockées **dans MongoDB (GridFS, bucket `uploads`)** et servies par `GET /uploads/<nom>` ; les anciennes images du disque y sont copiées au démarrage. Les images orphelines de plus de 24 h sont supprimées chaque jour.

### Sécurité de l'API

- En-têtes HTTP de protection (helmet : CSP, HSTS, anti-iframe, nosniff), `x-powered-by` masqué.
- CORS limité à `CLIENT_ORIGIN` (le site passe par le proxy Next, même origine).
- Limitation de débit : connexion 20 essais / 15 min, inscription 10 / h, formulaires 15 / 10 min, images 30 / 10 min, global 300 / min par IP ; verrouillage admin après 5 échecs.
- Entrées filtrées : clés `$…`, `__proto__` supprimées, textes typés et bornés, corps JSON ≤ 100 ko.
- Mots de passe : bcrypt (coût 12), 8 caractères minimum ; JWT signés HS256 uniquement ; en production l'API refuse de démarrer sans `JWT_SECRET` d'au moins 32 caractères.
- Images : JPG / PNG / WebP vérifiés par leur signature binaire, 5 Mo max., noms aléatoires.
- Erreurs internes masquées au client en production (`NODE_ENV=production`).

## API (Express)

`GET /api/annonces` (q, category, wilaya, min, max, withPrice, sort, page) · `GET/PUT/DELETE /api/annonces/:id` · `POST /api/annonces` (multipart, champ `images`) · `GET /api/annonces/:id/phone` ·
`GET /api/services` · `POST /api/services` · `GET /api/agences[/:id]` · `GET /api/faq` · `GET /api/categories` · `GET /api/wilayas` (58) ·
`POST /api/auth/register|login` · `GET/PUT /api/auth/me` · `GET /api/me/dashboard` · `POST /api/me/favorites/:id` ·
`POST /api/messages` · `POST /api/contact` · `POST /api/newsletter` · `POST /api/alerts`

Admin : `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/me`, puis (session admin requise) `/api/admin/stats`, `/api/admin/annonces`, `/api/admin/users`, `/api/admin/agences`, `/api/admin/services`, `/api/admin/contacts`, `/api/admin/newsletter`, `/api/admin/alerts`, `/api/admin/faq`, `/api/admin/settings`, `/api/admin/password` — voir `server/src/admin.js`.

## À compléter avant la mise en ligne

- Remplacer les textes entre crochets de la maquette : `[VOTRE TÉLÉPHONE]`, `[VOTRE E-MAIL]`, `[HORAIRES]` (dans `client/lib/format.js`), l'histoire du site (`/a-propos`) et la politique de confidentialité (à faire valider par un juriste).
- Liens réseaux sociaux : `client/lib/format.js`.
- Définir `JWT_SECRET` (variable d'environnement) côté serveur et changer le mot de passe du compte `admin`.
- Pour la production, remplacer le fichier JSON par une vraie base (MongoDB ou PostgreSQL) : seules `server/src/db.js` et les routes sont concernées.
- Les photos de démonstration sont découpées dans la maquette ; les vraies annonces utilisent les photos envoyées (`server/uploads/`).
- Connexion Google / Facebook et « mot de passe oublié » : boutons présents, à brancher (OAuth, envoi d'e-mail).
- Bouton العربية : passe l'interface en arabe (de droite à gauche) pour le menu et le pied de page ; le contenu des pages reste à traduire (`client/lib/i18n.js`).
"# el-medina" 

## Connexion Google

1. https://console.cloud.google.com → créer (ou choisir) un projet.
2. **API et services › Écran de consentement OAuth** : type « Externe », nom « El Medina », e-mail d'assistance, puis enregistrer.
3. **API et services › Identifiants › Créer des identifiants › ID client OAuth** :
   - Type : **Application Web**
   - Origines JavaScript autorisées : `http://localhost:3000` (et `https://votre-domaine` en production)
4. Copier l'**ID client** (`xxxx.apps.googleusercontent.com`) dans `server/.env` :
   `GOOGLE_CLIENT_ID=xxxx.apps.googleusercontent.com`
5. Redémarrer l'API. Le bouton « Continuer avec Google » fonctionne alors sur `/connexion`.

Fonctionnement : le navigateur ouvre la fenêtre Google ; l'API vérifie auprès de Google que le jeton a été émis
pour cet ID client et que l'e-mail est vérifié, puis connecte le compte (même e-mail = compte lié automatiquement)
ou en crée un. Un compte créé avec Google peut définir un mot de passe dans « Mon espace › Sécurité ».
Aucun secret client n'est nécessaire (seul l'ID client, public, est utilisé).

## Déploiement (Vercel + Render)

Le site Next.js va sur **Vercel** ; l'API Express va sur **Render** (serveur permanent : l'API garde un cache
mémoire synchronisé avec MongoDB, ce qui n'est pas fiable sur des fonctions serverless).

### 1. API sur Render
1. https://render.com → se connecter avec GitHub → **New › Blueprint** → dépôt `el-medina` (lit `render.yaml`).
2. Renseigner les variables demandées :
   - `MONGODB_URI` : la même chaîne que dans `server/.env`
   - `CLIENT_ORIGIN` : l'adresse Vercel du site, ex. `https://el-medina.vercel.app`
   - `GOOGLE_CLIENT_ID` : l'ID client Google
3. MongoDB Atlas › **Network Access** : autoriser `0.0.0.0/0` (les IP de Render changent).
4. Noter l'adresse de l'API, ex. `https://el-medina-api.onrender.com` (test : `/api/health` → `{"ok":true}`).

### 2. Site sur Vercel
1. https://vercel.com → **Add New › Project** → dépôt `el-medina`.
2. **Root Directory : `client`** (framework Next.js détecté automatiquement).
3. Variable d'environnement : `API_URL` = l'adresse Render (sans `/` final).
4. Deploy.

### 3. Après le premier déploiement
- Render : mettre l'adresse Vercel définitive dans `CLIENT_ORIGIN`.
- Google Cloud › Identifiants › ID client : ajouter l'adresse Vercel dans **Origines JavaScript autorisées**.
- Offre gratuite Render : l'API se met en veille après 15 min sans visite (premier chargement ~30-50 s).

### Variante : API aussi sur Vercel
L'API fonctionne aussi en mode serverless (détecté via la variable `VERCEL`) : à chaque requête elle recharge
les données depuis MongoDB et termine ses écritures avant de répondre.
1. Vercel › Add New › Project › dépôt `el-medina` › **Root Directory : `server`** (Express détecté).
2. Variables : `MONGODB_URI`, `JWT_SECRET` (32 caractères min.), `MONGODB_DB=elmedina`, `GOOGLE_CLIENT_ID`,
   `CLIENT_ORIGIN=https://el-medina.vercel.app`, `TRUST_PROXY=true`.
3. Projet du site : `API_URL` = adresse du projet API, puis redéployer.
Limites : envoi d'images ≤ 4,5 Mo par requête ; MongoDB Atlas doit autoriser `0.0.0.0/0`.
