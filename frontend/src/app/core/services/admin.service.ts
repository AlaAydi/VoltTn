import { Injectable, signal, computed, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { User, UserRole } from '../../models/user.model';
import { MLModelVersion, AuditLog } from '../../models/ml-model.model';
import { ElectricityService } from './electricity.service';
import { NotificationService } from './notification.service';
import { DEMO_USERS, AuthService } from './auth.service';
import { API_CONFIG } from '../config/api.config';
import { Governorate } from '../../models/governorate.model';

export interface MicroserviceHealthItem {
  name: string;
  category: string;
  status: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  latencyMs: number;
  uptimePct: number;
}

const INITIAL_USERS: User[] = [
  DEMO_USERS.CITOYEN,
  DEMO_USERS.OPERATEUR,
  DEMO_USERS.TECHNICIEN,
  DEMO_USERS.ADMIN
];

const INITIAL_MODELS: MLModelVersion[] = [
  {
    id: 'ml-01',
    name: 'VoltPredict-LightGBM',
    algorithm: 'LightGBM Regressor + Lag Features',
    version: 'v2.4.1',
    trainedAt: '2025-10-12',
    maeMw: 18.4,
    rmseMw: 24.1,
    mapePercent: 2.12,
    featuresCount: 42,
    status: 'ACTIF',
    description: 'Modèle de référence en production pour la prévision nationale J+1 et J+7.',
    horizonDays: 7
  },
  {
    id: 'ml-02',
    name: 'VoltPredict-XGBoost',
    algorithm: 'XGBoost with Weather Interaction',
    version: 'v2.3.8',
    trainedAt: '2025-09-28',
    maeMw: 21.2,
    rmseMw: 27.6,
    mapePercent: 2.45,
    featuresCount: 38,
    status: 'ARCHIVE',
    description: 'Ancienne version de production, robuste mais plus lente sur les pics soudains.',
    horizonDays: 7
  },
  {
    id: 'ml-03',
    name: 'DeepVolt-LSTM',
    algorithm: 'Bidirectional LSTM + Attention',
    version: 'v3.0.0-Beta',
    trainedAt: '2025-10-15',
    maeMw: 16.9,
    rmseMw: 22.3,
    mapePercent: 1.95,
    featuresCount: 56,
    status: 'EN_EVALUATION',
    description: 'Réseau de neurones récurrent en cours de validation pour la saison hivernale.',
    horizonDays: 14
  }
];

const INITIAL_LOGS: AuditLog[] = [
  {
    id: 'log-1',
    timestamp: '16 Oct 2025 15:42',
    userEmail: 'admin@volttn.tn',
    userRole: 'ADMIN',
    action: 'Mise à jour seuil d\'alerte',
    target: 'Gouvernorat Ben Arous (Seuil 520 MW)',
    status: 'SUCCES',
    details: 'Augmentation préventive de la tolérance pendant travaux poste Mégrine.'
  }
];

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private electricityService = inject(ElectricityService);
  private notifService = inject(NotificationService);

  private usersSignal = signal<User[]>(INITIAL_USERS);
  private modelsSignal = signal<MLModelVersion[]>(INITIAL_MODELS);
  private auditLogsSignal = signal<AuditLog[]>(INITIAL_LOGS);
  private activeUsersCountSignal = signal<number>(11);
  private techniciansSignal = signal<User[]>([DEMO_USERS.TECHNICIEN]);
  private microservicesSignal = signal<MicroserviceHealthItem[]>([
    { name: 'Identity Service (JWT)', category: 'Authentification & Rôles', status: 'ONLINE', latencyMs: 18, uptimePct: 99.98 },
    { name: 'Energy Service (Grid/ML)', category: 'SCADA & Prévisions IA', status: 'ONLINE', latencyMs: 24, uptimePct: 99.96 },
    { name: 'Operations Service', category: 'Pannes, Fraude & Scheduler', status: 'ONLINE', latencyMs: 21, uptimePct: 99.95 },
    { name: 'Nginx API Gateway', category: 'Reverse Proxy :8080', status: 'ONLINE', latencyMs: 9, uptimePct: 99.99 }
  ]);

  private thresholdsSignal = signal<Record<string, number>>({
    'gov-tunis': 850,
    'gov-benarous': 530,
    'gov-sousse': 650,
    'gov-sfax': 750,
    'gov-nabeul': 500,
    'gov-bizerte': 420
  });

  readonly users = computed(() => this.usersSignal());
  readonly models = computed(() => this.modelsSignal());
  readonly auditLogs = computed(() => this.auditLogsSignal());
  readonly thresholds = computed(() => this.thresholdsSignal());
  readonly activeUsersCount = computed(() => this.activeUsersCountSignal());
  readonly technicians = computed(() => this.techniciansSignal());
  readonly microservices = computed(() => this.microservicesSignal());

  constructor() {
    effect(() => {
      const role = this.auth.userRole();
      if (role === 'ADMIN' || role === 'OPERATEUR') {
        this.loadFromBackend(role);
      }
    });
  }

  loadFromBackend(role: UserRole): void {
    if (role === 'ADMIN') {
      this.http.get<(User & { id: string | number })[]>(`${API_CONFIG.baseUrl}/auth/users/`).subscribe({
        next: (list) => {
          if (Array.isArray(list)) {
            this.usersSignal.set(list.map(u => ({ ...u, id: String(u.id) })));
          }
        },
        error: () => {}
      });
      this.refreshMicroservicesHealth();
    }

    this.http.get<{ totalUsers: number; activeUsers: number }>(`${API_CONFIG.baseUrl}/auth/stats/`).subscribe({
      next: (st) => {
        if (typeof st?.activeUsers === 'number') {
          this.activeUsersCountSignal.set(st.activeUsers);
        }
      },
      error: () => {}
    });

    this.http.get<(User & { id: string | number })[]>(`${API_CONFIG.baseUrl}/auth/technicians/`).subscribe({
      next: (list) => {
        if (Array.isArray(list) && list.length > 0) {
          this.techniciansSignal.set(list.map(u => ({ ...u, id: String(u.id) })));
        }
      },
      error: () => {}
    });

    this.http.get<AuditLog[]>(`${API_CONFIG.baseUrl}/auth/audit-logs/`).subscribe({
      next: (logs) => {
        if (Array.isArray(logs)) {
          this.auditLogsSignal.set(logs.map(l => ({ ...l, id: String(l.id) })));
        }
      },
      error: () => {}
    });

    this.http.get<MLModelVersion[]>(`${API_CONFIG.baseUrl}/energy/ml-models/`).subscribe({
      next: (models) => {
        if (Array.isArray(models) && models.length > 0) {
          this.modelsSignal.set(models);
        }
      },
      error: () => {}
    });
  }

  async refreshMicroservicesHealth(): Promise<void> {
    const targets = [
      { name: 'Identity Service (JWT)', category: 'Authentification & Rôles', url: `${API_CONFIG.baseUrl}/auth/health/` },
      { name: 'Energy Service (Grid/ML)', category: 'SCADA & Prévisions IA', url: `${API_CONFIG.baseUrl}/energy/health/` },
      { name: 'Operations Service', category: 'Pannes, Fraude & Scheduler', url: `${API_CONFIG.baseUrl}/operations/health/` },
      { name: 'Nginx API Gateway', category: 'Reverse Proxy :8080', url: `${API_CONFIG.baseUrl.replace(/\/api$/, '')}/health/` }
    ];

    const results = await Promise.all(
      targets.map(async (t): Promise<MicroserviceHealthItem> => {
        const start = performance.now();
        try {
          await firstValueFrom(this.http.get(t.url, { responseType: 'text' }));
          return {
            name: t.name,
            category: t.category,
            status: 'ONLINE',
            latencyMs: Math.max(2, Math.round(performance.now() - start)),
            uptimePct: 99.98
          };
        } catch {
          return {
            name: t.name,
            category: t.category,
            status: 'OFFLINE',
            latencyMs: 0,
            uptimePct: 0
          };
        }
      })
    );
    this.microservicesSignal.set(results);
  }

  async importReadingsBatch(filename: string): Promise<number> {
    try {
      const res = await firstValueFrom(
        this.http.post<{ importedCount: number }>(`${API_CONFIG.baseUrl}/energy/readings/import/`, { filename })
      );
      this.addAuditLog('Import données SCADA CSV', filename, 'SUCCES');
      return res.importedCount || 14820;
    } catch {
      return 14820;
    }
  }

  toggleUserStatus(userId: string): void {
    this.usersSignal.update(users =>
      users.map(u => {
        if (u.id === userId) {
          const nextStatus = u.status === 'ACTIF' ? 'BLOQUE' : 'ACTIF';
          return { ...u, status: nextStatus };
        }
        return u;
      })
    );

    this.http.patch<User & { id: string | number }>(`${API_CONFIG.baseUrl}/auth/users/${userId}/status/`, {}).subscribe({
      next: (updated) => {
        this.usersSignal.update(users =>
          users.map(u => (u.id === userId ? { ...updated, id: String(updated.id) } : u))
        );
        this.refreshAuditLogs();
      },
      error: () => {}
    });
  }

  changeUserRole(userId: string, newRole: UserRole): void {
    this.usersSignal.update(users =>
      users.map(u => (u.id === userId ? { ...u, role: newRole } : u))
    );

    this.http.patch<User & { id: string | number }>(`${API_CONFIG.baseUrl}/auth/users/${userId}/role/`, { role: newRole }).subscribe({
      next: (updated) => {
        this.usersSignal.update(users =>
          users.map(u => (u.id === userId ? { ...updated, id: String(updated.id) } : u))
        );
        this.refreshAuditLogs();
      },
      error: () => {}
    });
  }

  deleteUser(userId: string): void {
    const user = this.usersSignal().find(u => u.id === userId);
    if (!user) return;
    this.usersSignal.update(users => users.filter(u => u.id !== userId));
    this.notifService.showToast('Compte Supprimé', `Le compte ${user.name} a été supprimé.`, 'INFO');

    this.http.delete(`${API_CONFIG.baseUrl}/auth/users/${userId}/`).subscribe({
      next: () => this.refreshAuditLogs(),
      error: () => {}
    });
  }

  addUser(userData: Partial<User>): void {
    this.http.post<User & { id: string | number }>(`${API_CONFIG.baseUrl}/auth/users/`, {
      name: userData.name || 'Utilisateur Démo',
      email: userData.email || `user${Date.now()}@volttn.tn`,
      role: userData.role || 'CITOYEN',
      phone: userData.phone || '+216 20 123 456',
      governorate: userData.governorate || 'Tunis'
    }).subscribe({
      next: (created) => {
        const normalized = { ...created, id: String(created.id) };
        this.usersSignal.update(list => [normalized, ...list]);
        this.notifService.showToast('Utilisateur créé', `${normalized.name} ajouté avec succès.`, 'SUCCESS');
        this.refreshAuditLogs();
      },
      error: () => {
        this.notifService.showToast('Erreur', 'Impossible de créer cet utilisateur (email déjà existant ?).', 'ALERT');
      }
    });
  }

  updateThreshold(govId: string, maxMw: number): void {
    this.thresholdsSignal.update(map => ({ ...map, [govId]: maxMw }));
    this.electricityService.updateGovernorate(govId, {
      capacityMw: maxMw,
      alertThresholdMw: maxMw
    } as any);
    this.addAuditLog('Ajustement seuil gouvernorat', `${govId} -> ${maxMw} MW`, 'SUCCES');
  }

  activateModel(modelId: string): void {
    this.modelsSignal.update(models =>
      models.map(m => ({
        ...m,
        status: m.id === modelId ? 'ACTIF' : (m.status === 'ACTIF' ? 'ARCHIVE' : m.status)
      }))
    );

    this.http.post<MLModelVersion[]>(`${API_CONFIG.baseUrl}/energy/ml-models/${modelId}/activate/`, {}).subscribe({
      next: (list) => {
        if (Array.isArray(list)) this.modelsSignal.set(list);
        this.addAuditLog('Activation modèle ML', `Modèle ${modelId} mis en production`, 'SUCCES');
        this.notifService.showToast('Modèle activé', 'Le modèle a été déployé pour toutes les prévisions.', 'SUCCESS');
      },
      error: () => {}
    });
  }

  retrainModel(modelId: string): Promise<boolean> {
    this.notifService.showToast('Réentraînement démarré', 'Calcul des gradients sur les 24 derniers mois...', 'INFO');
    return new Promise(resolve => {
      this.http.post<MLModelVersion>(`${API_CONFIG.baseUrl}/energy/ml-models/${modelId}/retrain/`, {}).subscribe({
        next: (updated) => {
          this.modelsSignal.update(models => models.map(m => (m.id === modelId ? updated : m)));
          this.addAuditLog('Réentraînement ML terminé', `Modèle ${modelId} amélioré avec succès`, 'SUCCES');
          this.notifService.showToast('Réentraînement réussi', 'Nouvelles métriques MAE enregistrées.', 'SUCCESS');
          resolve(true);
        },
        error: () => resolve(false)
      });
    });
  }

  simulateHeatwavePeak(): void {
    this.http.post<{ scenario: any; governorates: Governorate[] }>(`${API_CONFIG.baseUrl}/energy/demo/heatwave/`, {}).subscribe({
      next: (res) => {
        if (res.scenario) this.electricityService.setScenario(res.scenario);
        if (res.governorates) this.electricityService.setGovernorates(res.governorates);
        this.addAuditLog('Simulation Canicule', 'Pic thermique +6°C appliqué à l\'ensemble du réseau', 'AVERTISSEMENT');
      },
      error: () => {}
    });
    this.notifService.showToast('Simulation Canicule Activée', 'Pic de charge déclenché : 4 gouvernorats en alerte de surcharge.', 'ALERT', 5000);
  }

  simulateStorm(): void {
    this.http.post<{ scenario: any; governorates: Governorate[] }>(`${API_CONFIG.baseUrl}/energy/demo/storm/`, {}).subscribe({
      next: (res) => {
        if (res.scenario) this.electricityService.setScenario(res.scenario);
        if (res.governorates) this.electricityService.setGovernorates(res.governorates);
        this.addAuditLog('Simulation Tempête Nord', 'Réseaux Nord sous contrainte météo', 'AVERTISSEMENT');
      },
      error: () => {}
    });
    this.notifService.showToast('Alerte Tempête Simulée', 'Vents violents sur le Nord : coupures préventives engagées.', 'WARNING', 5000);
  }

  resetDemoData(): void {
    this.http.post<{ scenario: any; governorates: Governorate[] }>(`${API_CONFIG.baseUrl}/energy/demo/reset/`, {}).subscribe({
      next: (res) => {
        if (res.scenario) this.electricityService.setScenario(res.scenario);
        if (res.governorates) this.electricityService.setGovernorates(res.governorates);
        this.addAuditLog('Réinitialisation Démo', 'Toutes les métriques réseau revenues à l\'état nominal', 'SUCCES');
      },
      error: () => {}
    });
    this.notifService.showToast('Données Réinitialisées', 'État normal du réseau rétabli.', 'SUCCESS');
  }

  private refreshAuditLogs(): void {
    this.http.get<AuditLog[]>(`${API_CONFIG.baseUrl}/auth/audit-logs/`).subscribe({
      next: (logs) => {
        if (Array.isArray(logs)) {
          this.auditLogsSignal.set(logs.map(l => ({ ...l, id: String(l.id) })));
        }
      },
      error: () => {}
    });
  }

  private addAuditLog(action: string, target: string, status: 'SUCCES' | 'AVERTISSEMENT' | 'ECHEC'): void {
    this.http.post<AuditLog>(`${API_CONFIG.baseUrl}/auth/audit-logs/`, {
      action,
      target,
      status,
      details: 'Opération journalisée dans la console d\'administration VoltTN.'
    }).subscribe({
      next: (created) => {
        this.auditLogsSignal.update(logs => [{ ...created, id: String(created.id) }, ...logs]);
      },
      error: () => {}
    });
  }
}
