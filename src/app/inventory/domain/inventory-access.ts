import { AuthenticatedUser, Role } from '../../iam/domain/model/session.entity';

/** Shared by inventory routes and navigation. Unknown roles receive no access. */
export const INVENTORY_MANAGEMENT_ROLES: readonly Role[] = ['ROLE_PROVIDER'];
export const PRODUCT_CATALOG_ROLES: readonly Role[] = ['ROLE_BUYER'];

/** Validates the association supplied by IAM; ownership remains a server responsibility. */
export function providerIdForSession(session: AuthenticatedUser | null): string | null {
  const id = session?.providerId;
  return session?.hasRole('ROLE_PROVIDER') && typeof id === 'string' &&
    /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id)) ? id : null;
}
