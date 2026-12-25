# VoltTN Backend — Microservices Django + PostgreSQL/PostGIS + Nginx

Architecture microservices REST pour la plateforme **VoltTN** (connectée au frontend Angular sur `http://localhost:4200` via la passerelle `http://localhost:8080/api`).

## Structure du Backend

```text
backend/
├── docker-compose.yml            # Orchestration PostgreSQL/PostGIS + 3 services + Nginx
├── .env.example                  # Modèle de variables d'environnement
├── database/init/
│   └── 01-databases.sql          # Création des 3 bases (volttn_identity, volttn_energy, volttn_operations)
├── gateway/
│   └── nginx.conf                # Reverse proxy API sur :8080 (/api/auth, /api/energy, /api/operations)
├── identity-service/             # Port 8001 — Auth JWT, utilisateurs, rôles, journal d'audit
│   ├── config/                   # settings.py, urls.py, wsgi.py
│   ├── shared/authentication.py  # Authentification JWT partagée
│   └── identity/                 # models, serializers, views, urls, tests, seed_identity
├── energy-service/               # Port 8002 — 24 gouvernorats, prévisions, solaire, compteurs, ML
│   ├── config/
│   ├── shared/authentication.py
│   └── energy/                   # models, serializers, views, urls, tests, seed_energy
└── operations-service/           # Port 8003 — Coupures, interventions, fraude SHAP, météo, scheduler
    ├── config/
    ├── shared/authentication.py
    └── operations/               # models, serializers, views, urls, tests, seed_operations
```

## Démarrage Rapide (Docker Compose)

Le jeu Kaggle sert uniquement à entraîner le modèle ; ses scores de test ne sont pas exposés dans les dashboards ni dans l'API Operations. Entraînez le modèle personnel avant de démarrer Energy.

```powershell
ml\.venv\Scripts\python.exe ml\src\train_volttn_model.py
```

Puis démarrez le backend :

```powershell
cd backend
Copy-Item .env.example .env
docker compose up --build -d
docker compose ps
```

Au démarrage, chaque conteneur exécute automatiquement :
1. `makemigrations` + `migrate` sur sa base PostgreSQL dédiée
2. Le seeder idempotent (`seed_identity`, `seed_energy`, `seed_operations`)
3. Le serveur `gunicorn`

- **API Gateway** : `http://localhost:8080/api/`
- **Health Gateway** : `http://localhost:8080/health/`
- **Docs Swagger** : `http://localhost:8001/api/docs/`, `http://localhost:8002/api/docs/`, `http://localhost:8003/api/docs/`

## Comptes de Démonstration (Seedés Automatiquement)

| Rôle | Email | Mot de passe |
| :--- | :--- | :--- |
| `CITOYEN` | `citoyen@volttn.tn` | `citoyen123` |
| `OPERATEUR` | `operateur@volttn.tn` | `operateur123` |
| `TECHNICIEN` | `technicien@volttn.tn` | `technicien123` |
| `ADMIN` | `admin@volttn.tn` | `admin123` |

## Endpoints Principaux (`/api/...` via Gateway `:8080`)

### Identity (`/api/auth/`)
- `POST /api/auth/token/` (ou `/login/`), `POST /api/auth/register/`, `POST /api/auth/token/refresh/`
- `GET/PATCH /api/auth/me/`, `GET /api/auth/technicians/`, `GET /api/auth/stats/`
- `GET/POST /api/auth/users/`, `DELETE /api/auth/users/<id>/`, `PATCH /api/auth/users/<id>/role/`, `PATCH /api/auth/users/<id>/status/`
- `GET/POST /api/auth/audit-logs/`

### Energy (`/api/energy/`)
- `GET /api/energy/governorates/`, `PATCH /api/energy/governorates/<id>/`
- `GET /api/energy/grid-status/`, `GET /api/energy/forecast/`, `POST /api/energy/solar/simulate/`, `POST /api/energy/solar/quote/`
- `GET/POST /api/energy/scenario/`, `POST /api/energy/scenario/reset/`, `POST /api/energy/demo/<heatwave|storm|reset>/`
- `GET /api/energy/ml-models/`, `POST /api/energy/ml-models/<id>/activate|retrain/`
- `GET /api/energy/dashboard/`, `POST /api/energy/meters/associate/`, `POST /api/energy/readings/import/`, `GET /api/energy/tips/`
- `GET /api/energy/my-anomaly-score/` (citoyen authentifié, score basé uniquement sur ses propres factures/relevés)
- `GET /api/energy/eco-coach/`, `POST /api/energy/eco-coach/challenges/<id>/progress/`
- CRUD `meters/`, `readings/`, lecture `invoices/`

### Operations (`/api/operations/`)
- CRUD `outages/`, `PATCH /api/operations/outages/<id>/status/`, `POST /api/operations/outages/<id>/assign/`, `POST /api/operations/outages/extract-nlp/`
- CRUD `interventions/`, `PATCH /api/operations/interventions/<id>/complete/`
- `GET /api/operations/equipment-risks/`, `POST /api/operations/equipment-risks/<id>/schedule/`
- `GET/POST /api/operations/notifications/`, `PATCH /api/operations/notifications/<id>/read/`, `POST /api/operations/notifications/read-all/`
- `GET/POST /api/operations/fraud-alerts/`, `PATCH /api/operations/fraud-alerts/<id>/status/`
- `GET /api/operations/tasks/`, `POST /api/operations/tasks/<id>/run/`
- `GET /api/operations/weather/`, `GET /api/operations/weather/<gov>/`, `POST /api/operations/weather/refresh/`

## Tests Unitaires Locaux

```powershell

## Indicateur personnel expérimental

`GET /api/energy/my-anomaly-score/` déduit le propriétaire depuis le JWT : le client ne peut pas fournir l'identifiant d'un autre utilisateur. Le service Energy n'utilise que les factures/relevés valides associés à ce propriétaire et n'utilise jamais les valeurs de démonstration du dashboard comme historique de score. Il retourne `status: insufficient_data` tant qu'il n'y a pas au moins 6 périodes couvrant 180 jours.

Le modèle se trouve dans `ml/src/train_volttn_model.py`. Il apprend uniquement les variables communes aux données STEG et au schéma VoltTn; l'artefact local `ml/artifacts/volttn_anomaly_model.joblib` est monté en lecture seule dans Energy par Compose. Si l'artefact est absent ou incompatible, l'API retourne `503` au lieu d'inventer un score.

Cet indicateur est une expérimentation, pas une décision ni une preuve de fraude : la validation disponible est faite sur des clients Kaggle, pas sur des clients VoltTn. Le jeu Kaggle a une licence indiquée comme inconnue dans l'analyse précédente ; vérifiez les droits d'utilisation avant tout déploiement réel et validez le modèle sur des données locales autorisées et étiquetées.powershell
$env:USE_SQLITE="1"
python identity-service/manage.py test
python energy-service/manage.py test
python operations-service/manage.py test
```
