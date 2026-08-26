import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login').then((m) => m.LoginPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./features/home/home').then((m) => m.HomePage),
  },
  {
    path: 'dashboard',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    loadComponent: () =>
      import('./features/dashboard/dashboard').then((m) => m.DashboardPage),
  },
  {
    path: 'deploy',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN'] },
    loadComponent: () =>
      import('./features/deploy/deploy').then((m) => m.DeployPage),
  },
  {
    path: 'applications',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    loadChildren: () =>
      import('./features/citizen-applications/citizen-applications.routes').then(
        (m) => m.CITIZEN_APPLICATION_ROUTES,
      ),
  },
  {
    path: 'applications/:referenceNumber/workflow',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    loadComponent: () =>
      import('./features/applications/workflow-panel/application-detail.component').then(
        (m) => m.ApplicationDetailComponent,
      ),
  },
  {
    path: 'tasks',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    loadChildren: () =>
      import('./features/tasks/tasks.routes').then((m) => m.TASK_ROUTES),
  },
  {
    path: 'admin/reset-password',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN'] },
    loadComponent: () =>
      import('./features/admin/reset-password/reset-password-page').then((m) => m.ResetPasswordPage),
  },
  { path: '**', redirectTo: '' },
];
