import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { OutageService } from '../../../core/services/outage.service';
import { AuthService } from '../../../core/services/auth.service';
import { ElectricityService } from '../../../core/services/electricity.service';
import { NotificationService } from '../../../core/services/notification.service';
import { I18nService } from '../../../core/services/i18n.service';
import { OutageType } from '../../../models/outage.model';
import { Tilt3dDirective } from '../../../shared/directives/tilt-3d.directive';

@Component({
  selector: 'app-report-outage',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, Tilt3dDirective],
  template: `
    <div class="report-page">
      
      <!-- Onglets Navigation Citoyen : Nouveau Signalement ou Suivi Type Colis -->
      <div class="report-tabs-nav glass-card animate-float">
        <button class="nav-tab-btn" [class.active]="activeTab() === 'report'" (click)="activeTab.set('report')">
          <span class="material-symbols-rounded">add_circle</span>
          <span>{{ i18n.pick('Signaler une Coupure', 'الإبلاغ عن انقطاع', 'بلّغ على قصّان الضو') }}</span>
        </button>
        <button class="nav-tab-btn" [class.active]="activeTab() === 'track'" (click)="activeTab.set('track')">
          <span class="material-symbols-rounded">local_shipping</span>
          <span>{{ i18n.pick('Suivi de Réclamation en Direct (Type Colis)', 'متابعة الشكاية مباشرة', 'تابع الشكاية مباشرة') }}</span>
          <span class="tab-badge">{{ i18n.pick('1 active', '1 نشطة', '1 نشيطة') }}</span>
        </button>
      </div>

      <!-- ONGLET 1 : FORMULAIRE DE SIGNALEMENT -->
      @if (activeTab() === 'report') {
        <div class="report-card glass-card animate-float" appTilt3d [maxTilt]="4">
          
          <div class="card-header">
            <div class="header-icon-box">
              <span class="material-symbols-rounded">report_problem</span>
            </div>
            <h1 class="header-title">{{ i18n.pick('Signaler une Coupure d’Électricité', 'الإبلاغ عن انقطاع الكهرباء', 'بلّغ على قصّان الضو') }}</h1>
            <p class="header-desc">
              {{ i18n.pick('Votre signalement est géolocalisé et transmis instantanément au centre de dispatching STEG pour accélérer l’intervention.', 'يُحدَّد موقع بلاغك الجغرافي ويُرسل فوراً إلى مركز توزيع STEG لتسريع التدخل.', 'بلاغك يتحدّد موقعو ويتبعث توّة لمركز توزيع الستاغ باش يسرّع التدخّل.') }}
            </p>
          </div>

          <form (ngSubmit)="onSubmit()" class="report-form">
            
            <div class="form-row">
              <div class="form-group flex-1">
                <label class="form-label">{{ i18n.pick('Gouvernorat :', 'الولاية:', 'الولاية:') }}</label>
                <select class="form-select" [(ngModel)]="governorate" name="governorate" required (change)="onGovChange()">
                  @for (gov of eleService.governorates(); track gov.id) {
                    <option [value]="gov.name">{{ gov.name }} ({{ gov.nameAr }})</option>
                  }
                </select>
              </div>
              <div class="form-group flex-1">
                <label class="form-label">{{ i18n.pick('Quartier / Cité :', 'الحي / المنطقة:', 'الحي / المنطقة:') }}</label>
                <input 
                  type="text" 
                  class="form-input" 
                  [(ngModel)]="district" 
                  name="district" 
                  [placeholder]="i18n.pick('Ex : Cité Ennasr 2', 'مثال: حي النصر 2', 'مثال: حي النصر 2')"
                  required 
                  (blur)="persistLocation()"
                />
              </div>
            </div>

            <div class="form-group">
              <div class="label-with-action">
                <label class="form-label">{{ i18n.pick('Adresse précise / Point de repère :', 'العنوان الدقيق / معلم قريب:', 'العنوان بالدقّة / علامة قريبة:') }}</label>
                <button type="button" class="btn-detect-gps" (click)="detectGps()">
                  <span class="material-symbols-rounded">my_location</span>
                  <span>{{ i18n.pick('Détecter ma position GPS', 'تحديد موقعي GPS', 'حدّد موقعي GPS') }}</span>
                </button>
              </div>
              <input 
                type="text" 
                class="form-input" 
                [(ngModel)]="address" 
                name="address" 
                [placeholder]="i18n.pick('Ex : Avenue Hédi Nouira, près de la pharmacie', 'مثال: شارع الهادي نويرة، قرب الصيدلية', 'مثال: شارع الهادي نويرة، حدّ الصيدلية')"
                required 
                (blur)="persistLocation()"
              />
              <span class="coord-tag">{{ i18n.pick('Coordonnées GPS :', 'إحداثيات GPS:', 'إحداثيات GPS:') }} {{ lat.toFixed(4) }}°N, {{ lng.toFixed(4) }}°E</span>
            </div>

            <div class="form-row">
              <div class="form-group flex-1">
                <label class="form-label">{{ i18n.pick('Heure de début de la coupure :', 'وقت بداية الانقطاع:', 'وقتاش بدا قصّان الضو:') }}</label>
                <input 
                  type="time" 
                  class="form-input" 
                  [(ngModel)]="outageTime" 
                  name="outageTime" 
                  required 
                />
              </div>
              <div class="form-group flex-1">
                <label class="form-label">{{ i18n.pick('Ampleur constatée :', 'نطاق الانقطاع:', 'قدّاش من دار متضرّرة:') }}</label>
                <select class="form-select" [(ngModel)]="estimatedScope" name="estimatedScope">
                  <option value="MON_FOYER">{{ i18n.pick('Mon domicile uniquement (disjoncteur testé)', 'منزلي فقط (تم فحص القاطع)', 'داري وحدها (جرّبت القاطع)') }}</option>
                  <option value="IMMEUBLE">{{ i18n.pick('Mon immeuble / ma résidence', 'العمارة / الإقامة', 'العمارة / الإقامة متاعي') }}</option>
                  <option value="RUE">{{ i18n.pick('Toute la rue / quartier sans courant', 'الشارع أو الحي كامل دون كهرباء', 'الشارع ولا الحومة الكل بلا ضو') }}</option>
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">{{ i18n.pick('Nature constatée de la panne :', 'نوع العطب الملاحظ:', 'شنوّة نوع العطب اللي شفتو:') }}</label>
              <div class="types-grid">
                @for (t of outageTypes; track t.value) {
                  <div 
                    class="type-pill" 
                    [class.active]="selectedType === t.value"
                    (click)="selectedType = t.value"
                  >
                    <span class="material-symbols-rounded">{{ t.icon }}</span>
                    <span>{{ i18n.pick(t.label, t.labelAr, t.labelDarija) }}</span>
                  </div>
                }
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">{{ i18n.pick('Commentaire / Observations :', 'ملاحظات إضافية:', 'ملاحظات:') }}</label>
              <textarea 
                class="form-textarea" 
                rows="3" 
                [(ngModel)]="notes" 
                name="notes"
                [placeholder]="i18n.pick('Ex : Étincelles observées sur un poteau, plusieurs voisins sont aussi privés d’électricité.', 'مثال: لاحظت شرارات على عمود كهربائي، والجيران أيضاً دون كهرباء.', 'مثال: شفت شرار في عمود، والجيران زادة ما عندهمش ضو.')"
              ></textarea>
            </div>

            <!-- Photo Upload Simulation -->
            <div class="form-group">
              <label class="form-label">{{ i18n.pick('Photo du poteau ou câble endommagé (facultatif) :', 'صورة للعمود أو الكابل المتضرر (اختياري):', 'تصويرة للعمود ولا للكابل المتضرّر (اختياري):') }}</label>
              @if (attachedPhoto()) {
                <div class="photo-preview-box">
                  <img [src]="attachedPhoto()" [alt]="i18n.pick('Photo de l’incident', 'صورة العطب', 'تصويرة العطب')" class="preview-img" />
                  <div class="preview-info">
                    <span class="p-title">{{ i18n.pick('Photo de l’incident', 'صورة العطب', 'تصويرة العطب') }}</span>
                    <span class="p-size">{{ i18n.pick('Photo géolocalisée', 'صورة محددة الموقع', 'تصويرة بموقعها') }}</span>
                    <button type="button" class="btn-remove-photo" (click)="removePhoto()">
                      <span class="material-symbols-rounded">delete</span>
                      <span>{{ i18n.pick('Supprimer', 'حذف', 'فسخ') }}</span>
                    </button>
                  </div>
                </div>
              } @else {
                <label class="photo-mock-box" for="outage-photo">
                  <span class="material-symbols-rounded photo-icon">add_a_photo</span>
                  <div>
                    <span class="photo-text">{{ i18n.pick('Prendre ou joindre une photo de l’avarie', 'التقط أو أرفق صورة للعطب', 'صوّر ولا أرفق تصويرة للعطب') }}</span>
                    <span class="photo-sub">{{ i18n.pick('La photo sera jointe au signalement', 'ستُرفق الصورة بالبلاغ', 'التصويرة باش تتبعث مع البلاغ') }}</span>
                  </div>
                  <input id="outage-photo" type="file" accept="image/*" capture="environment" (change)="onPhotoSelected($event)" hidden />
                </label>
              }
            </div>

            <div class="actions-row">
              <a routerLink="/citoyen/dashboard" class="btn-secondary">{{ i18n.pick('Annuler', 'إلغاء', 'بطّل') }}</a>
              <button type="submit" class="btn-primary flex-1">
                <span class="material-symbols-rounded">send</span>
                <span>{{ i18n.pick('Envoyer le signalement à la STEG', 'إرسال البلاغ إلى STEG', 'ابعث البلاغ للستاغ') }}</span>
              </button>
            </div>

          </form>

        </div>
      }

      <!-- ONGLET 2 : SUIVI DE RÉCLAMATION TYPE COLIS [NOUVEAU] -->
      @if (activeTab() === 'track') {
        <div class="tracking-card glass-card animate-float" appTilt3d [maxTilt]="3">
          
          <div class="track-header">
            <div class="track-id-badge">
              <span class="material-symbols-rounded">inventory_2</span>
              <span>{{ i18n.pick('Dossier Réclamation :', 'ملف الشكاية:', 'ملف الشكاية:') }} <strong>{{ trackingTicket.ref }}</strong></span>
            </div>
            <span class="track-live-chip">
              <span class="pulse-dot"></span>
              {{ i18n.pick('En cours de traitement', 'قيد المعالجة', 'قاعدة تتعالج') }}
            </span>
          </div>

          <!-- Estimation IA du temps de rétablissement -->
          <div class="ai-restoration-box glass-panel">
            <div class="ai-icon-bubble">
              <span class="material-symbols-rounded">schedule</span>
            </div>
            <div class="ai-content">
              <div class="ai-title-row">
                <span class="ai-badge">{{ i18n.pick('Modèle IA prédictif', 'نموذج تنبؤ بالذكاء الاصطناعي', 'نموذج توقّعي بالذكاء الاصطناعي') }}</span>
                <span class="ai-conf">{{ i18n.pick('Confiance :', 'نسبة الثقة:', 'نسبة الثقة:') }} 96.4%</span>
              </div>
              <h3 class="ai-time">{{ i18n.pick('Durée estimée de rétablissement :', 'المدة المقدرة لإعادة الكهرباء:', 'الوقت المتوقع لرجوع الضو:') }} <strong>{{ trackingTicket.estimatedTimeRemaining }}</strong></h3>
              <p class="ai-factors">
                {{ i18n.pick('Facteurs pris en compte : type de panne', 'العوامل المعتمدة: نوع العطب', 'العوامل اللي تحسبت: نوع العطب') }} (<em>{{ trackingTicket.outageType }}</em>), {{ i18n.pick('conditions météo actuelles', 'الطقس الحالي', 'الطقس توّة') }} (<em>{{ trackingTicket.weatherCondition }}</em>) {{ i18n.pick('et distance du technicien le plus proche', 'ومسافة أقرب فني', 'وبعد أقرب تقني') }} (<em>{{ trackingTicket.techDistance }}</em>).
              </p>
            </div>
          </div>

          <!-- Stepper Visuel Type Colis à 5 étapes -->
          <div class="parcel-stepper">
            @for (step of parcelSteps; track step.id; let idx = $index) {
              <div class="step-col" [class.completed]="currentStepIndex() > idx" [class.current]="currentStepIndex() === idx">
                <div class="step-circle">
                  <span class="material-symbols-rounded">{{ step.icon }}</span>
                </div>
                <div class="step-info">
                  <strong class="step-label">{{ i18n.pick(step.label, step.labelAr, step.labelDarija) }}</strong>
                  <span class="step-time">{{ step.time }}</span>
                  <p class="step-desc">{{ i18n.pick(step.desc, step.descAr, step.descDarija) }}</p>
                </div>
                @if (idx < parcelSteps.length - 1) {
                  <div class="step-connector" [class.active]="currentStepIndex() > idx"></div>
                }
              </div>
            }
          </div>

          <!-- Carte info Technicien & Équipe affectée -->
          <div class="tech-assignment-card glass-panel">
            <div class="tech-avatar-box">
              <span class="material-symbols-rounded">engineering</span>
            </div>
            <div class="tech-details">
              <strong>{{ i18n.pick('Équipe STEG mobilisée : Brigade Nord-Est', 'فريق STEG في الميدان: فرقة الشمال الشرقي', 'فريق الستاغ حاضر: فرقة الشمال الشرقي') }}</strong>
              <span>{{ i18n.pick('Technicien référent :', 'الفني المسؤول:', 'التقني المسؤول:') }} <em>{{ trackingTicket.technicianName }}</em> ({{ i18n.pick('Véhicule nacelle', 'شاحنة رافعة', 'شاحنة رافعة') }} #44)</span>
              <span class="tech-status">
                <span class="material-symbols-rounded text-green">near_me</span>
                {{ i18n.pick('Position actuelle : En route vers', 'الموقع الحالي: في الطريق إلى', 'الموقع توّة: في الطريق لـ') }} {{ trackingTicket.district }} ({{ i18n.pick('Arrivée dans ~12 min', 'الوصول خلال 12 دقيقة تقريباً', 'يوصل بعد قرابة 12 دقيقة') }})
              </span>
            </div>
            <button class="btn-secondary" (click)="simulateSmsAlert()">
              <span class="material-symbols-rounded">sms</span>
              <span>{{ i18n.pick('Recevoir une alerte SMS', 'استلام تنبيه عبر SMS', 'استقبل تنبيه SMS') }}</span>
            </button>
          </div>

          <!-- Outils de simulation de l'avancement pour démo -->
          <div class="demo-controls-box glass-panel">
            <div class="demo-lbl">{{ i18n.pick('Simulateur d’avancement de la réclamation (démo) :', 'محاكي تقدم الشكاية (تجريبي):', 'محاكي تقدّم الشكاية (تجربة):') }}</div>
            <div class="demo-btns-row">
              <button class="btn-step" (click)="advanceStep(0)" [class.active]="currentStepIndex() === 0">{{ i18n.pick('1. Signalé', '1. تم التبليغ', '1. تبلّغ') }}</button>
              <button class="btn-step" (click)="advanceStep(1)" [class.active]="currentStepIndex() === 1">{{ i18n.pick('2. Assigné', '2. تم التعيين', '2. تعيّن') }}</button>
              <button class="btn-step" (click)="advanceStep(2)" [class.active]="currentStepIndex() === 2">{{ i18n.pick('3. En route', '3. في الطريق', '3. في الطريق') }}</button>
              <button class="btn-step" (click)="advanceStep(3)" [class.active]="currentStepIndex() === 3">{{ i18n.pick('4. En réparation', '4. قيد الإصلاح', '4. قاعدة تتصلّح') }}</button>
              <button class="btn-step" (click)="advanceStep(4)" [class.active]="currentStepIndex() === 4">{{ i18n.pick('5. Résolu et rétabli', '5. تم الإصلاح وإعادة الكهرباء', '5. تصلّح ورجع الضو') }}</button>
            </div>
          </div>

        </div>
      }

    </div>
  `,
  styles: [`
    .report-page {
      display: flex;
      justify-content: center;
      padding: 20px 16px 50px 16px;
    }

    .report-card {
      width: 100%;
      max-width: 680px;
      padding: 36px 34px;
      border-radius: var(--radius-xl);
      background: rgba(255, 255, 255, 0.95);
      border: 1px solid var(--border-glass);
      box-shadow: var(--shadow-lg);
    }

    .card-header {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      margin-bottom: 26px;
    }

    .header-icon-box {
      width: 58px;
      height: 58px;
      border-radius: 50%;
      background: linear-gradient(135deg, #FF6B6B 0%, #D90429 100%);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      box-shadow: 0 6px 18px rgba(255, 107, 107, 0.4);
      margin-bottom: 14px;
    }

    .header-title {
      font-size: 24px;
      font-weight: 900;
      color: var(--text-main);
      margin-bottom: 6px;
    }

    .header-desc {
      font-size: 14px;
      color: var(--text-muted);
      max-width: 500px;
    }

    .report-form {
      display: flex;
      flex-direction: column;
      gap: 18px;
    }

    .form-row {
      display: flex;
      gap: 16px;
    }

    .flex-1 { flex: 1; }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .label-with-action {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .btn-detect-gps {
      background: none;
      border: none;
      color: var(--sky-deep);
      font-size: 12px;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      &:hover { text-decoration: underline; }
      .material-symbols-rounded { font-size: 16px; }
    }

    .coord-tag {
      font-size: 11px;
      color: var(--text-light);
      font-family: monospace;
    }

    .form-label {
      font-size: 13px;
      font-weight: 800;
      color: var(--text-main);
    }

    .form-input, .form-select, .form-textarea {
      padding: 10px 14px;
      border-radius: var(--radius-md);
      border: 1.5px solid rgba(29, 53, 87, 0.12);
      font-size: 13.5px;
      color: var(--text-main);
      outline: none;
      font-family: inherit;
      background: rgba(255, 255, 255, 0.9);
      &:focus { border-color: var(--sun-gold); }
    }

    .types-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }

    .type-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.9);
      border: 1.5px solid rgba(29, 53, 87, 0.1);
      cursor: pointer;
      font-size: 13px;
      font-weight: 700;
      color: var(--text-muted);
      transition: all var(--transition-fast);

      .material-symbols-rounded { font-size: 20px; color: var(--sun-amber); }

      &:hover {
        background: #FFFFFF;
        border-color: var(--sun-amber);
        color: var(--text-main);
      }

      &.active {
        background: var(--sun-gradient);
        color: #FFFFFF;
        border-color: transparent;
        .material-symbols-rounded { color: #FFFFFF; }
      }
    }

    .photo-mock-box {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 16px 18px;
      border: 2px dashed rgba(29, 53, 87, 0.18);
      border-radius: var(--radius-md);
      background: rgba(255, 251, 242, 0.6);
      cursor: pointer;
      transition: all var(--transition-fast);

      &:hover {
        border-color: var(--sky-blue);
        background: #FFFFFF;
      }
    }

    .photo-icon {
      font-size: 28px;
      color: var(--sky-ocean);
    }

    .photo-text {
      font-size: 13px;
      font-weight: 700;
      color: var(--text-main);
      display: block;
    }

    .photo-sub {
      font-size: 11.5px;
      color: var(--text-light);
    }

    .photo-preview-box {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 10px 14px;
      background: rgba(255, 255, 255, 0.95);
      border: 1.5px solid var(--nature-green);
      border-radius: var(--radius-md);
    }

    .preview-img {
      width: 60px;
      height: 60px;
      border-radius: var(--radius-sm);
      object-fit: cover;
      box-shadow: var(--shadow-sm);
    }

    .preview-info {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 2px;
      .p-title { font-size: 12.5px; font-weight: 800; color: var(--text-main); }
      .p-size { font-size: 11px; color: var(--text-light); }
    }

    .btn-remove-photo {
      background: none;
      border: none;
      color: var(--alert-coral);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      font-weight: 700;
      padding: 4px 0;
      &:hover { text-decoration: underline; }
    }

    .report-tabs-nav {
      display: flex;
      gap: 12px;
      margin-bottom: 24px;
      padding: 8px;
      background: rgba(255, 255, 255, 0.85);
      border-radius: var(--radius-lg);
      max-width: 760px;
      width: 100%;
    }

    .nav-tab-btn {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 12px 18px;
      border: none;
      background: none;
      border-radius: var(--radius-md);
      font-size: 14px;
      font-weight: 700;
      color: var(--text-muted);
      cursor: pointer;
      transition: all 0.25s ease;

      .material-symbols-rounded { font-size: 20px; }

      &.active {
        background: #FFFFFF;
        color: var(--text-main);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
      }
    }

    .tab-badge {
      background: rgba(245, 158, 11, 0.15);
      color: var(--sun-amber);
      font-size: 11px;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: var(--radius-full);
    }

    .tracking-card {
      width: 100%;
      max-width: 760px;
      padding: 36px 34px;
      border-radius: var(--radius-xl);
      background: rgba(255, 255, 255, 0.95);
      border: 1px solid var(--border-glass);
      box-shadow: var(--shadow-lg);
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .track-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding-bottom: 18px;
      border-bottom: 1px solid rgba(0, 0, 0, 0.06);
    }

    .track-id-badge {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 15px;
      color: var(--text-main);
      .material-symbols-rounded { color: var(--sun-amber); }
      strong { color: var(--sky-ocean); font-size: 17px; }
    }

    .track-live-chip {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      background: rgba(46, 196, 182, 0.15);
      color: #0d5c52;
      border-radius: var(--radius-full);
      font-size: 12px;
      font-weight: 800;
    }

    .pulse-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #0d5c52;
      animation: pulseGlow 1.8s infinite;
    }

    .ai-restoration-box {
      display: flex;
      gap: 18px;
      padding: 20px 22px;
      border-radius: var(--radius-lg);
      background: linear-gradient(135deg, rgba(237, 246, 249, 0.9) 0%, rgba(224, 251, 252, 0.9) 100%);
      border: 1px solid rgba(142, 202, 230, 0.4);
    }

    .ai-icon-bubble {
      width: 50px;
      height: 50px;
      border-radius: 50%;
      background: linear-gradient(135deg, #0E6BA8 0%, #1D3557 100%);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      .material-symbols-rounded { font-size: 26px; }
    }

    .ai-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .ai-title-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .ai-badge {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: var(--sky-ocean);
      background: rgba(14, 107, 168, 0.12);
      padding: 2px 8px;
      border-radius: var(--radius-sm);
    }

    .ai-conf {
      font-size: 12px;
      color: var(--nature-green);
      font-weight: 700;
    }

    .ai-time {
      font-size: 18px;
      color: var(--text-main);
      margin: 0;
      strong { color: var(--alert-coral); font-size: 22px; }
    }

    .ai-factors {
      font-size: 12.5px;
      color: var(--text-muted);
      line-height: 1.45;
      margin: 0;
    }

    .parcel-stepper {
      display: flex;
      justify-content: space-between;
      position: relative;
      margin: 15px 0;
      gap: 8px;
    }

    .step-col {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      position: relative;
      z-index: 1;
    }

    .step-circle {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #E2E8F0;
      color: #94A3B8;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 10px;
      transition: all 0.3s;
      .material-symbols-rounded { font-size: 22px; }
    }

    .step-col.completed .step-circle {
      background: var(--nature-green);
      color: #FFFFFF;
      box-shadow: 0 4px 12px rgba(46, 196, 182, 0.4);
    }

    .step-col.current .step-circle {
      background: var(--sun-amber);
      color: #FFFFFF;
      box-shadow: 0 0 0 6px rgba(245, 158, 11, 0.2);
      animation: pulseGlow 2s infinite;
    }

    .step-label {
      font-size: 13px;
      font-weight: 800;
      color: var(--text-main);
      display: block;
      margin-bottom: 2px;
    }

    .step-time {
      font-size: 11px;
      color: var(--text-light);
      display: block;
      margin-bottom: 4px;
    }

    .step-desc {
      font-size: 11px;
      color: var(--text-muted);
      line-height: 1.35;
      max-width: 120px;
      margin: 0;
    }

    .step-connector {
      position: absolute;
      top: 22px;
      left: 50%;
      width: 100%;
      height: 4px;
      background: #E2E8F0;
      z-index: -1;
      &.active {
        background: var(--nature-green);
      }
    }

    .tech-assignment-card {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 20px;
      border-radius: var(--radius-md);
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      flex-wrap: wrap;
    }

    .tech-avatar-box {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: rgba(14, 107, 168, 0.12);
      color: var(--sky-ocean);
      display: flex;
      align-items: center;
      justify-content: center;
      .material-symbols-rounded { font-size: 24px; }
    }

    .tech-details {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 13px;
      strong { color: var(--text-main); }
      span { color: var(--text-muted); }
      .tech-status {
        display: flex;
        align-items: center;
        gap: 6px;
        color: #0d5c52;
        font-weight: 600;
        font-size: 12px;
      }
    }

    .demo-controls-box {
      padding: 16px;
      border-radius: var(--radius-md);
      background: rgba(255, 251, 242, 0.85);
      border: 1px dashed rgba(245, 158, 11, 0.4);
    }

    .demo-lbl {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
      margin-bottom: 8px;
    }

    .demo-btns-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .btn-step {
      padding: 6px 14px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(29, 53, 87, 0.2);
      background: #FFFFFF;
      font-size: 12px;
      font-weight: 700;
      color: var(--text-main);
      cursor: pointer;
      transition: all 0.2s;
      &:hover { border-color: var(--sky-ocean); }
      &.active {
        background: var(--sky-ocean);
        color: #FFFFFF;
        border-color: var(--sky-ocean);
      }
    }

    @media (max-width: 650px) {
      .parcel-stepper { flex-direction: column; gap: 20px; }
      .step-connector { display: none; }
      .step-col { flex-direction: row; gap: 14px; text-align: left; }
      .step-desc { max-width: none; }
    }
  `]
})
export class ReportOutageComponent {
  outageService = inject(OutageService);
  eleService = inject(ElectricityService);
  authService = inject(AuthService);
  notifService = inject(NotificationService);
  i18n = inject(I18nService);
  router = inject(Router);
  private http = inject(HttpClient);

