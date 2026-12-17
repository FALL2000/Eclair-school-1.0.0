import { Injectable, inject } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable, finalize, map, shareReplay } from 'rxjs';

import { accessTokenRefreshed } from '../../state/auth/auth.actions';
import { AuthService } from './auth.service';

/**
 * Une seule requête de refresh à la fois, par instance d'application
 * (donc par requête SSR), pour ne pas mélanger les jetons entre utilisateurs.
 */
@Injectable({ providedIn: 'root' })
export class AuthRefreshCoordinator {
  private readonly authService = inject(AuthService);
  private readonly store = inject(Store);
  private inFlight: Observable<string> | null = null;

  refresh(): Observable<string> {
    this.inFlight ??= this.authService.refresh().pipe(
      map((response) => {
        const accessToken = response?.access_token;
        if (!accessToken) {
          throw new Error('Réponse de rafraîchissement invalide');
        }
        this.store.dispatch(accessTokenRefreshed({ accessToken }));
        return accessToken;
      }),
      finalize(() => {
        this.inFlight = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.inFlight;
  }
}
