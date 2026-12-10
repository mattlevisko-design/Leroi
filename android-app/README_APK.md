# LE ROI STORE — Application Android (Kotlin + Jetpack Compose)

Projet Android natif connecté directement au site officiel **https://leroi-store.ai.studio/** sans modifier le backend, les paiements OPTGateway, les webhooks ni l'authentification Firebase.

## Fonctionnalités incluses

- **Kotlin + Jetpack Compose + Material 3** (`minSdk 24`, `targetSdk 35`)
- **Écran de démarrage (Splash Screen)** avec le logo officiel LE ROI STORE
- **Plein écran Edge-to-Edge** adapté aux téléphones Android et au clavier virtuel
- **Synchronisation en direct** avec https://leroi-store.ai.studio/ (cookies tiers, DOM Storage, JavaScript, fenêtres popup Google Sign-In & OPTGateway, import de photos/fichiers)
- **Bouton Retour Android** : ferme d'abord les popups, recule dans l'historique du site, puis demande une double confirmation pour quitter
- **Gestion des erreurs réseau** : écran hors-ligne / erreur de chargement avec boutons **Réessayer** et **Paramètres réseau**

## Générer le fichier `.apk` de test

### Méthode 1 : Avec Android Studio (recommandé)
1. Téléchargez le projet complet puis ouvrez le dossier `android-app` dans **Android Studio**.
2. Attendez la synchronisation Gradle.
3. Dans le menu : **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
4. Récupérez le fichier généré dans :
   `android-app/app/build/outputs/apk/debug/app-debug.apk`
   *(ou `app/build/outputs/apk/release/app-release.apk` via `Build → Generate Signed App Bundle / APK`)*.

### Méthode 2 : En ligne de commande (sur PC avec JDK 17 + Android SDK)
```bash
cd android-app
gradle assembleDebug
```
Puis déposez le `.apk` obtenu dans votre site via **Admin → Infos du site & Prime → Application Mobile Android (.apk)** pour que vos clients puissent le télécharger directement depuis Leroi Store.