  activeTab = signal<'report' | 'track'>('report');
  currentStepIndex = signal<number>(2);

  trackingTicket = {
    ref: '#STG-2025-9921',
    estimatedTimeRemaining: '1h 35min',
    outageType: 'Ligne Moyenne Tension Disjonctée',
    weatherCondition: '36°C Chaleur estivale',
    techDistance: '3.8 km',
    technicianName: 'Sami Khelifi',
    district: 'Menzah 6'
  };

  parcelSteps = [
    { id: 1, label: '1. Signalé', labelAr: '1. تم التبليغ', labelDarija: '1. تبلّغ', time: '11:15', desc: 'Signalement validé par la STEG et regroupé avec 14 voisins.', descAr: 'تم التحقق من البلاغ لدى STEG وضمّه إلى بلاغات 14 جاراً.', descDarija: 'تثبت البلاغ عند الستاغ وتجمع مع بلاغات 14 جار.', icon: 'mark_email_read' },
    { id: 2, label: '2. Assigné', labelAr: '2. تم التعيين', labelDarija: '2. تعيّن', time: '11:22', desc: 'Affecté au technicien Sami K. (District Ariana Nord).', descAr: 'أُسند إلى الفني سامي ك. (منطقة أريانة الشمالية).', descDarija: 'تعيّن للتقني سامي ك. (منطقة أريانة الشمالية).', icon: 'assignment_ind' },
    { id: 3, label: '3. En Route', labelAr: '3. في الطريق', labelDarija: '3. في الطريق', time: '11:34', desc: 'Véhicule nacelle #44 en route vers le transformateur.', descAr: 'الشاحنة الرافعة رقم 44 في طريقها إلى المحول.', descDarija: 'الشاحنة الرافعة رقم 44 ماشية للمحوّل.', icon: 'local_shipping' },
    { id: 4, label: '4. En Réparation', labelAr: '4. قيد الإصلاح', labelDarija: '4. قاعدة تتصلّح', time: 'En cours', desc: 'Remplacement du fusible HT et purge de ligne.', descAr: 'استبدال منصهر الجهد العالي وإعادة تشغيل الخط.', descDarija: 'تبديل منصهر الضغط العالي وإعادة تشغيل الخط.', icon: 'build' },
    { id: 5, label: '5. Rétabli', labelAr: '5. عادت الكهرباء', labelDarija: '5. رجع الضو', time: 'Estimé 12:50', desc: 'Courant rétabli et vérification télémétrique.', descAr: 'تمت إعادة التيار والتحقق عن بُعد من الشبكة.', descDarija: 'رجع الضو وتثبتنا من الشبكة عن بُعد.', icon: 'check_circle' }
  ];

