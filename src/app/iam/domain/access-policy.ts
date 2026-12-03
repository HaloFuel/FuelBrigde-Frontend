import { AuthenticatedUser, Role } from './model/session.entity';

export const BUYER_ROLES: readonly Role[] = ['ROLE_BUYER'];
export const PROVIDER_ROLES: readonly Role[] = ['ROLE_PROVIDER'];
export const BUSINESS_ROLES: readonly Role[] = ['ROLE_BUYER', 'ROLE_PROVIDER'];

export const ACCESS = {
  dashboard: BUSINESS_ROLES,
  catalog: BUYER_ROLES,
  inventory: PROVIDER_ROLES,
  'ordering.read': BUSINESS_ROLES,
  'ordering.create': BUYER_ROLES,
  'ordering.review': PROVIDER_ROLES,
  'ordering.confirm': PROVIDER_ROLES,
  'ordering.cancel': BUSINESS_ROLES,
  'ordering.receive': BUYER_ROLES,
  'payments.manage': BUYER_ROLES,
  'fulfillment.manage': PROVIDER_ROLES,
  'reporting.sales': PROVIDER_ROLES,
  'reporting.purchases': BUYER_ROLES,
} as const;
export type Permission = keyof typeof ACCESS;

export function validCompanyId(id: unknown): id is string {
  return typeof id === 'string' && /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
}

export function companyForRole(session: AuthenticatedUser | null, role: Role): string | null {
  const id = role === 'ROLE_PROVIDER' ? session?.providerId : session?.companyId;
  return session?.hasRole(role) && validCompanyId(id) ? id : null;
}

export function hasBusinessRole(session: AuthenticatedUser | null, roles: readonly Role[]): boolean {
  return roles.some((role) => companyForRole(session, role) !== null);
}

export function hasPermission(session: AuthenticatedUser | null, permission: Permission): boolean {
  return hasBusinessRole(session, ACCESS[permission]);
}

export function businessContext(session: AuthenticatedUser | null): { role: Role; id: string } | null {
  for (const role of [ 'ROLE_PROVIDER', 'ROLE_BUYER' ] as const) {
    const id = companyForRole(session, role);
    if (id) return { role, id };
  }
  return null;
}
