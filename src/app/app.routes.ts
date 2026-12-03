import { Routes } from '@angular/router';
import { Home } from './shared/presentation/views/home/home';
import { authGuard } from './iam/infrastructure/auth.guard';
import { permissionGuard, roleGuard } from './iam/infrastructure/role.guard';
import { BUSINESS_ROLES, PROVIDER_ROLES } from './iam/domain/access-policy';
import { INVENTORY_MANAGEMENT_ROLES, PRODUCT_CATALOG_ROLES } from './inventory/domain/inventory-access';

const about = () => import('./shared/presentation/views/about/about').then((m) => m.About);

const pageNotFound = () =>
  import('./shared/presentation/views/page-not-found/page-not-found').then((m) => m.PageNotFound);

const inventoryRoutes = () =>
  import('./inventory/presentation/inventory-routes').then((m) => m.inventoryRoutes);

const catalogRoutes = () =>
  import('./inventory/presentation/catalog-routes').then((m) => m.catalogRoutes);

const fulfillmentRoutes = () =>
  import('./fulfillment/presentation/fulfillment-routes').then((m) => m.fulfillmentRoutes);

const reportingRoutes = () =>
  import('./reporting/presentation/reporting-routes').then((m) => m.reportingRoutes);

const orderingRoutes = () =>
  import('./ordering/presentation/ordering-routes').then((m) => m.orderingRoutes);

const dashboardRoutes = () =>
  import('./dashboard/presentation/dashboard.routes').then((m) => m.dashboardRoutes);

const notificationRoutes = () =>
  import('./notification/presentation/notification-routes').then((m) => m.notificationRoutes);

const iamRoutes = () => import('./iam/presentation/iam-routes').then((m) => m.iamRoutes);

const baseTitle = 'FuelBridge';

export const routes: Routes = [
  { path: 'payments', canActivate: [authGuard, permissionGuard('payments.manage')], loadChildren: () => import('./payment/presentation/payment-routes').then(m => m.paymentRoutes) },
  { path: 'home', component: Home, title: `Home - ${baseTitle}` },
  { path: 'about', loadComponent: about, title: `About - ${baseTitle}` },
  { path: 'iam', loadChildren: iamRoutes },
  // La gestión de inventario (crear/editar/eliminar productos) es exclusiva del proveedor dueño.
  {
    path: 'inventory', loadChildren: inventoryRoutes,
    canActivate: [authGuard, roleGuard(INVENTORY_MANAGEMENT_ROLES)],
    canActivateChild: [roleGuard(INVENTORY_MANAGEMENT_ROLES)],
  },
  // Catálogo de solo lectura para que un comprador vea productos disponibles al armar un pedido.
  {
    path: 'catalog', loadChildren: catalogRoutes,
    canActivate: [authGuard, roleGuard(PRODUCT_CATALOG_ROLES)],
    canActivateChild: [roleGuard(PRODUCT_CATALOG_ROLES)],
  },
  { path: 'fulfillment', loadChildren: fulfillmentRoutes, canActivate: [authGuard, roleGuard(PROVIDER_ROLES)], canActivateChild: [roleGuard(PROVIDER_ROLES)] },
  { path: 'dashboard', loadChildren: dashboardRoutes, canActivate: [authGuard, roleGuard(BUSINESS_ROLES)], canActivateChild: [roleGuard(BUSINESS_ROLES)] },
  { path: 'ordering', loadChildren: orderingRoutes, canActivate: [authGuard, roleGuard(BUSINESS_ROLES)], canActivateChild: [roleGuard(BUSINESS_ROLES)] },
  { path: 'reporting', loadChildren: reportingRoutes, canActivate: [authGuard, roleGuard(BUSINESS_ROLES)], canActivateChild: [roleGuard(BUSINESS_ROLES)] },
  { path: 'notification', loadChildren: notificationRoutes, canActivate: [authGuard, roleGuard(BUSINESS_ROLES, false)], canActivateChild: [roleGuard(BUSINESS_ROLES, false)] },
  { path: '', redirectTo: '/home', pathMatch: 'full' },
  { path: '**', loadComponent: pageNotFound, title: `Page Not Found - ${baseTitle}` },
];
