import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { API_BASE_URL } from '../api';
import { AccessTokenResponse, AuthUser } from '../../state/auth/auth.models';

export interface SchoolInformation {
  id: number;
  libelle: string;
  ville: string;
  quartier: string;
  logo: string | null;
}

export interface SchoolYearInformation {
  id: number;
  code: string;
  libelle: string;
  is_cloture: boolean;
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

  schoolYear(): Observable<SchoolYearInformation> {
    return this.http.get<SchoolYearInformation>(`${API_BASE_URL}/annee/annee-scolaire`, {
      withCredentials: true,
    });
  }
}

export function authErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const detail = error.error?.detail;
    if (detail && typeof detail === 'object' && typeof detail.error_code === 'string') {
      switch (detail.error_code) {
        case 'INCORRECT_CREDENTIALS':
          return 'login.erreurIdentifiantsIncorrects';
        case 'USER_DESACTIVE':
          return 'login.erreurCompteDesactive';
        default:
          return 'login.erreurAuthentification';
      }
    }
    if (error.status === 0) {
      return 'login.erreurServeurInjoignable';
    }
  }
  return 'login.erreurAuthentification';
}
