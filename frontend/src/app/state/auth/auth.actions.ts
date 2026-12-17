import { createAction, props } from '@ngrx/store';
import { AuthUser } from './auth.models';

export const login = createAction(
  '[Auth] Login',
  props<{ username: string; password: string }>(),
);

export const loginSuccess = createAction(
  '[Auth] Login Success',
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

export const loadUserSuccess = createAction(
  '[Auth] Load User Success',
  props<{ user: AuthUser }>(),
);
