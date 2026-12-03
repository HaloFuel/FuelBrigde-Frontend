import { Routes } from '@angular/router';
import { Layout } from '../../shared/presentation/component/layout/layout';
import { permissionGuard } from '../../iam/infrastructure/role.guard';

const requestList = () => import('./views/request-list/request-list').then(m => m.RequestList);
const requestForm = () => import('./views/request-form/request-form').then(m => m.RequestForm);
const orderList = () => import('./views/order-list/order-list').then(m => m.OrderList);
const orderDetail = () => import('./views/order-detail/order-detail').then(m => m.OrderDetail);

const orderingRoutes: Routes = [
  {
    path: '',
    component: Layout,
    children: [
      { path: 'request-list',           loadComponent: requestList, canActivate: [permissionGuard('ordering.read')] },
      { path: 'request-form',           loadComponent: requestForm, canActivate: [permissionGuard('ordering.create')] },
      { path: 'request-form/:id',       loadComponent: requestForm, canActivate: [permissionGuard('ordering.create')] },
      { path: 'order-list',             loadComponent: orderList, canActivate: [permissionGuard('ordering.read')] },
      { path: 'order-detail/:id',       loadComponent: orderDetail, canActivate: [permissionGuard('ordering.read')] },
      { path: '', redirectTo: 'request-list', pathMatch: 'full' },
    ],
  },
];

export { orderingRoutes };
