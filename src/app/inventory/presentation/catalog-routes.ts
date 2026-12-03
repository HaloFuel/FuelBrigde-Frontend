import { Routes } from '@angular/router';
import { Layout } from '../../shared/presentation/component/layout/layout';

// Lazy loading del catálogo de solo lectura (BC Catalog) para compradores.
const productCatalog = () =>
  import('./views/product-catalog/product-catalog').then((m) => m.ProductCatalog);

const catalogRoutes: Routes = [
  {
    path: '',
    component: Layout,
    children: [
      { path: '', loadComponent: productCatalog },
    ],
  },
];

export { catalogRoutes };
