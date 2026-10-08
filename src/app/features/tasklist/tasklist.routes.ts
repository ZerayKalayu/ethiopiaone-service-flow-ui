import { Routes } from '@angular/router';

/**
 * Malam TaskList routes — a Camunda Tasklist twin over the custom engine.
 * The base path (Tasks tab) mirrors Camunda's /tasklist, with /tasklist/processes
 * for the published-processes browse page.
 */
export const TASKLIST_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/tasks/tasks').then((m) => m.TasklistTasksPage),
  },
  {
    path: 'processes',
    loadComponent: () =>
      import('./pages/processes/processes').then((m) => m.TasklistProcessesPage),
  },
];