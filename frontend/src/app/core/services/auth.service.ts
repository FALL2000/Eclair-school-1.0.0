import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../api';
import { AccessTokenResponse, AuthUser } from '../../state/auth/auth.models';

export interface SchoolInformation {
  libelle: string;
  ville: string;
  quartier: string;
  logo: string | null;
}

/**
 * Appels d'authentification.
 * Login, refresh et logout passent par HttpClient ; l'intercepteur d'authentification
 * les reconnaît comme routes publiques et ne tente pas de renouvellement dessus.
 * Le refresh token reste dans le cookie HttpOnly posé par l'API.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  login(username: string, password: string): Observable<AccessTokenResponse> {
    const body = new HttpParams().set('username', username).set('password', password);
    return this.http.post<AccessTokenResponse>(`${API_BASE_URL}/auth/login`, body, {
      withCredentials: true,
    });
  }

  refresh(): Observable<AccessTokenResponse> {
    return this.http.post<AccessTokenResponse>(`${API_BASE_URL}/auth/refresh`, null, {
      withCredentials: true,
    });
  }

  logout(): Observable<void> {
    return this.http
      .post(`${API_BASE_URL}/auth/logout`, null, { withCredentials: true })
      .pipe(map(() => undefined));
  }

  me(accessToken?: string): Observable<AuthUser> {
    return this.http.get<AuthUser>(`${API_BASE_URL}/user/me`, {
      ...(accessToken ? { headers: { Authorization: `Bearer ${accessToken}` } } : {}),
    });
  }

  schoolInformation(): Observable<SchoolInformation> {
    return this.http.get<SchoolInformation>(`${API_BASE_URL}/etablissement`, {
      withCredentials: true,
    });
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
