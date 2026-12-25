import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { FraudService } from '../../../core/services/fraud.service';
import { NotificationService } from '../../../core/services/notification.service';
import { I18nService } from '../../../core/services/i18n.service';
import { FraudAlert, FraudSeverity, FraudStatus } from '../../../models/fraud.model';

@Component({
  selector: 'app-fraud',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fraud-page">
      
      <!-- En-tête Détection d'Anomalies & IA SHAP -->
      <div class="fraud-header glass-card">
        <div class="header-content">
          <div class="badge-row">
            <span class="glass-badge badge-coral">
              <span class="material-symbols-rounded">policy</span>
              {{ i18n.pick('Module Anti-Fraude & Pertes Non Techniques', 'وحدة مكافحة الاحتيال والفواقد غير الفنية', 'موديول مكافحة التحيل والضياع غير الفني') }}
            </span>
            <span class="glass-badge badge-sky">{{ i18n.pick('Explicabilité SHAP (XAI)', 'تفسير SHAP (الذكاء الاصطناعي القابل للتفسير)', 'تفسير SHAP (الذكاء الاصطناعي القابل للتفسير)') }}</span>
          </div>
          <h1 class="header-title">{{ i18n.pick('Détection Intelligente des Fraudes & Dérivations', 'الكشف الذكي عن الاحتيال والتوصيلات غير القانونية', 'الكشف الذكي على التحيل والتوصيلات غير القانونية') }}</h1>
          <p class="header-desc">
            {{ i18n.pick("Algorithme d'arbres de décision couplé aux valeurs de Shapley pour expliquer mathématiquement chaque suspicion de sous-comptage sur le réseau STEG.", 'خوارزمية أشجار القرار مع قيم شابلي لتفسير كل اشتباه في نقص تسجيل الاستهلاك على شبكة الشركة التونسية للكهرباء والغاز.', 'خوارزمية أشجار القرار مع قيم شابلي تفسّر كل شبهة نقص في تسجيل الاستهلاك على شبكة الستاغ.') }}
          </p>
        </div>
        <div class="stats-pills-row">
          <div class="pill-stat">
            <span class="lbl">{{ i18n.pick('Alertes Critiques :', 'تنبيهات حرجة:', 'تنبيهات خطيرة:') }}</span>
            <strong class="val text-coral">{{ fraudService.stats().critical }}</strong>
          </div>
          <div class="pill-stat">
            <span class="lbl">{{ i18n.pick('Pertes Estimées :', 'الفواقد المقدّرة:', 'الضياع المقدّر:') }}</span>
            <strong class="val text-sun">{{ fraudService.stats().totalLossTnd | number }} DT</strong>
          </div>
        </div>
      </div>

      <!-- Filtres de recherche -->
      <div class="filters-card glass-card">
        <div class="filter-controls">
          
          <div class="search-box">
            <span class="material-symbols-rounded">search</span>
            <input 
              type="text" 
              [placeholder]="i18n.pick('Rechercher par compteur (MTR-...), abonné ou gouvernorat...', 'ابحث برقم العداد (MTR-...) أو المشترك أو الولاية...', 'لوّج برقم العداد (MTR-...) ولا المشترك ولا الولاية...')"
              [(ngModel)]="searchQuery" 
            />
          </div>

          <div class="dropdowns-group">
            <select class="form-select" [(ngModel)]="severityFilter">
              <option value="ALL">{{ i18n.pick('Toutes les Gravités', 'كل درجات الخطورة', 'كل درجات الخطورة') }}</option>
              <option value="CRITIQUE">{{ i18n.pick('Critique (&gt; 80%)', 'حرج (&gt; 80%)', 'خطير (&gt; 80%)') }}</option>
              <option value="MOYENNE">{{ i18n.pick('Moyenne (65-80%)', 'متوسط (65-80%)', 'متوسط (65-80%)') }}</option>
              <option value="FAIBLE">{{ i18n.pick('Faible (&lt; 65%)', 'منخفض (&lt; 65%)', 'ضعيف (&lt; 65%)') }}</option>
            </select>

            <select class="form-select" [(ngModel)]="statusFilter">
              <option value="ALL">{{ i18n.pick('Tous les Statuts', 'كل الحالات', 'كل الحالات') }}</option>
              <option value="NOUVEAU">{{ i18n.pick('Nouveau', 'جديد', 'جديد') }}</option>
              <option value="EN_INSPECTION">{{ i18n.pick('En Inspection', 'قيد التفتيش', 'قيد التفقد') }}</option>
              <option value="VALIDE">{{ i18n.pick('Fraude Validée', 'احتيال مؤكّد', 'تحيل مؤكّد') }}</option>
              <option value="REJETE">{{ i18n.pick('Rejeté (Fausse Alerte)', 'مرفوض (إنذار خاطئ)', 'مرفوض (إنذار غالط)') }}</option>
            </select>
          </div>

        </div>
      </div>

      <!-- Disposition : Tableau des 50 Fraudes + Volet d'Explicabilité SHAP -->
      <div class="fraud-layout">
        
        <!-- Tableau des alertes -->
        <div class="table-column glass-card">
          <div class="table-responsive">
            <table class="volttn-table">
              <thead>
                <tr>
                  <th>{{ i18n.pick('Score SHAP', 'نتيجة SHAP', 'نتيجة SHAP') }}</th>
                  <th>{{ i18n.pick('Compteur', 'العداد', 'العداد') }}</th>
                  <th>{{ i18n.pick('Gouvernorat', 'الولاية', 'الولاية') }}</th>
                  <th>{{ i18n.pick('Chute kWh', 'انخفاض kWh', 'هبوط kWh') }}</th>
                  <th>{{ i18n.pick('Perte Estimée', 'الفاقد المقدّر', 'الضياع المقدّر') }}</th>
                  <th>{{ i18n.pick('Statut', 'الحالة', 'الحالة') }}</th>
                  <th>{{ i18n.pick('Action', 'الإجراء', 'الإجراء') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (alert of filteredAlerts(); track alert.id) {
                  <tr 
                    [class.selected]="selectedAlert()?.id === alert.id"
                    (click)="selectAlert(alert)"
                  >
                    <td>
                      <div class="score-badge" [ngClass]="getScoreClass(alert.suspicionScore)">
                        {{ alert.suspicionScore }}%
                      </div>
                    </td>
                    <td>
                      <strong>{{ alert.meterId }}</strong>
                      <div class="sub-cell">{{ alert.customerName }}</div>
                    </td>
                    <td>{{ alert.governorate }}</td>
                    <td>
                      <span class="drop-text text-coral">-{{ alert.kwhDropPercentage }}%</span>
                    </td>
                    <td><strong>{{ alert.estimatedLossTnd }} DT</strong></td>
                    <td>
                      <span class="glass-badge" [ngClass]="getStatusBadge(alert.status)">
                        {{ i18n.pick(alert.status === 'NOUVEAU' ? 'Nouveau' : alert.status === 'EN_INSPECTION' ? 'En Inspection' : alert.status === 'VALIDE' ? 'Fraude Validée' : alert.status === 'REJETE' ? 'Rejeté' : alert.status, alert.status === 'NOUVEAU' ? 'جديد' : alert.status === 'EN_INSPECTION' ? 'قيد التفتيش' : alert.status === 'VALIDE' ? 'احتيال مؤكّد' : alert.status === 'REJETE' ? 'مرفوض' : alert.status, alert.status === 'NOUVEAU' ? 'جديد' : alert.status === 'EN_INSPECTION' ? 'قيد التفقد' : alert.status === 'VALIDE' ? 'تحيل مؤكّد' : alert.status === 'REJETE' ? 'مرفوض' : alert.status) }}
                      </span>
                    </td>
                    <td>
                      <button class="btn-inspect" (click)="selectAlert(alert); $event.stopPropagation()">
                        {{ i18n.pick('Analyser SHAP', 'تحليل SHAP', 'حلّل SHAP') }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <!-- Volet d'Explication SHAP (Facteurs contributifs) -->
        <div class="shap-drawer glass-card">
          @if (selectedAlert(); as item) {
            <div class="shap-content animate-float">
              
              <div class="shap-header">
                <div class="badge-row">
                  <span class="glass-badge badge-coral">Score {{ item.suspicionScore }}%</span>
                  <span class="glass-badge badge-sun">{{ item.severity }}</span>
                </div>
                <h2 class="shap-title">{{ item.meterId }}</h2>
                <span class="shap-sub">{{ item.address }}, <strong>{{ item.governorate }}</strong></span>
              </div>

              <div class="anomaly-summary glass-panel">
                <span class="a-lbl">{{ i18n.pick("Type d'Anomalie Modélisée :", 'نوع الخلل المكتشف:', 'نوع الخلل المكتشف:') }}</span>
                <strong class="a-val">{{ item.anomalyType }}</strong>
                <div class="a-loss">{{ i18n.pick('Perte financière prévisionnelle :', 'الخسارة المالية المتوقعة:', 'الخسارة المالية المتوقعة:') }} <strong>{{ item.estimatedLossTnd }} DT</strong></div>
              </div>

              <!-- Barres horizontales d'explication SHAP -->
              <div class="shap-bars-section">
                <h3 class="bars-title">{{ i18n.pick('Décomposition des Facteurs SHAP', 'تحليل عوامل SHAP', 'تحليل عوامل SHAP') }}</h3>
                <p class="bars-sub">{{ i18n.pick("Contribution de chaque variable à la décision de l'algorithme :", 'مساهمة كل متغيّر في قرار الخوارزمية:', 'مساهمة كل متغيّر في قرار الخوارزمية:') }}</p>

                <div class="factors-list">
                  @for (factor of item.shapFactors; track factor.name) {
                    <div class="factor-row">
                      <div class="factor-header">
                        <span class="f-name">{{ factor.nameFr }}</span>
                        <span class="f-score">+{{ (factor.impactScore * 100) | number:'1.0-0' }} pts</span>
                      </div>
                      <div class="shap-bar-track">
                        <div 
                          class="shap-bar-fill" 
                          [style.width.%]="factor.impactScore * 130"
                        ></div>
                      </div>
                      <div class="f-desc">
                        <span>{{ i18n.pick('Observé :', 'الملاحَظ:', 'الملاحَظ:') }} <strong>{{ factor.observedValue }}</strong> ({{ i18n.pick('Réf:', 'المرجع:', 'المرجع:') }} {{ factor.referenceValue }})</span>
                      </div>
                    </div>
                  }
                </div>
              </div>

              @if (item.inspectorNotes) {
                <div class="inspector-notes-box">
                  <span class="n-caption">{{ i18n.pick('Note de mission :', 'ملاحظة المهمة:', 'ملاحظة المهمة:') }}</span>
                  <p class="n-text">{{ item.inspectorNotes }}</p>
                </div>
              }

              <!-- Boutons d'Action Opérateur -->
              <div class="shap-actions">
                <button class="btn-primary" (click)="validateFraud(item.id)">
                  <span class="material-symbols-rounded">gavel</span>
                  <span>{{ i18n.pick('Confirmer la Fraude', 'تأكيد الاحتيال', 'أكّد التحيل') }}</span>
                </button>
                <button class="btn-sky" (click)="requestInspection(item.id)">
                  <span class="material-symbols-rounded">build</span>
                  <span>{{ i18n.pick('Dépêcher Contrôleur', 'إرسال مراقب', 'ابعث مراقب') }}</span>
                </button>
                <button class="btn-secondary" (click)="rejectFraud(item.id)">
                  <span class="material-symbols-rounded">close</span>
                  <span>{{ i18n.pick('Fausse Alerte', 'إنذار خاطئ', 'إنذار غالط') }}</span>
                </button>
              </div>

            </div>
          } @else {
            <div class="empty-selection">
              <span class="material-symbols-rounded empty-icon">pie_chart</span>
              <h3>{{ i18n.pick('Sélectionnez une Alerte', 'اختر تنبيهاً', 'اختار تنبيه') }}</h3>
              <p>{{ i18n.pick("Cliquez sur un compteur dans le tableau pour visualiser l'explication factorielle SHAP.", 'اضغط على عداد في الجدول لعرض تفسير عوامل SHAP.', 'اضغط على عداد في الجدول باش تشوف تفسير عوامل SHAP.') }}</p>
            </div>
          }
        </div>

      </div>

    </div>
  `,
  styles: [`
    .fraud-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
      padding-bottom: 50px;
    }

    .fraud-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 26px 30px;
      border-radius: var(--radius-xl);
      gap: 20px;
      flex-wrap: wrap;
    }

    .badge-row {
      display: flex;
      gap: 8px;
      margin-bottom: 8px;
    }

    .header-title {
      font-size: 26px;
      font-weight: 900;
      color: var(--text-main);
      margin-bottom: 6px;
    }

    .header-desc {
      font-size: 14px;
      color: var(--text-muted);
      max-width: 650px;
    }

    .stats-pills-row {
      display: flex;
      gap: 12px;
    }

    .pill-stat {
      padding: 10px 16px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.9);
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;

      .lbl { font-size: 11px; color: var(--text-muted); font-weight: 700; }
      .val { font-size: 18px; font-weight: 900; }
    }

    .filters-card {
      padding: 16px 20px;
      border-radius: var(--radius-lg);
    }

    .filter-controls {
      display: flex;
      justify-content: space-between;
      gap: 16px;
      flex-wrap: wrap;
    }

    .search-box {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      background: rgba(255, 255, 255, 0.9);
      border: 1.5px solid rgba(29, 53, 87, 0.1);
      border-radius: var(--radius-full);
      width: 360px;
      max-width: 100%;

      .material-symbols-rounded { color: var(--text-light); }
      input {
        border: none;
        outline: none;
        background: transparent;
        font-size: 13.5px;
        width: 100%;
      }
    }

    .dropdowns-group {
      display: flex;
      gap: 10px;
      .form-select { width: 180px; }
    }

    /* Layout */
    .fraud-layout {
      display: grid;
      grid-template-columns: 1fr 420px;
      gap: 24px;
    }

    .table-column {
      padding: 20px;
      border-radius: var(--radius-xl);
      max-height: 720px;
      overflow-y: auto;
    }

    .volttn-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;

      th {
        text-align: left;
        padding: 12px 14px;
        color: var(--text-muted);
        font-weight: 800;
        border-bottom: 2px solid rgba(29, 53, 87, 0.08);
      }

      td {
        padding: 12px 14px;
        color: var(--text-main);
        border-bottom: 1px solid rgba(29, 53, 87, 0.05);
      }

      tr {
        cursor: pointer;
        transition: background var(--transition-fast);
        &:hover td { background: rgba(255, 255, 255, 0.6); }
        &.selected td { background: rgba(255, 183, 3, 0.12); }
      }
    }

    .score-badge {
      display: inline-flex;
      padding: 4px 10px;
      border-radius: var(--radius-full);
      font-weight: 900;
      font-size: 12px;

      &.score-critical { background: var(--alert-coral-light); color: var(--alert-coral); }
      &.score-medium { background: var(--sun-light); color: #B36800; }
      &.score-low { background: var(--nature-light); color: var(--nature-green); }
    }

    .sub-cell {
      font-size: 11px;
      color: var(--text-light);
    }

    .drop-text { font-weight: 800; }

    .btn-inspect {
      padding: 5px 12px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.9);
      border: 1px solid var(--sky-blue);
      color: var(--sky-deep);
      font-weight: 700;
      font-size: 11.5px;
      cursor: pointer;
      &:hover { background: var(--sky-blue); color: #FFFFFF; }
    }

    /* SHAP Drawer */
    .shap-drawer {
      padding: 24px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
    }

    .shap-content {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .shap-title {
      font-size: 20px;
      font-weight: 900;
      color: var(--text-main);
    }

    .shap-sub {
      font-size: 12.5px;
      color: var(--text-light);
    }

    .anomaly-summary {
      padding: 14px;
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .a-lbl { font-size: 11px; color: var(--text-muted); font-weight: 700; }
    .a-val { font-size: 13.5px; color: var(--text-main); }
    .a-loss { font-size: 12.5px; color: var(--sun-amber); margin-top: 4px; }

    .shap-bars-section {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .bars-title {
      font-size: 15px;
      font-weight: 800;
      color: var(--text-main);
    }

    .bars-sub {
      font-size: 12px;
      color: var(--text-light);
    }

    .factors-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .factor-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .factor-header {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      font-weight: 700;
      color: var(--text-main);
      .f-score { color: var(--alert-coral); font-weight: 800; }
    }

    .shap-bar-track {
      width: 100%;
      height: 8px;
      background: rgba(29, 53, 87, 0.08);
      border-radius: var(--radius-full);
      overflow: hidden;
    }

    .shap-bar-fill {
      height: 100%;
      background: linear-gradient(to right, var(--sun-gold), var(--alert-coral));
      border-radius: var(--radius-full);
    }

    .f-desc {
      font-size: 11px;
      color: var(--text-muted);
    }

    .inspector-notes-box {
      font-size: 12px;
      background: rgba(255, 251, 242, 0.85);
      border-left: 3px solid var(--sun-amber);
      padding: 8px 12px;
      border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
      .n-caption { font-weight: 800; color: #A35C00; }
      .n-text { color: var(--text-muted); }
    }

    .shap-actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 8px;
      button { width: 100%; font-size: 13px; padding: 10px; }
    }

    .empty-selection {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      height: 360px;
      color: var(--text-muted);

      .empty-icon { font-size: 56px; color: var(--sun-gold); margin-bottom: 12px; }
      h3 { font-size: 18px; color: var(--text-main); margin-bottom: 4px; }
      p { font-size: 13px; max-width: 280px; }
    }

    @media (max-width: 992px) {
      .fraud-layout { grid-template-columns: 1fr; }
    }
  `]
})
export class FraudComponent {
  i18n = inject(I18nService);
  fraudService = inject(FraudService);
  notifService = inject(NotificationService);

  searchQuery = '';
  severityFilter = 'ALL';
  statusFilter = 'ALL';

  selectedAlert = signal<FraudAlert | null>(this.fraudService.alerts()[0]);

  selectAlert(alert: FraudAlert): void {
    this.selectedAlert.set(alert);
  }

  filteredAlerts(): FraudAlert[] {
    const q = this.searchQuery.trim().toLowerCase();
    const sev = this.severityFilter;
    const st = this.statusFilter;

    return this.fraudService.alerts().filter(a => {
      const matchQ = !q || a.meterId.toLowerCase().includes(q) || a.governorate.toLowerCase().includes(q) || a.customerName.toLowerCase().includes(q);
      const matchSev = sev === 'ALL' || a.severity === sev;
      const matchSt = st === 'ALL' || a.status === st;
      return matchQ && matchSev && matchSt;
    });
  }

  getScoreClass(score: number): string {
    if (score >= 80) return 'score-critical';
    if (score >= 65) return 'score-medium';
    return 'score-low';
  }

  getStatusBadge(status: FraudStatus): string {
    switch (status) {
      case 'VALIDE': return 'badge-coral';
      case 'EN_INSPECTION': return 'badge-sun';
      case 'REJETE': return 'badge-nature';
      default: return 'badge-sky';
    }
  }

  validateFraud(id: string): void {
    this.fraudService.validateFraud(id);
    this.notifService.showToast(this.i18n.pick('Fraude Validée', 'تم تأكيد الاحتيال', 'تأكّد التحيل'), this.i18n.pick('Dossier transmis au contentieux régional.', 'تمت إحالة الملف إلى الشؤون القانونية الجهوية.', 'تحال الملف للشؤون القانونية الجهوية.'), 'ALERT');
  }

  rejectFraud(id: string): void {
    this.fraudService.rejectFraud(id);
    this.notifService.showToast(this.i18n.pick('Fausse Alerte Classée', 'تم تصنيف التنبيه على أنه خاطئ', 'تصنّف التنبيه غالط'), this.i18n.pick('Le compteur a été rétabli au statut nominal.', 'أُعيد العداد إلى حالته الطبيعية.', 'رجع العداد لحالته العادية.'), 'SUCCESS');
  }

  requestInspection(id: string): void {
    this.fraudService.requestInspection(id);
    this.notifService.showToast(this.i18n.pick('Inspection Demandée', 'تم طلب التفتيش', 'تطلب التفقد'), this.i18n.pick("Ordre de mission envoyé à l'équipe régionale.", 'أُرسل أمر المهمة إلى الفريق الجهوي.', 'تبعث أمر المهمة للفريق الجهوي.'), 'INFO');
  }
}