  governorate = 'Tunis';
  district = 'Menzah 6';
  address = '14 Rue de la Liberté, Menzah 6';
  lat = 36.8189;
  lng = 10.1798;
  gpsCaptured = false;
  outageTime = '11:30';
  estimatedScope = 'RUE';
  selectedType: OutageType = 'PANNE_TRANSFORMATEUR';
  notes = '';
  attachedPhoto = signal<string | null>(null);

  outageTypes: { value: OutageType; label: string; labelAr: string; labelDarija: string; icon: string }[] = [
    { value: 'PANNE_TRANSFORMATEUR', label: 'Transformateur / Quartier', labelAr: 'المحول / الحي', labelDarija: 'المحوّل / الحومة', icon: 'electric_meter' },
    { value: 'LIGNE_COUPEE', label: 'Câble tombé / aérien', labelAr: 'كابل ساقط / هوائي', labelDarija: 'كابل طايح / هوائي', icon: 'cable' },
    { value: 'SURCHARGE_RESEAU', label: 'Surcharge & Coupure', labelAr: 'حمولة زائدة وانقطاع', labelDarija: 'ضغط زايد وقصّان', icon: 'bolt' },
    { value: 'INTEMPERIES', label: 'Intempéries / Sirocco', labelAr: 'طقس سيئ / شهيلي', labelDarija: 'طقس خايب / شهيلي', icon: 'storm' }
  ];

