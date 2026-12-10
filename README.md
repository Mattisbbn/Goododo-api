# Goododo API

Le backend Laravel 13 tourne dans Docker avec PHP 8.5, Composer 2 et PostgreSQL 18. Exécuter les commandes depuis la racine du projet. En développement, démarrer Docker Desktop en mode conteneurs Linux avec le moteur WSL2. Le frontend Expo se lance séparément.

## Développement sous Windows

Dans PowerShell, préparer la configuration locale au premier démarrage.

```powershell
if (-not (Test-Path apps/api/.env)) {
    Copy-Item apps/api/.env.example apps/api/.env
}
$env:COMPOSE_ENV_FILES = 'apps/api/.env'
```

Renseigner un mot de passe local dans `DB_PASSWORD` dans `apps/api/.env` s'il est vide. Pour un ancien fichier SQLite, reprendre les champs `DB_*` de `.env.example`. Conserver cette variable `COMPOSE_ENV_FILES` dans chaque terminal utilisé pour le Compose de développement.

```powershell
docker compose run --rm --build --no-deps api composer install
# Seulement si APP_KEY est vide dans apps/api/.env
docker compose run --rm --no-deps api php artisan key:generate

docker compose up -d --wait
docker compose exec api php artisan migrate
docker compose exec api php artisan migrate:status
```

| Depuis | URL de contrôle |
| --- | --- |
| Windows | `http://localhost:8000/up` |
| Émulateur Android Studio | `http://10.0.2.2:8000/up` |
| Téléphone sur le même Wi-Fi | `http://<IPv4-Windows>:8000/up` |

Utiliser `ipconfig` pour retrouver l'IPv4 du PC. Si le téléphone ne peut pas se connecter, vérifier que le pare-feu Windows autorise le port TCP 8000 sur le réseau privé et que le Wi-Fi autorise les communications entre appareils. `/up` vérifie le démarrage de Laravel. `migrate:status` vérifie que Laravel atteint la base et retrouve les migrations appliquées.

```powershell
docker compose exec api composer install
docker compose exec api php artisan about
docker compose logs -f api
docker compose down
```

Les modifications de `apps/api` sont visibles immédiatement. Composer écrit dans `apps/api/vendor` pour que l'IDE Windows puisse indexer les dépendances. Les caches Laravel, les fichiers de travail de `storage`, le cache des téléchargements Composer et les données PostgreSQL utilisent des volumes Linux. `docker compose down` conserve ces volumes. PostgreSQL lit ses identifiants à l'initialisation du volume. Pour une base déjà créée, changer le mot de passe du rôle dans PostgreSQL avant de modifier sa valeur dans `.env`.

## API

| Route | Réponse JSON |
| --- | --- |
| `GET /api/health` | `{"status":"ok"}` |
| `GET /api/sleep-sessions` | Une session de sommeil fictive dans `data` |

