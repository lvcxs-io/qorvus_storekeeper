import { APP_INITIALIZER, ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { catchError, of } from 'rxjs';
import { authInterceptor } from './core/auth.interceptor';
import { AuthService } from './core/auth.service';
import { routes } from './app.routes';

function restoreSession(auth: AuthService): () => Promise<void> {
  return () =>
    new Promise((resolve) => {
      if (!auth.hasToken()) {
        resolve();
        return;
      }
      auth
        .loadCurrentUser()
        .pipe(catchError(() => of(null)))
        .subscribe({ next: () => resolve(), error: () => resolve() });
    });
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([authInterceptor])),
    {
      provide: APP_INITIALIZER,
      multi: true,
      useFactory: restoreSession,
      deps: [AuthService],
    },
  ],
};
