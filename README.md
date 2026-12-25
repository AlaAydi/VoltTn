# VoltTN — Plateforme Full-Stack Intelligente de Gestion Électrique en Tunisie 🇹🇳⚡

> **Application Full-Stack** combinant un **Frontend Angular 19** lumineux et optimiste (Standalone Components, Signals réactifs, `@if`/`@for`, Three.js 3D, Leaflet, Chart.js / ECharts, SCSS Glassmorphism, bilingue **Français / Arabe RTL**) et un **Backend Microservices Django REST + JWT** (`identity-service`, `energy-service`, `operations-service`) orchestré via **Docker Compose + PostgreSQL/PostGIS + Nginx API Gateway**.

---

## 1. Architecture Full-Stack 🏛️

```mermaid
flowchart LR
    FE["Frontend Angular 19<br/>http://localhost:4200"] -->|"HTTP REST + Bearer JWT"| GW["Nginx API Gateway<br/>http://localhost:8080"]
    GW -->|"/api/auth/*"| ID["identity-service (:8001)<br/>Auth JWT, Rôles, Audit"]
    GW -->|"/api/energy/*"| EN["energy-service (:8002)<br/>Réseau 24 Gouv., Prévision, Solaire, score personnel ML"]
    GW -->|"/api/operations/*"| OP["operations-service (:8003)<br/>Coupures, Fraude SHAP, Météo, Tâches"]
    ID --> PG[("PostgreSQL 16 + PostGIS<br/>volttn_identity / volttn_energy / volttn_operations")]
    EN --> PG
    OP --> PG
```

### Arborescence du Dépôt

```text
VoltTn/
├── frontend/                              # Application Angular 19 (port 4200)
│   ├── package.json
│   └── src/app/
│       ├── core/
│       │   ├── config/api.config.ts       # URL passerelle API (http://localhost:8080/api)
│       │   ├── interceptors/auth.interceptor.ts # Injection JWT + refresh automatique sur 401
│       │   ├── guards/auth.guard.ts       # authGuard & roleGuard par rôle
│       │   └── services/                  # Services connectés aux APIs REST (auth, electricity, citizen, outage, fraud, solar, admin, weather, scheduler)
│       ├── models/                        # Interfaces TypeScript
│       ├── shared/                        # Composants 3D Three.js, carte Leaflet, Sankey, i18n FR/AR
│       └── features/                      # Pages (public, citoyen, operateur, technicien, admin)
│
├── backend/                               # Architecture Microservices Django (port 8080 via Nginx)
│   ├── docker-compose.yml                 # PostgreSQL/PostGIS + 3 services Django + Nginx Gateway
│   ├── .env.example                       # Modèle des variables d'environnement
│   ├── README.md                          # Documentation détaillée des endpoints backend
│   ├── database/init/01-databases.sql     # Création des 3 bases logiques PostgreSQL
│   ├── gateway/nginx.conf                 # Routage /api/auth/, /api/energy/, /api/operations/, /health/
│   ├── identity-service/                  # Auth JWT HS256, utilisateurs, rôles, journal d'audit + seed_identity
│   ├── energy-service/                    # 24 gouvernorats, prévisions J+1/J+7, solaire, compteurs, modèles ML + seed_energy
│   └── operations-service/                # Coupures, interventions, alertes fraude SHAP, météo, scheduler + seed_operations
│
├── ml/                                    # Préparation des données, entraînement et rapports ML
│   ├── requirements.txt
│   └── src/
│       ├── prepare_data.py
│       ├── train_model.py
│       └── train_volttn_model.py
│
├── README.md                              # Documentation principale Full-Stack
├── FRONTEND_BACKEND_MAPPING.md            # Correspondance des 21 pages frontend ↔ endpoints API
├── PROJECT_REPORT.md                      # Rapport technique du projet
└── STATUS.md                              # Suivi de l'avancement
```

---

## 2. Démarrage Rapide Full-Stack 🚀

### Prérequis
- **Docker Desktop** (pour PostgreSQL/PostGIS, les 3 microservices Django et Nginx)
- **Node.js** v18+ ou v22+ & **npm** v10+ (pour le frontend Angular)
- **Python** 3.12+ (pour entraîner le modèle ML ; facultatif pour lancer les tests Django localement)

