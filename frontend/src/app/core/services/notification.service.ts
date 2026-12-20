import { Injectable, signal, computed, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { AppNotification, ToastMessage, NotificationType } from '../../models/notification.model';
import { API_CONFIG } from '../config/api.config';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);

  private notificationsSignal = signal<AppNotification[]>([
    {
      id: 'notif-1',
      title: 'Alerte Pic de Consommation',
      titleAr: 'تنبيه ذروة الاستهلاك',
      message: 'Pic estival prévu entre 13h et 16h sur le Grand Tunis. Modérez la climatisation.',
      messageAr: 'ذروة صيفية مرتقبة بين الساعة 13 و16 بتونس الكبرى. يرجى تعديل المكيفات.',
      type: 'WARNING',
      timestamp: 'Il y a 10 min',
      read: false,
      link: '/citoyen/tips',
      targetRole: 'ALL'
    }
  ]);

  private toastsSignal = signal<ToastMessage[]>([]);

  readonly notifications = computed(() => this.notificationsSignal());
  readonly unreadCount = computed(() => this.notificationsSignal().filter(n => !n.read).length);
  readonly toasts = computed(() => this.toastsSignal());

  constructor() {
    this.loadFromBackend();
    effect(() => {
      this.auth.userRole();
      this.loadFromBackend();
    });
  }

  loadFromBackend(): void {
    this.http.get<AppNotification[]>(`${API_CONFIG.baseUrl}/operations/notifications/`).subscribe({
      next: (list) => {
        if (Array.isArray(list) && list.length > 0) {
          this.notificationsSignal.set(list);
        }
      },
      error: () => {}
    });
  }

  showToast(title: string, message: string, type: NotificationType = 'INFO', duration = 4000): void {
    const id = 'toast-' + Date.now() + Math.random().toString(36).substring(2, 5);
    const toast: ToastMessage = { id, title, message, type, duration };

    this.toastsSignal.update(toasts => [...toasts, toast]);

    if (duration > 0) {
      setTimeout(() => {
        this.removeToast(id);
      }, duration);
    }
  }

  removeToast(id: string): void {
    this.toastsSignal.update(toasts => toasts.filter(t => t.id !== id));
  }

  markAsRead(id: string): void {
    this.notificationsSignal.update(list =>
      list.map(n => (n.id === id ? { ...n, read: true } : n))
    );
    this.http.patch(`${API_CONFIG.baseUrl}/operations/notifications/${id}/read/`, {}).subscribe({
      error: () => {}
    });
  }

  markAllAsRead(): void {
    this.notificationsSignal.update(list =>
      list.map(n => ({ ...n, read: true }))
    );
    this.http.post(`${API_CONFIG.baseUrl}/operations/notifications/read-all/`, {}).subscribe({
      error: () => {}
    });
  }

  addNotification(notif: Omit<AppNotification, 'id' | 'timestamp' | 'read'>): void {
    const tempId = 'notif-' + Date.now();
    const newNotif: AppNotification = {
      ...notif,
      id: tempId,
      timestamp: 'À l\'instant',
      read: false
    };
    this.notificationsSignal.update(list => [newNotif, ...list]);
    this.showToast(notif.title, notif.message, notif.type);

    this.http.post<AppNotification>(`${API_CONFIG.baseUrl}/operations/notifications/`, notif).subscribe({
      next: (saved) => {
        this.notificationsSignal.update(list => list.map(n => (n.id === tempId ? saved : n)));
      },
      error: () => {}
    });
  }
}
