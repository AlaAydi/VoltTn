import { Injectable, signal, computed, OnDestroy, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { CitizenConsumption, EnergyTip } from '../../models/consumption.model';
import { API_CONFIG } from '../config/api.config';
import { AuthService } from './auth.service';

export interface MeterReadingItem {
  id: string;
  date: string;
  indexKwh: number;
  consumptionKwh: number;
  costTnd: number;
  source: 'OCR_PHOTO' | 'TELERELEVE' | 'CONTROLEUR' | 'MANUAL';
  status: 'VALIDE' | 'REJETE' | 'EN_ATTENTE';
  notes?: string;
}

export interface EcoChallengeItem {
  id: string;
  title: string;
  desc: string;
  icon: string;
  targetDays: number;
  currentDays: number;
  pointsReward: number;
  status: 'EN_COURS' | 'VALIDE';
}

export interface GovernorateEcoRank {
  rank: number;
  name: string;
  nameAr?: string;
  avgScore: number;
  gainPts: number;
}

export interface PersonalAnomalyScore {
  status: 'scored' | 'insufficient_data';
  risk_score_100: number | null;
  observed_periods: number;
  required_periods: number;
  history_span_days: number;
  required_history_days: number;
}

@Injectable({
  providedIn: 'root'
})
export class CitizenService implements OnDestroy {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private currentPowerKwSignal = signal<number>(0);
  private timerId: any = null;

  private consumptionSignal = signal<CitizenConsumption>({
    meterId: '',
    customerName: '',
    address: '',
    governorate: '',
    currentPowerKw: 0,
    todayKwh: 0,
    estimatedBillTnd: 0,
    monthForecastKwh: 0,
    regionalAverageKwh: 0,
    co2SavedKg: 0,
    solarPercentage: 0,
    hourlyHistory: [],
    dailyHistory: [],
    monthlyHistory: []
  });

  private readingsSignal = signal<MeterReadingItem[]>([]);
  private ecoScoreSignal = signal<number>(0);
  private challengesSignal = signal<EcoChallengeItem[]>([]);
  private rankingSignal = signal<GovernorateEcoRank[]>([]);
  private tipsSignal = signal<EnergyTip[]>([]);
  private personalAnomalyScoreSignal = signal<PersonalAnomalyScore | null>(null);
  private personalAnomalyLoadingSignal = signal(false);
  private personalAnomalyErrorSignal = signal<string | null>(null);
  private personalAnomalyRequestId = 0;

  readonly consumption = computed(() => this.consumptionSignal());
  readonly currentPowerKw = computed(() => this.currentPowerKwSignal());
  readonly tips = computed(() => this.tipsSignal());
  readonly readings = computed(() => this.readingsSignal());
  readonly ecoScore = computed(() => this.ecoScoreSignal());
  readonly challenges = computed(() => this.challengesSignal());
  readonly governoratesRanking = computed(() => this.rankingSignal());
  readonly personalAnomalyScore = computed(() => this.personalAnomalyScoreSignal());
  readonly personalAnomalyLoading = computed(() => this.personalAnomalyLoadingSignal());
  readonly personalAnomalyError = computed(() => this.personalAnomalyErrorSignal());

  constructor() {
    this.timerId = setInterval(() => {
      const base = this.currentPowerKwSignal();
      if (base > 0) {
        const delta = (Math.random() - 0.48) * 0.25;
        const next = Math.max(0.8, Math.min(8.5, base + delta));
        this.currentPowerKwSignal.set(Number(next.toFixed(2)));
      }
    }, 2500);

    this.loadTipsFromBackend();
    effect(() => {
      const user = this.auth.currentUser();
      if (user) {
        this.loadDashboardFromBackend();
        this.loadEcoCoachFromBackend();
        this.loadPersonalAnomalyScore();
      } else {
        this.personalAnomalyRequestId += 1;
        this.personalAnomalyScoreSignal.set(null);
        this.personalAnomalyErrorSignal.set(null);
        this.personalAnomalyLoadingSignal.set(false);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.timerId) {
      clearInterval(this.timerId);
    }
  }

  loadTipsFromBackend(): void {
    this.http.get<EnergyTip[]>(`${API_CONFIG.baseUrl}/energy/tips/`).subscribe({
      next: (tips) => {
        if (Array.isArray(tips)) {
          this.tipsSignal.set(tips);
        }
      },
      error: () => {}
    });
  }

  loadDashboardFromBackend(): void {
    this.http.get<any>(`${API_CONFIG.baseUrl}/energy/dashboard/`).subscribe({
      next: (data) => {
        if (!data) return;
        const user = this.auth.currentUser();
        const power = Number(data.currentPowerKw ?? 3.4);
        this.currentPowerKwSignal.set(power);
        this.consumptionSignal.set({
          meterId: data.meterId || user?.meterNumber || '',
          customerName: user?.name || '',
          address: data.address || user?.address || '',
          governorate: data.governorate || user?.governorate || 'Tunis',
          currentPowerKw: power,
          todayKwh: Number(data.todayKwh ?? 0),
          estimatedBillTnd: Number(data.estimatedBillTnd ?? 0),
          monthForecastKwh: Number(data.monthForecastKwh ?? 0),
          regionalAverageKwh: Number(data.regionalAverageKwh ?? 0),
          co2SavedKg: Number(data.co2SavedKg ?? 0),
          solarPercentage: Number(data.solarPercentage ?? 0),
          hourlyHistory: data.hourlyHistory || [],
          dailyHistory: data.dailyHistory || [],
          monthlyHistory: data.monthlyHistory || []
        });
        if (Array.isArray(data.latest_readings)) {
          this.readingsSignal.set(
            data.latest_readings.map((r: any) => ({
              id: String(r.id),
              date: r.date || '',
              indexKwh: Number(r.indexKwh),
              consumptionKwh: Number(r.consumptionKwh),
              costTnd: Number(r.costTnd),
              source: r.source || 'TELERELEVE',
              status: r.status || 'VALIDE',
            }))
          );
        }
      },
      error: () => {}
    });
  }

  loadEcoCoachFromBackend(): void {
    this.http.get<any>(`${API_CONFIG.baseUrl}/energy/eco-coach/`).subscribe({
      next: (data) => {
        if (!data) return;
        if (typeof data.ecoScore === 'number') this.ecoScoreSignal.set(data.ecoScore);
        if (Array.isArray(data.challenges)) this.challengesSignal.set(data.challenges);
        if (Array.isArray(data.governoratesRanking)) this.rankingSignal.set(data.governoratesRanking);
      },
      error: () => {}
    });
  }

  loadPersonalAnomalyScore(): void {
    const requestId = ++this.personalAnomalyRequestId;
    this.personalAnomalyScoreSignal.set(null);
    this.personalAnomalyLoadingSignal.set(true);
    this.personalAnomalyErrorSignal.set(null);
    this.http.get<PersonalAnomalyScore>(`${API_CONFIG.baseUrl}/energy/my-anomaly-score/`).subscribe({
      next: (score) => {
        if (requestId !== this.personalAnomalyRequestId) return;
        this.personalAnomalyScoreSignal.set(score);
        this.personalAnomalyLoadingSignal.set(false);
      },
      error: (error) => {
        if (requestId !== this.personalAnomalyRequestId) return;
        this.personalAnomalyErrorSignal.set(
          error?.error?.detail || 'Impossible de charger l’indicateur expérimental.'
        );
        this.personalAnomalyLoadingSignal.set(false);
      }
    });
  }

  async progressEcoChallenge(challengeId: string): Promise<boolean> {
    try {
      const data = await firstValueFrom(
        this.http.post<any>(`${API_CONFIG.baseUrl}/energy/eco-coach/challenges/${challengeId}/progress/`, {})
      );
      if (typeof data?.ecoScore === 'number') this.ecoScoreSignal.set(data.ecoScore);
      if (Array.isArray(data?.challenges)) this.challengesSignal.set(data.challenges);
      if (Array.isArray(data?.governoratesRanking)) this.rankingSignal.set(data.governoratesRanking);
      return true;
    } catch {
      return false;
    }
  }

  async submitReading(indexKwh: number, source: string = 'OCR_PHOTO'): Promise<{ ok: boolean; error?: string; reading?: MeterReadingItem }> {
    try {
      const created = await firstValueFrom(
        this.http.post<any>(`${API_CONFIG.baseUrl}/energy/readings/`, { indexKwh, source })
      );
      const mapped: MeterReadingItem = {
        id: String(created.id),
        date: created.date || 'Aujourd\'hui',
        indexKwh: Number(created.indexKwh),
        consumptionKwh: Number(created.consumptionKwh),
        costTnd: Number(created.costTnd),
        source: created.source || 'OCR_PHOTO',
        status: created.status || 'VALIDE',
      };
      this.readingsSignal.update(prev => [mapped, ...prev]);
      return { ok: true, reading: mapped };
    } catch (err: any) {
      return { ok: false, error: err?.error?.detail || 'Erreur lors de l\'enregistrement du relevé.' };
    }
  }

  async associateMeter(
    meterId: string,
    clientCode: string,
    address: string,
    governorate?: string,
    tariffType?: string
  ): Promise<boolean> {
    try {
      await firstValueFrom(
        this.http.post(`${API_CONFIG.baseUrl}/energy/meters/associate/`, {
          meterId,
          clientCode,
          address,
          governorate: governorate || this.consumptionSignal().governorate,
          tariffType: tariffType || 'Tarif Basse Tension Bleu (Résidentiel Standard)'
        })
      );
      this.consumptionSignal.update(c => ({ ...c, meterId, address }));
      return true;
    } catch {
      return false;
    }
  }
}