### Étape 1 — Entraîner le modèle utilisé pour le score personnel

Depuis la racine du dépôt, créez l'environnement Python et entraînez le modèle. L'artefact généré est ignoré par Git puis monté en lecture seule dans le service Energy.
Téléchargez les CSV du dataset STEG/Kaggle et placez-les dans `ml\data\raw\steg\` sous les noms `client_train.csv`, `client_test.csv`, `invoice_train.csv` et `invoice_test.csv`. Ces données brutes ne sont pas versionnées dans Git.

```powershell
python -m venv ml\.venv
ml\.venv\Scripts\python.exe -m pip install -r ml\requirements.txt
ml\.venv\Scripts\python.exe ml\src\prepare_data.py
ml\.venv\Scripts\python.exe ml\src\train_volttn_model.py
```

Le dataset STEG/Kaggle sert à l'entraînement ; les scores de clients Kaggle ne sont pas affichés ni servis par l'application.

### Étape 2 — Lancer le Backend (`http://localhost:8080`)

```powershell
cd backend
Copy-Item .env.example .env
docker compose up --build -d
docker compose ps
```

Au démarrage de chaque conteneur, Django exécute automatiquement `makemigrations`, `migrate` et les seeders idempotents (`seed_identity`, `seed_energy`, `seed_operations`) puis démarre `gunicorn`.

- **Passerelle API** : `http://localhost:8080/api/`
- **Health Check Gateway** : `http://localhost:8080/health/`
- **Swagger / OpenAPI** :
  - Identity : `http://localhost:8001/api/docs/`
  - Energy : `http://localhost:8002/api/docs/`
  - Operations : `http://localhost:8003/api/docs/`

### Étape 3 — Lancer le Frontend Angular (`http://localhost:4200`)

Dans un **second terminal** :

```powershell
cd frontend
npm install
npm start
```

Ouvrez **`http://localhost:4200`** dans votre navigateur : l'application Angular communique directement avec `http://localhost:8080/api`.

---

## 3. Comptes de Démonstration (Pré-créés en Base) 🔐

Les 4 profils métiers sont créés automatiquement par `seed_identity` au lancement du backend. Des boutons de pré-remplissage en 1 clic sont également disponibles sur `/login`.

| Rôle | Nom & Profil | Email | Mot de Passe | Dashboard Dédié |
| :--- | :--- | :--- | :--- | :--- |
| **CITOYEN** | Yassine Ben Salem *(Menzah 6, Tunis)* | `citoyen@volttn.tn` | `citoyen123` | `/citoyen/dashboard` |
| **OPERATEUR** | Ing. Leila Mansour *(Dispatching STEG)* | `operateur@volttn.tn` | `operateur123` | `/operateur/dashboard` |
| **TECHNICIEN** | Karim Trabelsi *(District Ben Arous)* | `technicien@volttn.tn` | `technicien123` | `/technicien/interventions` |
| **ADMIN** | Dr. Amine Bouazizi *(Direction SI)* | `admin@volttn.tn` | `admin123` | `/admin/users` |

---

## 4. Connexion API & Endpoints Principaux 🔌

Le frontend utilise [api.config.ts](frontend/src/app/core/config/api.config.ts) (`baseUrl: 'http://localhost:8080/api'`) et [auth.interceptor.ts](frontend/src/app/core/interceptors/auth.interceptor.ts) pour injecter le header `Authorization: Bearer <access>` et rafraîchir automatiquement le token via `/api/auth/token/refresh/` en cas d'expiration (`401`).

