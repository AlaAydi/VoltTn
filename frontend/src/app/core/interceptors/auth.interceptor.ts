import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_CONFIG } from '../config/api.config';

const ACCESS_KEY = 'volttn_access_token';
const REFRESH_KEY = 'volttn_refresh_token';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(API_CONFIG.baseUrl)) {
    return next(req);
  }

  const token = localStorage.getItem(ACCESS_KEY);
  const authReq = token
    ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : req;

  return next(authReq).pipe(
    catchError((err: HttpErrorResponse) => {
      const isAuthEndpoint =
        req.url.includes('/auth/token/') ||
        req.url.includes('/auth/login/') ||
        req.url.includes('/auth/register/');

      if (err.status === 401 && !isAuthEndpoint) {
        const refresh = localStorage.getItem(REFRESH_KEY);
        if (refresh) {
          const http = inject(HttpClient);
          return http
            .post<{ access: string }>(`${API_CONFIG.baseUrl}/auth/token/refresh/`, { refresh })
            .pipe(
              switchMap((res) => {
                localStorage.setItem(ACCESS_KEY, res.access);
                const retried = req.clone({
                  setHeaders: { Authorization: `Bearer ${res.access}` },
                });
                return next(retried);
              }),
              catchError((refreshErr) => {
                localStorage.removeItem(ACCESS_KEY);
                localStorage.removeItem(REFRESH_KEY);
                localStorage.removeItem('volttn_user');
                return throwError(() => refreshErr);
              })
            );
        }
      }
      return throwError(() => err);
    })
  );
};
