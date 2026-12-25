import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CitizenService } from '../../../core/services/citizen.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { I18nService } from '../../../core/services/i18n.service';
import { Tilt3dDirective } from '../../../shared/directives/tilt-3d.directive';

export interface MeterReading {
  id: string;
  date: string;
  indexKwh: number;
  consumptionKwh: number;
  costTnd: number;
  source: 'OCR_PHOTO' | 'TELERELEVE' | 'CONTROLEUR';
  status: 'VALIDE' | 'REJETE' | 'EN_ATTENTE';
  notes?: string;
}

@Component({
  selector: 'app-smart-billing',
  standalone: true,
  imports: [CommonModule, FormsModule, Tilt3dDirective],
  template: `
    <div class="smart-billing-page">
      
      <!-- En-tête Facture & Relève Intelligente -->
      <div class="billing-header glass-card animate-float">
        <div class="header-left">
          <div class="badge-row">
            <span class="glass-badge badge-sun">
              <span class="material-symbols-rounded">receipt_long</span>
              {{ i18n.pick('Facturation intelligente STEG & IA', 'الفوترة الذكية من STEG والذكاء الاصطناعي', 'الفوترة الذكية من الستاغ والذكاء الاصطناعي') }}
            </span>
            <span class="glass-badge badge-sky">{{ i18n.pick('Lecture OCR du compteur', 'قراءة العداد بتقنية OCR', 'قراءة العداد بتقنية OCR') }}</span>
            <span class="glass-badge badge-nature">{{ i18n.pick('Tarif basse tension réglementé', 'تعريفة الجهد المنخفض الرسمية', 'تعريفة الجهد المنخفض الرسمية') }}</span>
          </div>
          <h1 class="header-title">{{ i18n.pick('Facture prédictive & relevé par photo', 'فاتورة تقديرية وقراءة بالصور', 'فاتورة تقديرية وقراءة بالتصويرة') }}</h1>
          <p class="header-desc">
            {{ i18n.pick('Comprenez votre facture STEG, estimez vos économies et photographiez votre compteur pour transmettre un relevé certifié.', 'افهم فاتورة STEG، وقدّر مدخراتك، وصوّر عدادك لإرسال قراءة موثوقة.', 'افهم فاتورة الستاغ، واحسب التوفير، وصوّر العداد باش تبعث قراءة موثوقة.') }}
          </p>
        </div>
        
        <div class="bill-summary-pill glass-panel" appTilt3d [maxTilt]="6">
          <span class="pill-label">{{ i18n.pick('Facture estimée du mois :', 'الفاتورة المقدرة لهذا الشهر:', 'الفاتورة التقديرية للشهر هذا:') }}</span>
          <div class="pill-amount">
            <span class="currency">DT</span>
            <span class="amount">{{ currentBillEstimate() | number:'1.2-2' }}</span>
          </div>
          <span class="pill-trend" [class.trend-down]="isBillLowerThanLastMonth()">
            <span class="material-symbols-rounded">{{ isBillLowerThanLastMonth() ? 'trending_down' : 'trending_up' }}</span>
            <span>{{ isBillLowerThanLastMonth() ? i18n.pick('-8% vs mois dernier', 'أقل بـ8% من الشهر الماضي', 'ناقص 8% على الشهر اللي فات') : i18n.pick('+14% vs mois dernier', 'أكثر بـ14% من الشهر الماضي', 'زايد 14% على الشهر اللي فات') }}</span>
          </span>
        </div>
      </div>

      <!-- Navigation par Onglets du Module Facturation -->
      <div class="billing-tabs-nav glass-card">
        <button class="tab-btn" [class.active]="activeTab() === 'explainer'" (click)="activeTab.set('explainer')">
          <span class="material-symbols-rounded">psychology</span>
          <span>{{ i18n.pick('Explication de facture par IA', 'شرح الفاتورة بالذكاء الاصطناعي', 'شرح الفاتورة بالذكاء الاصطناعي') }}</span>
        </button>
        <button class="tab-btn" [class.active]="activeTab() === 'ocr'" (click)="activeTab.set('ocr')">
          <span class="material-symbols-rounded">document_scanner</span>
          <span>{{ i18n.pick('Lecture du compteur par photo OCR', 'قراءة العداد بالصورة OCR', 'قراءة العداد بالتصويرة OCR') }}</span>
        </button>
        <button class="tab-btn" [class.active]="activeTab() === 'whatif'" (click)="activeTab.set('whatif')">
          <span class="material-symbols-rounded">tune</span>
          <span>{{ i18n.pick('Simulateur IA « Et si… »', 'محاكي الذكاء الاصطناعي «ماذا لو؟»', 'محاكي الذكاء الاصطناعي «كان…»') }}</span>
        </button>
        <button class="tab-btn" [class.active]="activeTab() === 'history'" (click)="activeTab.set('history')">
          <span class="material-symbols-rounded">history</span>
          <span>{{ i18n.pick('Historique des relevés', 'سجل القراءات', 'سجل القراءات') }} ({{ readings().length }})</span>
        </button>
      </div>

      <!-- ================= ONGLET 1 : EXPLICATEUR DE FACTURE IA ================= -->
      @if (activeTab() === 'explainer') {
        <div class="tab-content explainer-grid">
          
          <!-- Décomposition des 4 Tranches Tarifaires STEG -->
          <div class="steptiers-card glass-card">
            <div class="card-head">
              <div>
                <h2 class="card-title">{{ i18n.pick('Détail des tranches tarifaires STEG', 'تفصيل شرائح تعريفة STEG', 'تفصيل شرائح تعريفة الستاغ') }}</h2>
                <p class="card-subtitle">{{ i18n.pick('Tarif progressif appliqué à vos', 'التعريفة التصاعدية المطبقة على', 'التعريفة التصاعدية على') }} <strong>{{ citizenService.consumption().monthForecastKwh }} kWh</strong> {{ i18n.pick('estimés ce mois-ci :', 'المقدرة لهذا الشهر:', 'المتوقعة للشهر هذا:') }}</p>
              </div>
              <span class="glass-badge badge-sun">{{ i18n.pick('Tarif officiel basse tension', 'التعريفة الرسمية للجهد المنخفض', 'التعريفة الرسمية للجهد المنخفض') }}</span>
            </div>

            <div class="tiers-bars-stack">
              @for (tier of getTierBreakdown(); track tier.tierName) {
                <div class="tier-item" [class.active]="tier.kwhInTier > 0">
                  <div class="tier-info-row">
                    <div class="tier-name-box">
                      <strong class="t-name">{{ i18n.pick(tier.tierName, tier.tierNameAr, tier.tierNameDarija) }}</strong>
                      <span class="t-rate">{{ tier.unitPrice }} DT / kWh</span>
                    </div>
                    <div class="tier-calc">
                      <span class="t-kwh">{{ tier.kwhInTier }} kWh</span>
                      <strong class="t-cost">{{ tier.costTnd | number:'1.3-3' }} DT</strong>
                    </div>
                  </div>

                  <div class="tier-bar-track">
                    <div 
                      class="tier-bar-fill" 
                      [style.width.%]="(tier.kwhInTier / tier.maxKwh) * 100"
                      [ngClass]="'fill-' + tier.color"
                    ></div>
                  </div>
                  <span class="t-range">{{ i18n.pick(tier.rangeLabel, tier.rangeLabelAr, tier.rangeLabelDarija) }}</span>
                </div>
              }
            </div>

            <div class="fixed-taxes-panel glass-panel">
              <div class="tax-row">
                <span>{{ i18n.pick('Redevance fixe puissance et compteur :', 'المعلوم القار للقدرة والعداد:', 'المعلوم القار للقدرة والعداد:') }}</span>
                <strong>4.200 DT</strong>
              </div>
              <div class="tax-row">
                <span>{{ i18n.pick('Taxe municipale (FODEC / électrification) :', 'الأداء البلدي (FODEC / الكهرباء):', 'الأداء البلدي (FODEC / الكهرباء):') }}</span>
                <strong>3.800 DT</strong>
              </div>
              <div class="tax-row">
                <span>{{ i18n.pick('TVA (7% sur l’énergie consommée) :', 'الأداء على القيمة المضافة (7%):', 'الأداء على القيمة المضافة (7%):') }}</span>
                <strong>{{ (currentBillEstimate() * 0.07) | number:'1.3-3' }} DT</strong>
              </div>
              <div class="tax-total-row">
                <span>{{ i18n.pick('Total de la facture TTC :', 'إجمالي الفاتورة مع الأداءات:', 'مجموع الفاتورة بالأداءات:') }}</span>
                <strong class="text-sun">{{ currentBillEstimate() | number:'1.3-3' }} DT</strong>
              </div>
            </div>
          </div>

          <!-- Analyse causale de la hausse par IA -->
          <div class="causes-card glass-card">
            <div class="card-head">
              <div>
                <h2 class="card-title">{{ i18n.pick('Analyse des variations par IA', 'تحليل تغيّر الاستهلاك بالذكاء الاصطناعي', 'تحليل تغيّر الاستهلاك بالذكاء الاصطناعي') }}</h2>
                <p class="card-subtitle">{{ i18n.pick('Comparaison avec le même mois de l’année précédente :', 'مقارنة مع الشهر نفسه من السنة الماضية:', 'مقارنة مع نفس الشهر من العام اللي فات:') }}</p>
              </div>
              <span class="glass-badge badge-coral">{{ i18n.pick('Écart détecté :', 'تم رصد فرق:', 'تسجّل فرق:') }} +14%</span>
            </div>

            <div class="causes-breakdown-list">
              <div class="cause-item glass-panel">
                <div class="cause-icon-box coral">
                  <span class="material-symbols-rounded">mode_heat</span>
                </div>
                <div class="cause-content">
                  <div class="cause-title-row">
                    <strong>{{ i18n.pick('Vague de chaleur (+4.2°C)', 'موجة حر (+4.2°C)', 'موجة سخانة (+4.2°C)') }}</strong>
                    <span class="impact-val text-coral">+18.400 DT</span>
                  </div>
                  <p class="cause-desc">{{ i18n.pick('La climatisation a fonctionné 3,5 heures de plus par jour pendant les 5 jours de forte chaleur.', 'عمل المكيف 3.5 ساعات إضافية يومياً خلال أيام الحر الخمسة.', 'المكيف خدم 3.5 ساعات زيادة كل نهار في أيام السخانة الخمسة.') }}</p>
                </div>
              </div>

              <div class="cause-item glass-panel">
                <div class="cause-icon-box sun">
                  <span class="material-symbols-rounded">water_heater</span>
                </div>
                <div class="cause-content">
                  <div class="cause-title-row">
                    <strong>{{ i18n.pick('Chauffe-eau utilisé aux heures pleines', 'استعمال سخان الماء في أوقات الذروة', 'سخان الماء يخدم في وقت الذروة') }}</strong>
                    <span class="impact-val text-sun">+7.800 DT</span>
                  </div>
                  <p class="cause-desc">{{ i18n.pick('Utilisation fréquente entre 19 h et 21 h, pendant la tranche la plus chère.', 'استعمال متكرر بين السابعة والتاسعة مساءً، وهي الشريحة الأعلى سعراً.', 'استعمال متكرر بين السبعة والتسعة متاع الليل، وقت التعريفة الأغلى.') }}</p>
                </div>
              </div>

              <div class="cause-item glass-panel">
                <div class="cause-icon-box nature">
                  <span class="material-symbols-rounded">solar_power</span>
                </div>
                <div class="cause-content">
                  <div class="cause-title-row">
                    <strong>{{ i18n.pick('Compensation solaire photovoltaïque', 'تعويض بالطاقة الشمسية الكهروضوئية', 'تعويض بالطاقة الشمسية') }}</strong>
                    <span class="impact-val text-nature">-12.600 DT</span>
                  </div>
                  <p class="cause-desc">{{ i18n.pick('Vos panneaux ont produit 62 kWh injectés sur le réseau, réduisant la tranche 3.', 'أنتجت ألواحك 62 kWh تم ضخها في الشبكة، مما خفّض الشريحة الثالثة.', 'ألواحك أنتجت 62 kWh وتبعت للشبكة، ونقصت الشريحة الثالثة.') }}</p>
                </div>
              </div>
            </div>

            <!-- Conseil de régulation instantané -->
            <div class="ai-recommendation-box glass-panel">
              <span class="material-symbols-rounded ai-sparkle">tips_and_updates</span>
              <div>
                <strong>{{ i18n.pick('Recommandation du conseiller IA :', 'توصية مستشار الذكاء الاصطناعي:', 'نصيحة مستشار الذكاء الاصطناعي:') }}</strong>
                <p>{{ i18n.pick('Réglez la climatisation à 26°C et programmez le chauffe-eau à 23 h pour économiser', 'اضبط المكيف على 26° وبرمج سخان الماء على الساعة 23 لتوفير', 'هبّط المكيف لـ26° وبرمج سخان الماء للـ23 باش توفّر') }} <strong>24.500 DT</strong> {{ i18n.pick('le mois prochain.', 'الشهر القادم.', 'الشهر الجاي.') }}</p>
              </div>
            </div>

          </div>

        </div>
      }

      <!-- ================= ONGLET 2 : RELÈVE PAR PHOTO OCR [IA] ================= -->
      @if (activeTab() === 'ocr') {
        <div class="tab-content ocr-layout">
          
          <div class="ocr-scanner-card glass-card">
            <div class="card-head">
              <div>
                <h2 class="card-title">{{ i18n.pick('Scanner intelligent de compteur STEG', 'ماسح ذكي لعداد STEG', 'ماسح ذكي لعداد الستاغ') }}</h2>
                <p class="card-subtitle">{{ i18n.pick('Photographiez votre cadran : l’algorithme lit les chiffres et extrait l’index.', 'صوّر شاشة العداد: تقوم الخوارزمية بقراءة الأرقام واستخراج المؤشر.', 'صوّر شاشة العداد: الخوارزمية تقرا الأرقام وتستخرج المؤشر.') }}</p>
              </div>
              <span class="glass-badge badge-sky">Vision AI v2.4</span>
            </div>

            <div class="scanner-viewport">
              @if (!scannedImage()) {
                <div class="upload-placeholder" (click)="simulatePhotoUpload()">
                  <span class="material-symbols-rounded camera-icon">photo_camera</span>
                  <div class="placeholder-text">
                    <strong>{{ i18n.pick('Prendre ou importer une photo', 'التقط أو استورد صورة', 'صوّر ولا استورد تصويرة') }}</strong>
                    <span>{{ i18n.pick('Cadrez les 6 chiffres du cadran (kWh)', 'وجّه الكاميرا نحو أرقام العداد الستة (kWh)', 'صوّر الأرقام الستة متاع العداد (kWh)') }}</span>
                  </div>
                  <button type="button" class="btn-primary">
                    <span class="material-symbols-rounded">upload</span>
                    <span>{{ i18n.pick('Sélectionner une photo du compteur', 'اختيار صورة العداد', 'اختار تصويرة العداد') }}</span>
                  </button>
                </div>
              } @else {
                <div class="active-scan-container">
                  <img [src]="scannedImage()" alt="Compteur Scanné" class="scanned-preview-img" />
                  
                  <!-- Boîte englobante verte OCR animée -->
                  <div class="ocr-bounding-box" [class.scanning]="isScanning()">
                    <div class="laser-scanner-line"></div>
                    <span class="ocr-tag">{{ i18n.pick('Index détecté :', 'المؤشر المكتشف:', 'المؤشر اللي تلقى:') }} {{ detectedIndex() }} kWh</span>
                  </div>

                  @if (isScanning()) {
                    <div class="scan-overlay">
                      <span class="material-symbols-rounded spinner-icon">hourglass_top</span>
                      <span>{{ i18n.pick('Lecture des chiffres en cours…', 'جارٍ استخراج الأرقام…', 'قاعدين نقراو في الأرقام…') }}</span>
                    </div>
                  }
                </div>
              }
            </div>

            @if (scannedImage() && !isScanning()) {
              <div class="scan-result-panel glass-panel">
                <div class="detected-display">
                  <span class="d-label">{{ i18n.pick('Index détecté par OCR :', 'المؤشر المكتشف بتقنية OCR:', 'المؤشر اللي تلقى بـOCR:') }}</span>
                  <div class="digits-odometer">
                    @for (digit of detectedIndex().toString().padStart(6, '0').split(''); track $index) {
                      <span class="digit-box">{{ digit }}</span>
                    }
                    <span class="unit">kWh</span>
                  </div>
                </div>

                <div class="verification-controls">
                  <label class="form-label">{{ i18n.pick('Ajuster manuellement si nécessaire :', 'عدّل القراءة يدوياً عند الحاجة:', 'بدّل القراءة بيدك كان يلزم:') }}</label>
                  <div class="input-with-button">
                    <input 
                      type="number" 
                      class="form-input" 
                      [(ngModel)]="detectedIndex" 
                      name="detectedIndex"
                    />
                    <button class="btn-primary" (click)="submitReading()">
                      <span class="material-symbols-rounded">check_circle</span>
                      <span>{{ i18n.pick('Valider et transmettre à la STEG', 'تأكيد وإرسال القراءة إلى STEG', 'أكد وابعث القراءة للستاغ') }}</span>
                    </button>
                    <button class="btn-secondary" (click)="resetScanner()">
                      <span class="material-symbols-rounded">refresh</span>
                      <span>{{ i18n.pick('Reprendre', 'إعادة المحاولة', 'عاود') }}</span>
                    </button>
                  </div>
                </div>

                @if (validationError()) {
                  <div class="validation-error-alert animate-float">
                    <span class="material-symbols-rounded">warning</span>
                    <div>
                      <strong>{{ i18n.pick('Incohérence détectée :', 'تم اكتشاف عدم تطابق:', 'تلقى اختلاف:') }}</strong>
                      <p>{{ validationError() }}</p>
                    </div>
                  </div>
                }
              </div>
            }

          </div>

          <!-- Guide pour une bonne photo -->
          <div class="ocr-guide-card glass-card">
            <h3 class="guide-title">{{ i18n.pick('Contrôles automatiques de validité', 'فحوصات آلية للتحقق من صحة القراءة', 'تثبّت آلي من صحة القراءة') }}</h3>
            <div class="rules-list">
              <div class="rule-item">
                <span class="material-symbols-rounded check-icon text-nature">check_circle</span>
                <div>
                  <strong>{{ i18n.pick('Vérification de progression :', 'التحقق من تسلسل القراءات:', 'التثبت من تدرّج القراءات:') }}</strong>
                  <p>{{ i18n.pick('L’index ne peut pas être inférieur à votre dernière lecture validée', 'لا يمكن أن يكون المؤشر أقل من آخر قراءة مؤكدة لديك', 'المؤشر ما ينجمش يكون أقل من آخر قراءة متثبت منها') }} ({{ lastValidatedIndex }} kWh).</p>
                </div>
              </div>
              <div class="rule-item">
                <span class="material-symbols-rounded check-icon text-nature">check_circle</span>
                <div>
                  <strong>{{ i18n.pick('Seuil de vraisemblance :', 'حدّ التحقق من المعقولية:', 'حدّ التثبت من المعقولية:') }}</strong>
                  <p>{{ i18n.pick('Une hausse supérieure à 2 500 kWh en 30 jours déclenche une double vérification.', 'تؤدي زيادة تتجاوز 2,500 kWh خلال 30 يوماً إلى تحقق إضافي.', 'زيادة أكثر من 2,500 kWh في 30 نهار تستوجب تثبت إضافي.') }}</p>
                </div>
              </div>
              <div class="rule-item">
                <span class="material-symbols-rounded check-icon text-nature">check_circle</span>
                <div>
                  <strong>{{ i18n.pick('Horodatage et métadonnées EXIF :', 'التوقيت وبيانات EXIF:', 'التوقيت ومعطيات EXIF:') }}</strong>
                  <p>{{ i18n.pick('La date et l’heure de la photo sont enregistrées pour garantir sa traçabilité.', 'يتم تسجيل تاريخ ووقت الصورة لضمان إمكانية التحقق منها.', 'يتسجل تاريخ ووقت التصويرة باش تنجم تتثبت منها.') }}</p>
                </div>
              </div>
            </div>

            <div class="meter-info-card glass-panel">
              <span class="lbl">{{ i18n.pick('Compteur actif associé :', 'العداد النشط المرتبط:', 'العداد النشيط المرتبط:') }}</span>
              <strong>MTR-TN-882419 ({{ i18n.pick('électronique monophasé', 'إلكتروني أحادي الطور', 'إلكتروني أحادي الطور') }})</strong>
              <span>{{ i18n.pick('Dernière lecture STEG :', 'آخر قراءة من STEG:', 'آخر قراءة من الستاغ:') }} <strong>15 septembre 2025 (48 100 kWh)</strong></span>
            </div>
          </div>

        </div>
      }

      <!-- ================= ONGLET 3 : SIMULATEUR « ET SI... » IA ================= -->
      @if (activeTab() === 'whatif') {
        <div class="tab-content whatif-grid">
          
          <div class="sim-controls-card glass-card">
            <div class="card-head">
              <div>
                <h2 class="card-title">{{ i18n.pick('Simulateur d’économies « Et si… »', 'محاكي التوفير «ماذا لو؟»', 'محاكي التوفير «كان…»') }}</h2>
                <p class="card-subtitle">{{ i18n.pick('Estimez l’impact de vos changements d’habitudes sur votre prochaine facture.', 'اختبر أثر تغيير عاداتك على فاتورتك القادمة.', 'جرّب تأثير تبديل عاداتك على فاتورتك الجاية.') }}</p>
              </div>
              <button class="btn-secondary" (click)="resetSimulation()">
                <span class="material-symbols-rounded">restart_alt</span>
                <span>{{ i18n.pick('Réinitialiser', 'إعادة الضبط', 'عاود من الأول') }}</span>
              </button>
            </div>

            <div class="sim-sliders-list">
              <!-- Curseur Climatisation -->
              <div class="sim-slider-box glass-panel">
                <div class="sim-slider-header">
                  <div class="icon-label">
                    <span class="material-symbols-rounded text-coral">ac_unit</span>
                    <div>
                      <strong>{{ i18n.pick('Climatisation / chauffage réversible', 'التكييف / التدفئة العكسية', 'التكييف / التدفئة العكسية') }}</strong>
                      <span>{{ i18n.pick('Température souhaitée', 'درجة الحرارة المطلوبة', 'الحرارة اللي تحب عليها') }}</span>
                    </div>
                  </div>
                  <strong class="sim-val text-coral">{{ acTemp() }} °C</strong>
                </div>
                <input 
                  type="range" 
                  min="20" 
                  max="28" 
                  step="1" 
                  [ngModel]="acTemp()" 
                  (ngModelChange)="acTemp.set($event)" 
                  class="range-slider"
                />
                <div class="range-labels">
                  <span>20°C ({{ i18n.pick('élevé', 'استهلاك مرتفع', 'استهلاك كبير') }})</span>
                  <span class="highlight">26°C ({{ i18n.pick('recommandé par STEG', 'موصى به من STEG', 'تنصح بيه الستاغ') }})</span>
                  <span>28°C ({{ i18n.pick('économie maximale', 'أقصى توفير', 'أقصى توفير') }})</span>
                </div>
              </div>

              <!-- Curseur Heures Creuses Lave-Linge -->
              <div class="sim-slider-box glass-panel">
                <div class="sim-slider-header">
                  <div class="icon-label">
                    <span class="material-symbols-rounded text-sky">local_laundry_service</span>
                    <div>
                      <strong>{{ i18n.pick('Utilisation des heures creuses (22 h - 06 h)', 'استعمال أوقات التعريفة المخفضة (22:00 - 06:00)', 'استعمال وقت التعريفة الناقصة (22:00 - 06:00)') }}</strong>
                      <span>{{ i18n.pick('Part des appareils utilisés la nuit', 'نسبة الأجهزة المستعملة ليلاً', 'قدّاش من جهاز يخدم بالليل') }}</span>
                    </div>
                  </div>
                  <strong class="sim-val text-sky">{{ offPeakShiftPct() }}%</strong>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  step="10" 
                  [ngModel]="offPeakShiftPct()" 
                  (ngModelChange)="offPeakShiftPct.set($event)" 
                  class="range-slider"
                />
              </div>

              <!-- Curseur Éclairage LED -->
              <div class="sim-slider-box glass-panel">
                <div class="sim-slider-header">
                  <div class="icon-label">
                    <span class="material-symbols-rounded text-sun">lightbulb</span>
                    <div>
                      <strong>{{ i18n.pick('Remplacer les ampoules par des LED', 'استبدال المصابيح بمصابيح LED', 'بدّل اللمبات بـLED') }}</strong>
                      <span>{{ i18n.pick('Nombre d’ampoules remplacées', 'عدد المصابيح المستبدلة', 'عدد اللمبات اللي تبدّلت') }}</span>
                    </div>
                  </div>
                  <strong class="sim-val text-sun">{{ ledBulbs() }} ampoules</strong>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="20" 
                  step="2" 
                  [ngModel]="ledBulbs()" 
                  (ngModelChange)="ledBulbs.set($event)" 
                  class="range-slider"
                />
              </div>

              <!-- Toggle Veilles Appareils -->
              <div class="sim-toggle-row glass-panel">
                <div class="icon-label">
                  <span class="material-symbols-rounded text-nature">power_settings_new</span>
                  <div>
                    <strong>{{ i18n.pick('Éteindre les appareils en veille la nuit', 'إيقاف الأجهزة في وضع الاستعداد ليلاً', 'طفّي الأجهزة اللي تبقى شاعلة بالليل') }}</strong>
                    <span>TV, {{ i18n.pick('décodeur, routeur internet, console', 'جهاز الاستقبال، موجّه الإنترنت، منصة ألعاب', 'الريسيفر، الراوتر، آلة الألعاب') }}</span>
                  </div>
                </div>
                <label class="switch">
                  <input type="checkbox" [checked]="cutStandby()" (change)="cutStandby.set(!cutStandby())" />
                  <span class="slider round"></span>
                </label>
              </div>

            </div>
          </div>

          <!-- Résultat financier en direct -->
          <div class="sim-result-card glass-card" appTilt3d [maxTilt]="6">
            <div class="result-badge-row">
              <span class="glass-badge badge-nature">{{ i18n.pick('Résultat estimé par IA', 'نتيجة مقدرة بالذكاء الاصطناعي', 'نتيجة محسوبة بالذكاء الاصطناعي') }}</span>
            </div>
            
            <h3 class="result-title">{{ i18n.pick('Économies mensuelles estimées :', 'التوفير الشهري المتوقع:', 'التوفير الشهري المتوقع:') }}</h3>
            
            <div class="savings-amount-display">
              <span class="minus">-</span>
              <span class="num">{{ calculateSimSavings() | number:'1.2-2' }}</span>
              <span class="cur">{{ i18n.pick('DT / mois', 'د.ت / شهر', 'د.ت / شهر') }}</span>
            </div>

            <div class="yearly-badge glass-panel">
              <span>{{ i18n.pick('Soit une économie annuelle de :', 'أي توفير سنوي قدره:', 'يعني توفّر في العام قدّو:') }}</span>
              <strong class="text-nature">{{ (calculateSimSavings() * 12) | number:'1.0-0' }} {{ i18n.pick('dinars tunisiens', 'دينار تونسي', 'دينار تونسي') }}</strong>
            </div>

            <div class="impact-metrics-row">
              <div class="i-box">
                <span class="material-symbols-rounded icon text-sky">bolt</span>
                <strong>-{{ calculateKwhSaved() }} kWh</strong>
                <span>{{ i18n.pick('Énergie économisée', 'الطاقة التي تم توفيرها', 'الطاقة اللي توفّرت') }}</span>
              </div>
              <div class="i-box">
                <span class="material-symbols-rounded icon text-nature">forest</span>
                <strong>-{{ (calculateKwhSaved() * 0.52) | number:'1.0-0' }} kg</strong>
                <span>{{ i18n.pick('Émissions de CO₂ évitées', 'انبعاثات CO₂ التي تم تجنبها', 'انبعاثات CO₂ اللي تفاديناها') }}</span>
              </div>
            </div>

            <button class="btn-primary btn-apply-tips" (click)="saveSimulationPlan()">
              <span class="material-symbols-rounded">bookmark_added</span>
              <span>{{ i18n.pick('Adopter ce plan d’économie dans mon espace', 'اعتماد خطة التوفير في مساحتي', 'اعتمد خطة التوفير في فضائي') }}</span>
            </button>
          </div>

        </div>
      }

      <!-- ================= ONGLET 4 : HISTORIQUE DES RELEVÉS ================= -->
      @if (activeTab() === 'history') {
        <div class="tab-content glass-card">
          <div class="table-top-bar">
            <div>
              <h2 class="card-title">{{ i18n.pick('Registre certifié des relevés', 'سجل القراءات المعتمدة', 'سجل القراءات المعتمدة') }}</h2>
              <p class="card-subtitle">{{ i18n.pick('Historique des index transmis par télérelevé, photo OCR ou agent STEG.', 'سجل القراءات المرسلة آلياً أو بالصور أو عبر أعوان STEG.', 'سجل القراءات اللي تبعثت آلياً ولا بالتصويرة ولا من عون الستاغ.') }}</p>
            </div>
            <button class="btn-sky" (click)="exportReadingsCSV()">
              <span class="material-symbols-rounded">download</span>
              <span>{{ i18n.pick('Exporter l’historique (CSV)', 'تصدير السجل (CSV)', 'صدّر السجل (CSV)') }}</span>
            </button>
          </div>

          <div class="table-responsive">
            <table class="volttn-table">
              <thead>
                <tr>
                  <th style="min-width: 130px;">{{ i18n.pick('Date de lecture', 'تاريخ القراءة', 'تاريخ القراءة') }}</th>
                  <th style="min-width: 140px;">{{ i18n.pick('Index du compteur', 'مؤشر العداد', 'مؤشر العداد') }}</th>
                  <th style="min-width: 140px;">{{ i18n.pick('Consommation', 'الاستهلاك', 'الاستهلاك') }}</th>
                  <th style="min-width: 130px;">{{ i18n.pick('Facture TTC', 'الفاتورة مع الأداءات', 'الفاتورة بالأداءات') }}</th>
                  <th style="min-width: 160px;">{{ i18n.pick('Source de lecture', 'مصدر القراءة', 'مصدر القراءة') }}</th>
                  <th style="min-width: 120px;">{{ i18n.pick('Statut STEG', 'حالة STEG', 'حالة الستاغ') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (r of readings(); track r.id) {
                  <tr>
                    <td><strong>{{ r.date }}</strong></td>
                    <td><span class="meter-chip-mono">{{ r.indexKwh | number }} kWh</span></td>
                    <td><strong>+{{ r.consumptionKwh }} kWh</strong></td>
                    <td><strong class="text-sun">{{ r.costTnd | number:'1.3-3' }} DT</strong></td>
                    <td>
                      <span class="glass-badge" [ngClass]="getSourceBadge(r.source)">
                        <span class="material-symbols-rounded badge-mini-icon">{{ getSourceIcon(r.source) }}</span>
                        <span>{{ getSourceLabel(r.source) }}</span>
                      </span>
                    </td>
                    <td>
                      <span class="glass-badge" [ngClass]="r.status === 'VALIDE' ? 'badge-nature' : 'badge-coral'">
                        {{ getReadingStatusLabel(r.status) }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

    </div>
  `,
  styles: [`
    .smart-billing-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
      padding-bottom: 50px;
    }

    .billing-header {
      padding: 26px 30px;
      border-radius: var(--radius-xl);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 20px;
      flex-wrap: wrap;
    }

    .badge-row {
      display: flex;
      gap: 8px;
      margin-bottom: 8px;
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
      max-width: 650px;
      line-height: 1.4;
    }

    .bill-summary-pill {
      padding: 16px 24px;
      border-radius: var(--radius-lg);
      background: rgba(255, 255, 255, 0.95);
      border: 1.5px solid rgba(251, 133, 0, 0.3);
      box-shadow: var(--shadow-md);
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      min-width: 220px;
    }

    .pill-label { font-size: 11px; font-weight: 700; color: var(--text-muted); }
    .pill-amount {
      display: flex;
      align-items: baseline;
      gap: 4px;
      .currency { font-size: 14px; font-weight: 800; color: var(--sun-amber); }
      .amount { font-size: 32px; font-weight: 900; color: var(--text-main); line-height: 1.1; }
    }
    .pill-trend {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 11.5px;
      font-weight: 800;
      color: var(--alert-coral);
      &.trend-down { color: var(--nature-green); }
      .material-symbols-rounded { font-size: 15px; }
    }

    .billing-tabs-nav {
      display: flex;
      gap: 8px;
      padding: 8px 12px;
      border-radius: var(--radius-lg);
      overflow-x: auto;
    }

    .tab-btn {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 18px;
      border-radius: var(--radius-full);
      border: 1px solid rgba(29, 53, 87, 0.08);
      background: rgba(255, 255, 255, 0.85);
      color: var(--text-muted);
      font-size: 13px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
      transition: all var(--transition-fast);

      .material-symbols-rounded { font-size: 18px; }

      &:hover { color: var(--text-main); }
      &.active {
        background: var(--text-main);
        color: #FFFFFF;
        border-color: transparent;
      }
    }

    .tab-content {
      padding: 26px;
      border-radius: var(--radius-xl);
    }

    /* Explainer Grid */
    .explainer-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      padding: 0;
      background: transparent;
    }

    .steptiers-card, .causes-card {
      padding: 26px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .card-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }

    .card-title { font-size: 18px; font-weight: 900; color: var(--text-main); }
    .card-subtitle { font-size: 12.5px; color: var(--text-muted); margin-top: 2px; }

    .tiers-bars-stack {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .tier-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 8px 12px;
      border-radius: var(--radius-md);
      background: rgba(29, 53, 87, 0.02);
      border: 1px solid rgba(29, 53, 87, 0.05);

      &.active {
        background: rgba(255, 255, 255, 0.9);
        border-color: rgba(251, 133, 0, 0.2);
      }
    }

    .tier-info-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 13px;
    }

    .tier-name-box {
      display: flex;
      align-items: center;
      gap: 8px;
      .t-name { font-weight: 800; color: var(--text-main); }
      .t-rate { font-size: 11.5px; color: var(--text-muted); }
    }

    .tier-calc {
      display: flex;
      gap: 12px;
      .t-kwh { color: var(--text-muted); font-size: 12.5px; }
      .t-cost { color: var(--text-main); }
    }

    .tier-bar-track {
      width: 100%;
      height: 8px;
      border-radius: var(--radius-full);
      background: rgba(29, 53, 87, 0.08);
      overflow: hidden;
    }

    .tier-bar-fill {
      height: 100%;
      border-radius: var(--radius-full);
      transition: width 0.6s ease;

      &.fill-green { background: linear-gradient(to right, #52B788, #2D6A4F); }
      &.fill-sky { background: linear-gradient(to right, #4CC9F0, #2A9DF4); }
      &.fill-amber { background: linear-gradient(to right, #FFB703, #FB8500); }
      &.fill-coral { background: linear-gradient(to right, #FF6B6B, #D90429); }
    }

    .t-range { font-size: 10.5px; color: var(--text-light); }

    .fixed-taxes-panel {
      padding: 14px 18px;
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 12.5px;

      .tax-row {
        display: flex;
        justify-content: space-between;
        color: var(--text-muted);
      }
      .tax-total-row {
        display: flex;
        justify-content: space-between;
        padding-top: 8px;
        margin-top: 4px;
        border-top: 1.5px solid rgba(29, 53, 87, 0.1);
        font-size: 14px;
        font-weight: 900;
        color: var(--text-main);
      }
    }

    /* Causes list */
    .causes-breakdown-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .cause-item {
      display: flex;
      gap: 14px;
      padding: 14px 16px;
      border-radius: var(--radius-md);
      align-items: flex-start;
    }

    .cause-icon-box {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      .material-symbols-rounded { font-size: 20px; color: #FFFFFF; }
      &.coral { background: var(--alert-coral); }
      &.sun { background: var(--sun-amber); }
      &.nature { background: var(--nature-green); }
    }

    .cause-content { flex: 1; display: flex; flex-direction: column; gap: 4px; }
    .cause-title-row {
      display: flex;
      justify-content: space-between;
      font-size: 13.5px;
      .impact-val { font-weight: 900; }
    }
    .cause-desc { font-size: 12px; color: var(--text-muted); line-height: 1.35; }

    .ai-recommendation-box {
      padding: 14px 16px;
      border-radius: var(--radius-md);
      display: flex;
      gap: 12px;
      background: rgba(255, 240, 194, 0.4);
      border-left: 4px solid var(--sun-amber);
      font-size: 12px;
      color: var(--text-main);
      line-height: 1.4;

      .ai-sparkle { color: var(--sun-amber); font-size: 24px; flex-shrink: 0; }
    }

    /* OCR Layout */
    .ocr-layout {
      display: grid;
      grid-template-columns: 1.3fr 0.7fr;
      gap: 24px;
      padding: 0;
      background: transparent;
    }

    .ocr-scanner-card, .ocr-guide-card {
      padding: 26px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .scanner-viewport {
      min-height: 320px;
      border-radius: var(--radius-lg);
      border: 2px dashed rgba(29, 53, 87, 0.2);
      background: rgba(29, 53, 87, 0.03);
      display: flex;
      align-items: center;
      justify-content: center;
      position: relative;
      overflow: hidden;
    }

    .upload-placeholder {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 12px;
      text-align: center;
      cursor: pointer;
      padding: 30px;
      .camera-icon { font-size: 52px; color: var(--sky-ocean); }
      .placeholder-text {
        strong { font-size: 15px; color: var(--text-main); display: block; }
        span { font-size: 12px; color: var(--text-light); }
      }
    }

    .active-scan-container {
      width: 100%;
      height: 360px;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #000000;
    }

    .scanned-preview-img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
      opacity: 0.85;
    }

    .ocr-bounding-box {
      position: absolute;
      top: 38%;
      left: 28%;
      width: 44%;
      height: 22%;
      border: 2.5px solid #52B788;
      box-shadow: 0 0 15px rgba(82, 183, 136, 0.6);
      border-radius: 6px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;

      &.scanning .laser-scanner-line {
        height: 2px;
        background: #FF6B6B;
        box-shadow: 0 0 10px #FF6B6B;
        animation: laserScan 1.5s infinite alternate ease-in-out;
      }
    }

    @keyframes laserScan {
      0% { transform: translateY(0); }
      100% { transform: translateY(60px); }
    }

    .ocr-tag {
      position: absolute;
      top: -24px;
      left: 0;
      background: #52B788;
      color: #FFFFFF;
      font-size: 10px;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 4px;
      white-space: nowrap;
    }

    .scan-overlay {
      position: absolute;
      inset: 0;
      background: rgba(0, 0, 0, 0.6);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      gap: 10px;
      font-size: 13px;
      font-weight: 700;
      .spinner-icon { font-size: 36px; animation: spin 1s infinite linear; }
    }

    @keyframes spin { 100% { transform: rotate(360deg); } }

    .scan-result-panel {
      padding: 18px 22px;
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .detected-display {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      .d-label { font-size: 12px; font-weight: 700; color: var(--text-muted); }
    }

    .digits-odometer {
      display: flex;
      gap: 4px;
      align-items: center;
      .digit-box {
        font-family: monospace;
        font-size: 24px;
        font-weight: 900;
        background: #1D3557;
        color: #FFFFFF;
        padding: 6px 12px;
        border-radius: 6px;
        box-shadow: inset 0 2px 4px rgba(0,0,0,0.5);
      }
      .unit { font-size: 14px; font-weight: 800; color: var(--text-muted); margin-left: 6px; }
    }

    .verification-controls {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .input-with-button {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      .form-input { max-width: 180px; font-size: 15px; font-weight: 800; }
    }

    .validation-error-alert {
      display: flex;
      gap: 10px;
      background: var(--alert-coral-light);
      border-left: 4px solid var(--alert-coral);
      padding: 12px 14px;
      border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
      color: #B91C1C;
      font-size: 12.5px;
      line-height: 1.35;
      .material-symbols-rounded { font-size: 22px; flex-shrink: 0; }
    }

    /* Rules Guide */
    .rules-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .rule-item {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      font-size: 12.5px;
      strong { color: var(--text-main); display: block; margin-bottom: 2px; }
      p { color: var(--text-muted); line-height: 1.3; }
      .check-icon { font-size: 20px; }
    }

    .meter-info-card {
      padding: 14px;
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: 12px;
      .lbl { font-weight: 700; color: var(--text-muted); }
      strong { color: var(--text-main); font-size: 13px; }
    }

    /* What-If Grid */
    .whatif-grid {
      display: grid;
      grid-template-columns: 1.2fr 0.8fr;
      gap: 24px;
      padding: 0;
      background: transparent;
    }

    .sim-controls-card, .sim-result-card {
      padding: 26px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .sim-sliders-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .sim-slider-box {
      padding: 14px 18px;
      border-radius: var(--radius-md);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .sim-slider-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .icon-label {
      display: flex;
      align-items: center;
      gap: 10px;
      strong { font-size: 13.5px; color: var(--text-main); display: block; }
      span { font-size: 11.5px; color: var(--text-light); }
      .material-symbols-rounded { font-size: 24px; }
    }

    .sim-val { font-size: 16px; font-weight: 900; }

    .range-labels {
      display: flex;
      justify-content: space-between;
      font-size: 10.5px;
      color: var(--text-light);
      .highlight { color: var(--sun-amber); font-weight: 800; }
    }

    .sim-toggle-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 18px;
      border-radius: var(--radius-md);
    }

    /* Switch */
    .switch {
      position: relative;
      display: inline-block;
      width: 46px;
      height: 24px;
      input { opacity: 0; width: 0; height: 0; }
    }
    .slider {
      position: absolute;
      cursor: pointer;
      top: 0; left: 0; right: 0; bottom: 0;
      background-color: #CBD5E1;
      transition: .4s;
      &.round { border-radius: 34px; }
      &.round:before { border-radius: 50%; }
    }
    .slider:before {
      position: absolute;
      content: "";
      height: 18px;
      width: 18px;
      left: 3px;
      bottom: 3px;
      background-color: white;
      transition: .4s;
    }
    input:checked + .slider { background-color: var(--nature-green); }
    input:checked + .slider:before { transform: translateX(22px); }

    /* Result Card */
    .sim-result-card {
      align-items: center;
      text-align: center;
      justify-content: center;
      background: linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(234,247,240,0.8) 100%);
    }

    .result-title { font-size: 15px; color: var(--text-muted); font-weight: 700; }

    .savings-amount-display {
      display: flex;
      align-items: baseline;
      gap: 6px;
      margin: 10px 0;
      .minus { font-size: 32px; font-weight: 900; color: var(--nature-green); }
      .num { font-size: 54px; font-weight: 900; color: var(--nature-green); line-height: 1; }
      .cur { font-size: 16px; font-weight: 800; color: var(--text-muted); }
    }

    .yearly-badge {
      padding: 10px 18px;
      border-radius: var(--radius-full);
      display: flex;
      gap: 6px;
      font-size: 12.5px;
      color: var(--text-main);
      margin-bottom: 16px;
    }

    .impact-metrics-row {
      display: flex;
      gap: 16px;
      width: 100%;
      margin-bottom: 20px;
    }

    .i-box {
      flex: 1;
      padding: 12px;
      border-radius: var(--radius-md);
      background: rgba(255, 255, 255, 0.9);
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      strong { font-size: 16px; color: var(--text-main); }
      span { font-size: 11px; color: var(--text-light); }
      .icon { font-size: 24px; }
    }

    .btn-apply-tips { width: 100%; padding: 12px; font-size: 14px; }

    /* Table Meter Mono */
    .meter-chip-mono {
      font-family: monospace;
      font-size: 13px;
      font-weight: 800;
      background: rgba(29, 53, 87, 0.06);
      padding: 3px 8px;
      border-radius: var(--radius-sm);
    }

    .badge-mini-icon { font-size: 14px; margin-right: 4px; }

    /* ===== RESPONSIVE SMART BILLING ===== */

    /* Tablet (641px – 1024px) */
    @media (max-width: 1024px) {
      .explainer-grid, .ocr-layout, .whatif-grid { grid-template-columns: 1fr; }
      .billing-tabs-nav {
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        white-space: nowrap;
        display: flex;
        flex-wrap: nowrap;
        gap: 4px;
      }
    }

    /* Mobile (≤ 640px) */
    @media (max-width: 640px) {
      .smart-billing-page { gap: 12px; }

      .billing-header {
        flex-direction: column !important;
        gap: 14px;
        padding: 16px !important;
      }
      .header-title { font-size: 18px; }
      .header-desc { font-size: 12.5px; }

      .bill-summary-pill {
        width: 100%;
        text-align: center;
      }

      .billing-tabs-nav {
        padding: 6px 10px;
        gap: 4px;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        white-space: nowrap;
        display: flex;
        flex-wrap: nowrap;
      }
      .tab-btn {
        padding: 6px 10px;
        font-size: 11.5px;
        white-space: nowrap;
      }

      .steptiers-card { padding: 16px; }
      .ocr-scanner-card, .ocr-guide-card,
      .sim-controls-card, .sim-result-card { padding: 16px; }

      .scanner-viewport { min-height: 220px; }
      .active-scan-container { height: 260px; }

      .i-boxes-row {
        gap: 10px;
      }

      /* History table scrollable */
      .table-responsive { border-radius: var(--radius-md); }
    }

    /* Small mobile (≤ 380px) */
    @media (max-width: 380px) {
      .billing-tabs-nav { padding: 6px 8px; }
      .tab-btn { font-size: 10.5px; padding: 5px 8px; }
    }
  `]
})
export class SmartBillingComponent {
  citizenService = inject(CitizenService);
  authService = inject(AuthService);
  notifService = inject(NotificationService);
  i18n = inject(I18nService);

