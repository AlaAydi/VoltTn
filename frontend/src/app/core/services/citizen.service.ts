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
  avgScore: number;
  gainPts: number;
}

@Injectable({
  providedIn: 'root'
})
export class CitizenService implements OnDestroy {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private currentPowerKwSignal = signal<number>(3.4);
  private timerId: any = null;

  private consumptionSignal = signal<CitizenConsumption>({
    meterId: 'MTR-TN-882419',
    customerName: 'Yassine Ben Salem',
    address: '14 Rue de la Liberté, Menzah 6, Tunis',
    governorate: 'Tunis',
    currentPowerKw: 3.4,
    todayKwh: 14.8,
    estimatedBillTnd: 148.5,
    monthForecastKwh: 430,
    regionalAverageKwh: 385,
    co2SavedKg: 42.6,
    solarPercentage: 24,
    hourlyHistory: [
      { hour: '06h', kwh: 0.4, costTnd: 0.12, isPeak: false },
      { hour: '08h', kwh: 1.1, costTnd: 0.35, isPeak: false },
      { hour: '10h', kwh: 0.8, costTnd: 0.25, isPeak: false },
      { hour: '12h', kwh: 2.2, costTnd: 0.75, isPeak: true },
      { hour: '14h', kwh: 3.1, costTnd: 1.05, isPeak: true },
      { hour: '16h', kwh: 2.6, costTnd: 0.88, isPeak: true },
      { hour: '18h', kwh: 1.8, costTnd: 0.60, isPeak: false },
      { hour: '20h', kwh: 2.4, costTnd: 0.82, isPeak: true },
      { hour: '22h', kwh: 1.2, costTnd: 0.40, isPeak: false }
    ],
    dailyHistory: [
      { date: '10 Oct', dayName: 'Ven', kwh: 16.2, costTnd: 5.5, previousWeekKwh: 14.8 },
      { date: '11 Oct', dayName: 'Sam', kwh: 18.4, costTnd: 6.2, previousWeekKwh: 17.1 },
      { date: '12 Oct', dayName: 'Dim', kwh: 19.1, costTnd: 6.5, previousWeekKwh: 18.0 },
      { date: '13 Oct', dayName: 'Lun', kwh: 13.9, costTnd: 4.7, previousWeekKwh: 14.2 },
      { date: '14 Oct', dayName: 'Mar', kwh: 14.2, costTnd: 4.8, previousWeekKwh: 13.9 },
      { date: '15 Oct', dayName: 'Mer', kwh: 15.0, costTnd: 5.1, previousWeekKwh: 14.5 },
      { date: '16 Oct', dayName: 'Jeu', kwh: 14.8, costTnd: 5.0, previousWeekKwh: 14.1 }
    ],
    monthlyHistory: [
      { month: 'Nov', monthAr: 'نوفمبر', kwh: 240, costTnd: 81.6, regionalAverageKwh: 250 },
      { month: 'Déc', monthAr: 'ديسمبر', kwh: 290, costTnd: 98.6, regionalAverageKwh: 300 },
      { month: 'Jan', monthAr: 'جانفي', kwh: 310, costTnd: 105.4, regionalAverageKwh: 315 },
      { month: 'Fév', monthAr: 'فيفري', kwh: 270, costTnd: 91.8, regionalAverageKwh: 280 },
      { month: 'Mar', monthAr: 'مارس', kwh: 220, costTnd: 74.8, regionalAverageKwh: 230 },
      { month: 'Avr', monthAr: 'أفريل', kwh: 210, costTnd: 71.4, regionalAverageKwh: 215 },
      { month: 'Mai', monthAr: 'ماي', kwh: 250, costTnd: 85.0, regionalAverageKwh: 260 },
      { month: 'Juin', monthAr: 'جوان', kwh: 380, costTnd: 133.0, regionalAverageKwh: 360 },
      { month: 'Juil', monthAr: 'جويلية', kwh: 580, costTnd: 208.8, regionalAverageKwh: 520 },
      { month: 'Août', monthAr: 'أوت', kwh: 640, costTnd: 230.4, regionalAverageKwh: 570 },
      { month: 'Sept', monthAr: 'سبتمبر', kwh: 410, costTnd: 143.5, regionalAverageKwh: 390 },
      { month: 'Oct', monthAr: 'أكتوبر', kwh: 320, costTnd: 108.8, regionalAverageKwh: 310 }
    ]
  });

  private readingsSignal = signal<MeterReadingItem[]>([
    { id: 'rel-01', date: '15 Oct 2025', indexKwh: 48291, consumptionKwh: 191, costTnd: 84.750, source: 'OCR_PHOTO', status: 'VALIDE' },
    { id: 'rel-02', date: '15 Sep 2025', indexKwh: 48100, consumptionKwh: 220, costTnd: 98.400, source: 'TELERELEVE', status: 'VALIDE' },
    { id: 'rel-03', date: '15 Août 2025', indexKwh: 47880, consumptionKwh: 265, costTnd: 124.800, source: 'TELERELEVE', status: 'VALIDE' },
    { id: 'rel-04', date: '15 Juil 2025', indexKwh: 47615, consumptionKwh: 240, costTnd: 110.200, source: 'CONTROLEUR', status: 'VALIDE' }
  ]);

