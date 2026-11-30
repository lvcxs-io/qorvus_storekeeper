import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { AuthService } from './auth.service';

export const authenticatedGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.hasToken()) {
    auth.cancelChallenge();
    return router.createUrlTree(['/']);
  }
  if (auth.currentUser() !== null) {
    return true;
  }
  return auth.loadCurrentUser().pipe(
    map(() => true),
    catchError(() => {
      auth.logout();
      return of(router.createUrlTree(['/']));
    }),
  );
};

export const adminGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.hasToken()) {
    auth.cancelChallenge();
    return router.createUrlTree(['/']);
  }
  const current = auth.currentUser();
  if (current) {
    return current.perfil === 'ADMINISTRADOR'
      ? true
      : router.createUrlTree(['/dashboard']);
  }
  return auth.loadCurrentUser().pipe(
    map((user) =>
      user.perfil === 'ADMINISTRADOR' ? true : router.createUrlTree(['/dashboard']),
    ),
    catchError(() => {
      auth.logout();
      return of(router.createUrlTree(['/']));
    }),
  );
};
