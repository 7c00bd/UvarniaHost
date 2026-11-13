# UvarniaHost

> Gestionnaire moderne, ultra-rapide et sécurisé de serveurs Minecraft pour Windows et Linux, propulsé par **Tauri v2**, **Rust**, **React 18** et **Tailwind CSS**.

---

## Vue d'ensemble

**UvarniaHost** est une application desktop de nouvelle génération conçue pour simplifier le déploiement, la configuration et l'administration avancée de serveurs Minecraft (Paper, Purpur, Spigot, Vanilla). Doté d'un backend Rust hautement optimisé et d'une interface utilisateur SaaS moderne, UvarniaHost offre des performances natives sans la lourdeur d'Electron.

---

## Fonctionnalités Principales

### 1. Gestion Multi-Serveurs et Cycle de Vie
- Création et déploiement instantané d'instances Minecraft (Paper, Spigot, Vanilla).
- Démarrage, arrêt gracieux et **arrêt forcé** (`force stop`) via gestion directe des processus système en Rust.
- Téléchargement et isolation automatique des runtimes Java adaptés (Java 8, 17, 21, 25+).
- Intégration réseau et tunnels pour jeu en ligne sans ouverture de ports (Playit.gg / Ngrok).

### 2. Gestion Avancée des Mondes et Dimensions
- **Séparation complète des dimensions** : Cartes et statistiques dédiées pour l'**Overworld**, le **Nether** et **The End**.
- **Actions par dimension** :
  - Téléchargement et export au format ZIP pour chaque dimension individuellement.
  - Remplacement et téléversement direct de dimensions.
  - Réinitialisation sélective (`reset dimension`) : purge des chunks et entités (`region/`, `poi/`, `entities/`) pour régénérer le Nether ou l'End sans toucher à l'Overworld.
  - Accès direct au dossier des régions dans l'explorateur.
- **Générateur de mondes personnalisés** :
  - Types supportés : Normal, Extra-Plat, Monde Vide (The Void), Grands Biomes, Amplifié, Monde Nether, Monde de l'End, Biome Unique.
  - Options avancées : coffre bonus au spawn, apparitions sélectives (monstres, animaux, PNJs), distance de vue, et paramètres de générateur (`generator-settings`).

### 3. Gestionnaire de Joueurs & Profils 3D
- Visualisation interactive du skin du joueur en 3D.
- Inspection en temps réel des statistiques NBT : vie, nourriture, inventaire complet, coffre du Nether.
- Statistiques de jeu détaillées : blocs minés, distance parcourue, temps de jeu, coordonnées et point de réapparition (lit).
- Gestion intuitive des opérateurs, de la liste blanche (`whitelist`) et des bannissements.

### 4. Console et Éditeur de Propriétés
- Console interactive temps réel avec coloration syntaxique des logs et recherche intégrée.
- Éditeur complet de `server.properties` : mode de jeu, difficulté, mode en ligne (cracké), protection du spawn, distance d'affichage, packs de ressources obligatoires.

### 5. Internationalisation et Personnalisation
- **Support complet de 7 langues** : Français, Anglais, Espagnol, Italien, Allemand, Russe, Arabe (avec prise en charge de la disposition RTL).
- **8 thèmes graphiques intégrés** : Sombre, Clair, Émeraude, Rose, Violet, Bleu, Rouge, Orange.
- **Contrôle des animations** : 3 modes configurables (Désactivé, Standard, Poussé).

---

## Architecture Technique

```
UvarniaHost/
├── src/                        # Interface utilisateur React 18 & TypeScript
│   ├── components/             # Composants modulaires (Dashboard, Modals, Layout)
│   ├── context/                # Contextes globaux (Thème, Langue, Serveur, Animations)
│   ├── i18n/                   # Traductions complètes (7 langues)
│   └── types/                  # Définitions TypeScript partagées
│
├── src-tauri/                  # Backend natif Rust (Tauri v2)
│   ├── src/
│   │   ├── commands/           # Commandes IPC (mondes, joueurs, métriques, processus)
│   │   ├── services/           # Gestionnaires de processus, NBT, téléchargements
│   │   └── lib.rs              # Configuration et enregistrement des endpoints Tauri
│   ├── Cargo.toml              # Dépendances Rust (fastnbt, flate2, reqwest, tauri)
│   └── tauri.conf.json         # Configuration de la fenêtre et permissions système
│
├── .gitignore                  # Exclusion des artefacts de build (~13 Go target, dist, node_modules)
└── package.json                # Dépendances frontend et scripts
```

---

## Prérequis

- [Node.js](https://nodejs.org/) (version 18 ou supérieure)
- [Rust & Cargo](https://rustup.rs/) (version stable récente)
- Build Tools C++ pour Windows (Visual Studio Build Tools)
- Java Runtime Environment (pour l'exécution des serveurs Minecraft)

---

## Installation et Développement

### 1. Cloner le dépôt
```bash
git clone https://github.com/<votre-utilisateur>/UvarniaHost.git
cd UvarniaHost
```

### 2. Installer les dépendances frontend
```bash
npm install
```

### 3. Lancer l'environnement de développement (Tauri + Vite)
```bash
npm run tauri dev
```

### 4. Compiler l'application pour la production
```bash
npm run tauri build
```
Les exécutables et installateurs (`.exe`, `.msi`) seront générés dans le dossier `src-tauri/target/release/bundle/`.

---

## Licence

Ce projet est sous licence MIT. Consultez le fichier `LICENSE` pour plus de détails.

