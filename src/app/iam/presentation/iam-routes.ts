import { Routes } from '@angular/router';
import { authGuard } from '../infrastructure/auth.guard';
import { roleGuard } from '../infrastructure/role.guard';
import { BUSINESS_ROLES } from '../domain/access-policy';

const login = () => import('./views/login/login').then((m) => m.Login);

const profile = () => import('./views/profile/profile').then((m) => m.Profile);

export const iamRoutes: Routes = [
  { path: '', loadComponent: login, title: 'Iniciar sesión - FuelBridge' },
  { path: 'profile', loadComponent: profile, canActivate: [authGuard, roleGuard(BUSINESS_ROLES, false)], title: 'Mi Perfil - FuelBridge' },
];