  private ecoScoreSignal = signal<number>(84);
  private challengesSignal = signal<EcoChallengeItem[]>([
    { id: 'ch-01', title: 'Défi Climatisation 26°C', desc: 'Maintenez la température à 26°C minimum lors des journées chaudes.', icon: 'ac_unit', targetDays: 7, currentDays: 6, pointsReward: 120, status: 'EN_COURS' },
    { id: 'ch-02', title: 'Veille Zéro Nocturne', desc: 'Coupez vos multiprises avant de vous coucher (TV, box, ordi).', icon: 'nightlight', targetDays: 30, currentDays: 22, pointsReward: 150, status: 'EN_COURS' },
    { id: 'ch-03', title: 'Lessives en Heures Creuses', desc: 'Lancez vos machines après 22h00 pour profiter du tarif réduit.', icon: 'local_laundry_service', targetDays: 5, currentDays: 5, pointsReward: 100, status: 'VALIDE' }
  ]);
  private rankingSignal = signal<GovernorateEcoRank[]>([
    { rank: 1, name: 'Nabeul', avgScore: 88, gainPts: 4.2 },
    { rank: 2, name: 'Tozeur', avgScore: 86, gainPts: 3.8 },
    { rank: 3, name: 'Tunis', avgScore: 84, gainPts: 2.5 },
    { rank: 4, name: 'Sousse', avgScore: 81, gainPts: 1.9 },
    { rank: 5, name: 'Bizerte', avgScore: 79, gainPts: 3.1 },
    { rank: 6, name: 'Sfax', avgScore: 78, gainPts: 1.2 }
  ]);

  private tipsSignal = signal<EnergyTip[]>([
    {
      id: 'tip-1',
      title: 'Optimisation Climatisation en Été',
      titleAr: 'تعديل المكيف في الصيف',
      description: 'Régler le climatiseur sur 26°C au lieu de 22°C réduit votre facture de 22% sans perte de confort.',
      descriptionAr: 'ضبط المكيف على 26 درجة بدلاً من 22 يوفر 22% من الفاتورة مع راحة ممتازة.',
      savingsTndPerMonth: 45,
      category: 'CHAUFFAGE_CLIM',
      icon: 'ac_unit',
      difficulty: 'FACILE'
    }
  ]);

  readonly consumption = computed(() => this.consumptionSignal());
  readonly currentPowerKw = computed(() => this.currentPowerKwSignal());
  readonly tips = computed(() => this.tipsSignal());
  readonly readings = computed(() => this.readingsSignal());
  readonly ecoScore = computed(() => this.ecoScoreSignal());
  readonly challenges = computed(() => this.challengesSignal());
  readonly governoratesRanking = computed(() => this.rankingSignal());

  constructor() {
    this.timerId = setInterval(() => {
      const delta = (Math.random() - 0.48) * 0.3;
      const next = Math.max(1.2, Math.min(6.5, this.currentPowerKwSignal() + delta));
      this.currentPowerKwSignal.set(Number(next.toFixed(2)));
    }, 2500);

    this.loadTipsFromBackend();
    effect(() => {
      const user = this.auth.currentUser();
      if (user) {
        this.loadDashboardFromBackend();
        this.loadEcoCoachFromBackend();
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
        if (Array.isArray(tips) && tips.length > 0) {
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
        this.consumptionSignal.update((curr) => ({
          ...curr,
          meterId: data.meterId || user?.meterNumber || curr.meterId,
          customerName: user?.name || curr.customerName,
          address: data.address || user?.address || curr.address,
          governorate: data.governorate || user?.governorate || curr.governorate,
          currentPowerKw: data.currentPowerKw ?? curr.currentPowerKw,
          todayKwh: data.todayKwh ?? curr.todayKwh,
          estimatedBillTnd: data.estimatedBillTnd ?? curr.estimatedBillTnd,
          monthForecastKwh: data.monthForecastKwh ?? curr.monthForecastKwh,
          regionalAverageKwh: data.regionalAverageKwh ?? curr.regionalAverageKwh,
          co2SavedKg: data.co2SavedKg ?? curr.co2SavedKg,
          solarPercentage: data.solarPercentage ?? curr.solarPercentage,
          hourlyHistory: data.hourlyHistory || curr.hourlyHistory,
          dailyHistory: data.dailyHistory || curr.dailyHistory,
          monthlyHistory: data.monthlyHistory || curr.monthlyHistory,
        }));
        if (Array.isArray(data.latest_readings) && data.latest_readings.length > 0) {
          this.readingsSignal.set(
            data.latest_readings.map((r: any) => ({
              id: String(r.id),
              date: r.date || 'Aujourd\'hui',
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
      this.consumptionSignal.update(c => ({ ...c, meterId, address }));
      return true;
    }
  }
}
