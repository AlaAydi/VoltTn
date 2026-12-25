import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OutageService } from '../../../core/services/outage.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { I18nService } from '../../../core/services/i18n.service';
import { FraudService } from '../../../core/services/fraud.service';
import { OutageReport, OutageStatus } from '../../../models/outage.model';
import { FraudAlert } from '../../../models/fraud.model';
import { Tilt3dDirective } from '../../../shared/directives/tilt-3d.directive';

export interface MaintenanceTask {
  id: string;
  equipment: string;
  equipmentType: string;
  governorate: string;
  district: string;
  plannedDate: string;
  priority: 'HAUTE' | 'MOYENNE' | 'FAIBLE';
  status: 'PLANIFIE' | 'EN_COURS' | 'VALIDE';
  description: string;
}

@Component({
  selector: 'app-technicien-interventions',
  standalone: true,
  imports: [CommonModule, FormsModule, Tilt3dDirective],
  template: `
    <div class="tech-page">
      
      <!-- En-tête Espace Technicien Mobile & Réactif -->
      <div class="tech-header glass-card animate-float">
        <div class="header-content">
          <div class="badge-row">
            <span class="glass-badge badge-sun">
              <span class="material-symbols-rounded">engineering</span>
              {{ i18n.pick('Équipe d’intervention rapide STEG', 'فريق التدخل السريع من STEG', 'فريق التدخّل السريع متاع الستاغ') }}
            </span>
            <span class="glass-badge badge-sky">{{ i18n.pick('District Nord-Est & Grand Tunis', 'منطقة الشمال الشرقي وتونس الكبرى', 'منطقة الشمال الشرقي وتونس الكبرى') }}</span>
            <span class="glass-badge badge-nature">{{ i18n.pick('Agent actif :', 'الفني النشط:', 'التقني النشيط:') }} {{ authService.currentUser()?.name }}</span>
          </div>
          <h1 class="header-title">{{ i18n.pick('Console terrain & ordres de mission', 'لوحة الميدان وأوامر المهام', 'لوحة الميدان ومهام التدخل') }}</h1>
          <p class="header-desc">
            {{ i18n.pick('Interventions sur les pannes, contrôles anti-fraude des compteurs et maintenance préventive.', 'التدخل لإصلاح الأعطال، ومراقبة العدادات المشبوهة، والصيانة الوقائية.', 'التدخل لإصلاح الأعطاب، ومراقبة العدادات المشبوهة، والصيانة الوقائية.') }}
          </p>
        </div>
        <div class="status-counters">
          <div class="count-box coral">
            <span class="c-val">{{ countPending() }}</span>
            <span class="c-label">{{ i18n.pick('À prendre en charge', 'بانتظار التدخل', 'يستنى التدخل') }}</span>
          </div>
          <div class="count-box sun">
            <span class="c-val">{{ countInProgress() }}</span>
            <span class="c-label">{{ i18n.pick('En cours de réparation', 'قيد الإصلاح', 'قاعدة تتصلّح') }}</span>
          </div>
          <div class="count-box sky">
            <span class="c-val">{{ pendingInspections().length }}</span>
            <span class="c-label">{{ i18n.pick('Inspections des compteurs', 'فحص العدادات', 'تفقد العدادات') }}</span>
          </div>
          <div class="count-box nature">
            <span class="c-val">{{ countResolved() }}</span>
            <span class="c-label">{{ i18n.pick('Résolus aujourd’hui', 'تم حلها اليوم', 'تصلحت اليوم') }}</span>
          </div>
        </div>
      </div>

      <!-- Navigation par Onglets Technicien -->
      <div class="filter-bar glass-card">
        <div class="tab-filters">
          <button 
            class="tab-btn" 
            [class.active]="currentTechTab() === 'interventions'" 
            (click)="currentTechTab.set('interventions')"
          >
            <span class="material-symbols-rounded">power_off</span>
            <span>{{ i18n.pick('Missions de dépannage réseau', 'مهام إصلاح الشبكة', 'مهام تصليح الشبكة') }} ({{ myInterventions().length }})</span>
          </button>
          <button 
            class="tab-btn" 
            [class.active]="currentTechTab() === 'inspections'" 
            (click)="currentTechTab.set('inspections')"
          >
            <span class="material-symbols-rounded">policy</span>
            <span>{{ i18n.pick('Inspection des compteurs suspects', 'فحص العدادات المشبوهة', 'تفقد العدادات المشبوهة') }} ({{ pendingInspections().length }})</span>
          </button>
          <button 
            class="tab-btn" 
            [class.active]="currentTechTab() === 'maintenance'" 
            (click)="currentTechTab.set('maintenance')"
          >
            <span class="material-symbols-rounded">build_circle</span>
            <span>{{ i18n.pick('Planning de maintenance préventive', 'جدول الصيانة الوقائية', 'برنامج الصيانة الوقائية') }} ({{ maintenanceTasks().length }})</span>
          </button>
        </div>
      </div>

      <!-- ONGLET 1 : MISSIONS DÉPANNAGE RÉSEAU -->
      @if (currentTechTab() === 'interventions') {
        <div class="sub-filter-row">
          <div class="pill-group">
            <button class="pill" [class.active]="activeSubTab() === 'ALL'" (click)="activeSubTab.set('ALL')">{{ i18n.pick('Tous', 'الكل', 'الكل') }} ({{ myInterventions().length }})</button>
            <button class="pill coral" [class.active]="activeSubTab() === 'SIGNALE'" (click)="activeSubTab.set('SIGNALE')">{{ i18n.pick('Non démarrées', 'لم تبدأ', 'ما بداتش') }} ({{ countPending() }})</button>
            <button class="pill sun" [class.active]="activeSubTab() === 'EN_COURS'" (click)="activeSubTab.set('EN_COURS')">{{ i18n.pick('En cours', 'قيد التنفيذ', 'قاعدة تتنفذ') }} ({{ countInProgress() }})</button>
            <button class="pill nature" [class.active]="activeSubTab() === 'RESOLU'" (click)="activeSubTab.set('RESOLU')">{{ i18n.pick('Résolues', 'تم حلها', 'تصلحت') }} ({{ countResolved() }})</button>
          </div>
        </div>

        <div class="interventions-grid">
          @for (item of filteredInterventions(); track item.id) {
            <div class="intervention-card glass-card" appTilt3d [maxTilt]="6">
              
              <div class="card-top">
                <div class="ref-group">
                  <span class="ref-badge">{{ item.reference }}</span>
                  <span class="type-tag">{{ formatType(item.type) }}</span>
                </div>
                <span class="glass-badge" [ngClass]="'badge-' + getSeverityColor(item.severity)">
                  {{ translateStatus(item.severity) }}
                </span>
              </div>

              <div class="location-group">
                <span class="material-symbols-rounded loc-icon">location_on</span>
                <div>
                  <h3 class="loc-address">{{ item.address }}</h3>
                  <span class="loc-gov">{{ item.district }}, <strong>{{ item.governorate }}</strong></span>
                </div>
              </div>

              <div class="details-list">
                <div class="detail-row">
                  <span class="d-label">{{ i18n.pick('Abonnés touchés :', 'الحرفاء المتضررون:', 'الحرفاء المتضررين:') }}</span>
                  <span class="d-val text-coral font-bold">{{ item.affectedCustomers | number }}</span>
                </div>
                <div class="detail-row">
                  <span class="d-label">{{ i18n.pick('Signalé le :', 'تاريخ البلاغ:', 'تاريخ البلاغ:') }}</span>
                  <span class="d-val">{{ item.reportedAt }}</span>
                </div>
                <div class="detail-row">
                  <span class="d-label">{{ i18n.pick('Rétablissement estimé :', 'موعد عودة الكهرباء المتوقع:', 'الوقت المتوقع لرجوع الضو:') }}</span>
                  <span class="d-val highlight">{{ item.estimatedResolution }}</span>
                </div>
              </div>

              <!-- Notes techniques actuelles -->
              <div class="notes-box">
                <span class="notes-caption">{{ i18n.pick('Diagnostic / Notes :', 'التشخيص / ملاحظات:', 'التشخيص / ملاحظات:') }}</span>
                <p class="notes-text">{{ item.notes }}</p>
              </div>

              <!-- Actions du Technicien -->
              <div class="action-footer">
                @if (item.status === 'SIGNALE') {
                  <div class="status-action-row">
                    <button class="btn-primary btn-full" (click)="updateStatus(item, 'EN_COURS')">
                      <span class="material-symbols-rounded">play_arrow</span>
                      <span>{{ i18n.pick('Prendre en charge et se rendre sur place', 'تولي المهمة والتوجه إلى الموقع', 'خوذ المهمة وامشي للموقع') }}</span>
                    </button>
                    <button class="btn-secondary btn-icon-only" (click)="showItinerary(item)" [title]="i18n.pick('Voir l’itinéraire', 'عرض المسار', 'شوف الطريق')">
                      <span class="material-symbols-rounded">near_me</span>
                    </button>
                  </div>
                } @else if (item.status === 'EN_COURS') {
                  <div class="status-action-row">
                    <button class="btn-nature btn-half" (click)="openResolveDialog(item)">
                      <span class="material-symbols-rounded">check_circle</span>
                      <span>{{ i18n.pick('Clôturer (résolu)', 'إنهاء المهمة (تم الحل)', 'سكّر المهمة (تصلحت)') }}</span>
                    </button>
                    <button class="btn-secondary btn-half" (click)="showItinerary(item)">
                      <span class="material-symbols-rounded">navigation</span>
                      <span>{{ i18n.pick('Itinéraire GPS', 'مسار GPS', 'طريق GPS') }}</span>
                    </button>
                  </div>
                } @else {
                  <div class="resolved-banner">
                    <span class="material-symbols-rounded check-icon">verified</span>
                    <span>{{ i18n.pick('Intervention terminée • courant rétabli', 'انتهى التدخل • عادت الكهرباء', 'وفى التدخل • رجع الضو') }}</span>
                  </div>
                }
              </div>

            </div>
          }
        </div>
      }

      <!-- ONGLET 2 : INSPECTIONS DE COMPTEURS SUSPECTS (ANTI-FRAUDE) -->
      @if (currentTechTab() === 'inspections') {
        <div class="inspections-list-container">
          <div class="section-notice glass-card">
            <span class="material-symbols-rounded text-coral">policy</span>
            <p>
              Ces ordres d'inspection ont été déclenchés par les analystes STEG suite à un score d'explicabilité SHAP élevé (chute brutale ou dérivation). Réalisez le contrôle physique du scellé et saisissez le constat.
            </p>
          </div>

          <div class="inspections-grid">
            @for (alert of pendingInspections(); track alert.id) {
              <div class="inspection-card glass-card" appTilt3d [maxTilt]="6">
                <div class="card-top">
                  <div>
                    <span class="ref-badge">{{ alert.meterId }}</span>
                    <h3 class="client-name">{{ alert.customerName }}</h3>
                    <span class="client-addr">{{ alert.address }}, <strong>{{ alert.governorate }}</strong></span>
                  </div>
                  <span class="score-pill coral">Score SHAP {{ alert.suspicionScore }}%</span>
                </div>

                <div class="anomaly-box">
                  <span class="lbl">{{ i18n.pick('Suspicion IA :', 'اشتباه الذكاء الاصطناعي:', 'اشتباه الذكاء الاصطناعي:') }}</span>
                  <strong class="val text-coral">{{ translateStatus(alert.anomalyType) }}</strong>
                </div>

                <div class="shap-mini-tags">
                  @for (factor of alert.shapFactors; track factor.name) {
                    <span class="mini-factor-tag">{{ factor.nameFr }} : {{ factor.observedValue }}</span>
                  }
                </div>

                <button class="btn-primary btn-full" (click)="openInspectionForm(alert)">
                  <span class="material-symbols-rounded">fact_check</span>
                  <span>{{ i18n.pick('Saisir le résultat de l’inspection', 'إدخال نتيجة الفحص الميداني', 'دخل نتيجة التفقد الميداني') }}</span>
                </button>
              </div>
            }
          </div>
        </div>
      }

      <!-- ONGLET 3 : PLANNING MAINTENANCE PRÉVENTIVE (BONUS) -->
      @if (currentTechTab() === 'maintenance') {
        <div class="maintenance-container glass-card">
          <div class="table-title-row">
            <div>
              <h2 class="card-title">{{ i18n.pick('Planning des interventions de maintenance', 'جدول تدخلات الصيانة', 'برنامج تدخلات الصيانة') }}</h2>
              <p class="card-sub">{{ i18n.pick('Postes de transformation, isolateurs et élagage de protection du réseau.', 'محطات التحويل والعوازل وتشذيب الأشجار لحماية الشبكة.', 'محطات التحويل والعوازل وقصّ الأغصان لحماية الشبكة.') }}</p>
            </div>
            <button class="btn-primary" (click)="validateMaintenancePlan()">
              <span class="material-symbols-rounded">check</span>
              <span>{{ i18n.pick('Valider le planning', 'تأكيد الجدول', 'أكد البرنامج') }}</span>
            </button>
          </div>

          <div class="table-responsive">
            <table class="volttn-table">
              <thead>
                <tr>
                  <th>{{ i18n.pick('Équipement', 'المعدات', 'المعدات') }}</th>
                  <th>{{ i18n.pick('Gouvernorat / District', 'الولاية / المنطقة', 'الولاية / المنطقة') }}</th>
                  <th>{{ i18n.pick('Date prévue', 'التاريخ المقرر', 'التاريخ المبرمج') }}</th>
                  <th>{{ i18n.pick('Description', 'الوصف', 'الوصف') }}</th>
                  <th>{{ i18n.pick('Priorité', 'الأولوية', 'الأولوية') }}</th>
                  <th>{{ i18n.pick('Statut', 'الحالة', 'الحالة') }}</th>
                  <th>{{ i18n.pick('Action', 'الإجراء', 'الإجراء') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (m of maintenanceTasks(); track m.id) {
                  <tr>
                    <td><strong>{{ m.equipment }}</strong> <br><small class="text-muted">{{ m.equipmentType }}</small></td>
                    <td>{{ m.governorate }} ({{ m.district }})</td>
                    <td>{{ m.plannedDate }}</td>
                    <td>{{ m.description }}</td>
                    <td>
                      <span class="glass-badge" [ngClass]="m.priority === 'HAUTE' ? 'badge-coral' : (m.priority === 'MOYENNE' ? 'badge-sun' : 'badge-nature')">
                        {{ translateStatus(m.priority) }}
                      </span>
                    </td>
                    <td>
                      <span class="glass-badge" [ngClass]="m.status === 'VALIDE' ? 'badge-nature' : (m.status === 'EN_COURS' ? 'badge-sun' : 'badge-sky')">
                        {{ translateStatus(m.status) }}
                      </span>
                    </td>
                    <td>
                      @if (m.status !== 'VALIDE') {
                        <button class="btn-mini-action" (click)="markMaintenanceDone(m)">{{ i18n.pick('Terminer', 'إنهاء', 'وفّي') }}</button>
                      } @else {
                        <span class="text-nature font-bold">✓ {{ i18n.pick('Conforme', 'مطابق', 'مطابق') }}</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <!-- DIALOGUE MODAL : CLÔTURE D'INTERVENTION PANNE -->
      @if (selectedForResolve()) {
        <div class="modal-backdrop">
          <div class="resolve-modal glass-card animate-float">
            <div class="modal-header">
              <h2 class="modal-title">{{ i18n.pick('Rapport de clôture d’intervention', 'تقرير إنهاء التدخل', 'تقرير إنهاء التدخل') }}</h2>
              <button class="btn-close" (click)="selectedForResolve.set(null)">✕</button>
            </div>
            <div class="modal-body">
              <p class="modal-sub">
                {{ i18n.pick('Incident :', 'العطب:', 'العطب:') }} <strong>{{ selectedForResolve()?.reference }}</strong> — {{ selectedForResolve()?.address }}
              </p>
              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Cause constatée sur place :', 'سبب العطب في الموقع:', 'سبب العطب في الموقع:') }}</label>
                <select class="form-select" [(ngModel)]="resolveRootCause">
                  <option value="FUSIBLE_MT_GRILLE">{{ i18n.pick('Fusible moyenne tension 30 kV grillé', 'احتراق منصهر الجهد المتوسط 30 kV', 'تحرق منصهر الجهد المتوسط 30 kV') }}</option>
                  <option value="CABLE_ARRACHE">{{ i18n.pick('Câble aérien arraché par le vent ou un engin', 'كابل هوائي مقطوع بسبب الرياح أو آلة', 'كابل هوائي تقطع بالريح ولا بآلة') }}</option>
                  <option value="SURCHAUFFE_TRANSFO">{{ i18n.pick('Surchauffe de l’enroulement du transformateur', 'ارتفاع حرارة ملف المحول', 'سخانة زايدة في ملف المحول') }}</option>
                  <option value="ISOLATEUR_DEGRADE">{{ i18n.pick('Isolateur céramique fissuré / court-circuit', 'عازل خزفي متشقق / تماس كهربائي', 'عازل خزفي مشقوق / تماس كهربائي') }}</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Rapport technique de réparation :', 'التقرير الفني للإصلاح:', 'التقرير الفني للتصليح:') }}</label>
                <textarea 
                  class="form-textarea" 
                  rows="3" 
                  [(ngModel)]="resolutionNotes"
                  [placeholder]="i18n.pick('Ex : Remplacement du fusible MT 100 A, nettoyage du transformateur et remise sous tension.', 'مثال: استبدال منصهر 100A وتنظيف المحول وإعادة تشغيله.', 'مثال: تبديل منصهر 100A، تنظيف المحول وإرجاع التيار.')"
                ></textarea>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn-secondary" (click)="selectedForResolve.set(null)">{{ i18n.pick('Annuler', 'إلغاء', 'بطّل') }}</button>
              <button class="btn-nature" (click)="confirmResolution()">
                <span class="material-symbols-rounded">check</span>
                <span>{{ i18n.pick('Valider et rétablir le courant', 'تأكيد وإعادة الكهرباء', 'أكد ورجّع الضو') }}</span>
              </button>
            </div>
          </div>
        </div>
      }

      <!-- DIALOGUE MODAL : FORMULAIRE D'INSPECTION COMPTEUR -->
      @if (selectedForInspection()) {
        <div class="modal-backdrop">
          <div class="resolve-modal glass-card animate-float">
            <div class="modal-header">
              <h2 class="modal-title">{{ i18n.pick('Rapport d’inspection du compteur STEG', 'تقرير فحص عداد STEG', 'تقرير تفقد عداد الستاغ') }}</h2>
              <button class="btn-close" (click)="selectedForInspection.set(null)">✕</button>
            </div>
            <div class="modal-body">
              <p class="modal-sub">
                {{ i18n.pick('Compteur :', 'العداد:', 'العداد:') }} <strong>{{ selectedForInspection()?.meterId }}</strong> — {{ selectedForInspection()?.customerName }}
              </p>

              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Index relevé sur le compteur (kWh) :', 'القراءة الفعلية للعداد (kWh):', 'القراءة الفعلية للعداد (kWh):') }}</label>
                <input type="number" class="form-input" [(ngModel)]="inspectionIndex" [placeholder]="i18n.pick('Ex : 48920', 'مثال: 48920', 'مثال: 48920')" />
              </div>

              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Résultat de l’inspection physique :', 'نتيجة الفحص الميداني:', 'نتيجة التفقد الميداني:') }}</label>
                <select class="form-select" [(ngModel)]="inspectionResult">
                  <option value="FRAUDE_DERIVATION">{{ i18n.pick('Fraude confirmée : dérivation clandestine', 'احتيال مؤكد: توصيل غير قانوني', 'تحيل مؤكد: توصيل غير قانوني') }}</option>
                  <option value="FRAUDE_AIMANT">{{ i18n.pick('Fraude confirmée : perturbation par aimant', 'احتيال مؤكد: تلاعب بمغناطيس', 'تحيل مؤكد: تلاعب بمغناطيس') }}</option>
                  <option value="COMPTEUR_DEFECTUEUX">{{ i18n.pick('Pas de fraude : compteur défectueux à remplacer', 'لا يوجد احتيال: العداد معطل ويجب استبداله', 'ما فماش تحيل: العداد معطوب ولازم يتبدل') }}</option>
                  <option value="CONFORME">{{ i18n.pick('Conforme : aucune anomalie constatée', 'مطابق: لم يتم رصد أي خلل', 'مطابق: ما تلقى حتى خلل') }}</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Observations de l’agent de terrain :', 'ملاحظات الفني الميداني:', 'ملاحظات التقني الميداني:') }}</label>
                <textarea class="form-textarea" rows="2" [(ngModel)]="inspectionNotes" [placeholder]="i18n.pick('Détails du scellé et de l’installation…', 'تفاصيل الختم والتركيب…', 'تفاصيل الختم والتركيب…')"></textarea>
              </div>

              <div class="photo-mock-row">
                <span class="material-symbols-rounded text-sky">photo_camera</span>
                <span>{{ i18n.pick('Photo du scellé et du disjoncteur (capture mobile)', 'صورة للختم وقاطع الدائرة (التقاط بالهاتف)', 'تصويرة للختم والقاطع (بالتليفون)') }}</span>
              </div>
            </div>
            <div class="modal-footer">
              <button class="btn-secondary" (click)="selectedForInspection.set(null)">{{ i18n.pick('Annuler', 'إلغاء', 'بطّل') }}</button>
              <button class="btn-primary" (click)="confirmInspection()">
                <span class="material-symbols-rounded">verified</span>
                <span>{{ i18n.pick('Transmettre le rapport à la STEG', 'إرسال التقرير إلى STEG', 'ابعث التقرير للستاغ') }}</span>
              </button>
            </div>
          </div>
        </div>
      }

    </div>
  `,
  styles: [`
    .tech-page {
      display: flex;
      flex-direction: column;
      gap: 22px;
      padding-bottom: 50px;
    }

    .tech-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 24px 30px;
      border-radius: var(--radius-xl);
      gap: 20px;
      flex-wrap: wrap;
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
      font-size: 14px;
      color: var(--text-muted);
      max-width: 600px;
    }

    .status-counters {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }

    .count-box {
      padding: 12px 16px;
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      align-items: center;
      background: rgba(255, 255, 255, 0.95);
      box-shadow: var(--shadow-sm);
      min-width: 110px;

      .c-val {
        font-family: var(--font-title);
        font-size: 24px;
        font-weight: 900;
      }
      .c-label {
        font-size: 11px;
        color: var(--text-muted);
        text-align: center;
        font-weight: 600;
      }

      &.coral .c-val { color: var(--alert-coral); }
      &.sun .c-val { color: var(--sun-amber); }
      &.sky .c-val { color: var(--sky-ocean); }
      &.nature .c-val { color: var(--nature-green); }
    }

    /* Tabs */
    .filter-bar {
      padding: 10px 16px;
      border-radius: var(--radius-lg);
    }

    .tab-filters {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .tab-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(29, 53, 87, 0.1);
      background: rgba(255, 255, 255, 0.85);
      color: var(--text-muted);
      font-weight: 800;
      font-size: 13px;
      cursor: pointer;
      transition: all var(--transition-fast);

      .material-symbols-rounded { font-size: 18px; }

      &:hover { color: var(--text-main); }
      &.active {
        background: var(--text-main);
        color: #FFFFFF;
        border-color: transparent;
        box-shadow: var(--shadow-sm);
      }
    }

    .sub-filter-row {
      display: flex;
      justify-content: flex-start;
    }

    .pill-group {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .pill {
      padding: 6px 14px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(29, 53, 87, 0.1);
      background: rgba(255, 255, 255, 0.9);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      color: var(--text-muted);

      &.active {
        background: var(--sun-gradient);
        color: #FFFFFF;
        border-color: transparent;
      }
      &.coral.active { background: linear-gradient(135deg, #FF6B6B 0%, #D90429 100%); }
      &.sun.active { background: var(--sun-gradient); }
      &.nature.active { background: var(--nature-gradient); }
    }

    /* Interventions Grid */
    .interventions-grid, .inspections-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
      gap: 20px;
    }

    .intervention-card, .inspection-card {
      padding: 22px;
      border-radius: var(--radius-lg);
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .card-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }

    .ref-group {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .ref-badge {
      font-size: 12px;
      font-weight: 900;
      color: var(--sun-amber);
    }

    .type-tag {
      font-size: 11px;
      font-weight: 700;
      background: rgba(29, 53, 87, 0.08);
      padding: 2px 8px;
      border-radius: var(--radius-full);
      color: var(--text-main);
    }

    .location-group {
      display: flex;
      gap: 10px;
      align-items: flex-start;

      .loc-icon {
        color: var(--alert-coral);
        font-size: 22px;
        margin-top: 2px;
      }
    }

    .loc-address {
      font-size: 15px;
      font-weight: 800;
      color: var(--text-main);
      line-height: 1.3;
    }

    .loc-gov {
      font-size: 12px;
      color: var(--text-light);
    }

    .details-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      background: rgba(255, 251, 242, 0.7);
      padding: 10px 14px;
      border-radius: var(--radius-sm);
    }

    .detail-row {
      display: flex;
      justify-content: space-between;
      font-size: 12.5px;
      .d-label { color: var(--text-muted); }
      .d-val {
        color: var(--text-main);
        &.highlight { color: var(--sun-amber); font-weight: 700; }
      }
    }

    .notes-box {
      font-size: 12px;
      color: var(--text-muted);
      border-left: 3px solid var(--sun-gold);
      padding-left: 10px;
      line-height: 1.4;
      .notes-caption { font-weight: 700; color: var(--text-main); display: block; margin-bottom: 2px; }
    }

    .action-footer {
      margin-top: auto;
      padding-top: 8px;
    }

    .status-action-row {
      display: flex;
      gap: 8px;
    }

    .btn-full { width: 100%; }
    .btn-half { flex: 1; }
    .btn-icon-only { width: 44px; padding: 0; display: flex; align-items: center; justify-content: center; }

    .resolved-banner {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-radius: var(--radius-md);
      background: var(--nature-light);
      color: var(--nature-green);
      font-weight: 800;
      font-size: 13px;
      .check-icon { font-size: 20px; }
    }

    /* Inspections */
    .section-notice {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 16px 20px;
      border-radius: var(--radius-lg);
      margin-bottom: 20px;
      background: rgba(255, 255, 255, 0.95);
      border: 1.5px solid var(--alert-coral);
      p { font-size: 13.5px; color: var(--text-main); line-height: 1.4; }
      .material-symbols-rounded { font-size: 32px; flex-shrink: 0; }
    }

    .client-name { font-size: 15px; font-weight: 800; color: var(--text-main); margin-top: 2px; }
    .client-addr { font-size: 12px; color: var(--text-muted); }

    .score-pill {
      font-size: 11.5px;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: var(--radius-full);
      &.coral { background: var(--alert-coral-light); color: var(--alert-coral); }
    }

    .anomaly-box {
      font-size: 12.5px;
      background: rgba(255, 240, 240, 0.6);
      padding: 8px 12px;
      border-radius: var(--radius-sm);
      .lbl { color: var(--text-muted); margin-right: 6px; }
    }

    .shap-mini-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .mini-factor-tag {
      font-size: 10.5px;
      font-weight: 700;
      background: rgba(29, 53, 87, 0.06);
      color: var(--text-muted);
      padding: 3px 8px;
      border-radius: var(--radius-full);
    }

    /* Maintenance Table */
    .maintenance-container {
      padding: 24px;
      border-radius: var(--radius-xl);
    }

    .table-title-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 16px;
    }

    .btn-mini-action {
      padding: 4px 12px;
      border-radius: var(--radius-full);
      border: 1px solid var(--sun-gold);
      background: rgba(255, 183, 3, 0.1);
      color: #A35C00;
      font-size: 11.5px;
      font-weight: 800;
      cursor: pointer;
      &:hover { background: var(--sun-gold); color: #FFFFFF; }
    }

    /* Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(29, 53, 87, 0.45);
      backdrop-filter: blur(6px);
      z-index: 2000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .resolve-modal {
      width: 100%;
      max-width: 520px;
      background: rgba(255, 255, 255, 0.98);
      border-radius: var(--radius-xl);
      padding: 26px;
      box-shadow: var(--shadow-lg);
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .modal-title { font-size: 18px; font-weight: 900; color: var(--text-main); }
    .modal-sub { font-size: 13px; color: var(--text-muted); }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .form-label { font-size: 12.5px; font-weight: 700; color: var(--text-main); }

    .form-input, .form-select, .form-textarea {
      padding: 10px 14px;
      border-radius: var(--radius-md);
      border: 1.5px solid rgba(29, 53, 87, 0.12);
      font-size: 13px;
      color: var(--text-main);
      outline: none;
      font-family: inherit;
      &:focus { border-color: var(--sun-gold); }
    }

    .photo-mock-row {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
      background: rgba(76, 201, 240, 0.1);
      padding: 8px 12px;
      border-radius: var(--radius-sm);
    }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 14px;
      border-top: 1px solid rgba(29, 53, 87, 0.08);
    }

    @media (max-width: 768px) {
      .tech-header { flex-direction: column; align-items: flex-start; }
      .status-counters { width: 100%; }
      .count-box { flex: 1; min-width: 70px; }
    }
  `]
})
export class TechnicienInterventionsComponent {
  outageService = inject(OutageService);
  authService = inject(AuthService);
  notifService = inject(NotificationService);
  i18n = inject(I18nService);
  fraudService = inject(FraudService);

