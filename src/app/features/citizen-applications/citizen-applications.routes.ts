import { Routes } from '@angular/router';

export const CITIZEN_APPLICATION_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/citizen-application-list/citizen-application-list').then(
        (m) => m.CitizenApplicationList
      ),
  },
  {
    path: ':referenceNumber/review',
    loadComponent: () =>
      import('./pages/citizen-application-review/citizen-application-review').then(
        (m) => m.CitizenApplicationReview
      ),
  },
];
