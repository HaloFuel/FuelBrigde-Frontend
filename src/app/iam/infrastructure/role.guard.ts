import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { SessionStorage } from './session-storage';
import { Role } from '../domain/model/session.entity';
import { ACCESS, BUSINESS_ROLES, hasBusinessRole, Permission } from '../domain/access-policy';

/**
 * @summary Guard que bloquea rutas a usuarios autenticados sin el rol requerido.
 * @remarks Revisa localStorage directamente, igual que authGuard, para evitar
 * la misma dependencia circular con IamStore. Devuelve un UrlTree antes de
 * activar la vista; no concede permisos durante la restauración de sesión.
 * @author FuelBridge Platform
 */
export function roleGuard(allowedRoles: readonly Role[], requireCompany = true): CanActivateFn {
  return () => {
    const router = inject(Router);
    const session = SessionStorage.load();

    if (!session) {
      return router.createUrlTree(['/iam']);
    }

    if (requireCompany ? hasBusinessRole(session, allowedRoles) : allowedRoles.some((role) => session.hasRole(role))) {
      return true;
    }

    return router.createUrlTree([hasBusinessRole(session, BUSINESS_ROLES) ? '/dashboard' : '/iam']);
  };
}

export function permissionGuard(permission: Permission): CanActivateFn {
  return roleGuard(ACCESS[permission]);
}
