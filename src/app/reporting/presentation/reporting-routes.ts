import { Router, Routes } from '@angular/router';
import { inject } from '@angular/core';
import { permissionGuard } from '../../iam/infrastructure/role.guard';
import { hasPermission } from '../../iam/domain/access-policy';
import { SessionStorage } from '../../iam/infrastructure/session-storage';
import { Layout } from '../../shared/presentation/component/layout/layout';

// Lazy loading de las vistas del BC Reporting
const supplierDashboard = () =>
  import('./views/supplier-dashboard/supplier-dashboard').then((m) => m.SupplierDashboard);

const clientPortfolio = () =>
  import('./views/client-portfolio/client-portfolio').then((m) => m.ClientPortfolio);

const reportingRoutes: Routes = [
  {
    path: '',
    component: Layout,
    children: [
      { path: 'report-main', loadComponent: supplierDashboard, canActivate: [permissionGuard('reporting.sales')] },
      { path: 'client-reports', loadComponent: clientPortfolio, canActivate: [permissionGuard('reporting.sales')] },
      { path: 'purchase-summary', loadComponent: () => import('../../dashboard/presentation/views/dashboard/dashboard').then(m => m.Dashboard), canActivate: [permissionGuard('reporting.purchases')] },
      { path: '', pathMatch: 'full', canActivate: [() => inject(Router).createUrlTree([
        hasPermission(SessionStorage.load(), 'reporting.sales') ? '/reporting/report-main' : '/reporting/purchase-summary',
      ])], children: [] },
    ],
  },
];

export { reportingRoutes };
