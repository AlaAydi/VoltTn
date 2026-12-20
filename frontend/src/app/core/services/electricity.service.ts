import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { Governorate } from '../../models/governorate.model';
import { API_CONFIG } from '../config/api.config';

export interface ScenarioParams {
  tempDeltaC: number;
  isHoliday: boolean;
  industrialActivityPct: number;
  solarSurplusPct: number;
}

export interface SankeyFlowData {
  thermalGazMw: number;
  solarMw: number;
  windMw: number;
  interconnectionMw: number;
  lossesMw: number;
  totalLoadMw: number;
}

@Injectable({
  providedIn: 'root'
})
export class ElectricityService {
  private http = inject(HttpClient);
  private governoratesSignal = signal<Governorate[]>([]);
  private scenarioSignal = signal<ScenarioParams>({
    tempDeltaC: 0,
    isHoliday: false,
    industrialActivityPct: 100,
    solarSurplusPct: 0
  });
  private sankeySignal = signal<SankeyFlowData>({
    thermalGazMw: 0,
    solarMw: 0,
    windMw: 0,
    interconnectionMw: 0,
    lossesMw: 0,
    totalLoadMw: 0
  });

  readonly governorates = computed(() => this.governoratesSignal());
  readonly sankeyFlow = computed(() => this.sankeySignal());

  readonly totalCapacityMw = computed(() =>
    this.governoratesSignal().reduce((acc, g) => acc + g.capacityMw, 0)
  );

  readonly totalCurrentLoadMw = computed(() => {
    const base = this.governoratesSignal().reduce((acc, g) => acc + g.currentLoadMw, 0);
    const scenario = this.scenarioSignal();
    const tempImpact = scenario.tempDeltaC * 85;
    const holidayImpact = scenario.isHoliday ? -350 : 0;
    const industrialImpact = ((scenario.industrialActivityPct - 100) / 100) * 450;
    return Math.round(base + tempImpact + holidayImpact + industrialImpact);
  });

  readonly reserveMarginPct = computed(() => {
    const cap = this.totalCapacityMw();
    const load = this.totalCurrentLoadMw();
    return cap ? Math.round(((cap - load) / cap) * 100) : 0;
  });

  readonly nationalSolarMw = computed(() => {
    const baseSolar = 640;
    const surplus = (this.scenarioSignal().solarSurplusPct / 100) * baseSolar;
    return Math.round(baseSolar + surplus);
  });

  readonly solarSharePct = computed(() => {
    const solar = this.nationalSolarMw();
    const load = this.totalCurrentLoadMw();
    return load ? Number(((solar / load) * 100).toFixed(1)) : 0;
  });

  constructor() {
    this.loadFromBackend();
  }

  loadFromBackend(): void {
    this.http.get<Governorate[]>(`${API_CONFIG.baseUrl}/energy/governorates/`).subscribe({
      next: (list) => {
        if (Array.isArray(list)) {
          this.governoratesSignal.set(list);
        }
      },
      error: () => {}
    });

    this.http.get<ScenarioParams>(`${API_CONFIG.baseUrl}/energy/scenario/`).subscribe({
      next: (sc) => {
        if (sc) this.scenarioSignal.set(sc);
      },
      error: () => {}
    });

    this.http.get<SankeyFlowData>(`${API_CONFIG.baseUrl}/energy/sankey/`).subscribe({
      next: (sankey) => {
        if (sankey) this.sankeySignal.set(sankey);
      },
      error: () => {}
    });
  }

  setGovernorates(list: Governorate[]): void {
    this.governoratesSignal.set(list);
  }

  setScenario(scenario: ScenarioParams): void {
    this.scenarioSignal.set(scenario);
  }

  updateScenario(params: Partial<ScenarioParams>): void {
    this.scenarioSignal.update(s => ({ ...s, ...params }));
    this.http.post<ScenarioParams>(`${API_CONFIG.baseUrl}/energy/scenario/`, params).subscribe({
      next: (sc) => {
        this.scenarioSignal.set(sc);
        this.loadFromBackend();
      },
      error: () => {}
    });
  }

  resetScenario(): void {
    const defaults: ScenarioParams = {
      tempDeltaC: 0,
      isHoliday: false,
      industrialActivityPct: 100,
      solarSurplusPct: 0
    };
    this.scenarioSignal.set(defaults);
    this.http.post<ScenarioParams>(`${API_CONFIG.baseUrl}/energy/scenario/reset/`, {}).subscribe({
      next: (sc) => {
        this.scenarioSignal.set(sc);
        this.loadFromBackend();
      },
      error: () => {}
    });
  }

  getScenario(): ScenarioParams {
    return this.scenarioSignal();
  }

  getGovernorate(id: string): Governorate | undefined {
    return this.governoratesSignal().find(g => g.id === id);
  }

  updateGovernorate(id: string, updates: Partial<Governorate>): void {
    this.governoratesSignal.update(govs =>
      govs.map(g => (g.id === id ? { ...g, ...updates } : g))
    );
    this.http.patch<Governorate>(`${API_CONFIG.baseUrl}/energy/governorates/${id}/`, updates).subscribe({
      next: (updated) => {
        this.governoratesSignal.update(govs => govs.map(g => (g.id === id ? updated : g)));
      },
      error: () => {}
    });
  }

  updateAllGovernorates(fn: (govs: Governorate[]) => Governorate[]): void {
    this.governoratesSignal.update(fn);
  }

  getForecast(governorateId?: string, horizon: 'J+1' | 'J+7' = 'J+1') {
    const gov = governorateId ? this.getGovernorate(governorateId) : null;
    const basePeak = gov ? gov.peakLoadMw : 4850;
    const hours = horizon === 'J+1'
      ? ['00h', '02h', '04h', '06h', '08h', '10h', '12h', '14h', '16h', '18h', '20h', '22h']
      : ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

    const scenario = this.scenarioSignal();
    const tempEffect = scenario.tempDeltaC * 0.03;

    const actual = hours.map((_, i) => {
      const curve = Math.sin((i / (hours.length - 1)) * Math.PI) * 0.4 + 0.6;
      return Math.round(basePeak * curve * (1 + (Math.sin(i * 1.5) * 0.04)));
    });

    const predicted = actual.map((val) => Math.round(val * (1 + tempEffect)));
    const upperConfidence = predicted.map(v => Math.round(v * 1.05));
    const lowerConfidence = predicted.map(v => Math.round(v * 0.95));

    return {
      labels: hours,
      actual,
      predicted,
      upperConfidence,
      lowerConfidence,
      metrics: {
        mae: Number((18.4 + scenario.tempDeltaC * 1.2).toFixed(1)),
        rmse: Number((24.1 + scenario.tempDeltaC * 1.5).toFixed(1)),
        mape: Number((2.1 + scenario.tempDeltaC * 0.1).toFixed(2))
      }
    };
  }

  async fetchForecastFromBackend(governorateId?: string, horizon: 'J+1' | 'J+7' = 'J+1') {
    const params: Record<string, string> = { horizon };
    if (governorateId) params['governorateId'] = governorateId;
    try {
      return await firstValueFrom(
        this.http.get<ReturnType<ElectricityService['getForecast']>>(`${API_CONFIG.baseUrl}/energy/forecast/`, {
          params
        })
      );
    } catch {
      return this.getForecast(governorateId, horizon);
    }
  }
}
