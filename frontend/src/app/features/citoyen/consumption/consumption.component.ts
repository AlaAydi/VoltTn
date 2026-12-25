import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CitizenService } from '../../../core/services/citizen.service';
import { Tilt3dDirective } from '../../../shared/directives/tilt-3d.directive';
import { I18nService } from '../../../core/services/i18n.service';

@Component({
  selector: 'app-consumption',
  standalone: true,
  imports: [CommonModule, Tilt3dDirective],
  template: `
    <div class="consumption-page">

      <!-- En-tête Suivi Détaillé & Télérelevé STEG -->
      <div class="cons-header glass-card animate-float">
        <div class="badge-row">
          <span class="glass-badge badge-sky">
            <span class="material-symbols-rounded">monitoring</span>
            {{ i18n.pick('Compteur Télérelevé STEG N°', 'عداد STEG للقراءة عن بُعد رقم', 'عداد STEG للقراءة عن بُعد رقم') }} {{ citizenService.consumption().meterId }}
          </span>
          <span class="glass-badge badge-sun">{{ i18n.pick('Données Quart-Horaires', 'بيانات كل ربع ساعة', 'بيانات كل ربع ساعة') }}</span>
          <span class="glass-badge badge-nature">{{ i18n.pick('Tarif Basse Tension Bleu', 'تعريفة الجهد المنخفض الأزرق', 'تعريفة الجهد المنخفض الأزرق') }}</span>
        </div>
        <h1 class="header-title">{{ i18n.pick('Analyse Détaillée de ma Consommation Électrique', 'تحليل مفصّل لاستهلاكي للكهرباء', 'تحليل مفصّل لاستهلاكي للكهرباء') }}</h1>
        <p class="header-desc">
          {{ i18n.pick('Suivez votre consommation par heure, par jour et sur 12 mois. Comparez votre profil avec la moyenne des foyers similaires de votre gouvernorat et visualisez l’estimation détaillée de votre facture en Dinars Tunisiens (DT).', 'تابع استهلاكك بالساعة واليوم وعلى امتداد 12 شهرًا. قارن استهلاكك بمتوسط الأسر المشابهة في ولايتك واطّلع على تقدير مفصّل لفاتورتك بالدينار التونسي.', 'تابع استهلاكك بالساعة وبالنهار وعلى امتداد 12 شهر. قارن استهلاكك بمتوسط العائلات كيفكم في ولايتك وشوف تقدير مفصّل لفاتورتك بالدينار التونسي.') }}
        </p>
      </div>

      <!-- Métriques de comparaison et KPIs -->
      <div class="comparisons-grid">
        <div class="comp-card glass-card" appTilt3d [maxTilt]="8">
          <span class="comp-label">{{ i18n.pick('Ma Consommation ce Mois (Projetée)', 'استهلاكي هذا الشهر (تقديري)', 'استهلاكي الشهر هذا (تقديري)') }}</span>
          <div class="comp-val-row">
            <span class="comp-val">{{ citizenService.consumption().monthForecastKwh }}</span>
            <span class="comp-unit">kWh</span>
          </div>
          <span class="comp-sub">{{ i18n.pick('Facture prévisionnelle :', 'الفاتورة المتوقعة:', 'الفاتورة المتوقعة:') }} <strong>~{{ citizenService.consumption().estimatedBillTnd }} DT</strong></span>
        </div>

        <div class="comp-card glass-card" appTilt3d [maxTilt]="8">
          <span class="comp-label">{{ i18n.pick('Moyenne Régionale (Foyers Similaires)', 'المعدل الجهوي (أسر مشابهة)', 'المعدل الجهوي (عائلات كيفكم)') }}</span>
          <div class="comp-val-row">
            <span class="comp-val text-sky">{{ citizenService.consumption().regionalAverageKwh }}</span>
            <span class="comp-unit">kWh</span>
          </div>
          <span class="comp-sub text-nature font-bold">{{ i18n.pick('Écart : +11% (climatisations estivales)', 'الفارق: +11% (مكيفات الصيف)', 'الفارق: +11% (مكيفات الصيف)') }}</span>
        </div>

        <div class="comp-card glass-card" appTilt3d [maxTilt]="8">
          <span class="comp-label">{{ i18n.pick('Émissions CO₂ Évitées', 'انبعاثات ثاني أكسيد الكربون التي تم تجنبها', 'انبعاثات ثاني أكسيد الكربون اللي تفاديناها') }}</span>
          <div class="comp-val-row">
            <span class="comp-val text-nature">{{ citizenService.consumption().co2SavedKg }}</span>
            <span class="comp-unit">kg CO₂</span>
          </div>
          <span class="comp-sub">{{ i18n.pick('Grâce à l’autoproduction solaire (24%)', 'بفضل الإنتاج الذاتي للطاقة الشمسية (24%)', 'بفضل إنتاج الطاقة الشمسية في الدار (24%)') }}</span>
        </div>

        <div class="comp-card glass-card" appTilt3d [maxTilt]="8">
          <span class="comp-label">{{ i18n.pick('Coût Journalier Moyen', 'متوسط الكلفة اليومية', 'معدل الكلفة في النهار') }}</span>
          <div class="comp-val-row">
            <span class="comp-val text-sun">{{ (citizenService.consumption().todayKwh * 0.338) | number:'1.2-2' }}</span>
            <span class="comp-unit">DT / jour</span>
          </div>
          <span class="comp-sub">{{ i18n.pick('Soit environ', 'أي نحو', 'يعني قرابة') }} ~{{ (citizenService.consumption().todayKwh) }} kWh {{ i18n.pick('consommés', 'مستهلكة', 'مستهلكة') }}</span>
        </div>
      </div>

      <!-- Graphique Interactif avec Onglets Heure, Jour, Mois -->
      <div class="glass-card chart-section">
        <div class="chart-header">
          <div>
            <h2 class="card-title">{{ i18n.pick('Courbes de Charge & Comparaison Temporelle', 'منحنيات الحمل ومقارنة زمنية', 'منحنيات الحمل ومقارنة زمنية') }}</h2>
            <p class="card-sub">{{ i18n.pick('Visualisez les pics de demande et comparez avec la période précédente', 'تابع ذروة الطلب وقارنها بالفترة السابقة', 'شوف أوقات ذروة الاستهلاك وقارنها بالفترة اللي فاتت') }}</p>
          </div>

          <div class="chart-tabs">
            <button
              class="tab-btn"
              [class.active]="viewMode() === 'hourly'"
              (click)="viewMode.set('hourly')"
            >
              {{ i18n.pick('Par Heure', 'بالساعة', 'بالساعة') }} ({{ i18n.pick("Aujourd'hui", 'اليوم', 'اليوم') }})
            </button>
            <button
              class="tab-btn"
              [class.active]="viewMode() === 'daily'"
              (click)="viewMode.set('daily')"
            >
              {{ i18n.pick('7 Derniers Jours (vs Semaine Préc.)', 'آخر 7 أيام (مقارنة بالأسبوع السابق)', 'آخر 7 أيام (مقارنة بالأسبوع اللي فات)') }}
            </button>
            <button
              class="tab-btn"
              [class.active]="viewMode() === 'monthly'"
              (click)="viewMode.set('monthly')"
            >
              {{ i18n.pick('12 Mois', '12 شهرًا', '12 شهر') }} ({{ i18n.pick('Factures STEG & Canicule', 'فواتير STEG وموجة الحر', 'فواتير STEG وموجة السخانة') }})
            </button>
          </div>
        </div>

        <div class="chart-container">
          @if (viewMode() === 'hourly') {
            <div class="months-grid-chart">
              @for (h of citizenService.consumption().hourlyHistory; track h.hour) {
                <div class="month-col">
                  <span class="m-val">{{ h.kwh }} <small>kWh</small></span>
                  <div class="m-track">
                    <div
                      class="my-bar"
                      [class.summer-peak]="h.isPeak"
                      [style.height.%]="(h.kwh / 3.5) * 100"
                      [title]="h.hour + ' : ' + h.kwh + ' kWh (~' + h.costTnd + ' DT)'"
                    ></div>
                  </div>
                  <span class="m-name">{{ h.hour }}</span>
                  <span class="m-cost">{{ h.costTnd | number:'1.2-2' }} DT</span>
                </div>
              }
            </div>
          } @else if (viewMode() === 'daily') {
            <div class="months-grid-chart">
              @for (d of citizenService.consumption().dailyHistory; track d.date) {
                <div class="month-col">
                  <span class="m-val">{{ d.kwh }} <small>kWh</small></span>
                  <div class="m-track">
                    <!-- Barre semaine précédente -->
                    <div
                      class="regional-bar"
                      [style.height.%]="(d.previousWeekKwh / 22) * 100"
                      [title]="i18n.pick('Semaine précédente :', 'الأسبوع السابق:', 'الأسبوع اللي فات:') + ' ' + d.previousWeekKwh + ' kWh'"
                    ></div>
                    <!-- Barre actuelle -->
                    <div
                      class="my-bar"
                      [style.height.%]="(d.kwh / 22) * 100"
                      [title]="dayLabel(d.dayName) + ' ' + d.date + ' : ' + d.kwh + ' kWh'"
                    ></div>
                  </div>
                  <span class="m-name">{{ dayLabel(d.dayName) }}</span>
                  <span class="m-cost">{{ d.costTnd | number:'1.1-1' }} DT</span>
                </div>
              }
            </div>
          } @else {
            <div class="months-grid-chart">
              @for (m of citizenService.consumption().monthlyHistory; track m.month) {
                <div class="month-col">
                  <span class="m-val">{{ m.kwh }} <small>kWh</small></span>
                  <div class="m-track">
                    <!-- Barre Moyenne Régionale -->
                    <div
                      class="regional-bar"
                      [style.height.%]="(m.regionalAverageKwh / 700) * 100"
                      [title]="i18n.pick('Moyenne Régionale :', 'المعدل الجهوي:', 'المعدل الجهوي:') + ' ' + m.regionalAverageKwh + ' kWh'"
                    ></div>
                    <!-- Barre Mon Foyer -->
                    <div
                      class="my-bar"
                      [class.summer-peak]="m.month === 'Juil' || m.month === 'Août'"
                      [style.height.%]="(m.kwh / 700) * 100"
                      [title]="i18n.pick(m.month, m.monthAr, m.monthAr) + ' : ' + m.kwh + ' kWh'"
                    ></div>
                  </div>
                  <span class="m-name">{{ i18n.pick(m.month, m.monthAr, m.monthAr) }}</span>
                  <span class="m-cost">{{ m.costTnd | number:'1.0-0' }} DT</span>
                </div>
              }
            </div>
          }
        </div>

        <div class="chart-legend">
          <div class="l-item"><span class="bullet sun"></span> {{ i18n.pick('Ma Consommation Réelle', 'استهلاكي الفعلي', 'استهلاكي الحقيقي') }}</div>
          @if (viewMode() === 'monthly') {
            <div class="l-item"><span class="bullet coral"></span> {{ i18n.pick('Pic Canicule Estivale (Juillet/Août en Tunisie)', 'ذروة موجة الحر الصيفية (جويلية/أوت في تونس)', 'ذروة موجة السخانة في الصيف (جويلية/أوت في تونس)') }}</div>
            <div class="l-item"><span class="bullet gray"></span> {{ i18n.pick('Moyenne Régionale des Foyers Similaires', 'المعدل الجهوي للأسر المشابهة', 'معدل العائلات كيفكم في الجهة') }}</div>
          } @else if (viewMode() === 'daily') {
            <div class="l-item"><span class="bullet gray"></span> {{ i18n.pick('Même Jour de la Semaine Précédente', 'اليوم نفسه من الأسبوع السابق', 'نفس نهار الأسبوع اللي فات') }}</div>
          } @else {
            <div class="l-item"><span class="bullet coral"></span> {{ i18n.pick('Heure Pleine (19h - 22h)', 'ساعات الذروة (19:00 - 22:00)', 'ساعات الذروة (19:00 - 22:00)') }}</div>
          }
        </div>
      </div>

      <!-- Décomposition & Estimation de la Facture STEG -->
      <div class="bill-breakdown-card glass-card">
        <div class="bill-header">
          <div>
            <h2 class="card-title">{{ i18n.pick('Décomposition de la Facture Estimée (Tranches STEG)', 'تفصيل الفاتورة التقديرية (شرائح STEG)', 'تفصيل الفاتورة التقديرية (شرائح STEG)') }}</h2>
            <p class="card-sub">{{ i18n.pick('Application des tarifs réglementaires de la STEG pour l’électricité basse tension', 'تُطبّق تعريفة STEG الرسمية للكهرباء ذات الجهد المنخفض', 'تتطبّق تعريفة STEG الرسمية للكهرباء ذات الجهد المنخفض') }}</p>
          </div>
          <div class="bill-total-badge">
            <span class="b-lbl">{{ i18n.pick('Total Estimé :', 'المجموع التقديري:', 'المجموع التقديري:') }}</span>
            <span class="b-val">{{ citizenService.consumption().estimatedBillTnd | number:'1.2-2' }} DT</span>
          </div>
        </div>

        <div class="bill-tiers-grid">
          <div class="tier-box glass-panel">
            <div class="t-top">
              <span class="t-title">{{ i18n.pick('Tranche 1 (0 - 50 kWh)', 'الشريحة 1 (0 - 50 kWh)', 'الشريحة 1 (0 - 50 kWh)') }}</span>
              <span class="t-rate">0.181 DT / kWh</span>
            </div>
            <span class="t-conso">{{ i18n.pick('50 kWh consommés', 'استهلاك 50 kWh', '50 kWh مستهلكين') }}</span>
            <strong class="t-cost">9.05 DT</strong>
          </div>

          <div class="tier-box glass-panel">
            <div class="t-top">
              <span class="t-title">{{ i18n.pick('Tranche 2 (51 - 100 kWh)', 'الشريحة 2 (51 - 100 kWh)', 'الشريحة 2 (51 - 100 kWh)') }}</span>
              <span class="t-rate">0.223 DT / kWh</span>
            </div>
            <span class="t-conso">{{ i18n.pick('50 kWh consommés', 'استهلاك 50 kWh', '50 kWh مستهلكين') }}</span>
            <strong class="t-cost">11.15 DT</strong>
          </div>

          <div class="tier-box glass-panel">
            <div class="t-top">
              <span class="t-title">{{ i18n.pick('Tranche 3 (101 - 200 kWh)', 'الشريحة 3 (101 - 200 kWh)', 'الشريحة 3 (101 - 200 kWh)') }}</span>
              <span class="t-rate">0.338 DT / kWh</span>
            </div>
            <span class="t-conso">{{ i18n.pick('100 kWh consommés', 'استهلاك 100 kWh', '100 kWh مستهلكين') }}</span>
            <strong class="t-cost">33.80 DT</strong>
          </div>

          <div class="tier-box glass-panel">
            <div class="t-top">
              <span class="t-title">{{ i18n.pick('Tranche 4 (&gt; 200 kWh)', 'الشريحة 4 (&gt; 200 kWh)', 'الشريحة 4 (&gt; 200 kWh)') }}</span>
              <span class="t-rate">0.410 DT / kWh</span>
            </div>
            <span class="t-conso">{{ i18n.pick('230 kWh (climatisation)', '230 kWh (التكييف)', '230 kWh (المكيف)') }}</span>
            <strong class="t-cost text-coral">94.30 DT</strong>
          </div>
        </div>
      </div>

    </div>
  `,
  styles: [`
    .consumption-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
      padding-bottom: 50px;
    }

    .cons-header {
      padding: 26px 30px;
      border-radius: var(--radius-xl);
    }

    .badge-row {
      display: flex;
      gap: 8px;
      margin-bottom: 10px;
      flex-wrap: wrap;
    }

    .header-title {
      font-size: 26px;
      font-weight: 900;
      color: var(--text-main);
      margin-bottom: 6px;
    }

    .header-desc {
      font-size: 14.5px;
      color: var(--text-muted);
      max-width: 720px;
    }

    .comparisons-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 18px;
    }

    .comp-card {
      padding: 22px;
      border-radius: var(--radius-lg);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .comp-label {
      font-size: 12px;
      color: var(--text-muted);
      font-weight: 700;
    }

    .comp-val-row {
      display: flex;
      align-items: baseline;
      gap: 6px;
    }

    .comp-val {
      font-family: var(--font-title);
      font-size: 28px;
      font-weight: 900;
      color: var(--text-main);
    }

    .comp-unit {
      font-size: 14px;
      font-weight: 700;
      color: var(--text-light);
    }

    .comp-sub {
      font-size: 12px;
      color: var(--text-light);
    }

    /* Chart */
    .chart-section {
      padding: 26px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .chart-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
    }

    .chart-tabs {
      display: flex;
      background: rgba(29, 53, 87, 0.06);
      padding: 4px;
      border-radius: var(--radius-full);
      gap: 4px;
    }

    .tab-btn {
      padding: 6px 14px;
      border-radius: var(--radius-full);
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: all var(--transition-fast);

      &.active {
        background: #FFFFFF;
        color: var(--text-main);
        box-shadow: var(--shadow-sm);
      }
    }

    .chart-container {
      height: 280px;
      margin: 16px 0;
    }

    .months-grid-chart {
      width: 100%;
      height: 100%;
      display: flex;
      align-items: flex-end;
      gap: 12px;
    }

    .month-col {
      flex: 1;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
    }

    .m-val {
      font-size: 11px;
      font-weight: 700;
      color: var(--text-main);
      small { font-size: 9px; color: var(--text-light); }
    }

    .m-track {
      position: relative;
      width: 100%;
      max-width: 44px;
      height: 200px;
      background: rgba(29, 53, 87, 0.04);
      border-radius: var(--radius-xs);
      display: flex;
      align-items: flex-end;
      justify-content: center;
      overflow: hidden;
    }

    .regional-bar {
      position: absolute;
      left: 10%;
      right: 10%;
      bottom: 0;
      background: rgba(29, 53, 87, 0.12);
      border-radius: var(--radius-xs) var(--radius-xs) 0 0;
    }

    .my-bar {
      position: absolute;
      left: 25%;
      right: 25%;
      bottom: 0;
      background: var(--sun-gradient);
      border-radius: var(--radius-xs) var(--radius-xs) 0 0;
      transition: height 0.4s ease-out;

      &.summer-peak {
        background: linear-gradient(to top, #FB8500, #FF6B6B);
        box-shadow: 0 0 12px rgba(255, 107, 107, 0.45);
      }
    }

    .m-name {
      font-size: 12px;
      font-weight: 800;
      color: var(--text-main);
    }

    .m-cost {
      font-size: 10.5px;
      color: var(--sun-amber);
      font-weight: 700;
    }

    .chart-legend {
      display: flex;
      justify-content: center;
      gap: 20px;
      padding-top: 14px;
      border-top: 1px solid rgba(29, 53, 87, 0.08);
      font-size: 12px;
      font-weight: 600;
      flex-wrap: wrap;
    }

    .l-item {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .bullet {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      &.sun { background: var(--sun-gold); }
      &.coral { background: var(--alert-coral); }
      &.gray { background: rgba(29, 53, 87, 0.2); }
    }

    /* Bill Breakdown */
    .bill-breakdown-card {
      padding: 26px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .bill-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 16px;
    }

    .bill-total-badge {
      display: flex;
      align-items: baseline;
      gap: 8px;
      padding: 8px 18px;
      border-radius: var(--radius-full);
      background: var(--sun-light);
      border: 1px solid var(--sun-gold);
      .b-lbl { font-size: 12px; color: var(--text-muted); font-weight: 700; }
      .b-val { font-size: 20px; font-weight: 900; color: #A35C00; }
    }

    .bill-tiers-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 14px;
    }

    .tier-box {
      padding: 16px;
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .t-top {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      .t-title { font-weight: 800; color: var(--text-main); }
      .t-rate { color: var(--text-light); }
    }

    .t-conso { font-size: 12px; color: var(--text-muted); }
    .t-cost { font-size: 16px; font-weight: 900; color: var(--sun-amber); margin-top: 4px; }
  `]
})
export class ConsumptionComponent {
  i18n = inject(I18nService);
  citizenService = inject(CitizenService);
  viewMode = signal<'hourly' | 'daily' | 'monthly'>('monthly');

  dayLabel(dayName: string): string {
    const labels: Record<string, [string, string]> = {
      lun: ['الإثنين', 'الاثنين'],
      lundi: ['الإثنين', 'الاثنين'],
      mar: ['الثلاثاء', 'الثلاثاء'],
      mardi: ['الثلاثاء', 'الثلاثاء'],
      mer: ['الأربعاء', 'الأربعاء'],
      mercredi: ['الأربعاء', 'الأربعاء'],
      jeu: ['الخميس', 'الخميس'],
      jeudi: ['الخميس', 'الخميس'],
      ven: ['الجمعة', 'الجمعة'],
      vendredi: ['الجمعة', 'الجمعة'],
      sam: ['السبت', 'السبت'],
      samedi: ['السبت', 'السبت'],
      dim: ['الأحد', 'الأحد'],
      dimanche: ['الأحد', 'الأحد']
    };
    const translated = labels[dayName.trim().toLowerCase()];
    return translated
      ? this.i18n.pick(dayName, translated[0], translated[1])
      : dayName;
  }
}