  currentTechTab = signal<'interventions' | 'inspections' | 'maintenance'>('interventions');
  activeSubTab = signal<string>('ALL');

  // Modal Panne
  selectedForResolve = signal<OutageReport | null>(null);
  resolveRootCause = 'FUSIBLE_MT_GRILLE';
  resolutionNotes = 'Remplacement du fusible MT 30kV et vérification des isolements. Rétablissement complet du courant.';

  // Modal Inspection
  selectedForInspection = signal<FraudAlert | null>(null);
  inspectionIndex = 48920;
  inspectionResult = 'FRAUDE_DERIVATION';
  inspectionNotes = 'Constatation sur place : câble de shuntage relié en amont du disjoncteur différentiel.';

  // Maintenance préventive synchronisée avec le backend
  maintenanceTasks = this.outageService.interventions;

  myInterventions(): OutageReport[] {
    return this.outageService.outages();
  }

  filteredInterventions(): OutageReport[] {
    const tab = this.activeSubTab();
    const list = this.myInterventions();
    if (tab === 'ALL') return list;
    return list.filter(item => item.status === tab);
  }

  pendingInspections(): FraudAlert[] {
    return this.fraudService.alerts().filter(a => a.status === 'EN_INSPECTION' || a.severity === 'CRITIQUE').slice(0, 8);
  }

