import { Component, inject, signal, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { CitizenService } from '../../../core/services/citizen.service';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { I18nService } from '../../../core/services/i18n.service';
import { Meter3dComponent } from '../../../shared/components/meter-3d/meter-3d.component';
import { Tilt3dDirective } from '../../../shared/directives/tilt-3d.directive';

@Component({
  selector: 'app-citoyen-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, Meter3dComponent, Tilt3dDirective],
  template: `
    <div class="dashboard-page">

      <div class="welcome-banner glass-card animate-float">
        <div class="banner-content">
          <div class="badge-row">
            <span class="glass-badge badge-sun">
              <span class="material-symbols-rounded">wb_sunny</span>
              {{ i18n.pick('Compteur Télérelevé STEG', 'عداد STEG للقراءة عن بُعد', 'عداد STEG للقراءة عن بُعد') }}
            </span>
            <span class="glass-badge badge-nature">{{ i18n.pick('Tarif Creux Actif', 'تعريفة خارج أوقات الذروة مفعّلة', 'تعريفة خارج أوقات الذروة مفعّلة') }}</span>
            <span class="glass-badge badge-sky">{{ i18n.pick('Gouvernorat :', 'الولاية:', 'الولاية:') }} {{ authService.currentUser()?.governorate }}</span>
          </div>
          <h1 class="welcome-title">
            {{ i18n.pick('Bonjour,', 'مرحبًا،', 'عسلامة،') }} {{ authService.currentUser()?.name }} !
          </h1>
          <p class="welcome-desc">
            {{ i18n.pick('Votre foyer consomme en direct', 'استهلاك منزلك في الوقت الفعلي', 'استهلاك داركم توّة') }} <strong class="highlight-val">{{ citizenService.currentPowerKw() }} kW</strong>.
            {{ i18n.pick('Votre production solaire a couvert', 'غطّى إنتاجك من الطاقة الشمسية', 'إنتاجك من الطاقة الشمسية غطّى') }} <strong class="highlight-nature">24%</strong> {{ i18n.pick('de vos besoins ce mois-ci.', 'من احتياجاتك هذا الشهر.', 'من احتياجاتك الشهر هذا.') }}
          </p>
        </div>
        <div class="banner-actions">
          <button class="btn-primary" (click)="openProfileModal()">
            <span class="material-symbols-rounded">manage_accounts</span>
            <span>{{ i18n.pick('Mon Compte & Préférences', 'حسابي وتفضيلاتي', 'حسابي وتفضيلاتي') }}</span>
          </button>
          <a routerLink="/solar" class="btn-secondary">
            <span class="material-symbols-rounded">solar_power</span>
            <span>{{ i18n.pick('Simulateur Solaire', 'محاكي الطاقة الشمسية', 'محاكي الطاقة الشمسية') }}</span>
          </a>
          <a routerLink="/citoyen/report-outage" class="btn-coral">
            <span class="material-symbols-rounded">report_problem</span>
            <span>{{ i18n.pick('Signaler une Panne', 'الإبلاغ عن عطب', 'بلّغ على عطب') }}</span>
          </a>
        </div>
      </div>

      <section class="glass-card anomaly-score-card" aria-labelledby="anomaly-score-title">
        <div class="anomaly-score-heading">
          <div class="anomaly-score-icon">
            <span class="material-symbols-rounded">shield</span>
          </div>
          <div>
            <h2 id="anomaly-score-title">{{ i18n.pick('Indicateur expérimental de consommation', 'مؤشر تجريبي للاستهلاك', 'مؤشر تجريبي للاستهلاك') }}</h2>
            <p>{{ i18n.pick('Calculé uniquement depuis l’historique associé à votre compte.', 'يُحتسب فقط من سجل الاستهلاك المرتبط بحسابك.', 'يتحسب كان من سجل الاستهلاك المرتبط بحسابك.') }}</p>
          </div>
          <span class="anomaly-experimental-badge">{{ i18n.pick('Expérimental', 'تجريبي', 'تجريبي') }}</span>
        </div>

        @if (citizenService.personalAnomalyLoading()) {
          <p class="anomaly-score-message" role="status">{{ i18n.pick('Calcul de votre indicateur…', 'جارٍ حساب مؤشرك…', 'قاعدين نحسبوا المؤشر متاعك…') }}</p>
        } @else {
          @if (citizenService.personalAnomalyError()) {
            <p class="anomaly-score-message anomaly-score-error" role="alert">{{ citizenService.personalAnomalyError() }}</p>
          } @else {
            @if (citizenService.personalAnomalyScore(); as score) {
              @if (score.status === 'insufficient_data') {
                <p class="anomaly-score-message">
                  {{ i18n.pick('Historique insuffisant :', 'سجل الاستهلاك غير كافٍ:', 'سجل الاستهلاك موش كافي:') }}
                  {{ score.observed_periods }}/{{ score.required_periods }}
                  {{ i18n.pick('périodes, sur', 'فترات، خلال', 'فترات، على') }}
                  {{ score.history_span_days }}/{{ score.required_history_days }} {{ i18n.pick('jours requis.', 'يومًا مطلوبًا.', 'نهار مطلوب.') }}
                </p>
              } @else {
                <div class="anomaly-score-value">
                  <strong>{{ score.risk_score_100 | number:'1.0-2' }}</strong><span>/100</span>
                </div>
                <p class="anomaly-score-message">{{ i18n.pick('Indice produit par le modèle, à interpréter avec prudence.', 'مؤشر من النموذج ويجب تفسيره بحذر.', 'مؤشر من النموذج، يلزم يتفسر بحذر.') }}</p>
              }
            }
          }
        }

        <p class="anomaly-score-disclaimer">
          {{ i18n.pick('Cet indice ne confirme pas une fraude et ne remplace pas une vérification humaine. Le modèle reste expérimental et n’est pas encore validé sur des clients VoltTn.', 'هذا المؤشر لا يؤكد وجود احتيال ولا يعوض المراجعة البشرية. ما زال النموذج تجريبيًا ولم يتم التحقق منه بعد على عملاء VoltTn.', 'المؤشر هذا ما يأكدش احتيال وما يعوضش التثبت البشري. النموذج مازال تجريبي وما تثبتش على حرفاء VoltTn.') }}
        </p>
      </section>

      <!-- Alerte de Seuil Personnel / Surconsommation si dépassement -->
      @if (isOverThreshold()) {
        <div class="alert-banner alert-over-threshold glass-card animate-float">
          <div class="alert-icon-box coral">
            <span class="material-symbols-rounded">warning</span>
          </div>
          <div class="alert-text">
            <div class="alert-heading text-coral">{{ i18n.pick('Alerte Seuil de Consommation Dépassé !', 'تنبيه: تم تجاوز حد الاستهلاك!', 'تنبيه: تعدّيت حد الاستهلاك!') }}</div>
            <div class="alert-body">
              {{ i18n.pick('Votre consommation mensuelle projetée (', 'استهلاكك الشهري المتوقع (', 'استهلاكك الشهري المتوقع (') }}{{ citizenService.consumption().monthForecastKwh }} kWh{{ i18n.pick(') dépasse votre seuil configuré de', ') يتجاوز الحد الذي حددته وهو', ') تعدّى الحد اللي حددتو وهو') }} <strong>{{ consumptionThresholdKwh() }} kWh</strong> (~{{ thresholdCostTnd() }} DT).
            </div>
          </div>
          <button class="btn-secondary" (click)="openThresholdModal()">
            <span class="material-symbols-rounded">tune</span>
            <span>{{ i18n.pick('Ajuster mon Seuil', 'تعديل الحد الخاص بي', 'بدّل الحد متاعي') }}</span>
          </button>
        </div>
      } @else {
        <!-- Recommandation Aube & Canicule -->
        <div class="alert-banner glass-card">
          <div class="alert-icon-box">
            <span class="material-symbols-rounded">energy_savings_leaf</span>
          </div>
          <div class="alert-text">
            <div class="alert-heading">{{ i18n.pick('Recommandation Aube & Canicule STEG', 'توصية STEG لأوقات الفجر وموجة الحر', 'توصية STEG للفجر وموجة السخانة') }}</div>
            <div class="alert-body">
              {{ i18n.pick('Forte chaleur prévue cet après-midi sur le Grand Tunis (34°C). Réglez vos climatiseurs sur 26°C pour économiser jusqu’à', 'من المتوقع ارتفاع الحرارة بعد ظهر اليوم في تونس الكبرى (34°م). اضبط المكيفات على 26°م لتوفير ما يصل إلى', 'السخانة باش تزيد عشية اليوم في تونس الكبرى (34°م). ظبّط المكيفات على 26°م باش توفّر حتى') }} <strong>45 DT</strong> {{ i18n.pick('sur votre prochaine facture.', 'في فاتورتك القادمة.', 'في الفاتورة الجاية.') }}
            </div>
          </div>
          <button class="btn-secondary" (click)="triggerPowerRestoredSimulation()">
            <span class="material-symbols-rounded">notifications_active</span>
            <span>{{ i18n.pick('Tester Alerte Retour Courant', 'اختبار تنبيه عودة التيار', 'جرّب تنبيه رجوع الضو') }}</span>
          </button>
        </div>
      }

      <!-- Grille Principale : Compteur 3D + Chiffres Clés -->
      <div class="main-grid">

        <!-- Carte Compteur 3D Interactif (Three.js) -->
        <div class="glass-card meter-card" appTilt3d [maxTilt]="6">
          <div class="card-header">
            <div>
              <div class="card-title-row">
                <h2 class="card-title">{{ i18n.pick('Compteur Intelligent 3D', 'عداد ذكي ثلاثي الأبعاد', 'عداد ذكي ثلاثي الأبعاد') }}</h2>
                <button class="btn-mini-link" (click)="openMeterConfigModal()">
                  <span class="material-symbols-rounded">edit</span>
                  <span>{{ i18n.pick('Modifier Compteur', 'تعديل العداد', 'بدّل العداد') }}</span>
                </button>
              </div>
              <span class="card-sub">N° {{ currentMeterId() }} • {{ meterTariffType() }}</span>
            </div>
            <span class="live-pulse-badge">
              <span class="dot"></span>
              {{ i18n.pick('Flux temps réel STEG', 'بيانات STEG المباشرة', 'بيانات STEG المباشرة') }}
            </span>
          </div>

          <!-- Composant Three.js -->
          <app-meter-3d
            [powerKw]="citizenService.currentPowerKw()"
            [todayKwh]="citizenService.consumption().todayKwh"
          ></app-meter-3d>

          <div class="meter-footer-metrics">
            <div class="f-metric">
              <span class="label">{{ i18n.pick('Aujourd’hui', 'اليوم', 'اليوم') }}</span>
              <span class="value">{{ citizenService.consumption().todayKwh }} kWh</span>
            </div>
            <div class="f-metric">
              <span class="label">{{ i18n.pick('Coût du jour', 'كلفة اليوم', 'كلفة اليوم') }}</span>
              <span class="value">{{ (citizenService.consumption().todayKwh * 0.338) | number:'1.2-2' }} DT</span>
            </div>
            <div class="f-metric">
              <span class="label">{{ i18n.pick('CO₂ Évité', 'انبعاثات CO₂ التي تم تجنبها', 'انبعاثات CO₂ اللي تفاديناها') }}</span>
              <span class="value text-nature">{{ citizenService.consumption().co2SavedKg }} kg</span>
            </div>
          </div>
        </div>

        <!-- 3 Cartes Métriques Clés avec perspective 3D -->
        <div class="stats-column">

          <div class="stat-card glass-card" appTilt3d [maxTilt]="8">
            <div class="stat-icon-wrapper sun">
              <span class="material-symbols-rounded">receipt_long</span>
            </div>
            <div class="stat-info">
              <span class="stat-label">{{ i18n.pick('Estimation Facture Bimestrielle', 'تقدير فاتورة الشهرين', 'تقدير فاتورة الشهرين') }}</span>
              <div class="stat-value-row">
                <span class="stat-value">{{ citizenService.consumption().estimatedBillTnd | number:'1.1-1' }}</span>
                <span class="stat-unit">DT</span>
              </div>
              <div class="progress-bar-bg">
                <div class="progress-bar-fill sun" style="width: 58%;"></div>
              </div>
              <span class="stat-trend trend-good">
                <span class="material-symbols-rounded">trending_down</span>
                {{ i18n.pick('-8% par rapport à la même période 2024', '-8% مقارنة بالفترة نفسها من سنة 2024', '-8% مقارنة بنفس الفترة من 2024') }}
              </span>
            </div>
          </div>

          <div class="stat-card glass-card" appTilt3d [maxTilt]="8">
            <div class="stat-icon-wrapper sky">
              <span class="material-symbols-rounded">query_stats</span>
            </div>
            <div class="stat-info">
              <span class="stat-label">{{ i18n.pick('Prévision ML Fin de Mois', 'توقع نهاية الشهر بالتعلم الآلي', 'توقع آخر الشهر بالتعلم الآلي') }}</span>
              <div class="stat-value-row">
                <span class="stat-value">{{ citizenService.consumption().monthForecastKwh }}</span>
                <span class="stat-unit">kWh</span>
              </div>
              <div class="progress-bar-bg">
                <div class="progress-bar-fill sky" [style.width.%]="(citizenService.consumption().monthForecastKwh / 600) * 100"></div>
              </div>
              <span class="stat-trend">
                {{ i18n.pick('Moyenne régionale :', 'المعدل الجهوي:', 'المعدل الجهوي:') }} {{ citizenService.consumption().regionalAverageKwh }} kWh (+11% {{ i18n.pick('climatisation', 'بسبب المكيفات', 'بسبب المكيفات') }})
              </span>
            </div>
          </div>

          <!-- Configuration du Seuil Personnel -->
          <div class="stat-card glass-card" appTilt3d [maxTilt]="8">
            <div class="stat-icon-wrapper amber">
              <span class="material-symbols-rounded">notifications_active</span>
            </div>
            <div class="stat-info">
              <div class="thresh-top-row">
                <span class="stat-label">{{ i18n.pick('Mon Seuil Personnel', 'حدّي الشخصي', 'الحد الشخصي متاعي') }}</span>
                <button class="btn-thresh-edit" (click)="openThresholdModal()">{{ i18n.pick('Régler', 'ضبط', 'اضبط') }}</button>
              </div>
              <div class="stat-value-row">
                <span class="stat-value">{{ consumptionThresholdKwh() }}</span>
                <span class="stat-unit">kWh / mois</span>
              </div>
              <div class="progress-bar-bg">
                <div
                  class="progress-bar-fill"
                  [class.coral]="isOverThreshold()"
                  [class.nature]="!isOverThreshold()"
                  [style.width.%]="Math.min(100, (citizenService.consumption().monthForecastKwh / consumptionThresholdKwh()) * 100)"
                ></div>
              </div>
              <span class="stat-trend" [class.text-coral]="isOverThreshold()" [class.trend-good]="!isOverThreshold()">
                {{ isOverThreshold() ? i18n.pick('Dépassement de seuil en cours', 'تم تجاوز الحد المحدد', 'تم تجاوز الحد المحدد') : i18n.pick('Consommation conforme au budget', 'الاستهلاك ضمن الميزانية المحددة', 'الاستهلاك داخل الميزانية المحددة') }}
              </span>
            </div>
          </div>

        </div>

      </div>

      <!-- Graphique de suivi (Onglets Heure, Jour, Mois avec pic estival tunisien) -->
      <div class="glass-card chart-card">
        <div class="chart-header">
          <div>
            <h2 class="card-title">{{ i18n.pick('Suivi & Comparaison de la Consommation', 'متابعة الاستهلاك ومقارنته', 'متابعة الاستهلاك ومقارنته') }}</h2>
            <p class="card-sub">{{ i18n.pick('Courbes horaires, journalières et saisonnières avec comparaison moyenne des foyers tunisiens', 'منحنيات بالساعة واليوم والفصل مع مقارنة بمتوسط الأسر التونسية', 'منحنيات بالساعة وبالنهار وبالفصل مع مقارنة بمعدل العائلات التونسية') }}</p>
          </div>
          <div class="chart-tabs">
            <button
              class="tab-btn"
              [class.active]="selectedTab() === 'hourly'"
              (click)="selectedTab.set('hourly')"
            >
              {{ i18n.pick('Aujourd’hui (Heures)', 'اليوم (بالساعات)', 'اليوم (بالساعات)') }}
            </button>
            <button
              class="tab-btn"
              [class.active]="selectedTab() === 'daily'"
              (click)="selectedTab.set('daily')"
            >
              {{ i18n.pick('7 Derniers Jours', 'آخر 7 أيام', 'آخر 7 أيام') }} (vs Semaine Préc.)
            </button>
            <button
              class="tab-btn"
              [class.active]="selectedTab() === 'monthly'"
              (click)="selectedTab.set('monthly')"
            >
              {{ i18n.pick('12 Mois', '12 شهرًا', '12 شهر') }} (vs Moyenne Régionale)
            </button>
          </div>
        </div>

        <!-- Rendu dynamique du graphique selon l'onglet -->
        <div class="chart-visual">
          @if (selectedTab() === 'hourly') {
            <div class="bars-container">
              @for (h of citizenService.consumption().hourlyHistory; track h.hour) {
                <div class="bar-col">
                  <div class="bar-val">{{ h.kwh }}</div>
                  <div class="bar-track">
                    <div
                      class="bar-fill"
                      [class.peak]="h.isPeak"
                      [style.height.%]="(h.kwh / 3.5) * 100"
                    ></div>
                  </div>
                  <span class="bar-label">{{ h.hour }}</span>
                </div>
              }
            </div>
          } @else if (selectedTab() === 'daily') {
            <div class="bars-container">
              @for (d of citizenService.consumption().dailyHistory; track d.date) {
                <div class="bar-col">
                  <div class="bar-val">{{ d.kwh }} kWh</div>
                  <div class="bar-track">
                    <div
                      class="bar-fill sky"
                      [style.height.%]="(d.kwh / 22) * 100"
                    ></div>
                    <div
                      class="bar-ref-line"
                      [style.bottom.%]="(d.previousWeekKwh / 22) * 100"
                      [title]="i18n.pick('Semaine précédente:', 'الأسبوع السابق:', 'الأسبوع اللي فات:') + ' ' + d.previousWeekKwh + ' kWh'"
                    ></div>
                  </div>
                  <span class="bar-label">{{ d.dayName }}</span>
                  <span class="bar-sub-cost">{{ d.costTnd | number:'1.1-1' }} DT</span>
                </div>
              }
            </div>
          } @else {
            <div class="bars-container">
              @for (m of citizenService.consumption().monthlyHistory; track m.month) {
                <div class="bar-col">
                  <div class="bar-val">{{ m.kwh }}</div>
                  <div class="bar-track">
                    <!-- Barre de référence : moyenne régionale -->
                    <div
                      class="bar-regional-ref"
                      [style.height.%]="(m.regionalAverageKwh / 700) * 100"
                      [title]="i18n.pick('Moyenne régionale:', 'المعدل الجهوي:', 'المعدل الجهوي:') + ' ' + m.regionalAverageKwh + ' kWh'"
                    ></div>
                    <div
                      class="bar-fill"
                      [class.peak-summer]="m.month === 'Juil' || m.month === 'Août'"
                      [style.height.%]="(m.kwh / 700) * 100"
                    ></div>
                  </div>
                  <span class="bar-label">{{ m.month }}</span>
                  <span class="bar-sub-cost">{{ m.costTnd | number:'1.0-0' }} DT</span>
                </div>
              }
            </div>
          }
        </div>

        <div class="chart-legend-row">
          <div class="legend-item">
            <span class="bullet sun"></span>
            <span>{{ i18n.pick('Ma Consommation', 'استهلاكي', 'استهلاكي') }}</span>
          </div>
          <div class="legend-item">
            <span class="bullet coral"></span>
            <span>{{ i18n.pick('Pic Canicule Estivale (Juillet/Août)', 'ذروة موجة الحر الصيفية (جويلية/أوت)', 'ذروة موجة السخانة في الصيف (جويلية/أوت)') }}</span>
          </div>
          <div class="legend-item">
            <span class="bullet sky"></span>
            <span>{{ i18n.pick('Moyenne des Foyers Similaires (STEG)', 'متوسط الأسر المشابهة (STEG)', 'معدل العائلات كيفكم (STEG)') }}</span>
          </div>
        </div>
      </div>

      <!-- Conseils personnalisés d'économie d'énergie -->
      <div class="tips-section">
        <div class="section-header">
          <div>
            <h2 class="card-title">{{ i18n.pick('Conseils Économies d’Énergie Spécial Tunisie', 'نصائح لتوفير الطاقة في تونس', 'نصايح لتوفير الطاقة في تونس') }}</h2>
            <p class="card-sub">{{ i18n.pick('Recommandations calculées par IA selon votre profil de consommation', 'توصيات محسوبة بالذكاء الاصطناعي حسب نمط استهلاكك', 'توصيات محسوبة بالذكاء الاصطناعي حسب طريقة استهلاكك') }}</p>
          </div>
          <a routerLink="/citoyen/tips" class="btn-secondary">
            <span>{{ i18n.pick('Tous les conseils', 'كل النصائح', 'كل النصايح') }}</span>
            <span class="material-symbols-rounded">arrow_forward</span>
          </a>
        </div>

        <div class="tips-grid">
          @for (tip of citizenService.tips(); track tip.id) {
            <div class="tip-card glass-card" appTilt3d [maxTilt]="8">
              <div class="tip-header">
                <div class="tip-icon-box">
                  <span class="material-symbols-rounded">{{ tip.icon }}</span>
                </div>
                <div class="savings-badge">
                  -{{ tip.savingsTndPerMonth }} DT / mois
                </div>
              </div>
              <h3 class="tip-title">{{ tip.title }}</h3>
              <p class="tip-desc">{{ tip.description }}</p>
              <div class="tip-footer">
                <span class="glass-badge badge-nature">{{ tip.difficulty }}</span>
                <span class="glass-badge badge-sun">{{ tip.category }}</span>
              </div>
            </div>
          }
        </div>
      </div>

      <!-- ================= MODAL 1 : MON COMPTE & PRÉFÉRENCES ================= -->
      @if (showProfileModal()) {
        <div class="modal-backdrop animate-float" (click)="closeProfileModal()">
          <div class="modal-card glass-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <div class="modal-title-box">
                <span class="material-symbols-rounded text-sun">manage_accounts</span>
                <h3>{{ i18n.pick('Mon Profil & Préférences', 'ملفي الشخصي وتفضيلاتي', 'ملفي الشخصي وتفضيلاتي') }}</h3>
              </div>
              <button class="btn-close" (click)="closeProfileModal()">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>

            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Nom et Prénom :', 'الاسم واللقب:', 'الاسم واللقب:') }}</label>
                <input type="text" class="form-input" [(ngModel)]="profileName" />
              </div>

              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Adresse en Tunisie :', 'العنوان في تونس:', 'العنوان في تونس:') }}</label>
                <input type="text" class="form-input" [(ngModel)]="profileAddress" />
              </div>

              <div class="form-row">
                <div class="form-group flex-1">
                  <label class="form-label">{{ i18n.pick('Gouvernorat :', 'الولاية:', 'الولاية:') }}</label>
                  <input type="text" class="form-input" [(ngModel)]="profileGov" />
                </div>
                <div class="form-group flex-1">
                  <label class="form-label">{{ i18n.pick('Numéro Téléphone :', 'رقم الهاتف:', 'رقم التليفون:') }}</label>
                  <input type="text" class="form-input" [(ngModel)]="profilePhone" />
                </div>
              </div>

              <div class="pref-section-title">{{ i18n.pick('Canaux de Notification :', 'قنوات الإشعارات:', 'قنوات الإشعارات:') }}</div>
              <div class="toggles-list">
                <label class="toggle-item">
                  <input type="checkbox" [(ngModel)]="notifApp" />
                  <span>{{ i18n.pick('Notifications Application Push (Temps Réel)', 'إشعارات فورية من التطبيق', 'إشعارات فورية من التطبيق') }}</span>
                </label>
                <label class="toggle-item">
                  <input type="checkbox" [(ngModel)]="notifEmail" />
                  <span>{{ i18n.pick('Alertes par Email (Coupures & Factures)', 'تنبيهات البريد الإلكتروني (الانقطاعات والفواتير)', 'تنبيهات الإيميل (الانقطاعات والفواتير)') }}</span>
                </label>
                <label class="toggle-item">
                  <input type="checkbox" [(ngModel)]="notifSms" />
                  <span>{{ i18n.pick('SMS d’Urgence en cas de Surcharge Réseau', 'رسائل طوارئ عند زيادة الحمل على الشبكة', 'رسائل طوارئ كي يزيد الحمل على الشبكة') }}</span>
                </label>
              </div>
            </div>

            <div class="modal-footer">
              <button class="btn-secondary" (click)="closeProfileModal()">{{ i18n.pick('Annuler', 'إلغاء', 'إلغاء') }}</button>
              <button class="btn-primary" (click)="saveProfileChanges()">{{ i18n.pick('Enregistrer les modifications', 'حفظ التغييرات', 'احفظ التغييرات') }}</button>
            </div>
          </div>
        </div>
      }

      <!-- ================= MODAL 2 : ASSOCIER / MODIFIER COMPTEUR ================= -->
      @if (showMeterModal()) {
        <div class="modal-backdrop animate-float" (click)="showMeterModal.set(false)">
          <div class="modal-card glass-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <div class="modal-title-box">
                <span class="material-symbols-rounded text-sky">speed</span>
                <h3>{{ i18n.pick('Associer mon Compteur Électrique STEG', 'ربط عداد الكهرباء الخاص بي بـ STEG', 'اربط عداد الكهرباء متاعي بـ STEG') }}</h3>
              </div>
              <button class="btn-close" (click)="showMeterModal.set(false)">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>

            <div class="modal-body">
              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Numéro de Compteur (Matricule STEG) :', 'رقم العداد (معرّف STEG):', 'رقم العداد (معرّف STEG):') }}</label>
                <input type="text" class="form-input" [(ngModel)]="meterNumberInput" placeholder="Ex: MTR-TN-882419" />
              </div>

              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Adresse de raccordement :', 'عنوان التوصيل:', 'عنوان التوصيل:') }}</label>
                <input type="text" class="form-input" [(ngModel)]="meterAddressInput" />
              </div>

              <div class="form-group">
                <label class="form-label">{{ i18n.pick('Type de Tarif STEG :', 'نوع تعريفة STEG:', 'نوع تعريفة STEG:') }}</label>
                <select class="form-select" [(ngModel)]="meterTariffInput">
                  <option value="Tarif Basse Tension Bleu (Résidentiel Standard)">{{ i18n.pick('Tarif Basse Tension Bleu (Résidentiel Standard)', 'تعريفة الجهد المنخفض الأزرق (سكني عادي)', 'تعريفة الجهد المنخفض الأزرق (سكني عادي)') }}</option>
                  <option value="Tarif Jaune Professionnel">{{ i18n.pick('Tarif Jaune Professionnel / Artisanal', 'التعريفة الصفراء للمهنيين والحرفيين', 'التعريفة الصفراء للمهنيين والحرفيين') }}</option>
                  <option value="Tarif Économique Social (0 - 50 kWh)">{{ i18n.pick('Tarif Économique Social (0 - 50 kWh)', 'التعريفة الاجتماعية الاقتصادية (0 - 50 kWh)', 'التعريفة الاجتماعية الاقتصادية (0 - 50 kWh)') }}</option>
                </select>
              </div>
            </div>

            <div class="modal-footer">
              <button class="btn-secondary" (click)="showMeterModal.set(false)">{{ i18n.pick('Annuler', 'إلغاء', 'إلغاء') }}</button>
              <button class="btn-primary" (click)="saveMeterChanges()">{{ i18n.pick('Associer & Synchroniser', 'ربط ومزامنة', 'اربط وزامن') }}</button>
            </div>
          </div>
        </div>
      }

      <!-- ================= MODAL 3 : RÉGLER LE SEUIL PERSONNEL ================= -->
      @if (showThresholdModal()) {
        <div class="modal-backdrop animate-float" (click)="showThresholdModal.set(false)">
          <div class="modal-card glass-card" (click)="$event.stopPropagation()">
            <div class="modal-header">
              <div class="modal-title-box">
                <span class="material-symbols-rounded text-sun">tune</span>
                <h3>{{ i18n.pick('Définir mon Seuil de Consommation Personnel', 'تحديد حد استهلاكي الشخصي', 'حدّد حد الاستهلاك متاعي') }}</h3>
              </div>
              <button class="btn-close" (click)="showThresholdModal.set(false)">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>

            <div class="modal-body">
              <p class="modal-desc">
                {{ i18n.pick('Définissez la limite maximale mensuelle au-delà de laquelle vous souhaitez être alerté par notification et email pour éviter les mauvaises surprises sur votre facture STEG.', 'حدد الحد الأقصى الشهري الذي تريد تلقي تنبيه وإشعار بالبريد الإلكتروني عند تجاوزه لتجنب المفاجآت في فاتورة STEG.', 'حدّد أقصى استهلاك شهري، وإذا تفوتو يوصلك تنبيه وإيميل باش تتفادى المفاجآت في فاتورة STEG.') }}
              </p>

              <div class="threshold-slider-box">
                <div class="slider-val-display">
                  <span class="t-kwh">{{ tempThreshold }} kWh</span>
                  <span class="t-cost">~{{ (tempThreshold * 0.338) | number:'1.0-0' }} DT</span>
                </div>
                <input
                  type="range"
                  class="range-slider"
                  min="150"
                  max="800"
                  step="10"
                  [(ngModel)]="tempThreshold"
                />
                <div class="slider-limits">
                  <span>150 kWh (Frugal)</span>
                  <span>450 kWh (Moyen)</span>
                  <span>800 kWh (Climatisation intensive)</span>
                </div>
              </div>
            </div>

            <div class="modal-footer">
              <button class="btn-secondary" (click)="showThresholdModal.set(false)">{{ i18n.pick('Annuler', 'إلغاء', 'إلغاء') }}</button>
              <button class="btn-primary" (click)="saveThreshold()">{{ i18n.pick('Valider le nouveau seuil', 'تأكيد الحد الجديد', 'ثبّت الحد الجديد') }}</button>
            </div>
          </div>
        </div>
      }

    </div>
  `,
  styles: [`
    .dashboard-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
      padding-bottom: 40px;
    }

    .anomaly-score-card {
      padding: 20px 24px;
      border: 1px solid rgba(32, 90, 72, 0.18);
      border-radius: var(--radius-xl);
      background: rgba(255, 255, 255, 0.92);
    }

    .anomaly-score-heading {
      display: flex;
      align-items: center;
      gap: 14px;
    }

    .anomaly-score-icon {
      display: grid;
      width: 44px;
      height: 44px;
      place-items: center;
      border-radius: 14px;
      background: rgba(32, 90, 72, 0.1);
      color: var(--nature-green);
    }

    .anomaly-score-heading h2 {
      margin: 0;
      color: var(--text-main);
      font-size: 17px;
      font-weight: 800;
    }

    .anomaly-score-heading p,
    .anomaly-score-message,
    .anomaly-score-disclaimer {
      margin: 5px 0 0;
      color: var(--text-muted);
      font-size: 13px;
      line-height: 1.5;
    }

    .anomaly-experimental-badge {
      margin-left: auto;
      padding: 5px 10px;
      border-radius: var(--radius-full);
      background: rgba(255, 183, 3, 0.16);
      color: #805800;
      font-size: 11px;
      font-weight: 800;
    }

    .anomaly-score-value {
      margin-top: 16px;
      color: var(--nature-green);
    }

    .anomaly-score-value strong {
      font-size: 32px;
      font-weight: 900;
    }

    .anomaly-score-value span {
      margin-left: 5px;
      color: var(--text-muted);
      font-size: 14px;
    }

    .anomaly-score-error { color: #b42318; }
    .anomaly-score-disclaimer { margin-top: 14px; }

    .welcome-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 28px 32px;
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.94) 0%, rgba(255, 246, 233, 0.9) 100%);
      border: 1px solid rgba(255, 183, 3, 0.35);
      border-radius: var(--radius-xl);
      box-shadow: var(--shadow-lg);
      gap: 20px;
      flex-wrap: wrap;
    }

    .badge-row {
      display: flex;
      gap: 10px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }

    .welcome-title {
      font-size: 28px;
      font-weight: 900;
      color: var(--text-main);
      margin-bottom: 8px;
    }

    .welcome-desc {
      font-size: 15px;
      color: var(--text-muted);
      max-width: 650px;
      line-height: 1.5;
    }

    .highlight-val { color: var(--sun-amber); font-weight: 800; }
    .highlight-nature { color: var(--nature-green); font-weight: 800; }

    .banner-actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .btn-coral {
      padding: 10px 18px;
      border-radius: var(--radius-full);
      background: linear-gradient(135deg, #FF6B6B 0%, #D90429 100%);
      color: #FFFFFF;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 6px;
      text-decoration: none;
      box-shadow: 0 4px 12px rgba(255, 107, 107, 0.35);
      transition: all var(--transition-fast);
      &:hover { transform: translateY(-2px); }
    }

    /* Alerts */
    .alert-banner {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 22px;
      border-radius: var(--radius-lg);
      background: rgba(255, 255, 255, 0.92);
      border: 1.5px solid rgba(82, 183, 136, 0.4);
      flex-wrap: wrap;

      &.alert-over-threshold {
        border-color: var(--alert-coral);
        background: rgba(255, 240, 240, 0.95);
      }
    }

    .alert-icon-box {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: var(--nature-light);
      color: var(--nature-green);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      flex-shrink: 0;
      &.coral { background: var(--alert-coral-light); color: var(--alert-coral); }
    }

    .alert-text {
      flex: 1;
      min-width: 260px;
    }

    .alert-heading {
      font-size: 14.5px;
      font-weight: 800;
      color: var(--text-main);
      margin-bottom: 2px;
    }

    .alert-body {
      font-size: 13px;
      color: var(--text-muted);
      line-height: 1.4;
    }

    /* Grille principale */
    .main-grid {
      display: grid;
      grid-template-columns: 1fr 340px;
      gap: 24px;
    }

    .meter-card {
      padding: 24px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }

    .card-title-row {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .card-title {
      font-size: 20px;
      font-weight: 900;
      color: var(--text-main);
    }

    .btn-mini-link {
      background: none;
      border: none;
      color: var(--sky-deep);
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      font-weight: 700;
      .material-symbols-rounded { font-size: 15px; }
      &:hover { text-decoration: underline; }
    }

    .card-sub {
      font-size: 12.5px;
      color: var(--text-light);
    }

    .live-pulse-badge {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 4px 12px;
      border-radius: var(--radius-full);
      background: rgba(82, 183, 136, 0.15);
      color: var(--nature-green);
      font-size: 11.5px;
      font-weight: 800;

      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: var(--nature-green);
        box-shadow: 0 0 8px rgba(82, 183, 136, 0.8);
      }
    }

    .meter-footer-metrics {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      background: rgba(255, 251, 242, 0.7);
      padding: 12px 16px;
      border-radius: var(--radius-md);
      text-align: center;
    }

    .f-metric {
      display: flex;
      flex-direction: column;
      gap: 2px;
      .label { font-size: 11px; color: var(--text-muted); font-weight: 600; }
      .value { font-size: 15px; font-weight: 900; color: var(--text-main); }
    }

    /* Stats column */
    .stats-column {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .stat-card {
      padding: 18px;
      border-radius: var(--radius-lg);
      display: flex;
      gap: 16px;
      align-items: center;
    }

    .stat-icon-wrapper {
      width: 48px;
      height: 48px;
      border-radius: var(--radius-md);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 26px;
      flex-shrink: 0;

      &.sun { background: var(--sun-light); color: var(--sun-amber); }
      &.sky { background: var(--sky-light); color: var(--sky-ocean); }
      &.nature { background: var(--nature-light); color: var(--nature-green); }
      &.amber { background: #FFF4E5; color: #D97706; }
    }

    .stat-info {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .thresh-top-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .btn-thresh-edit {
      background: none;
      border: none;
      color: var(--sun-amber);
      font-size: 11.5px;
      font-weight: 800;
      cursor: pointer;
      &:hover { text-decoration: underline; }
    }

    .stat-label {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-muted);
    }

    .stat-value-row {
      display: flex;
      align-items: baseline;
      gap: 6px;
      .stat-value { font-size: 22px; font-weight: 900; color: var(--text-main); }
      .stat-unit { font-size: 13px; font-weight: 700; color: var(--text-light); }
    }

    .progress-bar-bg {
      height: 6px;
      border-radius: var(--radius-full);
      background: rgba(29, 53, 87, 0.08);
      overflow: hidden;
      margin: 4px 0;
    }

    .progress-bar-fill {
      height: 100%;
      border-radius: var(--radius-full);
      &.sun { background: var(--sun-gradient); }
      &.sky { background: var(--sky-gradient); }
      &.nature { background: var(--nature-gradient); }
      &.coral { background: linear-gradient(135deg, #FF6B6B 0%, #D90429 100%); }
    }

    .stat-trend {
      font-size: 11px;
      color: var(--text-muted);
      display: flex;
      align-items: center;
      gap: 4px;
      .material-symbols-rounded { font-size: 15px; }
      &.trend-good { color: var(--nature-green); font-weight: 700; }
    }

    /* Chart section */
    .chart-card {
      padding: 24px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
      gap: 20px;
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

    .chart-visual {
      height: 240px;
      width: 100%;
    }

    .bars-container {
      display: flex;
      height: 100%;
      align-items: flex-end;
      gap: 14px;
      padding-bottom: 20px;
    }

    .bar-col {
      flex: 1;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
    }

    .bar-val {
      font-size: 11px;
      font-weight: 800;
      color: var(--text-main);
    }

    .bar-track {
      position: relative;
      width: 22px;
      height: 160px;
      background: rgba(29, 53, 87, 0.06);
      border-radius: var(--radius-full);
      display: flex;
      align-items: flex-end;
      overflow: hidden;
    }

    .bar-fill {
      width: 100%;
      border-radius: var(--radius-full);
      background: var(--sun-gradient);
      transition: height 0.6s cubic-bezier(0.16, 1, 0.3, 1);

      &.peak { background: linear-gradient(180deg, #FF6B6B 0%, #FB8500 100%); }
      &.peak-summer { background: linear-gradient(180deg, #D90429 0%, #FFB703 100%); }
      &.sky { background: var(--sky-gradient); }
    }

    .bar-ref-line {
      position: absolute;
      left: 0;
      right: 0;
      height: 2px;
      background: var(--text-light);
      border-top: 1px dashed rgba(29, 53, 87, 0.4);
    }

    .bar-regional-ref {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      background: rgba(76, 201, 240, 0.2);
      border-top: 2px solid var(--sky-blue);
      border-radius: var(--radius-full);
    }

    .bar-label {
      font-size: 11.5px;
      font-weight: 700;
      color: var(--text-muted);
    }

    .bar-sub-cost {
      font-size: 10.5px;
      color: var(--text-light);
    }

    .chart-legend-row {
      display: flex;
      gap: 18px;
      justify-content: center;
      flex-wrap: wrap;
    }

    .legend-item {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      font-weight: 700;
      color: var(--text-main);
    }

    .bullet {
      width: 10px;
      height: 10px;
      border-radius: 50%;
      &.sun { background: var(--sun-gold); }
      &.coral { background: var(--alert-coral); }
      &.sky { background: var(--sky-blue); }
    }

    /* Tips section */
    .tips-section {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .tips-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 18px;
    }

    .tip-card {
      padding: 22px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 12px;
      border-radius: var(--radius-lg);
    }

    .tip-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .tip-icon-box {
      width: 42px;
      height: 42px;
      border-radius: var(--radius-sm);
      background: var(--sun-light);
      color: #A35C00;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .savings-badge {
      font-size: 12px;
      font-weight: 800;
      color: var(--nature-green);
      background: var(--nature-light);
      padding: 4px 10px;
      border-radius: var(--radius-full);
    }

    .tip-title {
      font-size: 15px;
      font-weight: 800;
      color: var(--text-main);
    }

    .tip-desc {
      font-size: 12.5px;
      color: var(--text-muted);
      line-height: 1.4;
      flex: 1;
    }

    .tip-footer {
      display: flex;
      gap: 8px;
      padding-top: 8px;
      border-top: 1px solid rgba(29, 53, 87, 0.08);
    }

    /* Modals */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(29, 53, 87, 0.4);
      backdrop-filter: blur(6px);
      z-index: 2000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .modal-card {
      width: 100%;
      max-width: 520px;
      background: rgba(255, 255, 255, 0.98);
      border-radius: var(--radius-xl);
      padding: 28px;
      box-shadow: var(--shadow-lg);
      border: 1.5px solid var(--border-glass);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .modal-title-box {
      display: flex;
      align-items: center;
      gap: 10px;
      h3 { font-size: 18px; font-weight: 900; color: var(--text-main); }
    }

    .btn-close {
      background: none;
      border: none;
      cursor: pointer;
      color: var(--text-light);
      &:hover { color: var(--alert-coral); }
    }

    .modal-body {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .form-row { display: flex; gap: 12px; }
    .flex-1 { flex: 1; }

    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .form-label {
      font-size: 12.5px;
      font-weight: 700;
      color: var(--text-main);
    }

    .form-input, .form-select {
      padding: 10px 14px;
      border-radius: var(--radius-md);
      border: 1.5px solid rgba(29, 53, 87, 0.12);
      font-size: 13.5px;
      color: var(--text-main);
      outline: none;
      &:focus { border-color: var(--sun-gold); }
    }

    .pref-section-title {
      font-size: 13px;
      font-weight: 800;
      color: var(--text-main);
      margin-top: 6px;
    }

    .toggles-list {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .toggle-item {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 13px;
      font-weight: 600;
      color: var(--text-muted);
      cursor: pointer;
      input { width: 18px; height: 18px; accent-color: var(--sun-gold); }
    }

    .modal-footer {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      padding-top: 14px;
      border-top: 1px solid rgba(29, 53, 87, 0.08);
    }

    .threshold-slider-box {
      display: flex;
      flex-direction: column;
      gap: 12px;
      background: rgba(255, 251, 242, 0.8);
      padding: 16px;
      border-radius: var(--radius-md);
    }

    .slider-val-display {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      .t-kwh { font-size: 24px; font-weight: 900; color: var(--sun-amber); }
      .t-cost { font-size: 16px; font-weight: 700; color: var(--text-muted); }
    }

    .range-slider {
      width: 100%;
      accent-color: var(--sun-amber);
    }

    .slider-limits {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: var(--text-light);
    }

    /* ===== RESPONSIVE CITOYEN DASHBOARD ===== */

    /* Tablet (641px – 1024px) */
    @media (max-width: 1024px) {
      .main-grid { grid-template-columns: 1fr; }
      .welcome-banner { flex-direction: column; align-items: flex-start; gap: 16px; }
      .banner-actions { flex-direction: row; flex-wrap: wrap; }
      .dashboard-page { gap: 16px; }
    }

    /* Mobile (≤ 640px) */
    @media (max-width: 640px) {
      .dashboard-page { gap: 12px; }

      .welcome-banner {
        flex-direction: column;
        align-items: flex-start;
        gap: 12px;
        padding: 16px !important;
      }
      .welcome-title { font-size: 20px; }
      .welcome-desc { font-size: 12.5px; }

      .banner-actions {
        flex-direction: column;
        width: 100%;
        gap: 8px;
        button, a { width: 100%; justify-content: center; }
      }

      .alert-banner {
        padding: 14px !important;
        gap: 10px;
      }
      .alert-text { min-width: 0; }

      .main-grid { grid-template-columns: 1fr; gap: 12px; }

      .meter-card { padding: 16px; gap: 12px; }
      .card-title { font-size: 17px; }
      .card-title-row { flex-direction: column; align-items: flex-start; gap: 6px; }

      .meter-footer-metrics {
        grid-template-columns: repeat(3, 1fr);
        padding: 10px 12px;
        gap: 8px;
      }
      .f-metric .value { font-size: 13px; }

      .stat-card { padding: 14px; gap: 12px; }
      .stat-value-row .stat-value { font-size: 18px; }

      .chart-card { padding: 16px; gap: 14px; }
      .chart-header { flex-direction: column; gap: 10px; }
      .chart-tabs { flex-wrap: wrap; }

      .ai-forecast-row {
        flex-direction: column;
        gap: 10px;
      }

      /* Modal full bottom-sheet on mobile */
      .modal-backdrop { padding: 0 !important; align-items: flex-end !important; }
      .modal-card {
        width: 100% !important;
        max-width: 100% !important;
        border-radius: var(--radius-xl) var(--radius-xl) 0 0 !important;
        max-height: 92vh;
        overflow-y: auto;
      }
      .modal-footer { flex-wrap: wrap; gap: 8px; button { flex: 1; } }
    }

    /* Small mobile (≤ 380px) */
    @media (max-width: 380px) {
      .meter-footer-metrics { grid-template-columns: 1fr 1fr; }
      .chart-tabs button { font-size: 11px; padding: 5px 10px; }
    }
  `]
})
export class CitoyenDashboardComponent {
  i18n = inject(I18nService);
  citizenService = inject(CitizenService);
  authService = inject(AuthService);
  notifService = inject(NotificationService);

  Math = Math;
  selectedTab = signal<'hourly' | 'daily' | 'monthly'>('monthly');

  // Modals
  showProfileModal = signal<boolean>(false);
  showMeterModal = signal<boolean>(false);
  showThresholdModal = signal<boolean>(false);

  // Profile data
  profileName = this.authService.currentUser()?.name || 'Yassine Ben Salem';
  profileAddress = this.authService.currentUser()?.address || '14 Rue de la Liberté, Menzah 6, Tunis';
  profileGov = this.authService.currentUser()?.governorate || 'Tunis';
  profilePhone = this.authService.currentUser()?.phone || '+216 22 456 789';
  notifApp = true;
  notifEmail = true;
  notifSms = false;

  // Meter data
  currentMeterId = signal<string>(this.citizenService.consumption().meterId);
  meterNumberInput = this.citizenService.consumption().meterId;
  meterAddressInput = this.citizenService.consumption().address;
  meterTariffType = signal<string>('Tarif Basse Tension Bleu (Résidentiel Standard)');
  meterTariffInput = 'Tarif Basse Tension Bleu (Résidentiel Standard)';

  // Threshold data
  consumptionThresholdKwh = signal<number>(this.authService.currentUser()?.consumptionThresholdKwh || 400);
  tempThreshold = this.authService.currentUser()?.consumptionThresholdKwh || 400;

  constructor() {
    effect(() => {
      const user = this.authService.currentUser();
      const conso = this.citizenService.consumption();
      if (user?.consumptionThresholdKwh) {
        this.consumptionThresholdKwh.set(user.consumptionThresholdKwh);
      }
      if (conso.meterId) {
        this.currentMeterId.set(conso.meterId);
      }
    });
  }

  isOverThreshold(): boolean {
    return this.citizenService.consumption().monthForecastKwh > this.consumptionThresholdKwh();
  }

  thresholdCostTnd(): number {
    return Math.round(this.consumptionThresholdKwh() * 0.338);
  }

  openProfileModal(): void {
    this.profileName = this.authService.currentUser()?.name || '';
    this.profileAddress = this.authService.currentUser()?.address || '';
    this.profileGov = this.authService.currentUser()?.governorate || 'Tunis';
    this.profilePhone = this.authService.currentUser()?.phone || '';
    this.showProfileModal.set(true);
  }

  closeProfileModal(): void {
    this.showProfileModal.set(false);
  }

  saveProfileChanges(): void {
    this.authService.updateProfile({
      name: this.profileName,
      address: this.profileAddress,
      governorate: this.profileGov,
      phone: this.profilePhone
    });
    this.notifService.showToast(this.i18n.pick('Profil Mis à Jour', 'تم تحديث الملف الشخصي', 'تحدّث الملف الشخصي'), this.i18n.pick('Vos coordonnées et préférences de notification ont été enregistrées.', 'تم حفظ بياناتك وتفضيلات الإشعارات.', 'تحفظت بياناتك وتفضيلات الإشعارات.'), 'SUCCESS');
    this.closeProfileModal();
  }

  openMeterConfigModal(): void {
    this.meterNumberInput = this.currentMeterId();
    this.showMeterModal.set(true);
  }

  saveMeterChanges(): void {
    if (this.meterNumberInput.trim()) {
      const meterId = this.meterNumberInput.trim();
      this.currentMeterId.set(meterId);
      this.meterTariffType.set(this.meterTariffInput);
      this.citizenService.associateMeter(
        meterId,
        '',
        this.meterAddressInput,
        this.profileGov,
        this.meterTariffInput
      );
      this.notifService.showToast(this.i18n.pick('Compteur Associé', 'تم ربط العداد', 'تربط العداد'), this.i18n.pick('Compteur', 'العداد', 'العداد') + ` ${meterId} ` + this.i18n.pick('lié avec succès à votre compte.', 'رُبط بحسابك بنجاح.', 'تربط بحسابك بنجاح.'), 'SUCCESS');
    }
    this.showMeterModal.set(false);
  }

  openThresholdModal(): void {
    this.tempThreshold = this.consumptionThresholdKwh();
    this.showThresholdModal.set(true);
  }

  saveThreshold(): void {
    this.consumptionThresholdKwh.set(this.tempThreshold);
    this.authService.updateProfile({ consumptionThresholdKwh: this.tempThreshold });
    this.notifService.showToast(this.i18n.pick('Seuil Personnalisé Enregistré', 'تم حفظ الحد المخصص', 'تحفظ الحد المخصص'), this.i18n.pick('Seuil fixé à', 'تم تحديد الحد عند', 'تحدّد الحد بـ') + ` ${this.tempThreshold} kWh/` + this.i18n.pick('mois. Alertes actives.', 'شهر. التنبيهات مفعّلة.', 'شهر. التنبيهات مفعّلة.'), 'SUCCESS');
    this.showThresholdModal.set(false);
  }

  triggerPowerRestoredSimulation(): void {
    this.notifService.addNotification({
      title: this.i18n.pick('Courant Rétabli dans votre Quartier !', 'عاد التيار الكهربائي إلى حيك!', 'رجع التيار الكهربائي لحومتك!'),
      titleAr: 'تمت عودة التيار الكهربائي بحيكم',
      message: this.i18n.pick('L’incident à Menzah 6 a été résolu par les techniciens STEG. Votre alimentation est de nouveau stable.', 'أصلح فنيو STEG العطب في المنزه 6 وعاد التيار الكهربائي مستقرًا.', 'فنيو STEG صلّحوا العطب في المنزه 6 ورجع التيار مستقر.'),
      messageAr: 'تم إصلاح العطب بنجاح. التيار الكهربائي عاد للعمل بصورة طبيعية.',
      type: 'SUCCESS',
      targetRole: 'CITOYEN'
    });
  }
}
