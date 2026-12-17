import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { Observable, catchError, switchMap, take, throwError } from 'rxjs';

import { API_BASE_URL } from '../api';
import { AuthRefreshCoordinator } from '../services/auth-refresh.coordinator';
import { logout } from '../../state/auth/auth.actions';
import { selectAccessToken } from '../../state/auth/auth.selectors';

const PUBLIC_AUTH_PATHS = [
  `${API_BASE_URL}/auth/login`,
  `${API_BASE_URL}/auth/refresh`,
  `${API_BASE_URL}/auth/logout`,
];

function isPublicAuthRequest(url: string): boolean {
  return PUBLIC_AUTH_PATHS.some((path) => url.includes(path));
}

function readAccessToken(store: Store): string | null {
  let token: string | null = null;
  store
    .select(selectAccessToken)
    .pipe(take(1))
    .subscribe((value) => {
      token = value;
    });
  return token;
}

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const store = inject(Store);
  const router = inject(Router);
  const refreshCoordinator = inject(AuthRefreshCoordinator);

  const skipAuth = isPublicAuthRequest(request.url);
  const accessToken = skipAuth ? null : readAccessToken(store);

  const authorized = request.clone({
    withCredentials: true,
    setHeaders: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });

  return next(authorized).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401 || skipAuth) {
        return throwError(() => error);
      }

      return refreshCoordinator.refresh().pipe(
        switchMap((newAccessToken) =>
          next(
            request.clone({
              withCredentials: true,
              setHeaders: { Authorization: `Bearer ${newAccessToken}` },
            }),
          ),
        ),
        catchError((refreshError: unknown) => endSession(store, router, refreshError)),
      );
    }),
  );
};

function endSession(store: Store, router: Router, error: unknown): Observable<never> {
  store.dispatch(logout());
  if (!router.url.startsWith('/login')) {
    void router.navigateByUrl('/login');
  }
  return throwError(() => error);
}
