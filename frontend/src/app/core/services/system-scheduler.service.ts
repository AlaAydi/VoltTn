import { Injectable, signal, computed, inject, effect } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { WeatherService } from './weather.service';
import { ElectricityService } from './electricity.service';
import { NotificationService } from './notification.service';
import { AuthService } from './auth.service';
import { API_CONFIG } from '../config/api.config';

export interface ScheduledTask {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  frequency: string;
  nextRun: string;
  lastRun: string;
  status: 'IDLE' | 'RUNNING' | 'SUCCESS' | 'ERROR';
  executionCount: number;
  icon: string;
}

@Injectable({
  providedIn: 'root'
})
export class SystemSchedulerService {
  private http = inject(HttpClient);
  private auth = inject(AuthService);
  private weatherService = inject(WeatherService);
  private electricityService = inject(ElectricityService);
  private notifService = inject(NotificationService);

  private tasksSignal = signal<ScheduledTask[]>([
    {
      id: 'task-weather-sync',
      name: 'Synchronisation Météo Open-Meteo',
      nameAr: 'مزامنة الطقس اليومي',
      description: 'Récupère la température, l\'humidité et l\'irradiance DNI pour les 24 gouvernorats.',
      frequency: 'Toutes les heures & à 05:00',
      nextRun: 'Dans 14 min',
      lastRun: 'Il y a 46 min',
      status: 'SUCCESS',
      executionCount: 1428,
      icon: 'routine'
    }
  ]);

  private logsSignal = signal<string[]>([
    '[09:20:14] SYSTEM_DAEMON: Initialisation de la boucle planifiée VoltTN Daemon v2.4'
  ]);

  readonly tasks = computed(() => this.tasksSignal());
  readonly logs = computed(() => this.logsSignal());

  constructor() {
    effect(() => {
      const role = this.auth.userRole();
      if (role === 'ADMIN' || role === 'OPERATEUR') {
        this.loadFromBackend();
      }
    });
  }

  loadFromBackend(): void {
    this.http.get<{ tasks: ScheduledTask[]; logs: string[] }>(`${API_CONFIG.baseUrl}/operations/tasks/`).subscribe({
      next: (res) => {
        if (res?.tasks?.length) this.tasksSignal.set(res.tasks);
        if (res?.logs?.length) this.logsSignal.set(res.logs);
      },
      error: () => {}
    });
  }

  runTaskNow(taskId: string): void {
    this.tasksSignal.update(list =>
      list.map(t => (t.id === taskId ? { ...t, status: 'RUNNING' } : t))
    );

    const task = this.tasksSignal().find(t => t.id === taskId);
    const taskName = task ? task.name : 'Tâche Système';

    this.http.post<{ task: ScheduledTask; logs: string[] }>(`${API_CONFIG.baseUrl}/operations/tasks/${taskId}/run/`, {}).subscribe({
      next: (res) => {
        if (res?.task) {
          this.tasksSignal.update(list => list.map(t => (t.id === taskId ? res.task : t)));
        }
        if (res?.logs) {
          this.logsSignal.set(res.logs);
        }

        if (taskId === 'task-weather-sync') {
          this.weatherService.refreshAllTunisiaWeather();
        } else if (taskId === 'task-load-forecast') {
          this.electricityService.updateScenario({ tempDeltaC: 1 });
        } else if (taskId === 'task-threshold-check') {
          this.notifService.addNotification({
            title: 'Vérification Système des Seuils',
            titleAr: 'فحص دوري للشبكة',
            message: 'Analyse des seuils terminée. Aucun dépassement critique anormal détecté.',
            messageAr: 'تم الفحص الدوري بنجاح. لا توجد تجاوزات حرجة.',
            type: 'INFO',
            targetRole: 'ALL'
          });
        } else if (taskId === 'task-power-restored-notifier') {
          this.notifService.addNotification({
            title: 'Courant Rétabli sur le Réseau',
            titleAr: 'عودة التيار الكهربائي',
            message: 'La STEG vous informe que l\'électricité a été rétablie dans votre secteur.',
            messageAr: 'تعلن الشركة التونسية للكهرباء والغاز عن عودة التيار الكهربائي لحيّكم.',
            type: 'SUCCESS',
            targetRole: 'CITOYEN'
          });
        }

        this.notifService.showToast('Système Planificateur', `${taskName} exécuté avec succès.`, 'SUCCESS');
      },
      error: () => {
        this.tasksSignal.update(list => list.map(t => (t.id === taskId ? { ...t, status: 'ERROR' } : t)));
      }
    });
  }
}
