import { Injectable, inject } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { EMPTY, of } from 'rxjs';
import { catchError, exhaustMap, map, switchMap } from 'rxjs/operators';

import { AuthService, authErrorMessage } from '../../core/services/auth.service';
import { loadUserSuccess, login, loginFailure, loginSuccess, logout } from './auth.actions';

@Injectable()
export class AuthEffects {
  private readonly actions$ = inject(Actions);
  private readonly authService = inject(AuthService);

  readonly login$ = createEffect(() =>
    this.actions$.pipe(
      ofType(login),
      exhaustMap(({ username, password }) => {
        const trimmedUsername = username.trim();
        if (!trimmedUsername || !password) {
          return of(loginFailure({ error: 'Identifiants requis.' }));
        }
        return this.authService.login(trimmedUsername, password).pipe(
          map((response) => {
            if (!response?.access_token) {
              return loginFailure({ error: 'Réponse de connexion invalide.' });
            }
            return loginSuccess({ accessToken: response.access_token });
          }),
          catchError((error: unknown) => of(loginFailure({ error: authErrorMessage(error) }))),
        );
      }),
    ),
  );

  readonly loadCurrentUser$ = createEffect(() =>
    this.actions$.pipe(
      ofType(loginSuccess),
      switchMap(() =>
        this.authService.me().pipe(
          map((user) => loadUserSuccess({ user })),
          catchError((error: unknown) => of(loginFailure({ error: authErrorMessage(error) }))),
        ),
      ),
    ),
  );

  readonly logout$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(logout),
        exhaustMap(() => this.authService.logout().pipe(catchError(() => EMPTY))),
      ),
    { dispatch: false },
  );
}
