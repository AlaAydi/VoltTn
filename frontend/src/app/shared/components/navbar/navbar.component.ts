import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthService } from '@core/services/auth.service';
import { I18nService } from '@core/services/i18n.service';
import { NotificationService } from '@core/services/notification.service';
import { CommandPaletteService } from '@core/services/command-palette.service';
import { TranslatePipe } from '@shared/pipes/translate.pipe';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule, TranslatePipe],
  template: `
    <header class="navbar-wrapper glass-panel">
      <div class="navbar-container">

        <a routerLink="/" class="navbar-brand">
          <div class="brand-icon-wrapper">
            <span class="material-symbols-rounded brand-icon">bolt</span>
            <div class="brand-sun-orbit"></div>
          </div>
          <div class="brand-text">
            <span class="brand-name">Volt<span class="brand-tn">TN</span></span>
            <span class="brand-sub">{{ 'nav.brand_sub' | trans }}</span>
          </div>
        </a>

        <nav class="public-links desktop-only">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="nav-link">
            <span class="material-symbols-rounded">home</span>
            <span>{{ 'nav.home' | trans }}</span>
          </a>
          <a routerLink="/outages" routerLinkActive="active" class="nav-link">
            <span class="material-symbols-rounded">electric_meter</span>
            <span>{{ 'nav.outages' | trans }}</span>
          </a>
          <a routerLink="/solar" routerLinkActive="active" class="nav-link">
            <span class="material-symbols-rounded">wb_sunny</span>
            <span>{{ 'nav.solar' | trans }}</span>
          </a>
        </nav>

        <!-- Outils droits : Notifications, Langue, Profil / Connexion, Menu Mobile -->
        <div class="navbar-actions">

          <!-- Toggle Langue (FR / AR / Darija) -->
          <label
            class="action-btn lang-btn language-picker"
            [title]="i18n.pick('Choisir la langue', 'اختر اللغة', 'اختار اللغة')"
          >
            <span class="material-symbols-rounded">translate</span>
            <select [value]="i18n.currentLang()" (change)="changeLanguage($event)" [attr.aria-label]="i18n.pick('Choisir la langue', 'اختر اللغة', 'اختار اللغة')">
              <option value="fr">FR</option>
              <option value="ar">عربي</option>
              <option value="darija">تونسي</option>
            </select>
          </label>

          <!-- Cloche de Notifications -->
          <div class="notification-wrapper">
            <button class="action-btn notif-btn" (click)="toggleNotifDropdown()">
              <span class="material-symbols-rounded">notifications</span>
              @if (notifService.unreadCount() > 0) {
                <span class="notif-badge">{{ notifService.unreadCount() }}</span>
              }
            </button>

            @if (showNotifDropdown()) {
              <div class="notif-dropdown glass-card animate-float">
                <div class="notif-dropdown-header">
                  <span class="header-title">{{ 'nav.notifications' | trans }}</span>
                  @if (notifService.unreadCount() > 0) {
                    <button class="btn-text" (click)="notifService.markAllAsRead()">{{ 'nav.mark_all_read' | trans }}</button>
                  }
                </div>
                <div class="notif-dropdown-list">
                  @for (n of notifService.notifications(); track n.id) {
                    <div
                      class="notif-item"
                      [class.unread]="!n.read"
                      (click)="handleNotificationClick(n)"
                    >
                      <div class="notif-dot" [ngClass]="'dot-' + n.type.toLowerCase()"></div>
                      <div class="notif-text">
                        <div class="notif-item-title">
                          {{ i18n.isRtl() ? (n.titleAr || n.title) : n.title }}
                        </div>
                        <div class="notif-item-msg">
                          {{ i18n.isRtl() ? (n.messageAr || n.message) : n.message }}
                        </div>
                        <div class="notif-item-time">{{ n.timestamp }}</div>
                      </div>
                    </div>
                  } @empty {
                    <div class="notif-empty">{{ 'nav.no_notifications' | trans }}</div>
                  }
                </div>
              </div>
            }
          </div>

          @if (authService.currentUser(); as user) {
            <button class="btn-my-space" (click)="goToMyDashboard()" [title]="'nav.my_space' | trans">
              <span class="material-symbols-rounded">dashboard</span>
              <span class="desktop-only">{{ 'nav.my_space' | trans }}</span>
            </button>

            <div class="user-pill">
              <img [src]="user.avatar" [alt]="user.name" class="user-avatar" />
              <div class="user-meta desktop-only">
                <span class="user-name">{{ user.name }}</span>
                <span class="user-role-badge">{{ i18n.translate('role.' + user.role.toLowerCase()) }}</span>
              </div>
              <button class="btn-logout" (click)="authService.logout()" [title]="'nav.logout' | trans">
                <span class="material-symbols-rounded">logout</span>
              </button>
            </div>
          } @else {
            <div class="auth-buttons-group desktop-only-flex">
              <a routerLink="/login" class="btn-secondary btn-nav-auth">
                <span class="material-symbols-rounded">login</span>
                <span>{{ 'nav.login' | trans }}</span>
              </a>
              <a routerLink="/register" class="btn-primary btn-nav-auth">
                <span class="material-symbols-rounded">person_add</span>
                <span>{{ 'nav.register' | trans }}</span>
              </a>
            </div>
          }

          <!-- Bouton menu hamburger sur mobile / tablette -->
          <button
            class="action-btn mobile-menu-btn mobile-only"
            (click)="toggleMobileMenu()"
            [title]="i18n.pick('Menu', 'القائمة')"
          >
            <span class="material-symbols-rounded">{{ showMobileMenu() ? 'close' : 'menu' }}</span>
          </button>

        </div>

      </div>

      <!-- Menu déroulant responsive mobile & tablette -->
      @if (showMobileMenu()) {
        <div class="mobile-nav-drawer">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" class="mobile-nav-link" (click)="closeMobileMenu()">
            <span class="material-symbols-rounded">home</span>
            <span>{{ 'nav.home' | trans }}</span>
          </a>
          <a routerLink="/outages" routerLinkActive="active" class="mobile-nav-link" (click)="closeMobileMenu()">
            <span class="material-symbols-rounded">electric_meter</span>
            <span>{{ 'nav.outages' | trans }}</span>
          </a>
          <a routerLink="/solar" routerLinkActive="active" class="mobile-nav-link" (click)="closeMobileMenu()">
            <span class="material-symbols-rounded">wb_sunny</span>
            <span>{{ 'nav.solar' | trans }}</span>
          </a>
          @if (!authService.currentUser()) {
            <div class="mobile-auth-row">
              <a routerLink="/login" class="btn-secondary mobile-auth-btn" (click)="closeMobileMenu()">
                <span class="material-symbols-rounded">login</span>
                <span>{{ 'nav.login' | trans }}</span>
              </a>
              <a routerLink="/register" class="btn-primary mobile-auth-btn" (click)="closeMobileMenu()">
                <span class="material-symbols-rounded">person_add</span>
                <span>{{ 'nav.register' | trans }}</span>
              </a>
            </div>
          }
        </div>
      }
    </header>
  `,
  styles: [`
    .navbar-wrapper {
      position: sticky;
      top: 12px;
      margin: 0 16px 16px 16px;
      z-index: 1000;
      border-radius: var(--radius-xl);
      background: var(--bg-glass-nav);
      box-shadow: var(--shadow-md);
      transition: all var(--transition-fast);
    }

    .navbar-container {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 10px 24px;
    }

    .navbar-brand {
      display: flex;
      align-items: center;
      gap: 12px;
      text-decoration: none;
      flex-shrink: 0;
    }

    .brand-icon-wrapper {
      position: relative;
      width: 44px;
      height: 44px;
      border-radius: var(--radius-md);
      background: var(--sun-gradient);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 14px rgba(251, 133, 0, 0.4);
      color: #FFFFFF;
    }

    .brand-icon { font-size: 26px; animation: pulseGlow 2.5s infinite; }

    .brand-sun-orbit {
      position: absolute;
      inset: -4px;
      border-radius: var(--radius-md);
      border: 1.5px dashed var(--sun-gold);
      opacity: 0.6;
      animation: rotateOrbit 12s linear infinite;
    }

    @keyframes rotateOrbit { to { transform: rotate(360deg); } }

    .brand-text { display: flex; flex-direction: column; }
    .brand-name { font-family: var(--font-title); font-size: 20px; font-weight: 900; color: var(--text-main); line-height: 1.1; }
    .brand-tn { color: var(--sun-amber); font-weight: 900; }
    .brand-sub { font-size: 11px; color: var(--text-muted); font-weight: 600; }

    .public-links { display: flex; align-items: center; gap: 8px; }

    .nav-link {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: var(--radius-full);
      color: var(--text-main);
      font-weight: 700;
      font-size: 13.5px;
      transition: all var(--transition-fast);
      white-space: nowrap;

      .material-symbols-rounded { font-size: 19px; color: var(--sky-ocean); }
      &:hover, &.active { background: rgba(76, 201, 240, 0.15); color: var(--sky-deep); }
    }

    .navbar-actions { display: flex; align-items: center; gap: 10px; }

    .action-btn {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.9);
      border: 1px solid rgba(29, 53, 87, 0.08);
      display: flex;
      align-items: center;
      justify-content: center;
      color: var(--text-main);
      cursor: pointer;
      position: relative;
      box-shadow: var(--shadow-sm);
      transition: all var(--transition-fast);

      &:hover {
        background: #FFFFFF;
        color: var(--sun-amber);
        transform: translateY(-1px);
        box-shadow: var(--shadow-md);
      }

      &.lang-btn {
        width: auto;
        padding: 0 12px;
        border-radius: var(--radius-full);
        gap: 6px;
        font-weight: 700;
        font-size: 13px;
      }
    }

    .language-picker select {
      min-height: 40px;
      max-width: 90px;
      padding: 0 2px;
      border: 0;
      outline: 0;
      background: transparent;
      color: inherit;
      font: inherit;
      cursor: pointer;
    }

    .notification-wrapper { position: relative; }

    .notif-badge {
      position: absolute;
      top: -2px;
      right: -2px;
      background: var(--alert-coral);
      color: #FFFFFF;
      font-size: 10px;
      font-weight: 800;
      min-width: 18px;
      height: 18px;
      border-radius: 9px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(255, 107, 107, 0.4);
    }

    .notif-dropdown {
      position: absolute;
      top: 52px;
      right: 0;
      width: 320px;
      max-height: 420px;
      overflow-y: auto;
      padding: 14px;
      background: rgba(255, 255, 255, 0.96);
      backdrop-filter: blur(20px);
      border-radius: var(--radius-lg);
      border: 1px solid var(--border-glass);
      box-shadow: 0 16px 36px rgba(29, 53, 87, 0.16);
      z-index: 2000;
    }

    [dir="rtl"] .notif-dropdown { right: auto; left: 0; }

    .notif-dropdown-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(29, 53, 87, 0.08);
      .header-title { font-weight: 800; font-size: 14px; color: var(--text-main); }
      .btn-text {
        background: none;
        border: none;
        font-size: 12px;
        color: var(--sky-ocean);
        cursor: pointer;
        font-weight: 700;
        &:hover { text-decoration: underline; }
      }
    }

    .notif-dropdown-list { display: flex; flex-direction: column; gap: 8px; }
    .notif-empty { text-align: center; padding: 14px; font-size: 12px; color: var(--text-muted); }

    .notif-item {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 8px;
      border-radius: var(--radius-sm);
      cursor: pointer;
      transition: background var(--transition-fast);
      &:hover { background: rgba(76, 201, 240, 0.08); }
      &.unread { background: rgba(255, 183, 3, 0.1); }
    }

    .notif-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-top: 5px;
      flex-shrink: 0;
      &.dot-alert { background: var(--alert-coral); }
      &.dot-warning { background: var(--warn-amber); }
      &.dot-success { background: var(--nature-green); }
      &.dot-info { background: var(--sky-blue); }
    }

    .notif-item-title { font-size: 12px; font-weight: 800; color: var(--text-main); }
    .notif-item-msg { font-size: 11px; color: var(--text-muted); line-height: 1.3; }
    .notif-item-time { font-size: 10px; color: var(--text-light); margin-top: 2px; }

    .btn-my-space {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 16px;
      border-radius: var(--radius-full);
      background: var(--sky-gradient);
      color: #FFFFFF;
      border: none;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(76, 201, 240, 0.35);
      transition: all var(--transition-fast);
      &:hover { transform: translateY(-2px); box-shadow: 0 6px 16px rgba(76, 201, 240, 0.45); }
    }

    .user-pill {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 4px 10px 4px 4px;
      background: rgba(255, 255, 255, 0.9);
      border-radius: var(--radius-full);
      border: 1px solid rgba(29, 53, 87, 0.08);
      box-shadow: var(--shadow-sm);
    }

    .user-avatar {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid var(--sun-gold);
    }

    .user-meta { display: flex; flex-direction: column; line-height: 1.2; }
    .user-name { font-size: 12.5px; font-weight: 800; color: var(--text-main); }
    .user-role-badge { font-size: 10px; font-weight: 800; color: var(--sun-amber); }

    .btn-logout {
      background: none;
      border: none;
      color: var(--text-light);
      cursor: pointer;
      display: flex;
      align-items: center;
      padding: 4px;
      border-radius: 50%;
      transition: color var(--transition-fast);
      &:hover { color: var(--alert-coral); }
    }

    .auth-buttons-group { display: flex; align-items: center; gap: 8px; }
    .btn-nav-auth { padding: 9px 16px; font-size: 13px; white-space: nowrap; }

    .mobile-only { display: none; }

    .mobile-nav-drawer {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 16px 16px;
      border-top: 1px solid rgba(29, 53, 87, 0.08);
    }

    .mobile-nav-link {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 14px;
      border-radius: var(--radius-md);
      color: var(--text-main);
      font-weight: 700;
      font-size: 14px;
      text-decoration: none;
      background: rgba(255, 255, 255, 0.7);
      .material-symbols-rounded { color: var(--sky-ocean); }
      &.active { background: rgba(76, 201, 240, 0.18); color: var(--sky-deep); }
    }

    .mobile-auth-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
      margin-top: 4px;
    }

    .mobile-auth-btn { width: 100%; padding: 10px 12px; font-size: 13px; }

    @media (max-width: 1024px) {
      .desktop-only, .desktop-only-flex { display: none !important; }
      .mobile-only { display: flex; }
      .navbar-container { padding: 8px 16px; gap: 10px; }
      .navbar-actions { gap: 8px; }
    }

    @media (max-width: 768px) {
      .navbar-wrapper {
        top: 8px;
        margin: 0 10px 10px 10px;
        border-radius: var(--radius-lg);
      }
      .navbar-container { padding: 7px 12px; gap: 8px; }
      .brand-icon-wrapper { width: 38px; height: 38px; }
      .brand-icon { font-size: 22px; }
      .brand-name { font-size: 18px; }
      .brand-sub { display: none; }
      .notif-dropdown {
        width: calc(100vw - 24px);
        right: -8px;
      }
      [dir="rtl"] .notif-dropdown { right: auto; left: -8px; }
    }

    @media (max-width: 480px) {
      .navbar-wrapper { top: 6px; margin: 0 8px 8px 8px; }
      .navbar-container { padding: 6px 10px; gap: 6px; }
      .brand-icon-wrapper { width: 34px; height: 34px; }
      .brand-icon { font-size: 20px; }
      .brand-name { font-size: 16px; }
      .navbar-actions { gap: 6px; }
      .action-btn { width: 36px; height: 36px; }
      .action-btn.lang-btn { padding: 0 10px; font-size: 12px; }
      .btn-my-space { padding: 7px 10px; font-size: 12px; }
      .user-avatar { width: 30px; height: 30px; }
      .user-pill { padding: 3px 6px 3px 3px; gap: 4px; }
      .mobile-auth-row { grid-template-columns: 1fr; }
      .notif-dropdown {
        width: calc(100vw - 16px);
        right: -4px;
        max-height: 60vh;
      }
      [dir="rtl"] .notif-dropdown { right: auto; left: -4px; }
    }
  `]
})
export class NavbarComponent {
  authService = inject(AuthService);
  i18n = inject(I18nService);
  notifService = inject(NotificationService);
  cmdService = inject(CommandPaletteService);

  showNotifDropdown = signal(false);
  showMobileMenu = signal(false);

  changeLanguage(event: Event): void {
    const language = (event.target as HTMLSelectElement).value;
    if (language === 'fr' || language === 'ar' || language === 'darija') {
      this.i18n.setLanguage(language);
    }
  }

  toggleNotifDropdown(): void {
    this.showNotifDropdown.update(v => !v);
    this.showMobileMenu.set(false);
  }

  toggleMobileMenu(): void {
    this.showMobileMenu.update(v => !v);
    this.showNotifDropdown.set(false);
  }

  closeMobileMenu(): void {
    this.showMobileMenu.set(false);
  }

  handleNotificationClick(n: any): void {
    this.notifService.markAsRead(n.id);
    this.showNotifDropdown.set(false);
  }

  goToMyDashboard(): void {
    this.showMobileMenu.set(false);
    const role = this.authService.userRole();
    if (role) {
      this.authService.redirectByRole(role);
    }
  }
}
