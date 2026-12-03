import { Routes } from '@angular/router';
import { Layout } from '../../shared/presentation/component/layout/layout';
import { permissionGuard } from '../../iam/infrastructure/role.guard';
export const paymentRoutes: Routes = [{ path: '', component: Layout, canActivateChild: [permissionGuard('payments.manage')], children: [
  { path: '', loadComponent: () => import('./payments').then(m => m.Payments) },
] }];
