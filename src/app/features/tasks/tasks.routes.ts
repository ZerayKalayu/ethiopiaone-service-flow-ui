import { Routes } from '@angular/router';

export const TASK_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/my-tasks/my-tasks').then((m) => m.MyTasksPage),
  },
  {
    path: ':userTaskKey',
    loadComponent: () =>
      import('./pages/task-detail/task-detail').then((m) => m.TaskDetailPage),
  },
];
