/** Profil renvoyé par GET /api/user/me (sans mot de passe). */
export interface AuthUser {
  user: {
    id: number;
    username: string;
    nom?: string | null;
    prenom?: string | null;
    is_active: boolean;
  };
  roles: string[];
  is_super_admin: boolean;
  permissions: string[];
}

/** Corps renvoyé par /auth/login et /auth/refresh. Le refresh token n'est jamais conservé côté client. */
export interface AccessTokenResponse {
  access_token: string;
  token_type: string;
}
