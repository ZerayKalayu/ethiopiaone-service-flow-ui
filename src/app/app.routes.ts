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
    path: 'service-catalog',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    loadChildren: () =>
      import('./features/service-catalog/service-catalog.routes').then(
        (m) => m.SERVICE_CATALOG_ROUTES,
      ),
  },
  {
    path: 'apply',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    loadComponent: () =>
      import('./features/apply/apply').then((m) => m.ApplyPage),
  },
  {
    path: 'apply/submitted',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    loadComponent: () =>
      import('./features/apply/application-status').then(
        (m) => m.ApplicationStatusPage,
      ),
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
    path: 'custom-workflow',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    loadChildren: () =>
      import('./features/custom-workflow/custom-workflow.routes').then(
        (m) => m.CUSTOM_WORKFLOW_ROUTES,
      ),
  },
  {
    path: 'applications/:referenceNumber/status',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    loadComponent: () =>
      import('./features/custom-workflow/pages/citizen-panel/citizen-panel').then(
        (m) => m.CustomCitizenPanelPage,
      ),
  },
  {
    path: 'tasks',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER', 'CITIZEN'] },
    loadChildren: () =>
      import('./features/tasks/tasks.routes').then((m) => m.TASK_ROUTES),
  },
  {
    path: 'tasklist',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN', 'AGENCY_OFFICER'] },
    loadChildren: () =>
      import('./features/tasklist/tasklist.routes').then((m) => m.TASKLIST_ROUTES),
  },
  {
    path: 'admin/users',
    canActivate: [authGuard, roleGuard],
    data: { roles: ['SUPER_ADMIN'] },
    loadComponent: () =>
      import('./features/admin/users/users-page').then((m) => m.UsersPage),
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
