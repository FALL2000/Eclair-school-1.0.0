import { createReducer, on } from '@ngrx/store';
import {
  accessTokenRefreshed,
  authSessionRestored,
  clearAuthError,
  login,
  loginFailure,
  loginSuccess,
  loginTokenReceived,
  logout,
} from './auth.actions';
import { AuthUser } from './auth.models';

export interface AuthState {
  isAuthenticated: boolean;
  user: AuthUser | null;
  accessToken: string | null;
  loading: boolean;
  error: string | null;
}

export const initialAuthState: AuthState = {
  isAuthenticated: false,
  user: null,
  accessToken: null,
  loading: false,
  error: null,
};

export const authReducer = createReducer(
  initialAuthState,
  on(login, (state) => ({
    ...state,
    loading: true,
    error: null,
  })),
  on(loginTokenReceived, (state, { accessToken }) => ({
    ...state,
    accessToken,
  })),
  on(clearAuthError, (state) => ({
    ...state,
    error: null,
  })),
  on(loginSuccess, (state, { accessToken, user }) => ({
    ...state,
    isAuthenticated: true,
    accessToken,
    user,
    loading: false,
    error: null,
  })),
  on(authSessionRestored, (state, { accessToken, user }) => ({
    ...state,
    isAuthenticated: true,
    accessToken,
    user,
    loading: false,
    error: null,
  })),
  on(accessTokenRefreshed, (state, { accessToken }) => ({
    ...state,
    isAuthenticated: true,
    accessToken,
  })),
  on(loginFailure, (state, { error }) => ({
    ...initialAuthState,
    error,
  })),
  on(logout, () => initialAuthState),
);
