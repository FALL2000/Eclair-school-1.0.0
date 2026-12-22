import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Store } from '@ngrx/store';
import { map, take } from 'rxjs';

import { selectUser } from '../../state/auth/auth.selectors';

export const permissionGuard: CanActivateFn = (route) => {
  const store = inject(Store);
  const router = inject(Router);
  const required = route.data['permission'] as string | undefined;

  if (!required) return true;

  return store.select(selectUser).pipe(
    take(1),
    map((user) => {
      const permissions = user?.permissions ?? [];
      const allowed = user?.is_super_admin || permissions.includes('*') ||
        required.split('|').some((permission) => permissions.includes(permission));
      return allowed || router.createUrlTree(['/access-denied']);
    }),
  );
};