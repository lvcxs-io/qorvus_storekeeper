import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { API_BASE_URL, AUTH_TOKEN_KEY } from './api';
import { AuthService } from './auth.service';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);
  if (!request.url.startsWith(API_BASE_URL) || typeof sessionStorage === 'undefined') {
    return next(request);
  }

  const token =
    sessionStorage.getItem(AUTH_TOKEN_KEY) ??
    (typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null);
  const authorized = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;
  return next(authorized).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !request.url.includes('/auth/login')
      ) {
        inject(AuthService).logout();
        void router.navigate(['/']);
      }
      return throwError(() => error);
    }),
  );
};
