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

## Test acoustique du sommeil

Pour compiler le dev build Android ARM64 et partager l’APK sur le Wi-Fi local, lancer ces commandes depuis `apps/mobile` dans PowerShell.

```powershell
npm.cmd run build:dev
npm.cmd run serve:apk
```

Sur le téléphone, ouvrir `http://<IPv4-du-PC>:8765/app-debug.apk`. Arrêter le serveur Python avec `Ctrl+C` après le téléchargement. L’APK de développement utilise Metro, à démarrer avec `npm.cmd start` dans un autre terminal.

Reconstruire le dev build après l’ajout du module natif, puis ouvrir **Test acoustique du sommeil** depuis l’accueil de développement. Un dev build déjà connecté à Metro peut ouvrir directement `goododo://sleep-acoustics`, y compris avant l’onboarding. Cette page fonctionne hors ligne avec le bundle chargé.

```powershell
cd C:\dev\goododo\apps\mobile
npx.cmd expo run:android
adb shell am start -a android.intent.action.VIEW -d "goododo://sleep-acoustics"
```

Sur iOS, utiliser `npx expo run:ios` depuis macOS ou reconstruire avec le profil EAS `development`. Sur Android, accepter l’autorisation des notifications pour accéder au bouton **Arrêter** de la notification persistante. L’enregistrement doit démarrer depuis la page visible.

Si Ninja remonte `Filename longer than 260 characters` sous Windows, le build vérifié utilise l’argument `-DCMAKE_OBJECT_PATH_MAX=250` dans `defaultConfig.externalNativeBuild.cmake.arguments` du module Gradle `:app`.

1. Enregistrer quelques sons, verrouiller l’appareil, attendre, puis revenir à la page et arrêter.
2. Dans **Moments sonores**, toucher une icône ou utiliser les flèches pour sélectionner un moment, puis toucher **Écouter l’extrait**. Pendant la lecture, les flèches lancent directement le moment sélectionné. Les ronflements séparés de 5 secondes ou moins partagent un extrait.
3. Exporter le JSON, puis supprimer la session pour recommencer. Le stockage temporaire représente environ 115 Mo de WAV par heure, plus l’index des mesures. Une session est limitée à 24 heures. Le système peut évincer le cache. Une interruption système clôt la capture sans la relancer automatiquement.

### Où modifier la fonctionnalité

| Besoin | Fichier à ouvrir |
| --- | --- |
| Affichage de la capture et libellés | `src/features/sleep-acoustics/acoustic-screen.tsx` et `classification.ts` |
| Timeline, navigation et regroupement des extraits | `src/features/sleep-acoustics/timeline.tsx` et `sound-moments.ts` |
| Détection des pics de bruit | `modules/sleep-acoustics/shared/signal.cpp` |
| Boutons, état de session et partage | `src/features/sleep-acoustics/use-acoustic-session.ts` |
| Contrat TypeScript du dev build | `src/features/sleep-acoustics/acoustics-native.ts` |

Le hook lit le moteur pendant la capture ou la lecture et relit son état au retour dans l’application. Au repos, il attend une action ou un retour au premier plan. Une erreur de menu de partage concerne le hook ou Expo Sharing. Une erreur de génération du fichier concerne le stockage natif. Les sessions existantes restent compatibles avec le nouveau dev build.

Le module natif conserve trois responsabilités. Kotlin sur Android et Swift sur iOS pilotent le micro, les permissions spécifiques au système et la lecture A/B bornée sur l’horloge du lecteur. Le C++ derrière `signal-api.h` stocke le PCM et les index, calcule les mesures dans `signal-analysis.cpp` et `respiration.cpp`, et exécute YAMNet avec LiteRT via `acoustic-model.cpp` et `yamnet.cpp`. JavaScript reçoit les sorties compactes nécessaires à l’écran. Le partage du JSON passe par `expo-sharing`, la même API TypeScript sur Android et iOS.

Pour régler les seuils de détection, la table `thresholds` se trouve en tête de `acoustic-model.cpp`, dans le même ordre que `names`. Un changement de cette table demande un nouveau dev build et un contrôle sur les extraits annotés. Un changement de libellé, de graphique ou de menu de partage se teste avec Metro.

### Bibliothèques évaluées pour Expo 58 et React Native 0.88

