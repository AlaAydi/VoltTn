import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { CitizenService } from '../../../core/services/citizen.service';
import { Tilt3dDirective } from '../../../shared/directives/tilt-3d.directive';
import { I18nService } from '../../../core/services/i18n.service';

@Component({
  selector: 'app-tips',
  standalone: true,
  imports: [CommonModule, RouterModule, Tilt3dDirective],
  template: `
    <div class="tips-page">
      
      <div class="tips-header glass-card">
        <div class="badge-row">
          <span class="glass-badge badge-nature">
            <span class="material-symbols-rounded">energy_savings_leaf</span>
            {{ i18n.pick('Sobriété Énergétique Tunisie', 'ترشيد استهلاك الطاقة في تونس', 'ترشيد استهلاك الطاقة في تونس') }}
          </span>
          <span class="glass-badge badge-sun">{{ i18n.pick('Économies Estimées : ~210 DT / an', 'التوفير المتوقع: نحو 210 د.ت سنويًا', 'التوفير المتوقع: قرابة 210 د.ت في العام') }}</span>
        </div>
        <h1 class="header-title">{{ i18n.pick('Conseils & Éco-Gestes Adaptés à la Tunisie', 'نصائح وسلوكيات صديقة للبيئة تناسب تونس', 'نصائح وعادات اقتصادية تناسب تونس') }}</h1>
        <p class="header-desc">
          {{ i18n.pick('En Tunisie, la climatisation estivale et les heures de pointe (19h-22h) pèsent lourd sur la facture. Découvrez nos conseils pratiques validés par l’ANME pour réduire vos dépenses sans sacrifier votre confort.', 'في تونس، يرفع استعمال المكيفات صيفًا وساعات الذروة (19:00-22:00) قيمة الفاتورة. اكتشف نصائحنا العملية المعتمدة من الوكالة الوطنية للتحكم في الطاقة لتقليل المصاريف دون المساس براحتك.', 'في تونس، المكيفات في الصيف وساعات الذروة (19:00-22:00) يغلّيو الفاتورة. اكتشف نصايح عملية مصادق عليها من الوكالة الوطنية للتحكم في الطاقة باش تنقص مصاريفك من غير ما تتنازل على راحتك.') }}
        </p>
      </div>

      <div class="tips-grid">
        @for (tip of citizenService.tips(); track tip.id) {
          <div class="tip-card glass-card" appTilt3d [maxTilt]="6">
            <div class="tip-top">
              <div class="tip-icon-box">
                <span class="material-symbols-rounded">{{ tip.icon }}</span>
              </div>
              <span class="gain-badge">-{{ tip.savingsTndPerMonth }} DT {{ i18n.pick('/ mois', '/ شهريًا', 'في الشهر') }}</span>
            </div>
            
            <h2 class="tip-title">{{ i18n.pick(tip.title, tip.titleAr, tip.titleAr) }}</h2>
            <p class="tip-text">{{ i18n.pick(tip.description, tip.descriptionAr, tip.descriptionAr) }}</p>

            <div class="tip-bottom">
              <span class="glass-badge badge-sky">{{ categoryLabel(tip.category) }}</span>
              <span class="glass-badge badge-nature">{{ difficultyLabel(tip.difficulty) }}</span>
            </div>
          </div>
        }
      </div>

    </div>
  `,
  styles: [`
    .tips-page {
      display: flex;
      flex-direction: column;
      gap: 24px;
      padding-bottom: 50px;
    }

    .tips-header {
      padding: 28px 32px;
      border-radius: var(--radius-xl);
      background: linear-gradient(135deg, rgba(255, 255, 255, 0.95) 0%, rgba(240, 253, 244, 0.9) 100%);
      border: 1px solid rgba(82, 183, 136, 0.3);
    }

    .badge-row {
      display: flex;
      gap: 10px;
      margin-bottom: 10px;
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
      max-width: 680px;
    }

    .tips-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
      gap: 20px;
    }

    .tip-card {
      padding: 24px;
      border-radius: var(--radius-xl);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 14px;
    }

    .tip-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .tip-icon-box {
      width: 48px;
      height: 48px;
      border-radius: var(--radius-md);
      background: var(--sun-light);
      color: #A35C00;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 26px;
    }

    .gain-badge {
      font-size: 12px;
      font-weight: 800;
      color: var(--nature-green);
      background: var(--nature-light);
      padding: 5px 12px;
      border-radius: var(--radius-full);
      box-shadow: var(--shadow-sm);
    }

    .tip-title {
      font-size: 17px;
      font-weight: 800;
      color: var(--text-main);
    }

    .tip-text {
      font-size: 13.5px;
      color: var(--text-muted);
      line-height: 1.5;
      flex: 1;
    }

    .tip-bottom {
      display: flex;
      gap: 8px;
      padding-top: 12px;
      border-top: 1px solid rgba(29, 53, 87, 0.08);
    }
  `]
})
export class TipsComponent {
  i18n = inject(I18nService);
  citizenService = inject(CitizenService);

  categoryLabel(category: string): string {
    switch (category) {
      case 'CHAUFFAGE_CLIM':
        return this.i18n.pick('Chauffage & climatisation', 'التدفئة والتكييف', 'التدفئة والتكييف');
      case 'ECLAIRAGE':
        return this.i18n.pick('Éclairage', 'الإضاءة', 'الضو');
      case 'ELECTROMENAGER':
        return this.i18n.pick('Électroménager', 'الأجهزة المنزلية', 'الأجهزة المنزلية');
      case 'SOLAIRE':
        return this.i18n.pick('Solaire', 'الطاقة الشمسية', 'الطاقة الشمسية');
      default:
        return category;
    }
  }

  difficultyLabel(difficulty: string): string {
    switch (difficulty) {
      case 'FACILE':
        return this.i18n.pick('Facile', 'سهل', 'ساهل');
      case 'MOYEN':
        return this.i18n.pick('Moyen', 'متوسط', 'متوسط');
      case 'AVANCE':
        return this.i18n.pick('Avancé', 'متقدم', 'متقدم');
      default:
        return difficulty;
    }
  }
}
