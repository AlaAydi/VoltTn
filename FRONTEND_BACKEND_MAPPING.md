# VoltTn Frontend Pages & Backend API Consumption Mapping

The VoltTn Angular frontend on `alaBranch` has **21 pages** that consume the **15 backend API endpoints** from the 3 Django microservices. Below is the complete mapping.

## Public Pages (No Auth Required)

| Page | URL | Backend API(s) | Data Consumed |
|------|-----|----------------|---------------|
| **Home** | `/` | `GET /api/v1/grid/governorates` | List of 24 governorates with load status |
| **Login** | `/login` | `POST /api/v1/auth/login` | JWT authentication token |
| **Register** | `/register` | `POST /api/v1/auth/register` | Create user with role |
| **Outage Map** | `/outages` | `GET /api/v1/operations/outages` | Real-time outage reports |
| **Solar Simulator** | `/solar` | `POST /api/v1/grid/solar/simulate` | ROI, subsidies, production charts |

## Citizen Pages (Auth Required - CITOYEN/ADMIN)

| Page | URL | Backend API(s) | Data Consumed |
|------|-----|----------------|---------------|
| **Dashboard** | `/citoyen/dashboard` | `GET /api/v1/grid/governorates`, `GET /api/v1/operations/outages` | Governorate list + outage reports |
| **Consumption** | `/citoyen/consumption` | `GET /api/v1/grid/forecast` | J+1/J+7 load forecast with metrics |
| **Report Outage** | `/citoyen/report-outage` | `POST /api/v1/operations/outage/report` | Report new electrical outage |
| **Smart Billing** | `/citoyen/billing` | `POST /api/v1/grid/solar/simulate` | Solar simulation for existing installation |
| **Eco Coach** | `/citoyen/coach` | `GET /api/v1/grid/governorates` + `GET /api/v1/grid/forecast` | Energy savings guidance |
| **Tips** | `/citoyen/tips` | `GET /api/v1/grid/governorates` | Energy efficiency tips |

## Operator Pages (Auth Required - OPERATEUR/ADMIN)

| Page | URL | Backend API(s) | Data Consumed |
|------|-----|----------------|---------------|
| **Dashboard** | `/operateur/dashboard` | `GET /api/v1/operations/outages`, `GET /api/v1/operations/tasks` | Outages + scheduler status |
| **Fraud Detection** | `/operateur/fraud` | `GET /api/v1/operations/fraud/alerts` | 50 fraud alerts with suspicion scores |
| **Statistics** | `/operateur/stats` | `GET /api/v1/grid/grid-status` | Overall grid statistics |
| **Load Forecast** | `/operateur/load-forecast` | `GET /api/v1/grid/forecast` | IA-based load predictions |
| **Scheduler** | `/operateur/scheduler` | `GET /api/v1/operations/tasks` | System task monitoring |
| **Sankey** | `/operateur/sankey` | `GET /api/v1/grid/governorates` | Energy flow data (requires governorate data) |

## Technician Pages (Auth Required - TECHNICIEN/ADMIN)

| Page | URL | Backend API(s) | Data Consumed |
|------|-----|----------------|---------------|
| **Interventions** | `/technicien/interventions` | `GET /api/v1/operations/outages` | Outage reports with technician assignment |

## Admin Pages (Auth Required - ADMIN Only)

| Page | URL | Backend API(s) | Data Consumed |
|------|-----|----------------|---------------|
| **Admin Dashboard** | `/admin/users` | `GET /api/v1/auth/users` | User management list |
| **Admin Dashboard** | `/admin/thresholds`, `/admin/ml-models`, `/admin/data`, `/admin/audit`, `/admin/demo-generator` | Various | Admin panel data (user management, grid thresholds, ML models) |

## API Consumption Summary

### Total Frontend Pages: 21
- Public: 5 pages (no auth)
- Citizen: 6 pages (CITOYEN/ADMIN)
- Operator: 6 pages (OPERATEUR/ADMIN)
- Technician: 1 page (TECHNICIEN/ADMIN)
- Admin: 3 pages (ADMIN only)

### Backend APIs Consumed (15 total):

| API Endpoint | Pages Using It |
|---|---|
| `GET /api/v1/grid/governorates` | Home, Citizen Dashboard, Eco Coach, Tips, Operateur Sankey, Technicien Interventions, Admin Dashboard |
| `GET /api/v1/grid/forecast` | Citizen Consumption, Operator Load Forecast |
| `POST /api/v1/grid/solar/simulate` | Solar Simulator, Citizen Smart Billing |
| `GET /api/v1/operations/outages` | Outage Map, Citizen Dashboard, Technicien Interventions, Operator Dashboard |
| `POST /api/v1/operations/outage/report` | Citizen Report Outage |
| `GET /api/v1/operations/fraud/alerts` | Operator Fraud Detection |
| `GET /api/v1/operations/tasks` | Operator Scheduler |
| `GET /api/v1/grid/grid-status` | Operator Statistics |
| `POST /api/v1/auth/login` | Login page (all authenticated pages) |
| `POST /api/v1/auth/register` | Register page |
| `GET /api/v1/auth/users` | Admin Users page |
| `GET /api/v1/operations/weather/{gov}` | (Optional) Weather data for display |
| `GET /api/v1/operations/weather/refresh` | (Optional) Refresh weather data |

## Key Implementation Notes

### ✅ Backend Works Without Frontend Modifications
All 21 frontend pages are designed to consume the 15 backend APIs. The backend returns data in the **exact format** the frontend services expect:
- Governorates include `history24h` array of 24 values
- Forecast returns `labels`, `actual`, `predicted`, confidence intervals, `metrics` (MAE/RMSE/MAPE)
- Outages have exact status format (EN_COURS, SIGNALE, RESOLU)
- Fraud alerts have suspicion scores and anomaly types
- Solar simulation includes ROI, subsidies, monthly production charts

### ⚠️ Authentication Flow
- **Login**: `POST /api/v1/auth/login` → returns JWT token
- **Token Storage**: Frontend stores token in localStorage/remember-me
- **Auth Guard**: Angular guards (`authGuard`, `roleGuard`) protect routes based on user roles
- **Pages Requiring Auth**: All pages except Home, Login, Register

### 🔄 Data Refresh Patterns
- Governorates: Loaded once at component init
- Forecast: Refreshes on horizon change (J+1/J+7)
- Outages: Real-time polling or manual refresh
- Fraud alerts: Periodic refresh every 30 seconds/minutes
- Solar simulation: One-time calculation per surface input

## Conclusion
**All 21 frontend pages must consume backend APIs** - none are purely static. The backend Django microservices provide the data layer for the entire application. The frontend on `alaBranch` is already wired to consume these APIs; the implementation just completed the backend side with 15 endpoints that match the expected data formats.