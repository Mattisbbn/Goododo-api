# Goododo mobile

Application Expo pour Android, iOS et le web. La page d’accueil se trouve dans `src/app/index.tsx`.

## Démarrage

Dans PowerShell, depuis `apps/mobile`, copier le fichier d’exemple et adapter `EXPO_PUBLIC_API_URL` dans `.env.local`.

```powershell
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd ci
npm.cmd start
```

| Appareil | `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Navigateur sur le PC | `http://localhost:8000` |
| Émulateur Android Studio | `http://10.0.2.2:8000` |
| Téléphone sur le même Wi-Fi | `http://<IPv4-du-PC>:8000` |
| Production | `https://api.example.com` |

Démarrer l’API selon le [README racine](../../README.md), puis scanner le QR code avec Expo Go ou lancer `npm.cmd run web` pour ouvrir l’application dans le navigateur. L’accueil affiche « API connectée » après une réponse valide de `/api/health`. Après un changement d’URL, recharger complètement l’application.

Si Expo Web utilise un autre port que `8081`, ajouter son origine dans `CORS_ALLOWED_ORIGINS` dans `apps/api/.env`.

## Connexion

Ouvrir **Connexion** depuis l’accueil iOS ou Android, puis demander un code par e-mail ou choisir **Continuer avec Google**. À la première connexion, le compte est créé automatiquement. L’accueil affiche ensuite **Déconnexion**, et la session est restaurée depuis SecureStore au démarrage.

Pour tester Google, utiliser un build natif Goododo qui enregistre le lien `goododo://auth`. Sous Windows avec Android Studio et un émulateur configuré, compiler et lancer l’application depuis `apps/mobile`.

```powershell
npm.cmd ci
npx.cmd expo run:android
```

Sur macOS avec Xcode, utiliser `npx expo run:ios`. Renseigner les identifiants natifs du projet au premier build si Expo les demande. Voir la [configuration de Google et de l’e-mail](../../README.md#configuration-des-fournisseurs).

## MCP Expo

Ouvrir la racine du dépôt dans Codex, puis authentifier le serveur `expo` dans les paramètres MCP avec un compte Expo.

Pour activer les outils locaux, lancer Expo depuis `apps/mobile` avec le même compte, puis reconnecter le serveur `expo` dans Codex.

```powershell
npx.cmd expo whoami
# Si nécessaire
npx.cmd expo login
$env:EXPO_UNSTABLE_MCP_SERVER = '1'
npm.cmd start
```