  countPending(): number {
    return this.myInterventions().filter(i => i.status === 'SIGNALE').length;
  }

  countInProgress(): number {
    return this.myInterventions().filter(i => i.status === 'EN_COURS').length;
  }

  countResolved(): number {
    return this.myInterventions().filter(i => i.status === 'RESOLU').length;
  }

  updateStatus(item: OutageReport, newStatus: OutageStatus): void {
    this.outageService.updateOutageStatus(item.id, newStatus, this.i18n.pick('Technicien sur site avec véhicule d’intervention rapide STEG.', 'الفني في الموقع على متن سيارة التدخل السريع التابعة لـSTEG.', 'التقني في الموقع مع سيارة التدخل السريع متاع الستاغ.'));
    this.notifService.showToast(this.i18n.pick('Ordre de mission démarré', 'بدأت المهمة الميدانية', 'بدات المهمة الميدانية'), `${this.i18n.pick('Prise en charge de', 'تم تولي البلاغ', 'تولى المهمة')} ${item.reference}. ${this.i18n.pick('En route.', 'الفريق في الطريق.', 'الفريق في الطريق.')}`, 'INFO');
  }

  showItinerary(item: OutageReport): void {
    this.notifService.showToast(
      this.i18n.pick('Itinéraire calculé', 'تم حساب المسار', 'تحسب الطريق'),
      `${this.i18n.pick('Distance :', 'المسافة:', 'المسافة:')} 4,2 km (~8 ${this.i18n.pick('min vers', 'دقائق إلى', 'دقايق لـ')}) ${item.address}. ${this.i18n.pick('Coordonnées GPS synchronisées.', 'تمت مزامنة إحداثيات GPS.', 'تزامنت إحداثيات GPS.')}`,
      'INFO'
    );
  }