  constructor() {
    this.restoreLocation();
  }

  private get locationStorageKey(): string {
    return `volttn_outage_location_${this.authService.currentUser()?.id || 'anonymous'}`;
  }

  private restoreLocation(): void {
    if (typeof localStorage === 'undefined') return;

    try {
      const saved = localStorage.getItem(this.locationStorageKey);
      if (!saved) return;

      const location = JSON.parse(saved);
      if (
        typeof location.lat !== 'number' ||
        typeof location.lng !== 'number' ||
        !Number.isFinite(location.lat) ||
        !Number.isFinite(location.lng)
      ) {
        return;
      }

      this.lat = location.lat;
      this.lng = location.lng;
      this.governorate = location.governorate || this.governorate;
      this.district = location.district || this.district;
      this.address = location.address || this.address;
      this.gpsCaptured = true;
    } catch {
      this.notifService.showToast(
        this.i18n.pick('Position non restaurée', 'تعذرت استعادة الموقع', 'ما نجّمش نرجّع الموقع'),
        this.i18n.pick('La position enregistrée localement est illisible. Détectez à nouveau votre position GPS.', 'تعذر قراءة الموقع المحفوظ. حدّد موقعك GPS من جديد.', 'الموقع المحفوظ ما تقراش. حدّد موقعك GPS من جديد.'),
        'WARNING'
      );
    }
  }

