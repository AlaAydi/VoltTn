import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CitizenService } from '../../../core/services/citizen.service';
import { AuthService } from '../../../core/services/auth.service';
import { I18nService } from '../../../core/services/i18n.service';
import { NotificationService } from '../../../core/services/notification.service';

export interface ChatMessage {
  id: string;
  sender: 'USER' | 'AI';
  text: string;
  timestamp: string;
  sources?: string[];
  feedback?: 'UP' | 'DOWN' | null;
}

@Component({
  selector: 'app-ai-assistant',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <!-- Bouton Flottant Déclencheur de l'Assistant IA -->
    <div class="assistant-floating-container" [class.open]="isOpen()">
      
      @if (!isOpen()) {
        <button class="assistant-trigger-btn animate-glow" (click)="toggleChat()" [title]="i18n.pick('Ouvrir l’Assistant IA VoltTN (FR / AR / Darija)', 'افتح مساعد VoltTN الذكي (الفرنسية / العربية / الدارجة)', 'حلّ المساعد الذكي متاع VoltTN (فرنسي / عربي / تونسي)')">
          <div class="bot-avatar-inner">
            <span class="material-symbols-rounded bot-icon">smart_toy</span>
            <span class="pulse-ring"></span>
          </div>
          <span class="bot-caption">{{ i18n.pick('Assistant IA', 'المساعد الذكي', 'عونك الذكي') }}</span>
        </button>
      }

      <!-- Fenêtre de Chat Flottante -->
      @if (isOpen()) {
        <div class="chat-window glass-card animate-float">
          
          <!-- En-tête du Chatbot -->
          <div class="chat-header">
            <div class="header-bot-info">
              <div class="bot-icon-circle">
                <span class="material-symbols-rounded">smart_toy</span>
              </div>
              <div>
                <strong class="bot-name">VoltBot IA • تونس</strong>
                <span class="bot-status">
                  <span class="dot-online"></span>
                  <span>{{ i18n.pick('RAG Connecté (STEG & ANME)', 'نظام RAG متصل (STEG وANME)', 'نظام RAG مربوط (STEG وANME)') }}</span>
                </span>
              </div>
            </div>

            <div class="header-tools">
              <!-- Sélecteur rapide de langue de conversation -->
              <button class="btn-lang-toggle" (click)="i18n.toggleLanguage()" [title]="i18n.pick('Changer de langue', 'تغيير اللغة', 'بدّل اللغة')">
                {{ i18n.getLanguageLabel() }}
              </button>
              <button class="btn-close-chat" (click)="toggleChat()" [title]="i18n.pick('Fermer', 'إغلاق', 'سكّر')">
                <span class="material-symbols-rounded">close</span>
              </button>
            </div>
          </div>

          <!-- Corps des Messages -->
          <div class="chat-messages-body">
            @for (msg of messages(); track msg.id) {
              <div class="message-bubble-wrapper" [class.user]="msg.sender === 'USER'" [class.ai]="msg.sender === 'AI'">
                
                @if (msg.sender === 'AI') {
                  <div class="msg-avatar ai">
                    <span class="material-symbols-rounded">bolt</span>
                  </div>
                }

                <div class="message-bubble" [class.user-bubble]="msg.sender === 'USER'" [class.ai-bubble]="msg.sender === 'AI'">
                  <div class="msg-text">{{ msg.text }}</div>
                  
                  @if (msg.sources && msg.sources.length > 0) {
                    <div class="rag-sources-panel">
                      <span class="sources-title">
                        <span class="material-symbols-rounded source-icon">verified</span>
                        <span>{{ i18n.pick('Sources Officielles Citées :', 'المصادر الرسمية المذكورة:', 'المصادر الرسمية المذكورة:') }}</span>
                      </span>
                      @for (s of msg.sources; track s) {
                        <div class="source-tag">📄 {{ s }}</div>
                      }
                    </div>
                  }

                  <div class="msg-meta-row">
                    <span class="msg-time">{{ msg.timestamp }}</span>

                    @if (msg.sender === 'AI') {
                      <div class="feedback-actions">
                        <button 
                          class="feedback-btn" 
                          [class.active]="msg.feedback === 'UP'"
                          (click)="rateAnswer(msg, 'UP')"
                          [title]="i18n.pick('Réponse utile', 'إجابة مفيدة', 'إجابة مفيدة')"
                        >
                          <span class="material-symbols-rounded">thumb_up</span>
                        </button>
                        <button 
                          class="feedback-btn" 
                          [class.active]="msg.feedback === 'DOWN'"
                          (click)="rateAnswer(msg, 'DOWN')"
                          [title]="i18n.pick('Réponse incorrecte', 'إجابة غير صحيحة', 'إجابة غالطة')"
                        >
                          <span class="material-symbols-rounded">thumb_down</span>
                        </button>
                      </div>
                    }
                  </div>
                </div>

              </div>
            }

            @if (isTyping()) {
              <div class="message-bubble-wrapper ai">
                <div class="msg-avatar ai"><span class="material-symbols-rounded">bolt</span></div>
                <div class="typing-indicator glass-panel">
                  <span></span><span></span><span></span>
                </div>
              </div>
            }
          </div>

          <!-- Questions Suggérées (Chips 1-Clic) -->
          <div class="suggested-chips-bar">
            @for (chip of getSuggestedQuestions(); track chip.text) {
              <button class="chip-btn" (click)="askPredefined(chip.text)">
                {{ chip.text }}
              </button>
            }
          </div>

          <!-- Barre d'Envoi avec Micro Vocal -->
          <div class="chat-input-area">
            
            <button 
              type="button" 
              class="voice-btn" 
              [class.listening]="isRecording()" 
              (click)="toggleVoiceInput()"
              [title]="isRecording() ? i18n.pick('Enregistrement en cours...', 'جارٍ التسجيل...', 'قاعدين نسجّلوا...') : i18n.pick('Dicter en Arabe, Darija ou Français', 'الإملاء بالعربية أو الدارجة أو الفرنسية', 'املي بالعربي ولا التونسي ولا الفرنسي')"
            >
              <span class="material-symbols-rounded">{{ isRecording() ? 'mic' : 'mic_none' }}</span>
              @if (isRecording()) {
                <span class="voice-radar"></span>
              }
            </button>

            <input 
              type="text" 
              class="chat-input" 
              [placeholder]="getPlaceholderText()" 
              [(ngModel)]="userInput" 
              (keyup.enter)="sendMessage()"
            />

            <button type="button" class="send-btn" (click)="sendMessage()" [disabled]="!userInput.trim()">
              <span class="material-symbols-rounded">send</span>
            </button>
          </div>

        </div>
      }

    </div>
  `,
  styles: [`
    .assistant-floating-container {
      position: fixed;
      bottom: 24px;
      right: 24px;
      z-index: 10000;
    }

    [dir="rtl"] .assistant-floating-container {
      right: auto;
      left: 24px;
    }

    .assistant-trigger-btn {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 18px 10px 12px;
      border-radius: var(--radius-full);
      background: linear-gradient(135deg, #1D3557 0%, #0E6BA8 100%);
      color: #FFFFFF;
      border: 2px solid rgba(255, 255, 255, 0.4);
      box-shadow: 0 8px 24px rgba(29, 53, 87, 0.35);
      cursor: pointer;
      transition: all var(--transition-bounce);

      &:hover {
        transform: scale(1.08) translateY(-3px);
        box-shadow: 0 12px 30px rgba(29, 53, 87, 0.45);
      }
    }

    .bot-avatar-inner {
      position: relative;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--sun-gradient);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      .bot-icon { font-size: 22px; }
    }

    .pulse-ring {
      position: absolute;
      inset: -4px;
      border-radius: 50%;
      border: 2px solid var(--sun-gold);
      animation: pulseGlow 2s infinite ease-out;
    }

    .bot-caption {
      font-weight: 800;
      font-size: 13.5px;
      letter-spacing: 0.3px;
    }

    /* Fenêtre de Chat */
    .chat-window {
      width: 420px;
      max-width: calc(100vw - 32px);
      height: 600px;
      max-height: calc(100vh - 120px);
      border-radius: var(--radius-xl);
      background: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(20px);
      border: 1.5px solid rgba(29, 53, 87, 0.12);
      box-shadow: 0 16px 48px rgba(29, 53, 87, 0.25);
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .chat-header {
      padding: 14px 18px;
      background: linear-gradient(135deg, #1D3557 0%, #15253C 100%);
      color: #FFFFFF;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .header-bot-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .bot-icon-circle {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: var(--sun-gradient);
      display: flex;
      align-items: center;
      justify-content: center;
      .material-symbols-rounded { font-size: 22px; color: #FFFFFF; }
    }

    .bot-name { font-size: 14.5px; font-weight: 900; display: block; }
    .bot-status {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      color: rgba(255, 255, 255, 0.8);
      .dot-online { width: 7px; height: 7px; border-radius: 50%; background: #52B788; box-shadow: 0 0 6px #52B788; }
    }

    .header-tools {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .btn-lang-toggle {
      background: rgba(255, 255, 255, 0.15);
      border: 1px solid rgba(255, 255, 255, 0.25);
      color: #FFFFFF;
      padding: 4px 10px;
      border-radius: var(--radius-full);
      font-size: 11.5px;
      font-weight: 800;
      cursor: pointer;
      &:hover { background: rgba(255, 255, 255, 0.25); }
    }

    .btn-close-chat {
      background: none;
      border: none;
      color: rgba(255, 255, 255, 0.8);
      cursor: pointer;
      display: flex;
      align-items: center;
      &:hover { color: #FFFFFF; }
    }

    /* Corps Messages */
    .chat-messages-body {
      flex: 1;
      padding: 16px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }

    .message-bubble-wrapper {
      display: flex;
      gap: 10px;
      max-width: 88%;

      &.user {
        align-self: flex-end;
        flex-direction: row-reverse;
      }
      &.ai {
        align-self: flex-start;
      }
    }

    .msg-avatar.ai {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: var(--sky-gradient);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      .material-symbols-rounded { font-size: 16px; }
    }

    .message-bubble {
      padding: 12px 16px;
      border-radius: 18px;
      font-size: 13px;
      line-height: 1.45;
      display: flex;
      flex-direction: column;
      gap: 8px;

      &.user-bubble {
        background: linear-gradient(135deg, #FFB703 0%, #FB8500 100%);
        color: #FFFFFF;
        border-bottom-right-radius: 4px;
        font-weight: 600;
      }

      &.ai-bubble {
        background: #F1F5F9;
        color: var(--text-main);
        border: 1px solid rgba(29, 53, 87, 0.08);
        border-bottom-left-radius: 4px;
      }
    }

    .rag-sources-panel {
      padding: 8px 10px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.9);
      border-left: 3px solid #2A9DF4;
      display: flex;
      flex-direction: column;
      gap: 3px;

      .sources-title {
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 10.5px;
        font-weight: 800;
        color: #0E6BA8;
        .source-icon { font-size: 14px; }
      }
      .source-tag {
        font-size: 10px;
        color: var(--text-muted);
        font-style: italic;
      }
    }

    .msg-meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 10.5px;
      color: var(--text-light);
    }

    .feedback-actions {
      display: flex;
      gap: 4px;
    }

    .feedback-btn {
      background: none;
      border: none;
      cursor: pointer;
      color: var(--text-light);
      padding: 2px;
      display: flex;
      align-items: center;
      &:hover { color: var(--sun-amber); }
      &.active { color: var(--nature-green); }
      .material-symbols-rounded { font-size: 15px; }
    }

    .typing-indicator {
      padding: 10px 16px;
      border-radius: 14px;
      display: flex;
      gap: 5px;
      span {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--text-muted);
        animation: typingDot 1.4s infinite ease-in-out;
        &:nth-child(1) { animation-delay: 0s; }
        &:nth-child(2) { animation-delay: 0.2s; }
        &:nth-child(3) { animation-delay: 0.4s; }
      }
    }

    @keyframes typingDot {
      0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
      40% { transform: scale(1); opacity: 1; }
    }

    /* Suggested Chips */
    .suggested-chips-bar {
      display: flex;
      gap: 6px;
      padding: 8px 14px;
      overflow-x: auto;
      border-top: 1px solid rgba(29, 53, 87, 0.06);
      background: rgba(248, 250, 252, 0.8);
    }

    .chip-btn {
      padding: 5px 12px;
      border-radius: var(--radius-full);
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
      background: #FFFFFF;
      border: 1px solid rgba(29, 53, 87, 0.12);
      color: var(--text-muted);
      cursor: pointer;
      transition: all var(--transition-fast);
      &:hover {
        border-color: var(--sun-amber);
        color: var(--sun-amber);
      }
    }

    /* Input Area */
    .chat-input-area {
      padding: 12px 14px;
      background: #FFFFFF;
      border-top: 1px solid rgba(29, 53, 87, 0.08);
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .voice-btn {
      position: relative;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: rgba(29, 53, 87, 0.05);
      border: 1px solid rgba(29, 53, 87, 0.1);
      color: var(--text-muted);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: all var(--transition-fast);

      &:hover { color: var(--sun-amber); border-color: var(--sun-amber); }

      &.listening {
        background: #FF6B6B;
        color: #FFFFFF;
        border-color: #FF6B6B;
      }
    }

    .voice-radar {
      position: absolute;
      inset: -4px;
      border-radius: 50%;
      border: 2px solid #FF6B6B;
      animation: pulseGlow 1.2s infinite;
    }

    .chat-input {
      flex: 1;
      border: 1.5px solid rgba(29, 53, 87, 0.12);
      border-radius: var(--radius-full);
      padding: 8px 16px;
      font-size: 13px;
      outline: none;
      color: var(--text-main);
      &:focus { border-color: var(--sun-amber); }
    }

    .send-btn {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--sun-gradient);
      color: #FFFFFF;
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      &:disabled { opacity: 0.4; cursor: not-allowed; }
      .material-symbols-rounded { font-size: 18px; }
    }

   
    @media (max-width: 1024px) {
      .chat-window {
        width: 360px;
      }
      .assistant-floating-container {
        bottom: 20px;
        right: 20px;
      }
    }


    @media (max-width: 640px) {
      .assistant-floating-container {
        bottom: 76px;
        right: 12px;
      }

      [dir="rtl"] .assistant-floating-container {
        right: auto;
        left: 12px;
      }

      .assistant-trigger-btn {
        padding: 8px 14px 8px 10px;
        gap: 8px;
      }

      .bot-caption { font-size: 12px; }

      .chat-window {
        position: fixed;
        bottom: 70px; /* above bottom nav */
        right: 8px;
        left: 8px;
        width: calc(100vw - 16px);
        max-width: none;
        height: auto;
        max-height: 80vh;
        border-radius: var(--radius-xl);
        box-shadow: 0 -4px 30px rgba(29, 53, 87, 0.25);
      }

      [dir="rtl"] .chat-window {
        right: 8px;
        left: 8px;
      }

      .chat-messages-body {
        max-height: 45vh;
      }

      .chat-header {
        padding: 10px 14px;
      }

      .bot-name { font-size: 13px; }
      .bot-status { font-size: 10px; }

      .suggested-chips-bar {
        padding: 6px 10px;
      }
    }

    /* Extra small (≤ 380px) */
    @media (max-width: 380px) {
      .chat-window {
        right: 4px;
        left: 4px;
        width: calc(100vw - 8px);
        max-height: 75vh;
      }
    }
  `]
})
export class AiAssistantComponent {
  citizenService = inject(CitizenService);
  authService = inject(AuthService);
  i18n = inject(I18nService);
  notifService = inject(NotificationService);

  isOpen = signal<boolean>(false);
  isTyping = signal<boolean>(false);
  isRecording = signal<boolean>(false);
  userInput = '';

  messages = signal<ChatMessage[]>([
    {
      id: 'm-01',
      sender: 'AI',
      text: this.i18n.pick(
        'Bonjour ! Bienvenue dans l’assistant VoltTN. Je peux répondre en français, en arabe ou en darija à vos questions sur les factures STEG, les tarifs d’électricité, le solaire ou votre consommation.',
        'مرحباً بك في مساعد VoltTN الذكي. يمكنني الإجابة بالعربية أو الدارجة التونسية أو الفرنسية عن فواتير الستاغ وأسعار الكهرباء والطاقة الشمسية واستهلاكك.',
        'عسلامة! مرحبا بيك في المساعد الذكي متاع VoltTN. نجاوبك بالتونسي ولا بالعربي ولا بالفرنسي على فواتير الستاغ، أسعار الضو، الطاقة الشمسية ولا استهلاكك.'
      ),
      timestamp: '10:00',
      sources: ['Guide Tarifaire STEG Basse Tension 2024', 'Décret n°2016-1123 Autoproduction Solaire']
    }
  ]);

  toggleChat(): void {
    this.isOpen.update(v => !v);
  }

  getSuggestedQuestions() {
    const lang = this.i18n.currentLang();
    if (lang === 'darija') {
      return [
        { text: 'علاش الفاتورة متاعي غالية الشهر هذا ؟' },
        { text: 'وقتاش يبدا رخيص الضو (السوايع الخافضة) ؟' },
        { text: 'كيفاش نركب طاقة شمسية وناخذ منحة Prosol ؟' }
      ];
    } else if (lang === 'ar') {
      return [
        { text: 'لماذا ارتفعت فاتورتي هذا الشهر ؟' },
        { text: 'ما هي مواعيد الساعات المخفضة للكهرباء ؟' },
        { text: 'كيفية التقديم على منحة الطاقة الشمسية Prosol ؟' }
      ];
    } else {
      return [
        { text: 'Pourquoi ma facture est-elle élevée ce mois ?' },
        { text: 'Quels sont les horaires des heures creuses STEG ?' },
        { text: 'Comment bénéficier de la prime ANME Prosol ?' }
      ];
    }
  }

  getPlaceholderText(): string {
    const lang = this.i18n.currentLang();
    if (lang === 'darija') return 'اكتب سؤالك بالتونسي...';
    if (lang === 'ar') return 'اطرح سؤالك هنا...';
    return 'Posez votre question sur vos factures ou tarifs...';
  }

  askPredefined(question: string): void {
    this.userInput = question;
    this.sendMessage();
  }

  sendMessage(): void {
    const text = this.userInput.trim();
    if (!text) return;

    const userMsg: ChatMessage = {
      id: 'usr-' + Date.now(),
      sender: 'USER',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    this.messages.update(prev => [...prev, userMsg]);
    this.userInput = '';
    this.isTyping.set(true);

    setTimeout(() => {
      this.generateAiResponse(text);
      this.isTyping.set(false);
    }, 900);
  }

  generateAiResponse(query: string): void {
    const lower = query.toLowerCase();
    const currentKw = this.citizenService.currentPowerKw() || 2.4;
    let reply = '';
    let sources: string[] = [];

    if (lower.includes('facture') || lower.includes('فاتورة') || lower.includes('غالية') || lower.includes('ارتفعت')) {
      reply = this.i18n.pick(
        `D'après vos données de compteur MTR-TN-882419, votre foyer consomme actuellement ${currentKw} kW. Votre estimation s'élève à 84.750 DT ce mois. La hausse de +14% constatée provient principalement de la vague de chaleur (+4.2°C) ayant généré 3.5h de climatisation supplémentaire par jour. En réglant votre climatisation à 26°C, vous économiserez immédiatement 38 DT.`,
        `حسب بيانات عدادك MTR-TN-882419، يستهلك منزلك حالياً ${currentKw} kW. تقدير فاتورتك لهذا الشهر هو 84.750 دينار. الزيادة بنسبة 14% سببها أساساً موجة الحر (+4.2°C) التي زادت استعمال المكيف 3.5 ساعات يومياً. بضبط المكيف على 26°C ستوفر 38 ديناراً.`,
        `حسب بيانات العداد MTR-TN-882419، داركم تستهلك توّا ${currentKw} kW. فاتورتك المتوقعة للشهر هذا 84.750 دينار. الزيادة بـ14% سببها السخانة (+4.2°C) اللي خلات المكيف يخدم 3.5 سوايع زيادة كل نهار. كان تحط المكيف على 26°C توفّر 38 دينار.`
      );
      sources = ['Compteur STEG MTR-TN-882419 (Données Réelles)', 'STEG Grille Tarifaire BT Tranche 3'];
    } else if (lower.includes('heures creuses') || lower.includes('خافضة') || lower.includes('رخيص') || lower.includes('creuse')) {
      reply = this.i18n.pick(
        `En Tunisie, le tarif heures creuses STEG s'applique entre 22h00 et 06h00. Le kWh y est facturé 0.181 DT (contre 0.410 DT en heures de pointe de 18h à 22h). Il est conseillé de lancer votre lave-linge et votre chauffe-eau la nuit.`,
        `في تونس، يُطبّق تعريفة أوقات التخفيض للستاغ بين الساعة 22:00 و06:00. سعر الكيلوواط ساعة 0.181 دينار (مقابل 0.410 دينار في وقت الذروة من 18:00 إلى 22:00). يُنصح بتشغيل الغسالة وسخان الماء ليلاً.`,
        `في تونس، تعريفة السوايع المخفّضة متاع الستاغ من العشرة متاع الليل للستة متاع الصباح. الكيلوواط ساعة بـ0.181 دينار (موش 0.410 دينار وقت الذروة من الستة للعشرة متاع الليل). شغّل الغسالة وسخان الماء بالليل باش توفّر.`
      );
      sources = ['Règlement Tarifaire STEG Basse Tension, Article 8', 'Recommandations ANME Sobriété'];
    } else if (lower.includes('solaire') || lower.includes('prosol') || lower.includes('شمسية') || lower.includes('منحة')) {
      reply = this.i18n.pick(
        `Le programme Prosol Élec subventionné par l'ANME vous offre une prime directe de 500 DT par kWc installé (plafonnée à 1 500 DT) ainsi qu'un crédit bonifié remboursable sur votre facture STEG sur 5 ans. Votre toiture à Tunis permet d'économiser environ 1 120 DT par an avec un retour sur investissement en 3 ans.`,
        `يمنحك برنامج بروسول للكهرباء المدعوم من ANME منحة مباشرة بقيمة 500 دينار لكل kWc مركّب (بحد أقصى 1,500 دينار)، إضافة إلى قرض ميسّر يُسدّد عبر فاتورة الستاغ على مدى 5 سنوات. يمكن لسطح منزلك في تونس توفير نحو 1,120 ديناراً سنوياً واسترداد كلفة الاستثمار خلال 3 سنوات.`,
        `برنامج بروسول متاع ANME يعطيك منحة 500 دينار على كل kWc تركّبو (حتى 1,500 دينار)، وزادة قرض ميسّر تخلّصو على فاتورة الستاغ في 5 سنين. سطحك في تونس ينجم يوفّرلك قرابة 1,120 دينار في العام وترجّع كلفة التركيب في 3 سنين.`
      );
      sources = ['Fonds de Transition Énergétique (FTE) - Décret 2017', 'Guide ANME Prosol Élec'];
    } else {
      reply = this.i18n.pick(
        `J'ai bien noté votre demande. VoltTN analyse en continu les 24 gouvernorats et la tarification nationale STEG. N'hésitez pas à me poser une question précise sur vos tranches de facture, votre puissance souscrite ou vos démarches solaires.`,
        `تم تسجيل طلبك. تتابع VoltTN الولايات الـ24 وتعريفة الستاغ الوطنية باستمرار. يمكنك طرح سؤال محدد حول شرائح فاتورتك أو القدرة المتعاقد عليها أو إجراءات الطاقة الشمسية.`,
        `وصلتني سؤالك. VoltTN تتابع الولايات الـ24 وتعريفة الستاغ ديما. اسألني على شرائح الفاتورة، القدرة اللي مشترك فيها، ولا كيفاش تعمل طاقة شمسية.`
      );
      sources = ['Base Documentaire VoltTN v2.4'];
    }

    const aiMsg: ChatMessage = {
      id: 'ai-' + Date.now(),
      sender: 'AI',
      text: reply,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      sources
    };

    this.messages.update(prev => [...prev, aiMsg]);
  }

  toggleVoiceInput(): void {
    if (this.isRecording()) {
      this.isRecording.set(false);
      return;
    }

    this.isRecording.set(true);
    this.notifService.showToast(
      this.i18n.pick('Microphone Actif', 'الميكروفون نشط', 'الميكرو يخدم'),
      this.i18n.pick('Parlez maintenant en Français, Arabe ou Darija...', 'تحدث الآن بالفرنسية أو العربية أو الدارجة...', 'احكي توّا بالفرنسي ولا العربي ولا التونسي...'),
      'INFO'
    );

    // Simulation de transcription vocale
    setTimeout(() => {
      this.isRecording.set(false);
      const sampleQueries = [
        'Pourquoi ma facture est élevée ce mois ?',
        'وقتاش يبدا رخيص الضو في الليل ؟',
        'Comment bénéficier de la prime ANME Prosol ?'
      ];
      this.userInput = sampleQueries[Math.floor(Math.random() * sampleQueries.length)];
      this.sendMessage();
    }, 2500);
  }

  rateAnswer(msg: ChatMessage, rating: 'UP' | 'DOWN'): void {
    msg.feedback = rating;
    this.notifService.showToast(
      rating === 'UP'
        ? this.i18n.pick('Merci pour votre retour !', 'شكراً على ملاحظتك!', 'يعطيك الصحة على رأيك!')
        : this.i18n.pick('Retour enregistré', 'تم تسجيل ملاحظتك', 'تسجّل رأيك'),
      rating === 'UP'
        ? this.i18n.pick('Votre évaluation aide à améliorer les réponses du modèle.', 'يساعد تقييمك على تحسين إجابات النموذج.', 'تقييمك يعاونّا باش نحسّنوا الإجابات.')
        : this.i18n.pick('Notre équipe analysera cette réponse.', 'سيحلل فريقنا هذه الإجابة.', 'فريقنا باش يراجع الإجابة هاذي.'),
      'SUCCESS'
    );
  }
}
