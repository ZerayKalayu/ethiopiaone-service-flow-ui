import { Routes } from '@angular/router';

export const PROCESS_MANAGEMENT_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./process-management').then((m) => m.ProcessManagementPage),
  },
];

export default PROCESS_MANAGEMENT_ROUTES;
