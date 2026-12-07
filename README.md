# Sleep App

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

## Production sur Coolify

- Créer une application **Docker Compose** depuis le dépôt, avec la racine comme répertoire de base et `compose.prod.yaml` comme fichier Compose.
- Associer le domaine HTTPS au service `web`, sur le port interne `8080`. Par exemple, dans Coolify, saisir `https://api.example.com:8080`. L'URL utilisée par Laravel et les clients est `https://api.example.com`.
- Définir les variables d'exécution `APP_URL`, `APP_KEY` et `DB_PASSWORD` dans Coolify. Générer une clé de production distincte avec `docker compose exec api php artisan key:generate --show` depuis la pile de développement et la conserver entre les déploiements. Les valeurs par défaut de `DB_DATABASE` et `DB_USERNAME` sont `laravel`.
- Après le démarrage de la pile, exécuter `php artisan migrate --force` dans le terminal Coolify du service `api`, puis contrôler `php artisan migrate:status`. Relancer la migration lors des versions qui changent le schéma.

Nginx sert `public/` et transmet les requêtes à PHP-FPM. Les deux images embarquent leurs fichiers. PostgreSQL est accessible sur le réseau Compose et stocke ses données dans un volume nommé.

Pour contrôler les images de production depuis PowerShell sans démarrer la pile, utiliser des valeurs factices dans un terminal dédié.

```powershell
$env:APP_URL = 'https://api.example.test'
$env:APP_KEY = 'validation-only'
$env:DB_PASSWORD = 'validation-only'
docker compose -f compose.prod.yaml config --quiet
docker compose -f compose.prod.yaml build
```