  persistLocation(): void {
    if (!this.gpsCaptured || typeof localStorage === 'undefined') return;

    try {
      localStorage.setItem(this.locationStorageKey, JSON.stringify({
        lat: this.lat,
        lng: this.lng,
        governorate: this.governorate,
        district: this.district,
        address: this.address
      }));
    } catch {
      this.notifService.showToast(
        this.i18n.pick('Position non sauvegardée', 'لم يتم حفظ الموقع', 'الموقع ما تسجّلش'),
        this.i18n.pick('Le navigateur n’a pas pu mémoriser votre position. Elle devra être détectée à nouveau après actualisation.', 'لم يتمكن المتصفح من حفظ موقعك. حدّده مجدداً بعد تحديث الصفحة.', 'المتصفح ما نجّمش يحفظ موقعك. عاود حدّدو بعد ما تجدّد الصفحة.'),
        'WARNING'
      );
    }
  }

  detectGps(): void {
    if (!navigator.geolocation) {
      this.notifService.showToast(this.i18n.pick('GPS indisponible', 'GPS غير متاح', 'GPS موش متاح'), this.i18n.pick('Votre navigateur ne prend pas en charge la géolocalisation.', 'متصفحك لا يدعم تحديد الموقع.', 'المتصفح متاعك ما يدعمش تحديد الموقع.'), 'WARNING');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async position => {
        this.lat = position.coords.latitude;
        this.lng = position.coords.longitude;
        this.gpsCaptured = true;
        await this.reverseGeocodePosition();
        this.persistLocation();
        this.notifService.showToast(
          this.i18n.pick('Position GPS détectée', 'تم تحديد الموقع GPS', 'تحدّد الموقع GPS'),
          `${this.i18n.pick('Position réelle :', 'الموقع الفعلي:', 'الموقع الحقيقي:')} ${this.address}`,
          'SUCCESS'
        );
      },
      () => this.notifService.showToast(
        this.i18n.pick('Autorisation GPS requise', 'يلزم السماح بتحديد الموقع GPS', 'لازم تسمح بتحديد الموقع GPS'),
        this.i18n.pick('Autorisez la localisation pour envoyer un signalement vérifiable.', 'اسمح بتحديد موقعك لإرسال بلاغ موثوق.', 'اسمح بتحديد موقعك باش تبعث بلاغ موثوق.'),
        'WARNING'
      ),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  private async reverseGeocodePosition(): Promise<void> {
    try {
      const result = await firstValueFrom(
        this.http.get<any>(
          `https://nominatim.openstreetmap.org/reverse`,
          {
            params: {
              lat: String(this.lat),
              lon: String(this.lng),
              format: 'jsonv2',
              'accept-language': 'fr',
              addressdetails: '1'
            }
          }
        )
      );

      if (!result?.address) return;

      const address = result.address;
      const detectedGovernorate =
        address.state ||
        address.region ||
        address.county ||
        '';
      const matchedGovernorate = this.eleService.governorates().find(gov =>
        detectedGovernorate.toLowerCase().includes(gov.name.toLowerCase()) ||
        gov.name.toLowerCase().includes(detectedGovernorate.toLowerCase())
      );

      if (matchedGovernorate) {
        this.governorate = matchedGovernorate.name;
      }

      this.district =
        address.suburb ||
        address.neighbourhood ||
        address.quarter ||
        address.city_district ||
        address.municipality ||
        address.town ||
        address.city ||
        address.village ||
        this.district;

      const roadAddress = [
        address.house_number,
        address.road || address.pedestrian || address.street
      ].filter(Boolean).join(' ');

      this.address = roadAddress
        ? `${roadAddress}, ${this.district}`
        : (result.display_name || `${this.district}, ${this.governorate}`);
    } catch {
      this.address = `${this.address || 'Position GPS actuelle'}, ${this.governorate}`;
    }
  }

  onGovChange(): void {
    const gov = this.eleService.governorates().find(g => g.name === this.governorate);
    if (gov) {
      this.address = `Secteur Central, ${this.governorate}`;
      this.persistLocation();
    }
  }

  onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.notifService.showToast(this.i18n.pick('Photo trop volumineuse', 'الصورة كبيرة جداً', 'التصويرة كبيرة برشة'), this.i18n.pick('Choisissez une image de moins de 5 Mo.', 'اختر صورة لا يتجاوز حجمها 5 ميغابايت.', 'اختار تصويرة حجمها أقل من 5 ميغابايت.'), 'WARNING');
      input.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      this.attachedPhoto.set(String(reader.result));
      this.notifService.showToast(this.i18n.pick('Photo ajoutée', 'تمت إضافة الصورة', 'تضافت التصويرة'), this.i18n.pick('La photo a été ajoutée au rapport.', 'تم إرفاق الصورة بالبلاغ.', 'التصويرة ترفقت بالبلاغ.'), 'INFO');
    };
    reader.readAsDataURL(file);
  }

