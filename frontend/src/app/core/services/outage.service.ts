import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { OutageReport, OutageStatus } from '../../models/outage.model';
import { API_CONFIG } from '../config/api.config';

const MOCK_OUTAGES: OutageReport[] = [
  {
    id: 'out-01',
    reference: 'INC-2025-0811',
    governorate: 'Tunis',
    district: 'Belvédère / Mutuelleville',
    address: 'Avenue de la Liberté, Tunis',
    lat: 36.8189,
    lng: 10.1798,
    type: 'PANNE_TRANSFORMATEUR',
    status: 'EN_COURS',
    severity: 'MAJEURE',
    reportedAt: 'Aujourd\'hui à 11:20',
    estimatedResolution: '16:30',
    affectedCustomers: 1420,
    reportedBy: 'Télémesure SCADA Poste Central',
    assignedTechnician: 'Karim Trabelsi',
    notes: 'Remplacement d\'un disjoncteur moyenne tension 30kV en cours d\'acheminement.'
  }
];

@Injectable({
  providedIn: 'root'
})
export class OutageService {
  private http = inject(HttpClient);
  private outagesSignal = signal<OutageReport[]>(MOCK_OUTAGES);
  private selectedOutageSignal = signal<OutageReport | null>(MOCK_OUTAGES[0]);

  readonly outages = computed(() => this.outagesSignal());
  readonly selectedOutage = computed(() => this.selectedOutageSignal());

  readonly stats = computed(() => {
    const list = this.outagesSignal();
    return {
      total: list.length,
      active: list.filter(o => o.status !== 'RESOLU').length,
      inProgress: list.filter(o => o.status === 'EN_COURS').length,
      reported: list.filter(o => o.status === 'SIGNALE').length,
      resolved: list.filter(o => o.status === 'RESOLU').length,
      totalAffected: list.filter(o => o.status !== 'RESOLU').reduce((sum, o) => sum + o.affectedCustomers, 0)
    };
  });

  constructor() {
    this.loadFromBackend();
  }

  loadFromBackend(): void {
    this.http.get<OutageReport[]>(`${API_CONFIG.baseUrl}/operations/outages/`).subscribe({
      next: (list) => {
        if (Array.isArray(list) && list.length > 0) {
          this.outagesSignal.set(list);
          if (!this.selectedOutageSignal() || this.selectedOutageSignal()?.id === 'out-01') {
            this.selectedOutageSignal.set(list[0]);
          }
        }
      },
      error: () => {}
    });
  }

  selectOutage(outage: OutageReport | null): void {
    this.selectedOutageSignal.set(outage);
  }

  updateOutageStatus(id: string, status: OutageStatus, notes?: string): void {
    this.outagesSignal.update(list =>
      list.map(o => (o.id === id ? { ...o, status, notes: notes || o.notes } : o))
    );
    if (this.selectedOutageSignal()?.id === id) {
      this.selectedOutageSignal.update(curr => curr ? { ...curr, status, notes: notes || curr.notes } : null);
    }

    this.http.patch<OutageReport>(`${API_CONFIG.baseUrl}/operations/outages/${id}/status/`, { status, notes }).subscribe({
      next: (updated) => {
        this.outagesSignal.update(list => list.map(o => (o.id === id ? updated : o)));
        if (this.selectedOutageSignal()?.id === id) {
          this.selectedOutageSignal.set(updated);
        }
      },
      error: () => {}
    });
  }

  assignTechnician(id: string, techName: string): void {
    this.outagesSignal.update(list =>
      list.map(o => (o.id === id ? { ...o, assignedTechnician: techName, status: 'EN_COURS' } : o))
    );
    this.http.post<OutageReport>(`${API_CONFIG.baseUrl}/operations/outages/${id}/assign/`, {
      assignedTechnician: techName
    }).subscribe({
      next: (updated) => {
        this.outagesSignal.update(list => list.map(o => (o.id === id ? updated : o)));
      },
      error: () => {}
    });
  }

  reportOutage(data: Partial<OutageReport>): OutageReport {
    const tempId = 'out-' + Date.now();
    const optimistic: OutageReport = {
      id: tempId,
      reference: 'INC-' + Math.floor(1000 + Math.random() * 9000),
      governorate: data.governorate || 'Tunis',
      district: data.district || 'Centre',
      address: data.address || 'Adresse signalée',
      lat: data.lat || 36.8065,
      lng: data.lng || 10.1815,
      type: data.type || ('PANNE_TRANSFORMATEUR' as any),
      status: 'SIGNALE',
      severity: data.severity || 'MOYENNE',
      reportedAt: 'À l\'instant',
      estimatedResolution: 'En cours d\'évaluation',
      affectedCustomers: data.affectedCustomers || 1,
      reportedBy: data.reportedBy || 'Citoyen (Application)',
      notes: data.notes || 'Signalement enregistré par un citoyen.',
      photoUrl: data.photoUrl
    };

    this.outagesSignal.update(list => [optimistic, ...list]);
    this.selectedOutageSignal.set(optimistic);

    this.http.post<OutageReport>(`${API_CONFIG.baseUrl}/operations/outages/`, {
      governorate: optimistic.governorate,
      district: optimistic.district,
      address: optimistic.address,
      lat: optimistic.lat,
      lng: optimistic.lng,
      type: optimistic.type,
      severity: optimistic.severity,
      affectedCustomers: optimistic.affectedCustomers,
      reportedBy: optimistic.reportedBy,
      notes: optimistic.notes,
      photoUrl: optimistic.photoUrl || ''
    }).subscribe({
      next: (saved) => {
        this.outagesSignal.update(list => list.map(o => (o.id === tempId ? saved : o)));
        if (this.selectedOutageSignal()?.id === tempId) {
          this.selectedOutageSignal.set(saved);
        }
      },
      error: () => {}
    });

    return optimistic;
  }
}