  activeTab = signal<'explainer' | 'ocr' | 'whatif' | 'history'>('explainer');

  currentBillEstimate = signal<number>(84.750);
  lastValidatedIndex = 48100;

  // OCR state
  scannedImage = signal<string | null>(null);
  isScanning = signal<boolean>(false);
  detectedIndex = signal<number>(48291);
  validationError = signal<string | null>(null);

  // What-If Simulator state
  acTemp = signal<number>(25);
  offPeakShiftPct = signal<number>(40);
  ledBulbs = signal<number>(6);
  cutStandby = signal<boolean>(true);

  // Relevés historiques synchronisés avec le backend
  readings = this.citizenService.readings;

  isBillLowerThanLastMonth(): boolean {
    return true;
  }

  getTierBreakdown() {
    const kwh = this.citizenService.consumption()?.monthForecastKwh || 210;
    return [
      { tierName: 'Tranche 1 (Économique)', tierNameAr: 'الشريحة 1 (اقتصادية)', tierNameDarija: 'الشريحة 1 (اقتصادية)', unitPrice: 0.181, kwhInTier: Math.min(kwh, 50), maxKwh: 50, costTnd: Math.min(kwh, 50) * 0.181, rangeLabel: '0 à 50 kWh', rangeLabelAr: 'من 0 إلى 50 kWh', rangeLabelDarija: 'من 0 لـ50 kWh', color: 'green' },
      { tierName: 'Tranche 2 (Normale)', tierNameAr: 'الشريحة 2 (عادية)', tierNameDarija: 'الشريحة 2 (عادية)', unitPrice: 0.223, kwhInTier: Math.max(0, Math.min(kwh - 50, 50)), maxKwh: 50, costTnd: Math.max(0, Math.min(kwh - 50, 50)) * 0.223, rangeLabel: '51 à 100 kWh', rangeLabelAr: 'من 51 إلى 100 kWh', rangeLabelDarija: 'من 51 لـ100 kWh', color: 'sky' },
      { tierName: 'Tranche 3 (Confort)', tierNameAr: 'الشريحة 3 (راحة)', tierNameDarija: 'الشريحة 3 (راحة)', unitPrice: 0.338, kwhInTier: Math.max(0, Math.min(kwh - 100, 100)), maxKwh: 100, costTnd: Math.max(0, Math.min(kwh - 100, 100)) * 0.338, rangeLabel: '101 à 200 kWh', rangeLabelAr: 'من 101 إلى 200 kWh', rangeLabelDarija: 'من 101 لـ200 kWh', color: 'amber' },
      { tierName: 'Tranche 4 (Forte)', tierNameAr: 'الشريحة 4 (استهلاك مرتفع)', tierNameDarija: 'الشريحة 4 (استهلاك كبير)', unitPrice: 0.410, kwhInTier: Math.max(0, kwh - 200), maxKwh: 150, costTnd: Math.max(0, kwh - 200) * 0.410, rangeLabel: '> 200 kWh', rangeLabelAr: 'أكثر من 200 kWh', rangeLabelDarija: 'أكثر من 200 kWh', color: 'coral' }
    ];
  }

