import { authSessionRestored } from './auth.actions';
import { authReducer, initialAuthState } from './auth.reducer';

describe('authReducer session restoration', () => {
  it('restores the authenticated user and access token before route guards run', () => {
    const user = {
      user: { id: 7, username: 'admin', nom: 'Nom', prenom: 'Prenom', is_active: true },
      roles: ['SUPER_ADMIN'],
      is_super_admin: true,
      permissions: ['*'],
    };

    const state = authReducer(
      initialAuthState,
      authSessionRestored({ accessToken: 'restored-access-token', user }),
    );

    expect(state.isAuthenticated).toBe(true);
    expect(state.accessToken).toBe('restored-access-token');
    expect(state.user).toEqual(user);
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });
});