  removePhoto(): void {
    this.attachedPhoto.set(null);
  }

  advanceStep(idx: number): void {
    this.currentStepIndex.set(idx);
    const step = this.parcelSteps[idx];
    if (idx === 4) {
      this.notifService.showToast(
        this.i18n.pick('Courant rétabli !', 'عادت الكهرباء!', 'رجع الضو!'),
        this.i18n.pick('L’intervention technique est terminée. Votre secteur est de nouveau alimenté.', 'انتهى التدخل الفني وعادت الكهرباء إلى منطقتك.', 'وفى التدخل الفني ورجع الضو لمنطقتك.'),
        'SUCCESS',
        6000
      );
    } else {
      this.notifService.showToast(
        `${this.i18n.pick('Statut de la réclamation :', 'حالة الشكاية:', 'حالة الشكاية:')} ${this.i18n.pick(step.label, step.labelAr, step.labelDarija)}`,
        this.i18n.pick(step.desc, step.descAr, step.descDarija),
        'INFO',
        3500
      );
    }
  }

  simulateSmsAlert(): void {
    this.notifService.showToast(
      this.i18n.pick('Alerte SMS programmée', 'تمت جدولة تنبيه SMS', 'تجدول تنبيه SMS'),
      this.i18n.pick('Un SMS vous sera envoyé à l’arrivée du technicien et à la clôture de l’intervention.', 'ستصلك رسالة SMS عند وصول الفني وعند انتهاء التدخل.', 'باش توصلك SMS كي يوصل التقني وكي يوفى التدخل.'),
      'SUCCESS',
      4000
    );
  }

