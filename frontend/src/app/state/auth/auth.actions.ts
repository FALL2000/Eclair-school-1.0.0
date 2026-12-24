import { createAction, props } from '@ngrx/store';
import { AuthUser } from './auth.models';

export const login = createAction(
  '[Auth] Login',
  props<{ username: string; password: string }>(),
);

export const loginSuccess = createAction(
  '[Auth] Login Success',
  props<{ accessToken: string; user: AuthUser }>(),
);

export const authSessionRestored = createAction(
  '[Auth] Session Restored',
  props<{ accessToken: string; user: AuthUser }>(),
);

export const loginTokenReceived = createAction(
  '[Auth] Login Token Received',
  props<{ accessToken: string }>(),
);

export const loginFailure = createAction(
  '[Auth] Login Failure',
  props<{ error: string }>(),
);

export const accessTokenRefreshed = createAction(
  '[Auth] Access Token Refreshed',
  props<{ accessToken: string }>(),
);

export const logout = createAction('[Auth] Logout');

export const clearAuthError = createAction('[Auth] Clear Error');
