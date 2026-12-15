# Mettre El Medina sur Hostinger (hébergement Web Business ou Cloud)

Le projet est en **deux applications Node.js**, à créer séparément dans hPanel :

| Application | Fichier à envoyer | Adresse |
|---|---|---|
| Le site (Next.js) | `elmedina-site.zip` | `elmedina.net` |
| L'API (Express) | `elmedina-api.zip` | `api.elmedina.net` |

La base de données reste **MongoDB Atlas** (la même que sur Vercel) : annonces, comptes et photos
ne bougent pas. Aucune copie de données n'est nécessaire.

> Les deux `.zip` ne contiennent **aucun mot de passe ni clé secrète** : vous les saisissez dans hPanel (étape 2).

---

## Étape 1 — Créer le sous-domaine de l'API

hPanel › **Domaines** › **Sous-domaines** › créer `api` pour `elmedina.net` → `api.elmedina.net`.

## Étape 2 — L'API (`api.elmedina.net`) en premier

1. hPanel › **Sites web** › **Ajouter un site web** › **Application web Node.js**.
2. Choisir le domaine **`api.elmedina.net`**.
3. **Envoyer `elmedina-api.zip`** (glisser-déposer).
4. Réglages de build :
   - Framework : **Express**
   - Version de Node.js : **22.x**
   - Fichier d'entrée : **`src/index.js`**
   - Commande de démarrage (si demandée) : `npm start`
5. **Variables d'environnement** — le plus simple : bouton *Importer un fichier .env* et choisir
   `server/.env` de votre ordinateur, **puis** :
   - **supprimer la ligne `PORT`** (Hostinger choisit le port lui-même ; sinon l'API ne répond pas) ;
   - **ajouter** les variables manquantes du tableau ci-dessous.

| Variable | Valeur |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | *(déjà dans server/.env)* |
| `MONGODB_DB` | *(déjà dans server/.env)* |
| `JWT_SECRET` | *(déjà dans server/.env — 32 caractères minimum)* |
| `GOOGLE_CLIENT_ID` | *(déjà dans server/.env)* |
| `CLIENT_ORIGIN` | `https://elmedina.net,https://www.elmedina.net` |
| `DB_SYNC` | `request` |
| `TRUST_PROXY` | `2` |

   `DB_SYNC=request` est **obligatoire tant que le site Vercel fonctionne aussi** (même base de données
   pour les deux). Quand Vercel sera arrêté, vous pourrez le retirer (le site sera un peu plus rapide).

6. **Déployer.** Vérification : ouvrez `https://api.elmedina.net/api/health`
   → doit afficher `{"ok":true, …, "storage":"mongodb"}`.
   Si `storage` vaut `json`, `MONGODB_URI` est absent ou faux.

## Étape 3 — Le site (`elmedina.net`)

1. **Ajouter un site web** › **Application web Node.js** › domaine **`elmedina.net`**.
2. **Envoyer `elmedina-site.zip`**.
3. Réglages de build (détectés automatiquement) :
   - Framework : **Next.js** · Node.js **22.x**
   - Build : `npm run build` · Démarrage : `npm start`
4. **Variables d'environnement** :

| Variable | Valeur |
|---|---|
| `API_URL` | `https://api.elmedina.net` |
| `NEXT_PUBLIC_SITE_URL` | `https://elmedina.net` |
| `GOOGLE_SITE_VERIFICATION` | *(facultatif : code Google Search Console)* |

5. **Déployer**, puis ouvrir `https://elmedina.net`.

> Ces variables sont lues **pendant le build** : après une modification, il faut **redéployer**.

## Étape 4 — HTTPS et domaine

- hPanel › **Sécurité** › **SSL** : activer le certificat gratuit pour `elmedina.net`, `www.elmedina.net`
  et `api.elmedina.net`.
- Si `elmedina.net` pointe encore vers un autre hébergeur : le relier à Hostinger
  (serveurs DNS indiqués dans hPanel). **Le site actuel à cette adresse sera remplacé.**
  La propagation DNS peut prendre quelques heures.

## Étape 5 — Connexion avec Google

console.cloud.google.com › *API et services* › *Identifiants* › votre identifiant OAuth ›
**Origines JavaScript autorisées** : ajouter `https://elmedina.net` et `https://www.elmedina.net`.
Sans cela, le bouton « Continuer avec Google » refusera la connexion.

## Étape 6 — Vérifications finales

1. `https://elmedina.net` : accueil, annonces, photos, fiche d'une annonce.
2. Connexion vendeur, puis **espace admin** (`/admin/connexion`).
3. `https://elmedina.net/api/health` : la valeur `ip` doit être **votre adresse IP publique**
   (comparez avec un site comme « quelle est mon IP »).
   - Si elle affiche une adresse interne (10.x, 172.x, 127.x…) : mettre `TRUST_PROXY` à `3` sur l'API et redéployer.
   - C'est important : sinon tous les visiteurs partagent la même limite de requêtes anti-DDoS.

## Mettre à jour le site plus tard

Après des modifications, régénérer les deux `.zip` depuis le dossier du projet :

```
git archive --format=zip -o hostinger/elmedina-site.zip HEAD:client
git archive --format=zip -o hostinger/elmedina-api.zip HEAD:server
```

puis, dans hPanel, chaque application › **Redéployer** avec le nouveau `.zip`.
(Hostinger permet aussi de relier directement le dépôt GitHub : dans ce cas, dossier racine `client`
pour le site et `server` pour l'API.)