| Bibliothèque | Compatibilité et capacité vérifiées |
| --- | --- |
| Expo Sharing 58.0.24 | Version attendue par SDK 58, prise en charge documentée sur Android et iOS. Le module remplace le menu de partage, le fournisseur de fichiers Android et la présentation iOS spécifiques à Goododo. [Expo Sharing](https://docs.expo.dev/versions/v58.0.0/sdk/sharing/). |
| Expo Audio 58.0.12 | Version attendue par SDK 58, enregistrement natif en arrière-plan et sortie PCM documentés. Le PCM exposé à l’application passe par `onBuffer`. L’inférence continue et la lecture avec borne de fin native ne font pas partie du contrat documenté. [Expo Audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/). |
| `@siteed/audio-studio` 4.0.0 | Les dépendances déclarées correspondent à Expo 58, React 19.3 et RN 0.88. L’enregistrement et une partie du DSP sont natifs sur Android et iOS. L’exemple d’intégration d’un modèle appelle `onAudioStream` côté JavaScript. [Audio Studio](https://github.com/deeeed/audiolab/tree/main/packages/audio-studio). |
| `react-native-audio-api` 1.0.2 | La matrice inclut RN 0.88 avec Fabric. La capture en arrière-plan utilise un service Android ou une session audio iOS. Les worklets audio demandent un paquet supplémentaire. Le comportement combiné avec YAMNet, l’index sur disque et des captures longues reste à mesurer sur les deux plateformes. [Compatibilité](https://docs.swmansion.com/react-native-audio-api/docs/other/compatibility/), [worklets](https://docs.swmansion.com/react-native-audio-api/docs/worklets/introduction/). |
| `react-native-fast-tflite` 3.0.1 | L’intégration Expo documentée demande un dev build et Nitro Modules. L’appel au modèle peut partir d’un runtime compatible, mais la bibliothèque fournit le moteur d’inférence sans la capture, la planification continue ni le stockage. [Fast TFLite](https://github.com/margelo/react-native-fast-tflite). |

Le remplacement du chemin de capture demande une mesure de bout en bout avec React suspendu. Une tâche Expo différée a une cadence choisie par le système. Les trois bibliothèques tierces ont été évaluées à partir de leur documentation et de leurs métadonnées npm. Elles ne sont pas ajoutées au projet. [Expo Background Task](https://docs.expo.dev/versions/v58.0.0/sdk/background-task/).

### Mesures et limites

Le module Expo local écrit le WAV PCM mono 16 bits à 16 kHz. Le service microphone Android et la session audio iOS maintiennent la capture pendant la mise en arrière-plan. Le DSP natif utilise des fenêtres de 1 024 échantillons, soit 64 ms, et une FFT de Hann. La timeline reprend les événements détectés et les sons qui dépassent le niveau médian de la session d’au moins 12 dB RMS ou 15 dB en amplitude de crête, avec un seuil minimal pour chaque mesure. Le JSON v2 contient les mesures DSP, les fenêtres YAMNet et leurs scores, les mesures respiratoires, les événements, les paramètres et le résumé.

Les dBFS mesurent le niveau numérique et dépendent du microphone et de sa configuration. Le silence relatif est défini par un seuil de débogage de −55 dBFS RMS. La durée analysable écarte les fenêtres avec au moins un échantillon à pleine échelle. Les moyennes RMS sur la session incluent toutes les fenêtres capturées. La qualité respiratoire demande une méthode de mesure validée.

Le module `expo-audio` du SDK 58 propose aussi un flux PCM et une écriture native. Le module local garde le traitement par fenêtres sur les deux plateformes et évite de transmettre le PCM à JavaScript. Le WAV et les mesures restent dans le cache privé de l’application. [Documentation Expo Audio SDK 58](https://docs.expo.dev/versions/v58.0.0/sdk/audio/).

### YAMNet et estimation respiratoire

Le dev build embarque le fichier officiel YAMNet float32 v1. Le moteur LiteRT CPU exécute les inférences sur un fil distinct de la capture. Il reçoit des fenêtres PCM de 975 ms espacées de 480 ms. Une file de six fenêtres borne la mémoire. En cas de retard, la plus ancienne fenêtre en attente est écartée et le résumé comptabilise la perte. Un nouveau dev build est nécessaire pour embarquer le moteur et le modèle. [Fichier du modèle](https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite), [architecture YAMNet](https://github.com/tensorflow/models/tree/master/research/audioset/yamnet).

SHA-256 du modèle `4d8b4a53282dc83ef04e3e7dbc4fbc98082e34e44ed798e16c3a0cdd4c584faf`. Le mappage utilise les indices AudioSet 36 pour la respiration, 38 pour le ronflement, 42 pour la toux, 0/1/2/3/12 pour la parole et 273–419 pour des sons naturels, véhicules et sources domestiques. Les seuils de départ sont de 0,25 pour la respiration, 0,30 pour le ronflement et 0,35 pour les trois autres groupes. Une détection se prolonge sur les pas consécutifs qui atteignent 75 % du seuil. La toux et la parole peuvent occuper un seul pas et les autres événements en exigent deux. Le score affiché est le maximum brut sur l’intervalle. Les bornes décrivent les pas centraux de 480 ms et leur précision dépend du signal et du modèle. Plusieurs catégories peuvent se chevaucher. [Classes AudioSet](https://github.com/tensorflow/models/blob/master/research/audioset/yamnet/yamnet_class_map.csv).

L’estimation respiratoire utilise des blocs contigus de 30,72 s. Le calcul filtre le PCM entre 150 et 1 800 Hz et mesure l’énergie tous les 120 ms. Il écarte les fenêtres saturées ou dominées par les classes concurrentes. Le rapport signal/bruit dans cette bande compare le 75ᵉ percentile de l’énergie des passages candidats respiration ou ronflement au 20ᵉ percentile des passages de fond. Il est calculé par `10 log10((P75_candidat − P20_fond) / P20_fond)`. Il faut au moins quatre fenêtres de chaque type et trois quarts du bloc exploitables. Le fond et le signal sont estimés à partir du même micro.

La fréquence et la régularité utilisent l’autocorrélation normalisée de l’enveloppe logarithmique après retrait de la tendance linéaire. Elles sont renseignées lorsque le rapport estimé atteint 3 dB et qu’un pic suffisamment marqué apparaît dans la plage visée d’environ 6 à 35 cycles/min. Le résultat peut suivre un harmonique ou un bruit périodique. Les seuils et mesures sont expérimentaux. La prise de son nocturne sur téléphone et l’estimation veille-sommeil demandent une validation distincte. L’estimation veille-sommeil reste non implémentée.

Le résumé distingue l’analyse absente, l’erreur d’inférence, une capture inexploitable et une capture analysée sans événement détecté. Une mesure respiratoire manquante est exportée avec la valeur `null`.

### Contrôles sur audio de référence

Le programme natif `modules/sleep-acoustics/tests/analyze-pcm.cpp` lit un fichier PCM signé 16 bits mono à 16 kHz à la cadence de capture. Il utilise le même modèle, la même file et les mêmes algorithmes que l’application. Les fichiers d’essai sont téléchargés pour le test et restent hors du build.

- Les extraits ESC-50 `1-19111-A-24.wav` (toux), `1-20545-A-28.wav` (ronflement), `1-18631-A-23.wav` (respiration) et `1-17367-A-10.wav` (pluie) ont déclenché leurs catégories cibles. [ESC-50](https://github.com/karolpiczak/ESC-50).
- La parole a été détectée sur `speech_whistling2.wav` et sur le mot « yes » du corpus Mini Speech Commands. Pour ce mot, la règle initiale de deux pas rejetait le candidat. La version finale conserve les événements de parole d’un seul pas. [Exemple YAMNet](https://www.tensorflow.org/hub/tutorials/yamnet), [Mini Speech Commands](https://www.tensorflow.org/tutorials/audio/simple_audio).
- Sur les 45 premières secondes de l’enregistrement respiratoire n° 1 PTIT, le premier bloc mesuré donne 23,38 cycles/min, contre 23,04 selon l’espacement moyen des débuts de cycles annotés dans ce bloc. Le rapport estimé est de 11,16 dB. Le jeu ne donne pas de rapport signal/bruit de référence. YAMNet a aussi signalé un passage de parole dans cet extrait. [Corpus respiratoire PTIT](https://github.com/PTITLab/Multitask-Breath-Sound).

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
