import { 
  Component, 
  ElementRef, 
  ViewChild, 
  OnInit, 
  OnDestroy, 
  signal, 
  inject, 
  ChangeDetectionStrategy 
} from '@angular/core';
import { CommonModule } from '@angular/common';
import * as echarts from 'echarts';
import { ElectricityService } from '../../../core/services/electricity.service';
import { I18nService } from '../../../core/services/i18n.service';

@Component({
  selector: 'app-energy-sankey',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sankey-card glass-card">
      
      <!-- En-tête du diagramme de flux -->
      <div class="sankey-header">
        <div class="header-info">
          <div class="badge-row">
            <span class="glass-badge badge-sun">
              <span class="material-symbols-rounded">account_tree</span>
              {{ i18n.pick('Diagramme de Sankey STEG', 'مخطط Sankey للستاغ', 'مخطط Sankey متاع الستاغ') }}
            </span>
            <span class="glass-badge badge-nature">{{ i18n.pick('Flux Énergétique National', 'تدفق الطاقة الوطني', 'تدفّق الطاقة الوطني') }}</span>
            <span class="glass-badge badge-sky">{{ i18n.pick('Équilibre Production ➔ Usages', 'توازن الإنتاج والاستهلاك', 'توازن الإنتاج والاستعمال') }}</span>
          </div>
          <h2 class="sankey-title">
            {{ i18n.pick('Cartographie des Flux Énergétiques Nationaux', 'خريطة تدفق الطاقة الكهربائية في تونس', 'خريطة تدفّق الضو في تونس') }}
          </h2>
          <p class="sankey-sub">
            {{ i18n.pick(
              'Traçabilité temps réel de l\\'électricité : de la production primaire aux postes de dispatching jusqu\\'aux usages résidentiels et industriels.',
              'تتبع مسار الكهرباء من محطات التوليد (الغاز، الشمس، الرياح) عبر شبكة النقل والتوزيع وصولاً إلى الاستهلاك النهائي.',
              'تابع مسار الضو من محطات الإنتاج (غاز وشمس ورياح)، عبر شبكة النقل والتوزيع، لين يوصل للاستهلاك.'
            ) }}
          </p>
        </div>

        <!-- Filtres & Modes d'affichage -->
        <div class="sankey-actions">
          <div class="toggle-pill-group">
            <button 
              class="pill-btn" 
              [class.active]="viewMode() === 'MW'"
              (click)="setViewMode('MW')"
            >
              <span>{{ i18n.pick('Puissance Instantanée (MW)', 'القدرة اللحظية (MW)', 'القدرة توّا (MW)') }}</span>
            </button>
            <button 
              class="pill-btn" 
              [class.active]="viewMode() === 'GWH'"
              (click)="setViewMode('GWH')"
            >
              <span>{{ i18n.pick('Volume Annuel (GWh)', 'الحجم السنوي (GWh)', 'الإنتاج السنوي (GWh)') }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Métriques clés en ruban -->
      <div class="sankey-stats-row">
        <div class="mini-stat-item">
          <span class="stat-dot orange"></span>
          <span class="stat-lbl">{{ i18n.pick('Thermique Gaz STEG :', 'التوليد الحراري بالغاز :') }}</span>
          <strong class="stat-val">{{ formatValue(eleService.sankeyFlow().thermalGazMw || 3240) }}</strong>
        </div>
        <div class="mini-stat-item">
          <span class="stat-dot gold"></span>
          <span class="stat-lbl">{{ i18n.pick('Énergie Solaire :', 'الطاقة الشمسية :') }}</span>
          <strong class="stat-val">{{ formatValue(eleService.sankeyFlow().solarMw || eleService.nationalSolarMw()) }}</strong>
        </div>
        <div class="mini-stat-item">
          <span class="stat-dot green"></span>
          <span class="stat-lbl">{{ i18n.pick('Parcs Éoliens :', 'طاقة الرياح :') }}</span>
          <strong class="stat-val">{{ formatValue(eleService.sankeyFlow().windMw || 290) }}</strong>
        </div>
        <div class="mini-stat-item">
          <span class="stat-dot blue"></span>
          <span class="stat-lbl">{{ i18n.pick('Interconnexion :', 'الربط الكهربائي :') }}</span>
          <strong class="stat-val">{{ formatValue(eleService.sankeyFlow().interconnectionMw || 120) }}</strong>
        </div>
        <div class="mini-stat-item">
          <span class="stat-dot coral"></span>
          <span class="stat-lbl">{{ i18n.pick('Pertes Techniques :', 'الفواقد التقنية :') }}</span>
          <strong class="stat-val">{{ formatValue(eleService.sankeyFlow().lossesMw || 270) }}</strong>
        </div>
      </div>

      <!-- Conteneur ECharts -->
      <div class="sankey-chart-wrapper">
        <div #chartContainer class="echarts-container"></div>
      </div>

      <!-- Légende et Note technique -->
      <div class="sankey-footer">
        <div class="legend-note">
          <span class="material-symbols-rounded info-icon">info</span>
          <span>{{ i18n.pick(
            'Survolez chaque nœud ou flux pour inspecter le volume transmis et le pourcentage de contribution au réseau national.',
            'مرر المؤشر فوق كل عقدة أو تدفق للاطلاع على الحجم المنقول ونسبة مساهمته في الشبكة الوطنية.',
            'عدّي على كل نقطة ولا تدفّق باش تشوف الكمية المنقولة ونسبتها من الشبكة الوطنية.'
          ) }}</span>
        </div>
        <div class="update-badge">
          <span class="pulse-dot"></span>
          <span>{{ i18n.pick('Données SCADA Dispatching STEG', 'بيانات نظام SCADA لمركز التحكم بالستاغ', 'بيانات SCADA متاع مركز تحكّم الستاغ') }}</span>
        </div>
      </div>

    </div>
  `,
  styles: [`
    .sankey-card {
      padding: 26px 30px;
      border-radius: var(--radius-xl);
      background: var(--bg-card);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      box-shadow: var(--shadow-lg);
      border: 1px solid rgba(255, 255, 255, 0.85);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .sankey-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 24px;
      flex-wrap: wrap;
    }

    .header-info {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-width: 720px;
    }

    .badge-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }

    .sankey-title {
      font-size: 22px;
      font-weight: 900;
      color: var(--text-main);
      margin: 4px 0 0 0;
    }

    .sankey-sub {
      font-size: 13px;
      color: var(--text-muted);
      line-height: 1.5;
      margin: 0;
    }

    .sankey-actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .toggle-pill-group {
      display: flex;
      background: rgba(29, 53, 87, 0.06);
      padding: 4px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(29, 53, 87, 0.08);
    }

    .pill-btn {
      border: none;
      background: transparent;
      padding: 7px 16px;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
      cursor: pointer;
      transition: all var(--transition-fast);

      &:hover {
        color: var(--text-main);
      }

      &.active {
        background: #FFFFFF;
        color: var(--sun-amber);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      }
    }

    .sankey-stats-row {
      display: flex;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
      padding: 12px 18px;
      border-radius: var(--radius-lg);
      background: rgba(255, 255, 255, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.8);
    }

    .mini-stat-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 13px;
    }

    .stat-dot {
      width: 10px;
      height: 10px;
      border-radius: 50%;

      &.orange { background: #FB8500; box-shadow: 0 0 6px rgba(251, 133, 0, 0.5); }
      &.gold { background: #FFB703; box-shadow: 0 0 6px rgba(255, 183, 3, 0.5); }
      &.green { background: #52B788; box-shadow: 0 0 6px rgba(82, 183, 136, 0.5); }
      &.blue { background: #4CC9F0; box-shadow: 0 0 6px rgba(76, 201, 240, 0.5); }
      &.coral { background: #FF6B6B; box-shadow: 0 0 6px rgba(255, 107, 107, 0.5); }
    }

    .stat-lbl {
      color: var(--text-muted);
      font-weight: 600;
    }

    .stat-val {
      color: var(--text-main);
      font-weight: 800;
    }

    .sankey-chart-wrapper {
      position: relative;
      width: 100%;
      height: 480px;
      background: radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.8) 0%, rgba(255, 251, 242, 0.4) 100%);
      border-radius: var(--radius-lg);
      border: 1px solid rgba(29, 53, 87, 0.05);
      overflow: hidden;
    }

    @media (max-width: 768px) {
      .sankey-card { padding: 16px; gap: 14px; }
      .sankey-title { font-size: 18px; }
      .sankey-stats-row { gap: 10px; padding: 10px 12px; }
      .mini-stat-item { font-size: 12px; }
      .sankey-chart-wrapper { height: 340px; }
      .toggle-pill-group { width: 100%; display: flex; }
      .pill-btn { flex: 1; padding: 7px 10px; font-size: 11px; }
    }

    .echarts-container {
      width: 100%;
      height: 100%;
    }

    .sankey-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      font-size: 12px;
      color: var(--text-muted);
      flex-wrap: wrap;
    }

    .legend-note {
      display: flex;
      align-items: center;
      gap: 6px;
      font-weight: 600;

      .info-icon {
        font-size: 16px;
        color: var(--sky-ocean);
      }
    }

    .update-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      color: var(--nature-green);
    }

    .pulse-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--nature-green);
      box-shadow: 0 0 8px var(--nature-green);
      animation: pulseGreen 2s infinite ease-in-out;
    }

    @keyframes pulseGreen {
      0%, 100% { transform: scale(1); opacity: 1; }
      50% { transform: scale(1.3); opacity: 0.6; }
    }

    @media (max-width: 900px) {
      .sankey-card { padding: 18px 16px; }
      .sankey-chart-wrapper { height: 420px; }
      .sankey-header { flex-direction: column; align-items: stretch; }
    }
  `]
})
export class EnergySankeyComponent implements OnInit, OnDestroy {
  eleService = inject(ElectricityService);
  i18n = inject(I18nService);

  @ViewChild('chartContainer', { static: true }) chartContainerRef!: ElementRef<HTMLDivElement>;

  viewMode = signal<'MW' | 'GWH'>('MW');
  private chartInstance: echarts.ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;

  ngOnInit(): void {
    // Petit délai pour laisser le conteneur calculer ses dimensions
    setTimeout(() => {
      this.initChart();
    }, 50);
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (this.chartInstance) {
      this.chartInstance.dispose();
      this.chartInstance = null;
    }
  }

  setViewMode(mode: 'MW' | 'GWH'): void {
    this.viewMode.set(mode);
    this.updateChartOptions();
  }

  formatValue(valMw: number): string {
    if (this.viewMode() === 'MW') {
      return `${valMw.toLocaleString('fr-FR')} MW`;
    }
    const gwh = Math.round(valMw * 8.76 * 0.45);
    return `${gwh.toLocaleString('fr-FR')} GWh/an`;
  }

  private initChart(): void {
    if (!this.chartContainerRef?.nativeElement) return;

    this.chartInstance = echarts.init(this.chartContainerRef.nativeElement, undefined, {
      renderer: 'canvas'
    });

    this.updateChartOptions();

    // Redimensionnement automatique réactif
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.chartInstance?.resize();
      });
      this.resizeObserver.observe(this.chartContainerRef.nativeElement);
    }
  }

  private updateChartOptions(): void {
    if (!this.chartInstance) return;

    const isMw = this.viewMode() === 'MW';
    const mult = isMw ? 1 : 3.94; // Conversion pour GWh

    const labels = {
      gas: this.i18n.pick('Gaz naturel STEG (78%)', 'الغاز الطبيعي للستاغ (78%)', 'غاز الستاغ (78%)'),
      solar: this.i18n.pick('Solaire PV (12%)', 'الطاقة الشمسية الكهروضوئية (12%)', 'الطاقة الشمسية (12%)'),
      wind: this.i18n.pick('Éolien Sidi Daoud & Bizerte (7%)', 'طاقة الرياح بسيدي داود وبنزرت (7%)', 'طاقة الرياح بسيدي داود وبنزرت (7%)'),
      interconnection: this.i18n.pick('Interconnexion internationale (3%)', 'الربط الكهربائي الدولي (3%)', 'الربط الكهربائي الدولي (3%)'),
      dispatching: this.i18n.pick('Centre de contrôle haute tension 225 kV', 'مركز التحكم في الجهد العالي 225 kV', 'مركز التحكّم في الجهد العالي 225 kV'),
      regional: this.i18n.pick('Postes sources régionaux 30 kV', 'محطات التحويل الجهوية 30 kV', 'محطات التحويل الجهوية 30 kV'),
      microgrid: this.i18n.pick('Micro-réseaux & stockage hybride', 'الشبكات الصغيرة والتخزين الهجين', 'شبكات صغيرة وتخزين هجين'),
      homes: this.i18n.pick('Ménages & résidentiel (41%)', 'المنازل والاستهلاك السكني (41%)', 'المنازل (41%)'),
      industry: this.i18n.pick('Industries lourdes & cimenteries (27%)', 'الصناعات الثقيلة ومصانع الإسمنت (27%)', 'الصناعات الثقيلة ومصانع الإسمنت (27%)'),
      services: this.i18n.pick('Tertiaire, hôtellerie & commerces (16%)', 'الخدمات والفنادق والتجارة (16%)', 'الخدمات والفنادق والتجارة (16%)'),
      agriculture: this.i18n.pick('Agriculture & pompage hydraulique (10%)', 'الفلاحة وضخ المياه (10%)', 'الفلاحة وضخّ المياه (10%)'),
      losses: this.i18n.pick('Pertes en ligne & effet Joule (6%)', 'فواقد الشبكة وتأثير جول (6%)', 'ضياع الضو في الشبكة (6%)')
    };

    // Nœuds du réseau électrique tunisien
    const data = [
      // 1. Production
      { name: labels.gas, itemStyle: { color: '#FB8500' }, depth: 0 },
      { name: labels.solar, itemStyle: { color: '#FFB703' }, depth: 0 },
      { name: labels.wind, itemStyle: { color: '#52B788' }, depth: 0 },
      { name: labels.interconnection, itemStyle: { color: '#4CC9F0' }, depth: 0 },

      // 2. Dispatching & Transport
      { name: labels.dispatching, itemStyle: { color: '#1D3557' }, depth: 1 },
      { name: labels.regional, itemStyle: { color: '#2A9DF4' }, depth: 1 },
      { name: labels.microgrid, itemStyle: { color: '#9B5DE5' }, depth: 1 },

      // 3. Consommation finale
      { name: labels.homes, itemStyle: { color: '#2A9DF4' }, depth: 2 },
      { name: labels.industry, itemStyle: { color: '#FB8500' }, depth: 2 },
      { name: labels.services, itemStyle: { color: '#FFB703' }, depth: 2 },
      { name: labels.agriculture, itemStyle: { color: '#52B788' }, depth: 2 },
      { name: labels.losses, itemStyle: { color: '#FF6B6B' }, depth: 2 }
    ];

    // Flux d'énergie reliant les nœuds
    const links = [
      // De la production vers Dispatching & Postes
      { source: labels.gas, target: labels.dispatching, value: Math.round(2750 * mult) },
      { source: labels.gas, target: labels.regional, value: Math.round(490 * mult) },
      { source: labels.solar, target: labels.dispatching, value: Math.round(340 * mult) },
      { source: labels.solar, target: labels.microgrid, value: Math.round(140 * mult) },
      { source: labels.wind, target: labels.dispatching, value: Math.round(290 * mult) },
      { source: labels.interconnection, target: labels.dispatching, value: Math.round(120 * mult) },

      // Du Dispatching vers Usages & Postes
      { source: labels.dispatching, target: labels.regional, value: Math.round(850 * mult) },
      { source: labels.dispatching, target: labels.industry, value: Math.round(920 * mult) },
      { source: labels.dispatching, target: labels.homes, value: Math.round(1260 * mult) },
      { source: labels.dispatching, target: labels.losses, value: Math.round(170 * mult) },

      // Des Postes Sources Régionaux vers Usages Locaux
      { source: labels.regional, target: labels.homes, value: Math.round(420 * mult) },
      { source: labels.regional, target: labels.services, value: Math.round(640 * mult) },
      { source: labels.regional, target: labels.agriculture, value: Math.round(380 * mult) },
      { source: labels.regional, target: labels.industry, value: Math.round(200 * mult) },
      { source: labels.regional, target: labels.losses, value: Math.round(100 * mult) },

      // Du Stockage Hybride vers Secteurs Locaux
      { source: labels.microgrid, target: labels.agriculture, value: Math.round(40 * mult) },
      { source: labels.microgrid, target: labels.homes, value: Math.round(100 * mult) }
    ];

    const unit = isMw ? 'MW' : 'GWh';

    const option: echarts.EChartsOption = {
      tooltip: {
        trigger: 'item',
        triggerOn: 'mousemove',
        backgroundColor: 'rgba(255, 255, 255, 0.95)',
        borderColor: 'rgba(251, 133, 0, 0.4)',
        borderWidth: 1,
        textStyle: {
          color: '#1D3557',
          fontFamily: 'Plus Jakarta Sans, sans-serif',
          fontSize: 12,
          fontWeight: 600
        },
        padding: [10, 14],
        formatter: (params: any) => {
          if (params.dataType === 'edge') {
            return `
              <div style="font-weight: 800; color: #FB8500; margin-bottom: 4px;">${this.i18n.pick('Flux Électrique Transmis', 'تدفق الكهرباء المنقول', 'تدفّق الضو المنقول')}</div>
              <div>${this.i18n.pick('De :', 'من:', 'من:')} <strong>${params.data.source}</strong></div>
              <div>${this.i18n.pick('Vers :', 'إلى:', 'لـ:')} <strong>${params.data.target}</strong></div>
              <div style="margin-top: 6px; font-size: 14px; font-weight: 800; color: #1D3557;">
                ${params.data.value.toLocaleString('fr-FR')} ${unit}
              </div>
            `;
          }
          return `
            <div style="font-weight: 800; color: #1D3557; margin-bottom: 4px;">${params.name}</div>
            <div>${this.i18n.pick('Volume total :', 'الحجم الإجمالي:', 'الكمية الكل:')} <strong>${params.value.toLocaleString('fr-FR')} ${unit}</strong></div>
          `;
        }
      },
      series: [
        {
          type: 'sankey',
          emphasis: {
            focus: 'adjacency'
          },
          nodeAlign: 'justify',
          nodeWidth: 22,
          nodeGap: 18,
          draggable: true,
          levels: [
            {
              depth: 0,
              itemStyle: {
                borderRadius: 4
              },
              lineStyle: {
                color: 'source',
                opacity: 0.35,
                curveness: 0.5
              }
            },
            {
              depth: 1,
              itemStyle: {
                borderRadius: 4
              },
              lineStyle: {
                color: 'source',
                opacity: 0.35,
                curveness: 0.5
              }
            },
            {
              depth: 2,
              itemStyle: {
                borderRadius: 4
              }
            }
          ],
          label: {
            color: '#1D3557',
            fontFamily: 'Plus Jakarta Sans, sans-serif',
            fontSize: 12,
            fontWeight: 700,
            formatter: '{b}'
          },
          lineStyle: {
            color: 'gradient',
            curveness: 0.5,
            opacity: 0.38
          },
          data,
          links
        }
      ]
    };

    this.chartInstance.setOption(option, true);
  }
}