| Microservice | Endpoints principaux (via `:8080`) | Rôle fonctionnel |
| :--- | :--- | :--- |
| **Identity** (`/api/auth/`) | `POST token/`, `POST login/`, `POST register/`, `POST token/refresh/`, `GET/PATCH me/`, `GET/POST users/`, `DELETE users/<id>/`, `PATCH users/<id>/role/`, `PATCH users/<id>/status/`, `GET/POST audit-logs/` | Authentification JWT HS256, profils, administration des comptes et journal d'audit |
| **Energy** (`/api/energy/`) | `GET/PATCH governorates/`, `GET grid-status/`, `GET forecast/`, `POST solar/simulate/`, `GET/POST scenario/`, `POST demo/<heatwave\|storm\|reset>/`, `GET ml-models/`, `POST ml-models/<id>/activate\|retrain/`, `GET dashboard/`, `GET my-anomaly-score/`, `POST meters/associate/`, `GET tips/`, CRUD `meters/`, `readings/`, `invoices/` | Supervision des 24 gouvernorats, prévisions de charge, simulation solaire ANME Prosol, compteurs, factures et score personnel |
| **Operations** (`/api/operations/`) | CRUD `outages/`, `PATCH outages/<id>/status/`, `POST outages/<id>/assign/`, CRUD `interventions/`, `GET/POST fraud-alerts/`, `PATCH fraud-alerts/<id>/status/`, `GET tasks/`, `POST tasks/<id>/run/`, `GET weather/`, `POST weather/refresh/` | Cartographie et gestion des coupures, interventions terrain, 50 alertes fraude avec facteurs SHAP, météo et scheduler |

---

## 5. Identité Visuelle & Visualisations 3D 🎨

- **Identité "Aube & Transition Énergétique"** : fond crème `#FFFBF2`, palette solaire (`#FFB703` / `#FB8500`), ciel méditerranéen (`#4CC9F0` / `#2A9DF4`), vert nature (`#52B788`), corail bienveillant (`#FF6B6B`), bleu nuit accessible (`#1D3557`), glassmorphism clair et support **bilingue Français / Arabe (RTL intégral)**.
- **Scènes Three.js 3D** :
  1. **Hero 3D** (`app-hero-3d`) : soleil, éoliennes animées, panneaux photovoltaïques et ville *low-poly* interactive.
  2. **Carte 3D de la Tunisie** (`app-tunisia-map-3d`) : extrusion géoréférencée des 24 gouvernorats avec code couleur temps réel et raycasting au survol.
  3. **Compteur Intelligent 3D** (`app-meter-3d`) : aiguille et anneau néon réagissant à la puissance instantanée (kW) avec fallback 2D si WebGL est indisponible.

---

## 6. Fonctionnalités Clés par Espace 🌟

- **Espace Public** : carte nationale des coupures (Leaflet), simulateur solaire ANME Prosol (ROI & subventions), connexion & inscription multi-rôles.
- **Espace Citoyen** : compteur 3D connecté, suivi horaire/journalier/12 mois (pic estival), facture intelligente STEG, score expérimental calculé uniquement depuis l'historique du compte connecté, signalement de panne géolocalisé, Éco-Coach et astuces.
- **Espace Opérateur STEG** : carte 3D des 24 gouvernorats, prévisions IA J+1/J+7 avec bande de confiance à 95%, simulateur de scénarios, diagramme Sankey, détection de fraude avec facteurs SHAP, planificateur système et exports CSV/JSON/PDF.
- **Espace Technicien** : ordres de mission, workflow de résolution des pannes (`SIGNALE` → `EN_COURS` → `RESOLU`), inspections fraude et maintenance préventive.
- **Espace Administrateur** : CRUD utilisateurs/rôles/statuts, seuils d'alerte par gouvernorat, registre et réentraînement des modèles ML, journal d'audit et simulateur démo 1-clic.

### Score individuel expérimental

Le dashboard citoyen appelle `GET /api/energy/my-anomaly-score/`. Le backend déduit le propriétaire depuis le JWT et utilise uniquement ses propres relevés et factures ; le client ne peut pas demander le score d'un autre compte. Les scores du jeu Kaggle ne sont ni montrés dans le dashboard ni exposés par l'API Operations : Kaggle sert uniquement à entraîner le modèle.

Un score n'est retourné qu'avec au moins **6 périodes sur 180 jours** ; sinon l'interface indique que l'historique est insuffisant. Cet indicateur est expérimental, ne confirme pas une fraude et doit être validé sur des données VoltTn autorisées avant tout usage opérationnel. Vérifiez également les droits d'utilisation du dataset Kaggle avant un déploiement réel.

---

## 7. Vérification & Tests 🧪

### Tests Unitaires Backend (SQLite local, sans Docker requis)

```powershell
$env:USE_SQLITE = "1"
Push-Location backend/identity-service; python manage.py test; Pop-Location
Push-Location backend/energy-service; python manage.py test; Pop-Location
Push-Location backend/operations-service; python manage.py test; Pop-Location
```

### Build Production Frontend

```powershell
cd frontend
npm run build
```
