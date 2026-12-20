import { Injectable, signal, computed, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { User, UserRole } from '../../models/user.model';
import { MLModelVersion, AuditLog } from '../../models/ml-model.model';
import { ElectricityService } from './electricity.service';
import { NotificationService } from './notification.service';
import { AuthService } from './auth.service';
import { API_CONFIG } from '../config/api.config';
import { Governorate } from '../../models/governorate.model';

export interface MicroserviceHealthItem {
  name: string;
  category: string;
  status: 'ONLINE' | 'DEGRADED' | 'OFFLINE';
  latencyMs: number;
  uptimePct: number;
}

export interface TunisianHolidayItem {
  date: string;
  name: string;
  nameAr?: string;
  impactMw: number;
}

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private electricityService = inject(ElectricityService);
  private notifService = inject(NotificationService);

  private usersSignal = signal<User[]>([]);
  private modelsSignal = signal<MLModelVersion[]>([]);
  private auditLogsSignal = signal<AuditLog[]>([]);
  private activeUsersCountSignal = signal<number>(0);
  private techniciansSignal = signal<User[]>([]);
  private holidaysSignal = signal<TunisianHolidayItem[]>([]);
  private microservicesSignal = signal<MicroserviceHealthItem[]>([]);
  private thresholdsSignal = signal<Record<string, number>>({});

  readonly users = computed(() => this.usersSignal());
  readonly models = computed(() => this.modelsSignal());
  readonly auditLogs = computed(() => this.auditLogsSignal());
  readonly thresholds = computed(() => this.thresholdsSignal());
  readonly activeUsersCount = computed(() => this.activeUsersCountSignal());
  readonly technicians = computed(() => this.techniciansSignal());
  readonly holidays = computed(() => this.holidaysSignal());
  readonly microservices = computed(() => this.microservicesSignal());

  constructor() {
    this.loadHolidays();
    effect(() => {
      const role = this.auth.userRole();
      if (role === 'ADMIN' || role === 'OPERATEUR') {
        this.loadFromBackend(role);
      }
    });
  }

  loadHolidays(): void {
    this.http.get<TunisianHolidayItem[]>(`${API_CONFIG.baseUrl}/energy/holidays/`).subscribe({
      next: (list) => {
        if (Array.isArray(list)) this.holidaysSignal.set(list);
      },
      error: () => {}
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
        if (Array.isArray(list)) {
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
        if (Array.isArray(models)) {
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
    const res = await firstValueFrom(
      this.http.post<{ importedCount: number }>(`${API_CONFIG.baseUrl}/energy/readings/import/`, { filename })
    );
    this.addAuditLog('Import données SCADA CSV', filename, 'SUCCES');
    return res.importedCount;
  }

  toggleUserStatus(userId: string): void {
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
    this.http.delete(`${API_CONFIG.baseUrl}/auth/users/${userId}/`).subscribe({
      next: () => {
        this.usersSignal.update(users => users.filter(u => u.id !== userId));
        this.notifService.showToast('Compte Supprimé', `Le compte ${user.name} a été supprimé.`, 'INFO');
        this.refreshAuditLogs();
      },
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
        this.notifService.showToast('Simulation Canicule Activée', 'Pic de charge déclenché : 4 gouvernorats en alerte de surcharge.', 'ALERT', 5000);
      },
      error: () => {}
    });
  }

  simulateStorm(): void {
    this.http.post<{ scenario: any; governorates: Governorate[] }>(`${API_CONFIG.baseUrl}/energy/demo/storm/`, {}).subscribe({
      next: (res) => {
        if (res.scenario) this.electricityService.setScenario(res.scenario);
        if (res.governorates) this.electricityService.setGovernorates(res.governorates);
        this.addAuditLog('Simulation Tempête Nord', 'Réseaux Nord sous contrainte météo', 'AVERTISSEMENT');
        this.notifService.showToast('Alerte Tempête Simulée', 'Vents violents sur le Nord : coupures préventives engagées.', 'WARNING', 5000);
      },
      error: () => {}
    });
  }

  resetDemoData(): void {
    this.http.post<{ scenario: any; governorates: Governorate[] }>(`${API_CONFIG.baseUrl}/energy/demo/reset/`, {}).subscribe({
      next: (res) => {
        if (res.scenario) this.electricityService.setScenario(res.scenario);
        if (res.governorates) this.electricityService.setGovernorates(res.governorates);
        this.addAuditLog('Réinitialisation Démo', 'Toutes les métriques réseau revenues à l\'état nominal', 'SUCCES');
        this.notifService.showToast('Données Réinitialisées', 'État normal du réseau rétabli.', 'SUCCESS');
      },
      error: () => {}
    });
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
