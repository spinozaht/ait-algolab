# AIT AlgoLab

**Apprendre, comprendre et programmer.** Simulateur d’algorithmique en pseudo-code français, par Azonips Institute of Technology.
Conçu par Ingénieur Louis M. Georges Spinoza Silé.

- Site et téléchargement de l’APK : https://spinozaht.github.io/ait-algolab/
- Version web (installable, hors ligne) : https://spinozaht.github.io/ait-algolab/app/

## Ce que contient l’application

- **Simulateur** : éditeur avec coloration, barre de raccourcis (bouton **←** mis en avant, Alt+A au clavier, `<-` converti automatiquement), exécution normale ou **pas à pas** avec explications en français, **mémoire dynamique** (valeur, ancienne valeur, type, initialisation), console interactive pour `Lire`.
- **Moteur** maison (`src/engine`) : lexer, parser avec reprise sur erreur, vérificateur de types, interpréteur à générateur (pas d’`eval`), limite d’instructions configurable contre les boucles infinies, messages d’erreur pédagogiques avec suggestions.
- **Apprentissage** : 23 modules sur 3 niveaux, avec quiz qui débloquent la suite.
- **Exercices** : 65 exercices (dont 40 élémentaires) et 8 projets pratiques, corrigés automatiquement sur plusieurs jeux de données (plusieurs solutions acceptées), indices progressifs, solution après 3 tentatives.
- **Variable Quest** : 7 mini-jeux, XP, niveaux et badges qui récompensent la compréhension, pas la vitesse.
- **Mes programmes** (IndexedDB), import/export `.algo`, **Ma progression**, **Documentation** avec bouton « Tester dans le simulateur ».
- **Assistant** à règles locales, extensible vers un service distant via `VITE_ASSISTANT_ENDPOINT` (aucune clé d’API dans l’application).

## Développement

```bash
npm install
npm run dev        # http://localhost:5173/app/
npm test           # tests Vitest (moteur, exercices, contenu, jeux)
npm run build      # site dans dist/
```

## APK Android

Chaque push sur `main` lance `.github/workflows/build.yml` : tests, build web, `npx cap sync android`, compilation Gradle, puis publication sur GitHub Pages avec `AIT-AlgoLab.apk` à la racine du site.

À faire une fois dans GitHub :
1. **Settings → Pages → Source : GitHub Actions.**
2. **Settings → Secrets and variables → Actions** : ajouter `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Sans ces secrets, l’APK est signé avec une clé de débogage temporaire.

## Structure

```
index.html            page de téléchargement (APK + installation PWA)
app/index.html        application
src/engine            moteur du pseudo-code
src/data              leçons, exercices, documentation
src/exercises         correction automatique
src/quest             générateurs des mini-jeux
src/assistant         assistant pédagogique
src/editor            éditeur CodeMirror et raccourcis
src/components, pages interface
android/              projet Capacitor
```