  simulatePhotoUpload(): void {
    this.scannedImage.set('https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=700&q=80');
    this.isScanning.set(true);
    this.validationError.set(null);

    setTimeout(() => {
      this.isScanning.set(false);
      this.detectedIndex.set(48291);
      this.notifService.showToast(this.i18n.pick('Index lu par OCR', 'تمت قراءة المؤشر بـOCR', 'تقرا المؤشر بـOCR'), this.i18n.pick('Index 48 291 kWh extrait avec 98,4 % de confiance.', 'تم استخراج المؤشر 48 291 kWh بنسبة ثقة 98.4%.', 'استخرجنا المؤشر 48 291 kWh بنسبة ثقة 98.4%.'),
        'INFO');
    }, 1400);
  }

  resetScanner(): void {
    this.scannedImage.set(null);
    this.validationError.set(null);
  }

  async submitReading(): Promise<void> {
    const val = Number(this.detectedIndex());
    const latest = this.readings()[0]?.indexKwh ?? this.lastValidatedIndex;
    if (val < latest) {
      this.validationError.set(this.i18n.pick(`Index impossible : ${val} kWh est inférieur au relevé précédent (${latest} kWh).`, `قراءة غير ممكنة: ${val} kWh أقل من القراءة السابقة (${latest} kWh).`, `قراءة موش ممكنة: ${val} kWh أقل من القراءة اللي قبل (${latest} kWh).`));
      this.notifService.showToast(this.i18n.pick('Lecture refusée', 'تم رفض القراءة', 'ترفضت القراءة'), this.i18n.pick('L’index saisi est inférieur à la lecture précédente.', 'المؤشر المدخل أقل من القراءة السابقة.', 'المؤشر اللي دخلتو أقل من القراءة اللي قبل.'), 'ALERT');
      return;
    }

    const res = await this.citizenService.submitReading(val, 'OCR_PHOTO');
    if (!res.ok) {
      this.validationError.set(res.error || this.i18n.pick('Erreur lors de l’enregistrement.', 'حدث خطأ أثناء الحفظ.', 'صار مشكل وقت التسجيل.'));
      this.notifService.showToast(this.i18n.pick('Erreur de lecture', 'خطأ في القراءة', 'خطأ في القراءة'), this.validationError() || this.i18n.pick('Erreur serveur', 'خطأ في الخادم', 'مشكل في الخادم'), 'ALERT');
      return;
    }

    this.lastValidatedIndex = val;
    this.validationError.set(null);
    this.notifService.showToast(this.i18n.pick('Lecture certifiée transmise', 'تم إرسال القراءة المعتمدة', 'تبعثت القراءة المتثبت منها'), `${this.i18n.pick('Index', 'المؤشر', 'المؤشر')} ${val} kWh ${this.i18n.pick('validé et ajouté à votre historique STEG.', 'تم تأكيده وإضافته إلى سجل STEG.', 'تأكد وتزاد لسجل الستاغ.')}`, 'SUCCESS');
  }

