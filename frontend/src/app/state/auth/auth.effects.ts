import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { EMPTY, of } from 'rxjs';
import { catchError, exhaustMap, map, switchMap, tap } from 'rxjs/operators';

import { AuthService, authErrorMessage } from '../../core/services/auth.service';
import {
  login,
  loginFailure,
  loginSuccess,
  loginTokenReceived,
  logout,
} from './auth.actions';

@Injectable()
export class AuthEffects {
  private readonly actions$ = inject(Actions);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly login$ = createEffect(() =>
    this.actions$.pipe(
      ofType(login),
      exhaustMap(({ username, password }) => {
        const trimmedUsername = username.trim();
        if (!trimmedUsername || !password) {
          return of(loginFailure({ error: 'login.erreurIdentifiantsRequis' }));
        }
        return this.authService.login(trimmedUsername, password).pipe(
          switchMap((response) => {
            if (!response?.access_token) {
              return of(loginFailure({ error: 'login.erreurAuthentification' }));
            }
            return of(loginTokenReceived({ accessToken: response.access_token }));
          }),
          catchError((error: unknown) => of(loginFailure({ error: authErrorMessage(error) }))),
        );
      }),
    ),
  );

  readonly loadCurrentUser$ = createEffect(() =>
    this.actions$.pipe(
      ofType(loginTokenReceived),
      switchMap(({ accessToken }) =>
        this.authService.me(accessToken).pipe(
          map((user) => loginSuccess({ accessToken, user })),
          catchError((error: unknown) => of(loginFailure({ error: authErrorMessage(error) }))),
        ),
      ),
    ),
  );

  readonly navigateAfterLogin$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(loginSuccess),
        tap(() => void this.router.navigateByUrl('/dashboard')),
      ),
    { dispatch: false },
  );

  readonly logout$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(logout),
        exhaustMap(() => this.authService.logout().pipe(catchError(() => EMPTY))),
      ),
    { dispatch: false },
  );

  readonly navigateAfterLogout$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(logout),
        tap(() => void this.router.navigateByUrl('/login')),
      ),
    { dispatch: false },
  );
}
