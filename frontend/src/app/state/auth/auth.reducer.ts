import { createReducer, on } from '@ngrx/store';
import {
  accessTokenRefreshed,
  loadUserSuccess,
  login,
  loginFailure,
  loginSuccess,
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
  on(loginSuccess, (state, { accessToken }) => ({
    ...state,
    isAuthenticated: true,
    accessToken,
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
  on(loadUserSuccess, (state, { user }) => ({
    ...state,
    user,
    isAuthenticated: true,
    loading: false,
  })),
);