  openResolveDialog(item: OutageReport): void {
    this.selectedForResolve.set(item);
  }

  confirmResolution(): void {
    const item = this.selectedForResolve();
    if (!item) return;

    this.outageService.updateOutageStatus(item.id, 'RESOLU', `${this.resolutionNotes} [Cause: ${this.resolveRootCause}]`);
    this.notifService.showToast(
      this.i18n.pick('Panne résolue avec succès !', 'تم إصلاح العطب بنجاح!', 'تصلّح العطب بنجاح!'),
      `${this.i18n.pick('Le courant a été rétabli pour', 'عادت الكهرباء إلى', 'رجع الضو لـ')} ${item.affectedCustomers} ${this.i18n.pick('abonnés à', 'مشتركاً في', 'حريف في')} ${item.address}. ${this.i18n.pick('Notifications envoyées.', 'تم إرسال الإشعارات.', 'تبعثت الإشعارات.')}`,
      'SUCCESS'
    );
    this.selectedForResolve.set(null);
  }

  openInspectionForm(alert: FraudAlert): void {
    this.selectedForInspection.set(alert);
  }

  confirmInspection(): void {
    const alert = this.selectedForInspection();
    if (!alert) return;

    if (this.inspectionResult.startsWith('FRAUDE')) {
      this.fraudService.validateFraud(alert.id);
      this.notifService.showToast(this.i18n.pick('Fraude confirmée', 'تم تأكيد الاحتيال', 'تأكد التحيل'), `${this.i18n.pick('Rapport transmis pour le compteur', 'تم إرسال التقرير للعداد', 'تبعث التقرير للعداد')} ${alert.meterId}.`, 'WARNING');
    } else {
      this.fraudService.rejectFraud(alert.id);
      this.notifService.showToast(this.i18n.pick('Compteur conforme', 'العداد مطابق', 'العداد مطابق'), `${this.i18n.pick('Inspection terminée sans anomalie pour le compteur', 'انتهى الفحص دون خلل للعداد', 'وفى التفقد وما تلقى حتى خلل للعداد')} ${alert.meterId}.`, 'SUCCESS');
    }

    this.selectedForInspection.set(null);
  }