  async onSubmit(): Promise<void> {
    if (!this.gpsCaptured) {
      this.notifService.showToast(
        this.i18n.pick('Position GPS requise', 'يلزم تحديد الموقع GPS', 'لازم تحدّد موقع GPS'),
        this.i18n.pick('Détectez votre position réelle avant d’envoyer le signalement.', 'حدّد موقعك الفعلي قبل إرسال البلاغ.', 'حدّد موقعك الحقيقي قبل ما تبعث البلاغ.'),
        'WARNING'
      );
      return;
    }
    const report = await this.outageService.reportOutage({
      governorate: this.governorate,
      district: this.district,
      address: this.address,
      lat: this.lat,
      lng: this.lng,
      type: this.selectedType,
      notes: `${this.notes} [Heure signalée: ${this.outageTime}, Ampleur: ${this.estimatedScope}]`,
      reportedBy: this.authService.currentUser()?.name || 'Citoyen Connecté',
      photoUrl: this.attachedPhoto() || undefined
    });
    if (!report) {
      this.notifService.showToast(
        this.i18n.pick('Échec de l’enregistrement', 'تعذر حفظ البلاغ', 'ما نجّمش نحفظ البلاغ'),
        this.i18n.pick('Le signalement n’a pas été envoyé. Vérifiez votre connexion et réessayez.', 'لم يتم إرسال البلاغ. تحقق من اتصالك وحاول مجدداً.', 'البلاغ ما تبعثش. تثبت من الاتصال وعاود جرّب.'),
        'WARNING'
      );
      return;
    }

    this.trackingTicket.ref = report.reference;
    this.activeTab.set('track');

    this.notifService.showToast(
      this.i18n.pick('Signalement envoyé à la STEG !', 'تم إرسال البلاغ إلى STEG!', 'تبعث البلاغ للستاغ!'),
      `${this.i18n.pick('Référence', 'المرجع', 'المرجع')} ${report.reference} ${this.i18n.pick('enregistrée. Le suivi en direct est affiché ci-dessous.', 'تم حفظها. تظهر المتابعة المباشرة أدناه.', 'تسجّلت. المتابعة المباشرة تلقاها لتحت.')}`,
      'SUCCESS',
      5000
    );
  }
}
