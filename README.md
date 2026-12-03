# VoltTN — Plateforme Intelligente de Gestion de l'Électricité en Tunisie 🇹🇳⚡

> **Plateforme Full-Stack** composée d'un **Frontend Angular 19** lumineux et optimiste (Standalone Components, Signals réactifs, `@if`/`@for`, Three.js 3D, Leaflet, Chart.js / ECharts, SCSS Glassmorphism, bilingue **Français / Arabe RTL**) et d'un **Backend Django REST + JWT** (`identity`, `energy`, `operations`) configurable sur **PostgreSQL** ou **SQLite**.

---

## 1. Identité Visuelle : "Aube & Transition Énergétique" 🌅
- **Ambiance** : Lever de soleil sur la Tunisie, énergie propre, avenir optimiste (zéro thème sombre, zéro noir pur `#000000`).
- **Fond principal** : Crème chaud doux `#FFFBF2` avec dégradés aube (pêche → ciel méditerranéen).
- **Palette d'énergie** :
  - **Soleil & Énergie** : Jaune doré `#FFB703` et ambre `#FB8500`
  - **Ciel & Confiance** : Bleu ciel `#4CC9F0` et bleu océan `#2A9DF4`
  - **Nature & Espoir** : Vert frais `#52B788` et menthe `#B7E4C7`
  - **Alerte bienveillante** : Corail doux `#FF6B6B` (jamais de rouge agressif)
  - **Typographie accessible** : Bleu nuit doux `#1D3557` (contrastes WCAG AA)
- **Glassmorphism clair** : Cartes translucides `rgba(255, 255, 255, 0.85)` avec flou d'arrière-plan (`backdrop-filter: blur(16px)`), ombres douces colorées, coins arrondis généreux (`20px - 28px`) et inclinaison 3D au survol (`perspective` CSS).

---

## 2. Éléments 3D Développés avec Three.js 🎨

1. **Hero 3D de la Page d'Accueil** (`app-hero-3d`) :
   - Soleil doré lumineux en arrière-plan avec halo doux
   - 3 éoliennes tunisiennes avec pales en rotation continue
   - Champs de panneaux photovoltaïques inclinés à 30°
   - Petite ville stylisée *low-poly* aux teintes pastel et fenêtres lumineuses
   - Légère parallaxe interactive selon les mouvements de la souris