  calculateSimSavings(): number {
    let savings = 0;
    // Climatisation
    const diffTemp = Math.max(0, this.acTemp() - 22);
    savings += diffTemp * 6.5; // ~6.5 DT par degré au-dessus de 22
    // Heures creuses
    savings += (this.offPeakShiftPct() / 100) * 16.0;
    // LED
    savings += this.ledBulbs() * 1.4;
    // Veilles
    if (this.cutStandby()) savings += 7.2;

    return Math.round(savings * 100) / 100;
  }

  calculateKwhSaved(): number {
    return Math.round(this.calculateSimSavings() * 3.4);
  }

  resetSimulation(): void {
    this.acTemp.set(22);
    this.offPeakShiftPct.set(0);
    this.ledBulbs.set(0);
    this.cutStandby.set(false);
  }

  saveSimulationPlan(): void {
    this.notifService.showToast(
      this.i18n.pick('Plan d’économie activé !', 'تم تفعيل خطة التوفير!', 'تفعلت خطة التوفير!'),
      `${this.i18n.pick('Objectif de', 'هدف توفير', 'هدف توفير')} -${this.calculateSimSavings()} DT/${this.i18n.pick('mois enregistré dans votre espace citoyen.', 'شهرياً تم حفظه في مساحة المواطن.', 'في الشهر تسجل في فضاء المواطن.')}`,
      'SUCCESS'
    );
  }

