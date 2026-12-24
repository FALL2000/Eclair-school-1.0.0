import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { permissionGuard } from './core/guards/permission.guard';
import { NAVIGATION_ITEMS } from './shared/layout/navigation.config';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((module) => module.LoginComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./shared/layout/app-layout.component').then((module) => module.AppLayoutComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard-placeholder.component').then(
            (module) => module.DashboardPlaceholderComponent,
          ),
      },
      {
        path: 'access-denied',
        loadComponent: () =>
          import('./shared/layout/permission-denied.component').then(
            (module) => module.PermissionDeniedComponent,
          ),
      },
      {
        path: 'administration',
        canActivate: [permissionGuard],
        data: { permission: 'section:consulter|cycle:consulter|niveau:consulter|classe:consulter|serie:consulter|groupe_matiere:consulter|matiere:consulter|groupe_matiere_evalue:consulter|matiere_evalue:consulter|bareme:consulter|appreciation:consulter|discipline_decision:consulter|annee:consulter|trimestre:consulter|configuration:consulter' },
        children: [
          { path: ':tab', loadComponent: () => import('./features/administration/pages/administration/administration-page.component').then((module) => module.AdministrationPageComponent) },
          { path: '', pathMatch: 'full', redirectTo: 'structure' },
        ],
      },
      {
        path: 'profil',
        data: { navigationLabel: 'nav.profil' },
        loadComponent: () =>
          import('./shared/layout/feature-placeholder.component').then(
            (module) => module.FeaturePlaceholderComponent,
          ),
      },
      ...NAVIGATION_ITEMS.filter((item) => item.path !== 'dashboard' && item.path !== 'administration').map((item) => ({
        path: item.path,
        canActivate: [permissionGuard],
        data: { permission: item.permission, navigationLabel: item.label },
        loadComponent: () =>
          import('./shared/layout/feature-placeholder.component').then(
            (module) => module.FeaturePlaceholderComponent,
          ),
      })),
      { path: '', pathMatch: 'full' as const, redirectTo: 'dashboard' },
    ],
  },
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: '**', redirectTo: 'login' },
];