  markMaintenanceDone(task: { id: string; equipment: string }): void {
    this.outageService.completeIntervention(task.id);
    this.notifService.showToast(this.i18n.pick('Maintenance terminée', 'اكتملت الصيانة', 'كملت الصيانة'), `${task.equipment} ${this.i18n.pick('vérifié et conforme aux normes STEG.', 'تم التحقق منه وهو مطابق لمعايير STEG.', 'تثبتنا فيه ومطابق لمعايير الستاغ.')}`, 'SUCCESS');
  }

  validateMaintenancePlan(): void {
    this.notifService.showToast(
      this.i18n.pick('Planning validé', 'تم تأكيد الجدول', 'تأكد البرنامج'),
      this.i18n.pick('Le calendrier de maintenance a été synchronisé.', 'تمت مزامنة جدول الصيانة.', 'تزامن برنامج الصيانة.'),
      'SUCCESS'
    );
  }

  translateStatus(status: string): string {
    const labels: Record<string, [string, string, string]> = {
      SIGNALE: ['Signalé', 'تم التبليغ', 'تبلّغ'],
      EN_COURS: ['En cours', 'قيد التنفيذ', 'قاعدة تتنفذ'],
      RESOLU: ['Résolu', 'تم الحل', 'تصلّح'],
      VALIDE: ['Validé', 'مؤكد', 'متثبت منه'],
      PLANIFIE: ['Planifié', 'مبرمج', 'مبرمج'],
      PLANIFIEE: ['Planifiée', 'مبرمجة', 'مبرمجة'],
      HAUTE: ['Haute', 'مرتفعة', 'مرتفعة'],
      MOYENNE: ['Moyenne', 'متوسطة', 'متوسطة'],
      BASSE: ['Basse', 'منخفضة', 'منخفضة'],
      FAIBLE: ['Faible', 'ضعيفة', 'ضعيفة'],
      MINEURE: ['Mineure', 'طفيف', 'طفيف'],
      MAJEURE: ['Majeure', 'كبير', 'كبير'],
      CRITIQUE: ['Critique', 'حرج', 'خطير'],
      FRAUDE_DERIVATION: ['Dérivation clandestine', 'توصيل غير قانوني', 'توصيل غير قانوني'],
      FRAUDE_AIMANT: ['Perturbation par aimant', 'تلاعب بمغناطيس', 'تلاعب بمغناطيس'],
      CONFORME: ['Conforme', 'مطابق', 'مطابق'],
      COMPTEUR_DEFECTUEUX: ['Compteur défectueux', 'عداد معطل', 'عداد معطوب']
    };
    const label = labels[status];
    return label ? this.i18n.pick(label[0], label[1], label[2]) : status;
  }

  formatType(type: string): string {
    switch (type) {
      case 'PANNE_TRANSFORMATEUR': return this.i18n.pick('Transformateur', 'محول كهربائي', 'محوّل كهربائي');
      case 'LIGNE_COUPEE': return this.i18n.pick('Câble / Ligne', 'كابل / خط كهربائي', 'كابل / خط كهربائي');
      case 'SURCHARGE_RESEAU': return this.i18n.pick('Surcharge réseau', 'حمولة زائدة على الشبكة', 'ضغط زايد على الشبكة');
      case 'MAINTENANCE_PREVENTIVE': return this.i18n.pick('Maintenance', 'صيانة', 'صيانة');
      case 'INTEMPERIES': return this.i18n.pick('Intempéries / Sirocco', 'طقس سيئ / شهيلي', 'طقس خايب / شهيلي');
      default: return this.i18n.pick('Incident technique', 'عطب فني', 'عطب فني');
    }
  }

  getSeverityColor(sev: string): string {
    switch (sev) {
      case 'MAJEURE': return 'coral';
      case 'MOYENNE': return 'sun';
      default: return 'nature';
    }
  }
}
