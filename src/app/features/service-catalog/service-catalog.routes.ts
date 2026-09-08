import { Routes } from '@angular/router';

export const SERVICE_CATALOG_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./service-catalog').then((m) => m.ServiceCatalogPage),
  },
];

export default SERVICE_CATALOG_ROUTES;
