import { HttpBackend, HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../api';
import { AccessTokenResponse, AuthUser } from '../../state/auth/auth.models';

/**
 * Appels d'authentification.
 * Login, refresh et logout passent par HttpBackend pour ne jamais être rejoués
 * par l'intercepteur (évite les boucles 401 et n'attache pas un jeton expiré).
 * Le refresh token reste dans le cookie HttpOnly posé par l'API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly rawHttp = new HttpClient(inject(HttpBackend));

  login(username: string, password: string): Observable<AccessTokenResponse> {
    const body = new HttpParams().set('username', username).set('password', password);
    return this.rawHttp.post<AccessTokenResponse>(`${API_BASE_URL}/auth/login`, body, {
      withCredentials: true,
    });
  }

  refresh(): Observable<AccessTokenResponse> {
    return this.rawHttp.post<AccessTokenResponse>(`${API_BASE_URL}/auth/refresh`, null, {
      withCredentials: true,
    });
  }

  logout(): Observable<void> {
    return this.rawHttp
      .post(`${API_BASE_URL}/auth/logout`, null, { withCredentials: true })
      .pipe(map(() => undefined));
  }

  me(): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${API_BASE_URL}/user/me`);
  }
}

export function authErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const detail = error.error?.detail;
    if (typeof detail === 'string' && detail.trim()) {
      return detail;
    }
    if (detail && typeof detail === 'object' && typeof detail.message === 'string') {
      return detail.message;
    }
    if (error.status === 0) {
      return 'Impossible de joindre le serveur.';
    }
  }
  return 'Authentification impossible.';
}