2. **Carte 3D Interactive de la Tunisie (Espace Opérateur)** (`app-tunisia-map-3d`) :
   - Extrusion 3D géoréférencée des **24 gouvernorats tunisiens**
   - Hauteur et couleur de chaque colonne selon la charge électrique en MW :
     - 🟢 **Vert (#52B788)** : Charge nominale (< 75%)
     - 🟡 **Jaune (#FFB703)** : Charge élevée (75% - 90%)
     - 🔴 **Corail (#FF6B6B)** : Risque de surcharge (> 90%)
   - Détection de survol par **Raycasting Three.js** avec infobulle interactive (charge, capacité, température, libellés en français et arabe)
   - Rotation automatique douce commutable, contrôles caméra orbite à la souris et zoom molette

3. **Compteur Intelligent 3D (Espace Citoyen)** (`app-meter-3d`) :
   - Compteur électrique connecté STEG en 3D
   - Anneau néon dynamique et aiguille animée réagissant en direct aux fluctuations de puissance instantanée en kW
   - Particules d'énergie flottantes et reflet verre
   - Fallback automatique 2D sécurisé si WebGL est désactivé

---

## 3. Comptes de Test & Authentification par Rôle 🔐

L'accès aux espaces se fait par **authentification stricte avec guards de routage (`authGuard` et `roleGuard`)**. Dès la connexion ou l'inscription, l'utilisateur est automatiquement redirigé vers le tableau de bord correspondant à son rôle :

| Rôle | Username (Backend) | Nom & Profil | Email | Mot de Passe | Dashboard Dédié |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **CITOYEN** | `citoyen` | Yassine Ben Salem *(Menzah 6, Tunis)* | `citoyen@volttn.tn` | `citoyen123` | `/citoyen/dashboard` |
| **OPERATEUR** | `operateur` | Ing. Leila Mansour *(Dispatching STEG)* | `operateur@volttn.tn` | `operateur123` | `/operateur/dashboard` |
| **TECHNICIEN** | `technicien` | Karim Trabelsi *(District Ben Arous)* | `technicien@volttn.tn` | `technicien123` | `/technicien/interventions` |
| **ADMIN** | `admin` | Dr. Amine Bouazizi *(Direction SI)* | `admin@volttn.tn` | `admin123` | `/admin/users` |

> 💡 **Astuce Démo** : Sur la page `/login`, des boutons de pré-remplissage en 1 clic permettent de renseigner instantanément les identifiants de test pour chaque rôle. Côté backend, l'endpoint `POST /api/v1/auth/login/` accepte aussi bien `email` que `username`.

---

## 4. Structure de l'Architecture du Projet 📂

```text
VoltTn/
├── frontend/                              # Application Angular 19
│   ├── package.json
│   └── src/app/
│       ├── core/                          # Cœur technique (services, guards, i18n)
│       │   ├── guards/auth.guard.ts       # authGuard & roleGuard fonctionnels
│       │   └── services/
│       │       ├── auth.service.ts        # Gestion session, rôles, inscription
│       │       ├── electricity.service.ts # 24 gouvernorats, métriques, prévision IA
│       │       ├── citizen.service.ts     # Compteur 3D, historique, facture estimée
│       │       ├── fraud.service.ts       # Alertes de fraude et facteurs SHAP
│       │       ├── outage.service.ts      # Pannes géolocalisées, signalements
│       │       ├── solar.service.ts       # Simulateur solaire tunisien ANME Prosol
│       │       ├── admin.service.ts       # Gestion utilisateurs, modèles ML, seuils
│       │       ├── weather.service.ts     # Météo par gouvernorat
│       │       ├── system-scheduler.service.ts # Tâches planifiées système
│       │       ├── command-palette.service.ts  # Palette de commandes rapide
│       │       ├── smooth-scroll.service.ts    # Défilement fluide (Lenis)
│       │       ├── notification.service.ts     # Notifications & toasts
│       │       └── i18n.service.ts        # Support bilingue FR/AR (RTL natif)
│       ├── models/                        # Interfaces TypeScript
│       ├── shared/                        # Composants 3D/Leaflet, directives, pipes
│       └── features/                      # Pages (public, citoyen, operateur, technicien, admin)
│
├── backend/                               # Backend Django + DRF + SimpleJWT (port 8000)
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env.example                       # Modèle de variables d'environnement (DB, Secret Key)
│   ├── config/                            # Configuration Django (settings, urls, wsgi)
│   ├── identity/                          # Microservice Auth JWT, rôles & commande seed_users
│   ├── energy/                            # Microservice Réseau, 24 gouvernorats, prévision, solaire
│   ├── operations/                        # Microservice Pannes, fraude, météo, scheduler
│   └── backend/                           # Variante Docker Compose (PostgreSQL/PostGIS + Nginx :8080)
│
├── FRONTEND_BACKEND_MAPPING.md            # Mapping des 21 pages frontend vers les APIs backend
├── COMPLETION_REPORT.md                   # Rapport d'implémentation backend
└── STATUS.md                              # État du backend
```

---

## 5. Démarrage Rapide 🚀

### Prérequis
- **Node.js** v18+ ou v20+ (recommandé v22) & **npm** v10+
- **Python** 3.12+ (testé avec Python 3.14)
- **PostgreSQL 16** (ou SQLite par défaut si `DB_ENGINE` n'est pas défini)

### 1) Lancer le Backend Django (`http://127.0.0.1:8000`)

```powershell
# 1. Aller dans le dossier backend
cd backend

# 2. Activer l'environnement virtuel (ou en créer un avec: python -m venv venv)
.\venv\Scripts\Activate.ps1

# 3. Installer les dépendances
pip install -r requirements.txt

# 4. Configurer les variables d'environnement locales (non versionné par Git)
Copy-Item .env.example .env
# Éditer .env avec votre DB_NAME, DB_USER, DB_PASSWORD (ou laisser vide pour SQLite)

# 5. Appliquer les migrations et créer les 4 comptes de test
python manage.py migrate
python manage.py seed_users

# 6. Démarrer le serveur API
python manage.py runserver
```

### 2) Lancer le Frontend Angular (`http://localhost:4200`)

Dans un **second terminal** :

```powershell
# 1. Aller dans le dossier frontend
cd frontend

# 2. Installer les dépendances
npm install

# 3. Démarrer le serveur de développement Angular
npm start
```

L'application est disponible sur **`http://localhost:4200`** et l'API Django sur **`http://127.0.0.1:8000`**.

### Vérification du Build Production Frontend
```powershell
cd frontend
npm run build
```

---

## 6. API Backend Django & Intégration Frontend 🐍

Le backend expose les APIs REST sous `/api/v1/` (avec CORS configuré pour `http://localhost:4200` et JWT HS256).

### Endpoints Principaux (`/api/v1/`)

| Service | Méthode & Route | Rôle |
| :--- | :--- | :--- |
| **Identity** | `POST /api/v1/auth/login/` | Connexion JWT (`email` ou `username` + `password`) |
| **Identity** | `POST /api/v1/auth/register/` | Inscription avec rôle et retour de tokens JWT |
| **Identity** | `GET /api/v1/auth/users/me/` | Profil de l'utilisateur authentifié (`Bearer <token>`) |
| **Identity** | `GET /api/v1/auth/users/` | Liste des utilisateurs |
| **Energy** | `GET /api/v1/grid/governorates/` | Données SCADA des 24 gouvernorats tunisiens |
| **Energy** | `GET /api/v1/grid/get-governorate/<id>/` | Détail d'un gouvernorat |
| **Energy** | `GET /api/v1/grid/forecast/?horizon=J+1` | Prévision de charge J+1 / J+7 (MAE, RMSE, MAPE) |
| **Energy** | `GET /api/v1/grid/status/` | Statut global du réseau (capacité, charge, solaire) |
| **Energy** | `POST /api/v1/grid/solar/simulate/` | Calculateur irradiation & prime ANME Prosol |
| **Operations** | `GET /api/v1/operations/outages/` | Liste des pannes en cours |
| **Operations** | `POST /api/v1/operations/outage/report/` | Signalement d'une nouvelle panne |
| **Operations** | `PUT /api/v1/operations/outage/<id>/status/` | Mise à jour du statut d'une panne |
| **Operations** | `POST /api/v1/operations/outage/<id>/technician/` | Assignation d'un technicien |
| **Operations** | `GET /api/v1/operations/fraud/alerts/` | Alertes de fraude détectées |
| **Operations** | `PUT /api/v1/operations/fraud/alert/<id>/status/` | Mise à jour d'une alerte de fraude |
| **Operations** | `GET /api/v1/operations/weather/<gov_name>/` | Météo par gouvernorat |
| **Operations** | `POST /api/v1/operations/weather/refresh/` | Rafraîchissement météo global |
| **Operations** | `GET /api/v1/operations/tasks/` | Tâches du scheduler système |

> ℹ️ **Note d'intégration** : Consultez [FRONTEND_BACKEND_MAPPING.md](FRONTEND_BACKEND_MAPPING.md) pour la correspondance des 21 pages Angular avec ces endpoints. Actuellement, les services Angular fonctionnent encore avec des données simulées locales et peuvent être connectés progressivement via `HttpClient` vers `http://127.0.0.1:8000/api/v1`.
> Une configuration Docker Compose multi-conteneurs (PostgreSQL/PostGIS + Nginx sur le port `8080`) est également disponible dans [backend/backend/](backend/backend/).

---

## 7. Fonctionnalités Clés par Espace 🌟

### 👤 Espace Citoyen
- **Compteur 3D vivant** : Aiguille et anneau néon réactifs selon la puissance consommée en direct.
- **Suivi énergétique** : Graphiques 12 mois mettant en évidence le **pic estival tunisien (juillet-août)** causé par la climatisation.
- **Simulateur Solaire ANME Prosol** : Sliders de toiture en m², orientation et calcul automatique du retour sur investissement (ROI en ~4 ans).
- **Signalement de panne** : Formulaire avec gouvernorat, adresse précise, nature de la panne et photo optionnelle.
- **Astuces Éco-gestes** : Recommandations adaptées aux habitudes tunisiennes (climatiseur à 26°C, heures creuses après 22h).

### 🖥️ Espace Opérateur STEG
- **Carte 3D de la Tunisie** : Extrusion polygonale des 24 gouvernorats avec code couleur temps réel (Vert/Jaune/Corail) et infobulle au survol.
- **Courbe de prévision IA** : Prévisions réel vs prédit avec bande de confiance à 95% (métriques MAE, RMSE, MAPE).
- **Simulateur de Scénarios en Direct** : Sliders de canicule (+5°C), jour férié et activité industrielle modifiant instantanément la charge nationale.
- **Détection de Fraude SHAP** : Cas filtrables avec décomposition des valeurs SHAP et boutons Valider / Rejeter / Inspecter.
- **Export de Données** : Téléchargement CSV/Excel, JSON et aperçu d'impression PDF.

### 🛠️ Espace Technicien
- **Missions de terrain assignées** : Tri par urgence et statut.
- **Workflow de clôture** : Passage de `Signalé` à `En cours` puis `Résolu` avec saisie du rapport technique de rétablissement du courant.

### ⚙️ Espace Administrateur
- **Gestion des utilisateurs** : Recherche en temps réel, modification de rôle et blocage/déblocage.
- **Seuils d'alerte configurables** : Curseurs par gouvernorat pour définir les limites de surcharge.
- **Registre des Modèles ML** : Comparaison des versions et simulation de réentraînement.
- **Journal d'Audit** : Traçabilité horodatée de chaque action opérateur.
- **Générateur Démo 1-Clic** : Simulation de canicule, alerte tempête ou réinitialisation de l'état nominal.
