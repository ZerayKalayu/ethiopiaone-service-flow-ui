import { Routes } from '@angular/router';

export const CUSTOM_WORKFLOW_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'processes' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./pages/dashboard/dashboard').then((m) => m.CustomDashboardPage),
  },
  {
    path: 'processes',
    loadComponent: () =>
      import('./pages/processes/processes').then((m) => m.CustomProcessesPage),
  },
  {
    path: 'processes/:instanceKey',
    loadComponent: () =>
      import('./pages/processes/processes').then((m) => m.CustomProcessesPage),
  },
  {
    path: 'processes/:instanceKey/flow-node/:tokenId',
    loadComponent: () =>
      import('./pages/flow-node/flow-node').then((m) => m.CustomFlowNodePage),
  },
  {
    path: 'process-instances',
    redirectTo: 'processes',
  },
  {
    path: 'decisions',
    loadComponent: () =>
      import('./pages/decisions/decisions').then((m) => m.CustomDecisionsPage),
  },
  {
    path: 'instances',
    loadComponent: () =>
      import('./pages/instances/instances').then((m) => m.CustomInstancesPage),
  },
  {
    path: 'instances/:instanceKey',
    loadComponent: () =>
      import('./pages/instance-detail/instance-detail').then((m) => m.CustomInstanceDetailPage),
  },
  {
    path: 'tasks',
    loadComponent: () =>
      import('./pages/tasks/tasks').then((m) => m.CustomTasksPage),
  },
];