  exportReadingsCSV(): void {
    const headers = 'ID,Date,Index_kWh,Consommation_kWh,Montant_DT,Source,Statut\n';
    const rows = this.readings().map(r => `${r.id},${r.date},${r.indexKwh},${r.consumptionKwh},${r.costTnd},${r.source},${r.status}`).join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Releves_Compteur_VoltTN_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    this.notifService.showToast(this.i18n.pick('Export réussi', 'تم التصدير بنجاح', 'تصدّر بنجاح'), this.i18n.pick('Historique des relevés téléchargé au format CSV.', 'تم تنزيل سجل القراءات بصيغة CSV.', 'تهبط سجل القراءات بصيغة CSV.'), 'SUCCESS');
  }

  getSourceBadge(source: string): string {
    if (source === 'OCR_PHOTO') return 'badge-sky';
    if (source === 'TELERELEVE') return 'badge-nature';
    return 'badge-sun';
  }

  getSourceIcon(source: string): string {
    if (source === 'OCR_PHOTO') return 'photo_camera';
    if (source === 'TELERELEVE') return 'sensors';
    return 'badge';
  }

  getSourceLabel(source: string): string {
    if (source === 'OCR_PHOTO') return this.i18n.pick('Photo citoyen OCR', 'صورة المواطن بتقنية OCR', 'تصويرة المواطن بـOCR');
    if (source === 'TELERELEVE') return this.i18n.pick('Télérelevé automatique', 'قراءة آلية عن بُعد', 'قراءة آلية عن بُعد');
    return this.i18n.pick('Contrôleur STEG', 'عون مراقبة STEG', 'عون مراقبة الستاغ');
  }

  getReadingStatusLabel(status: string): string {
    if (status === 'VALIDE') return this.i18n.pick('Validé', 'مؤكد', 'متثبت منه');
    if (status === 'REJETE') return this.i18n.pick('Rejeté', 'مرفوض', 'مرفوض');
    if (status === 'EN_ATTENTE') return this.i18n.pick('En attente', 'قيد الانتظار', 'يستنى');
    return status;
  }
}
