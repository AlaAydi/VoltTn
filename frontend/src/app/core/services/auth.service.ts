import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { User, UserRole } from '../../models/user.model';
import { API_CONFIG } from '../config/api.config';

export interface AuthResponse {
  success: boolean;
  message?: string;
  user?: User;
}

interface TokenApiResponse {
  access: string;
  refresh: string;
  user: User & { id: string | number };
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private currentUserSignal = signal<User | null>(null);

  readonly currentUser = computed(() => this.currentUserSignal());
  readonly isAuthenticated = computed(() => this.currentUserSignal() !== null);
  readonly userRole = computed(() => this.currentUserSignal()?.role ?? null);

  constructor() {
    const savedUser = localStorage.getItem('volttn_user');
    const savedToken = localStorage.getItem('volttn_access_token');
    if (savedUser && savedToken) {
      try {
        this.currentUserSignal.set(JSON.parse(savedUser));
        this.refreshCurrentUser();
      } catch {
        this.currentUserSignal.set(null);
      }
    }
  }

  isLoggedIn(): boolean {
    return this.currentUserSignal() !== null;
  }

  getAccessToken(): string | null {
    return localStorage.getItem('volttn_access_token');
  }

  refreshCurrentUser(): void {
    if (!this.getAccessToken()) return;
    this.http.get<User & { id: string | number }>(`${API_CONFIG.baseUrl}/auth/me/`).subscribe({
      next: (u) => this.setCurrentUser(this.normalizeUser(u)),
      error: () => {}
    });
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    try {
      const res = await firstValueFrom(
        this.http.post<TokenApiResponse>(`${API_CONFIG.baseUrl}/auth/token/`, {
          email: cleanEmail,
          password: cleanPassword
        })
      );
      localStorage.setItem('volttn_access_token', res.access);
      localStorage.setItem('volttn_refresh_token', res.refresh);
      const user = this.normalizeUser(res.user);
      this.setCurrentUser(user);
      this.redirectByRole(user.role);
      return { success: true, user };
    } catch (err) {
      return { success: false, message: this.extractError(err, 'Identifiants incorrects.') };
    }
  }

  async register(data: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    phone?: string;
    governorate?: string;
    meterNumber?: string;
    address?: string;
  }): Promise<AuthResponse> {
    const cleanEmail = data.email.trim().toLowerCase();
    try {
      const res = await firstValueFrom(
        this.http.post<TokenApiResponse>(`${API_CONFIG.baseUrl}/auth/register/`, {
          name: data.name.trim(),
          email: cleanEmail,
          password: data.password.trim(),
          role: data.role,
          phone: data.phone || '+216 20 000 000',
          governorate: data.governorate || 'Tunis',
          meterNumber: data.meterNumber || '',
          address: data.address || `${data.governorate || 'Tunis'}, Tunisie`
        })
      );
      localStorage.setItem('volttn_access_token', res.access);
      localStorage.setItem('volttn_refresh_token', res.refresh);
      const user = this.normalizeUser(res.user);
      this.setCurrentUser(user);
      this.redirectByRole(user.role);
      return { success: true, user };
    } catch (err) {
      return {
        success: false,
        message: this.extractError(err, 'Erreur lors de la création du compte.')
      };
    }
  }

  async updateProfile(updates: Partial<User> & { consumptionThresholdKwh?: number }): Promise<User | null> {
    try {
      const updated = await firstValueFrom(
        this.http.patch<User & { id: string | number }>(`${API_CONFIG.baseUrl}/auth/me/`, updates)
      );
      const normalized = this.normalizeUser(updated);
      this.setCurrentUser(normalized);
      return normalized;
    } catch {
      return null;
    }
  }

  logout(): void {
    this.currentUserSignal.set(null);
    localStorage.removeItem('volttn_user');
    localStorage.removeItem('volttn_access_token');
    localStorage.removeItem('volttn_refresh_token');
    this.router.navigate(['/login']);
  }

  redirectByRole(role: UserRole): void {
    switch (role) {
      case 'CITOYEN':
        this.router.navigate(['/citoyen/dashboard']);
        break;
      case 'OPERATEUR':
        this.router.navigate(['/operateur/dashboard']);
        break;
      case 'TECHNICIEN':
        this.router.navigate(['/technicien/interventions']);
        break;
      case 'ADMIN':
        this.router.navigate(['/admin/users']);
        break;
      default:
        this.router.navigate(['/']);
    }
  }

  async loginAsDemoAccount(role: UserRole): Promise<void> {
    const creds = this.getDemoCredentials(role);
    await this.login(creds.email, creds.pass);
  }

  getDemoCredentials(role: UserRole): { email: string; pass: string } {
    switch (role) {
      case 'CITOYEN': return { email: 'citoyen@volttn.tn', pass: 'citoyen123' };
      case 'OPERATEUR': return { email: 'operateur@volttn.tn', pass: 'operateur123' };
      case 'TECHNICIEN': return { email: 'technicien@volttn.tn', pass: 'technicien123' };
      case 'ADMIN': return { email: 'admin@volttn.tn', pass: 'admin123' };
    }
  }

  private normalizeUser(u: User & { id: string | number }): User {
    return {
      ...u,
      id: String(u.id),
      avatar: u.avatar || this.getDefaultAvatar(u.role)
    };
  }

  private setCurrentUser(user: User): void {
    this.currentUserSignal.set(user);
    localStorage.setItem('volttn_user', JSON.stringify(user));
  }

  private extractError(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'Backend VoltTN inaccessible (vérifiez que la passerelle API sur le port 8080 est démarrée).';
      }
      if (err.error?.detail) return String(err.error.detail);
      if (err.error?.email?.[0]) return String(err.error.email[0]);
      if (err.error?.password?.[0]) return String(err.error.password[0]);
    }
    return fallback;
  }

  private getDefaultAvatar(role: UserRole): string {
    switch (role) {
      case 'CITOYEN':
        return 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80';
      case 'OPERATEUR':
        return 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80';
      case 'TECHNICIEN':
        return 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80';
      case 'ADMIN':
        return 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80';
    }
  }
}
