import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { SolarSimulationParams, SolarSimulationResult, SolarOrientation } from '../../models/solar.model';
import { API_CONFIG } from '../config/api.config';

const SOLAR_YIELD_MAP: Record<string, number> = {
  'gov-tunis': 1680,
  'gov-ariana': 1690,
  'gov-benarous': 1685,
  'gov-manouba': 1700,
  'gov-nabeul': 1720,
  'gov-bizerte': 1640,
  'gov-sousse': 1780,
  'gov-monastir': 1790,
  'gov-mahdia': 1810,
  'gov-sfax': 1850,
  'gov-kairouan': 1860,
  'gov-gabes': 1920,
  'gov-medenine': 1980,
  'gov-tataouine': 2120,
  'gov-tozeur': 2080,
  'gov-kebili': 2060,
  'gov-gafsa': 1910
};

const ORIENTATION_FACTORS: Record<SolarOrientation, number> = {
  SUD: 1.0,
  SUD_EST: 0.96,
  SUD_OUEST: 0.96,
  EST: 0.86,
  OUEST: 0.85
};

@Injectable({
  providedIn: 'root'
})
export class SolarService {
  private http = inject(HttpClient);

  simulate(params: SolarSimulationParams): SolarSimulationResult {
    const yieldKwhPerKwc = SOLAR_YIELD_MAP[params.governorateId] || 1750;
    const orientationFactor = ORIENTATION_FACTORS[params.orientation] || 0.95;

    const installedPowerKwc = Number((params.surfaceM2 / 6.2).toFixed(1));
    const annualProductionKwh = Math.round(installedPowerKwc * yieldKwhPerKwc * orientationFactor * 0.84);
    const annualSavingsTnd = Math.round(annualProductionKwh * 0.335);
    const systemCostTnd = Math.round(installedPowerKwc * 3100);
    const stegSubsidyTnd = Math.round(systemCostTnd * 0.25);
    const netCostTnd = systemCostTnd - stegSubsidyTnd;
    const roiYears = Number((netCostTnd / (annualSavingsTnd || 1)).toFixed(1));
    const co2SavedTonsPerYear = Number(((annualProductionKwh * 0.55) / 1000).toFixed(2));

    const monthCoeffs = [0.06, 0.07, 0.085, 0.095, 0.11, 0.12, 0.125, 0.115, 0.09, 0.075, 0.065, 0.06];
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sept', 'Oct', 'Nov', 'Déc'];
    const monthlyProductionChart = months.map((month, idx) => ({
      month,
      kwh: Math.round(annualProductionKwh * monthCoeffs[idx])
    }));

    return {
      installedPowerKwc,
      annualProductionKwh,
      annualSavingsTnd,
      systemCostTnd,
      stegSubsidyTnd,
      netCostTnd,
      roiYears,
      co2SavedTonsPerYear,
      monthlyProductionChart
    };
  }

  async simulateFromBackend(params: SolarSimulationParams): Promise<SolarSimulationResult> {
    try {
      return await firstValueFrom(
        this.http.post<SolarSimulationResult>(`${API_CONFIG.baseUrl}/energy/solar/simulate/`, params)
      );
    } catch {
      return this.simulate(params);
    }
  }

  async requestQuote(params: SolarSimulationParams): Promise<{ reference: string; status: string }> {
    try {
      return await firstValueFrom(
        this.http.post<{ reference: string; status: string }>(`${API_CONFIG.baseUrl}/energy/solar/quote/`, params)
      );
    } catch {
      return { reference: 'PROSOL-' + Date.now(), status: 'LOCAL' };
    }
  }
}
