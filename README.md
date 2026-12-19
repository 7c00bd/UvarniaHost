# UvarniaHost ⚡

[![GitHub Repo](https://img.shields.io/badge/GitHub-7c00bd%2FUvarniaHost-181717?logo=github&logoColor=white)](https://github.com/7c00bd/UvarniaHost)
[![Platform: Windows](https://img.shields.io/badge/Platform-Windows_10%2F11-0078D6?logo=windows&logoColor=white)](https://github.com/7c00bd/UvarniaHost)
[![Linux Edition Available](https://img.shields.io/badge/Linux_Edition-UvarniaHost--Linux-FCC624?logo=linux&logoColor=black)](https://github.com/7c00bd/UvarniaHost-Linux)
![Tauri v2](https://img.shields.io/badge/Tauri-v2.0-24C8D5?logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-2021-DEA584?logo=rust&logoColor=black)
![React 18](https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

> **UvarniaHost** est un gestionnaire et hébergeur desktop de serveurs Minecraft local ultra-rapide, moderne et sécurisé, propulsé par **Tauri v2**, **Rust**, **React 18** et **Tailwind CSS**. Conçu pour éliminer la lourdeur d'Electron et offrir une expérience SaaS digne des meilleurs panels professionnels (Pterodactyl, Aternos, Exaroton) directement sur votre PC.

---

## 🧭 Éditions Disponibles

| Plateforme | Dépôt Officiel | Formats Installateurs |
| :--- | :--- | :--- |
| **Windows (x64)** | [7c00bd/UvarniaHost](https://github.com/7c00bd/UvarniaHost) *(Ce dépôt)* | `.exe` (NSIS Setup), `.msi` (Windows Installer) |
| **Linux (x64 / ARM)** | [7c00bd/UvarniaHost-Linux](https://github.com/7c00bd/UvarniaHost-Linux) | `.deb` (Debian/Ubuntu), `.AppImage`, Docker |

---

## ✨ Fonctionnalités Majeures

### 1. 🚀 Gestion Complète du Cycle de Vie des Serveurs
- **Tous les moteurs Minecraft supportés** : Paper, Purpur, Spigot, Vanilla, Fabric, Forge, NeoForge (de la version 1.0 aux toutes dernières snapshots).
- **Gestionnaire OpenJDK Automatisé** : Détecte et installe à la volée la version exacte de Java requise (Java 8, 11, 16, 17, 21 ou 25+) via l'API Adoptium Temurin sans perturber votre système.
- **Contrôle Réactif des Processus** : Démarrage asynchrone, arrêt doux (`stop`), ou arrêt forcé instantané avec purge préventive des processus orphelins (zombies) et nettoyage du verrou `session.lock`.
- **Surveillance Matérielle en Temps Réel** : Consommation CPU, mémoire vive dédiée et ping natif du protocole Minecraft pour suivre la latence et les joueurs connectés.

### 2. 🌍 Gestionnaire Avancé des Mondes & Dimensions
- **Séparation par dimension** : Panneaux d'administration distincts pour l'**Overworld**, le **Nether** et **The End**.
- **Actions individuelles par dimension** :
  - Sauvegarde et export au format `.zip` dimension par dimension.
  - Réinitialisation sélective : purge des chunks et entités (`region/`, `poi/`, `entities/`) pour régénérer le Nether ou l'End sans toucher à vos constructions Overworld.
  - Remplacement direct et importation de dossiers ou d'archives.
  - Bouton d'accès direct au dossier dans l'Explorateur de fichiers.
- **Générateur de Mondes Avancé** :
  - Types : Normal, Extra-Plat, Monde Vide (*The Void*), Grands Biomes, Amplifié, Nether, End, Biome Unique.
  - Paramètres personnalisables : apparition des mobs/animaux, coffre bonus, distance de vue, graine (*seed*).

### 3. 👤 Inspection des Joueurs & Profils 3D
- Visualisation interactive du skin du joueur en 3D.
- Décodage natif haute performance des fichiers NBT (`fastnbt`) : inventaire complet, barre de raccourcis, armure, coffre de l'Ender, points de vie et niveau de faim.
- Statistiques précises : temps de jeu, coordonnées exactes, point de respawn, blocs minés.
- Gestion intuitive des rôles : Opérateurs (OP niveaux 1 à 4), Liste Blanche (*Whitelist*) et Bannissements avec motifs.

### 4. 🌐 Tunneling Zero-Config & Réseau (Playit.gg)
- **Accès public en un clic** : Intégration de l'agent `playit-cli` en arrière-plan générant une adresse publique (ex: `xyz.joinmc.link`) sans ouvrir aucun port sur votre box internet.
- **Détection IP Locale** : Affiche automatiquement votre adresse IP LAN pour le jeu en réseau local.

### 5. 🧩 Marketplace de Plugins & Fichiers
- Navigateur et installateur de plugins intégrant les API **Modrinth** et **Hangar**.
- Explorateur de fichiers complet avec éditeur de texte intégré pour `.properties`, `.yml` et `.json`.
- Formulaire visuel intuitif pour éditer `server.properties` (Gamemode, Difficulté, PvP, Online Mode / Cracké, Port, MOTD).

### 6. 🎨 Système de Thèmes & Personnalisation
- **8 Thèmes Colorés** : Dark Zinc (défaut), Light Slate, Emerald, Rose, Violet, Blue, Crimson, Sunset Orange.
- **Support Multilingue Intégral (7 Langues)** : Français, Anglais, Espagnol, Italien, Allemand, Russe, et Arabe (avec affichage RTL).
- **Moteur d'Animations Ajustable** : Désactivé (performances maximales), Standard ou Poussé.

### 7. 🧹 Gestion du Stockage & Désinstallation Propre
- Calcul en temps réel de l'espace disque occupé dans `%APPDATA%/MinecraftServerManager`.
- Nettoyage en un clic des caches temporaires.
- Programme de désinstallation complète garantissant 0 trace résiduelle dans le système.

---

## 🏛️ Architecture Technique

```text
UvarniaHost/
├── src/                        # Frontend React 18 + TypeScript + Vite + Tailwind CSS
│   ├── components/
│   │   ├── dashboard/          # Onglets Console, Fichiers, Joueurs, Plugins, Propriétés, Mondes, Réseau
│   │   ├── layout/             # Sidebar latérale et ServerHeader
│   │   └── modals/             # Modales de création, profils, runtimes et paramètres
│   ├── context/                # Contextes React (Theme, Language, Server, Animations, Settings)
│   ├── i18n/                   # Traductions (ar, de, en, es, fr, it, ru)
│   └── types/                  # Modèles de données TypeScript
│
├── src-tauri/                  # Backend natif Rust (Tauri v2)
│   ├── Cargo.toml              # Dépendances Rust (fastnbt, tokio, reqwest, sysinfo, flate2, tar, zip)
│   ├── tauri.conf.json         # Définition de la fenêtre, sécurité et packaging (NSIS, MSI)
│   └── src/
│       ├── main.rs             # Point d'entrée binaire
│       ├── lib.rs              # Enregistrement des commandes Tauri IPC
│       ├── commands/           # Endpoints IPC (système, fichiers, monde, processus, réseau, plugins)
│       └── services/           # Logique métier (ProcessManager, RuntimeManager, ServerInstaller, Metrics)
│
├── .gitignore                  # Protection contre le commit des artefacts de build (~13 Go)
└── package.json                # Dépendances Node.js et commandes de build
```

---

## 💻 Installation & Développement (Windows)

### Prérequis
- [Node.js 18+](https://nodejs.org/)
- [Rust & Cargo](https://rustup.rs/)
- [Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)

### Commandes

```bash
# 1. Cloner le dépôt
git clone https://github.com/7c00bd/UvarniaHost.git
cd UvarniaHost

# 2. Installer les dépendances NPM
npm install

# 3. Lancer en mode développement (Rechargement à chaud Vite + Tauri)
npm run tauri dev

# 4. Compiler la version de production signée (NSIS et MSI)
# TAURI_SIGNING_PRIVATE_KEY doit être défini avant le build.
npm run tauri build
```

Les installateurs finaux générés se trouveront dans :
- `src-tauri/target/release/bundle/nsis/UvarniaHost_<version>_x64-setup.exe`
- `src-tauri/target/release/bundle/msi/UvarniaHost_<version>_x64_en-US.msi`

---

## Mises à jour dans l’application

À partir de la version 0.2.0, les installateurs Windows vérifient les mises à jour dès l’ouverture. Une notification apparaît lorsqu’une version est disponible. L’icône **Mises à jour** donne accès aux détails et à l’installation.

Pour publier une version, mets à jour `package.json`, `package-lock.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` et `src-tauri/Cargo.lock`, puis pousse le tag correspondant, par exemple `v0.2.0`. Le workflow GitHub crée une release brouillon, génère les installateurs signés et `latest.json`, puis publie après validation du manifeste.

Le dépôt doit avoir le secret Actions `TAURI_SIGNING_PRIVATE_KEY` contenant la clé privée qui correspond à la clé publique de `tauri.conf.json`. Si la clé utilise un mot de passe, ajoute aussi `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Conserve la même paire de clés pour les prochaines versions.

## 📄 Licence

Distribué sous licence **MIT**. Voir le fichier `LICENSE` pour plus d'informations.
Développé avec passion pour la communauté Minecraft.