Ces routes sont publiques et fonctionnent sans accès à PostgreSQL. Pour tester la connexion depuis Expo, suivre le [guide de démarrage de Goododo App](https://github.com/Mattisbbn/Goododo-app).

## Authentification Goododo

L’application reste utilisable en invité. La connexion se fait par code reçu par e-mail ou avec Google. Après validation, Sanctum émet un token envoyé dans l’en-tête `Authorization: Bearer <token>`.

| Route | Usage |
| --- | --- |
| `POST /api/auth/email/start` | Envoyer un code à `email` et renvoyer un identifiant `attempt` |
| `POST /api/auth/email/verify` | Vérifier `attempt` et `code`, puis ouvrir ou créer le compte |
| `GET /api/auth/user` | Lire le compte lié au token |
| `POST /api/auth/logout` | Révoquer le token courant |
| `POST /api/auth/social/google/start` et `/complete` | Démarrer et terminer une connexion Google |
| `POST /api/auth/social/google/link` et `/complete-link` | Associer Google au compte connecté, avec son token |

Pour une adresse déjà utilisée, se connecter par e-mail, puis choisir **Associer Google** dans **Compte**. Le retour du navigateur utilise un code à usage unique. Le code envoyé par e-mail expire après dix minutes et accepte cinq essais de validation.

Après installation des dépendances, appliquer les migrations et lancer les tests depuis la racine.

```powershell
$env:COMPOSE_ENV_FILES = 'apps/api/.env'
docker compose run --rm --build --no-deps --user root -e COMPOSER_ALLOW_SUPERUSER=1 api composer install
docker compose up -d --wait
docker compose exec api php artisan migrate
docker compose exec api php artisan test
```

Le service de production `scheduler` exécute le planificateur Laravel, qui purge toutes les heures les tentatives de connexion expirées.

### Configuration des fournisseurs

Les variables sont décrites dans [apps/api/.env.example](apps/api/.env.example). En production, renseigner ces mêmes variables dans Coolify.

- **Google** — créer un client OAuth de type **Application Web** et renseigner `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`. Pour un téléphone physique, utiliser l’URL HTTPS publique de l’API suivie de `/api/auth/google/callback` dans `GOOGLE_REDIRECT_URI` et déclarer exactement la même URL dans Google Cloud. Le navigateur commence sur l’origine de ce callback. En local, Google accepte HTTP pour une adresse de bouclage telle que `http://localhost:8000`, qui désigne le téléphone si le navigateur s’exécute dessus. [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server)
- **E-mail avec Resend** — définir `MAIL_MAILER=resend`, renseigner `RESEND_API_KEY` avec une clé autorisée à envoyer des e-mails et définir `MAIL_FROM_ADDRESS` avec une adresse d’un domaine vérifié dans Resend. `MAIL_FROM_NAME` définit le nom affiché. En local, placer ces valeurs dans `apps/api/.env`, puis exécuter `docker compose exec api php artisan config:clear` après avoir défini `COMPOSE_ENV_FILES` comme ci-dessus. Demander un code de connexion dans Goododo pour vérifier sa réception. [Laravel Mail](https://laravel.com/docs/13.x/mail#resend-driver)

## Production sur Coolify

- Créer une application **Docker Compose** depuis le dépôt, avec la racine comme répertoire de base et `compose.prod.yaml` comme fichier Compose.
- Associer le domaine HTTPS au service `web`, sur le port interne `8080`. Pour Goododo, saisir `https://api.goododo.mattisbabin.fr:8080` dans Coolify. L’URL publique est `https://api.goododo.mattisbabin.fr`. Garder le port interne derrière le proxy Coolify pour que Laravel utilise l’adresse du client transmise par le proxy pour limiter les tentatives de connexion.
- Définir les variables d'exécution `APP_URL`, `APP_KEY` et `DB_PASSWORD` dans Coolify. Générer une clé de production distincte avec `docker compose exec api php artisan key:generate --show` depuis la pile de développement et la conserver entre les déploiements. Les valeurs par défaut de `DB_DATABASE` et `DB_USERNAME` sont `laravel`.
- Pour la connexion par code e-mail, renseigner les variables Resend de la section précédente dans l’environnement d’exécution de Coolify. Pour un déploiement sans OAuth, laisser les variables `GOOGLE_*` vides. Si Google est activé plus tard, déclarer `https://api.goododo.mattisbabin.fr/api/auth/google/callback` dans le client Google de type **Application Web** et utiliser cette même valeur dans `GOOGLE_REDIRECT_URI`.
- Au démarrage, `api` attend PostgreSQL, met la configuration Laravel en cache et applique les migrations avant de lancer PHP-FPM. Vérifier `php artisan migrate:status` dans le terminal du service `api`.
- Après déploiement, ouvrir `https://api.goododo.mattisbabin.fr/api/health`. Définir `EXPO_PUBLIC_API_URL=https://api.goododo.mattisbabin.fr` dans l’environnement de build Expo.
- Pour un futur front Nuxt ou Next qui appelle l’API depuis le navigateur, renseigner `CORS_ALLOWED_ORIGINS` dans Coolify avec ses origines HTTPS exactes, séparées par des virgules. Exemple `https://app.example.com,https://preview.example.com`. Laisser la variable vide pour Expo natif seul. En local, les origines `http://localhost:8081` et `http://127.0.0.1:8081` sont autorisées.

Nginx sert `public/` et transmet les requêtes à PHP-FPM. Les deux images embarquent leurs fichiers. PostgreSQL est accessible sur le réseau Compose et stocke ses données dans un volume nommé.

Pour contrôler les images de production depuis PowerShell sans démarrer la pile, utiliser des valeurs factices dans un terminal dédié.

```powershell
$env:APP_URL = 'https://api.example.test'
$env:APP_KEY = 'validation-only'
$env:DB_PASSWORD = 'validation-only'
docker compose -f compose.prod.yaml config --quiet
docker compose -f compose.prod.yaml build
```
