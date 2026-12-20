import { Injectable, signal, computed, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FraudAlert, FraudStatus } from '../../models/fraud.model';
import { API_CONFIG } from '../config/api.config';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class FraudService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private alertsSignal = signal<FraudAlert[]>([]);
  private selectedAlertSignal = signal<FraudAlert | null>(null);

  readonly alerts = computed(() => this.alertsSignal());
  readonly selectedAlert = computed(() => this.selectedAlertSignal());

  readonly stats = computed(() => {
    const list = this.alertsSignal();
    return {
      total: list.length,
      critical: list.filter(a => a.severity === 'CRITIQUE').length,
      newAlerts: list.filter(a => a.status === 'NOUVEAU').length,
      underInspection: list.filter(a => a.status === 'EN_INSPECTION').length,
      validated: list.filter(a => a.status === 'VALIDE').length,
      totalLossTnd: list.reduce((sum, a) => sum + a.estimatedLossTnd, 0)
    };
  });

  constructor() {
    effect(() => {
      const role = this.auth.userRole();
      if (role === 'ADMIN' || role === 'OPERATEUR' || role === 'TECHNICIEN') {
        this.loadFromBackend();
      }
    });
  }

  loadFromBackend(): void {
    this.http.get<FraudAlert[]>(`${API_CONFIG.baseUrl}/operations/fraud-alerts/`).subscribe({
      next: (list) => {
        if (Array.isArray(list)) {
          this.alertsSignal.set(list);
          if (!this.selectedAlertSignal() && list.length > 0) {
            this.selectedAlertSignal.set(list[0]);
          }
        }
      },
      error: () => {}
    });
  }

  selectAlert(alert: FraudAlert | null): void {
    this.selectedAlertSignal.set(alert);
  }

  updateStatus(id: string, newStatus: FraudStatus, notes?: string): void {
    this.alertsSignal.update(list =>
      list.map(a => (a.id === id ? { ...a, status: newStatus, inspectorNotes: notes || a.inspectorNotes } : a))
    );

    if (this.selectedAlertSignal()?.id === id) {
      this.selectedAlertSignal.update(curr => curr ? { ...curr, status: newStatus, inspectorNotes: notes || curr.inspectorNotes } : null);
    }

    this.http.patch<FraudAlert>(`${API_CONFIG.baseUrl}/operations/fraud-alerts/${id}/status/`, {
      status: newStatus,
      inspectorNotes: notes
    }).subscribe({
      next: (updated) => {
        this.alertsSignal.update(list => list.map(a => (a.id === id ? updated : a)));
        if (this.selectedAlertSignal()?.id === id) {
          this.selectedAlertSignal.set(updated);
        }
      },
      error: () => {}
    });
  }

  validateFraud(id: string): void {
    this.updateStatus(id, 'VALIDE', 'Fraude confirmée après contre-mesure. Dossier transmis au contentieux.');
  }

  rejectFraud(id: string): void {
    this.updateStatus(id, 'REJETE', 'Fausse alerte confirmée (bâtiment inoccupé temporairement).');
  }

  requestInspection(id: string): void {
    this.updateStatus(id, 'EN_INSPECTION', 'Ordre de mission envoyé à l\'équipe de contrôle régionale.');
  }
}
