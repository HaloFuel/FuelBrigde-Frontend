import { AuthenticatedUser, Role } from '../../iam/domain/model/session.entity';
import { ACCESS, companyForRole } from '../../iam/domain/access-policy';

/** Shared by inventory routes and navigation. Unknown roles receive no access. */
export const INVENTORY_MANAGEMENT_ROLES: readonly Role[] = ACCESS.inventory;
export const PRODUCT_CATALOG_ROLES: readonly Role[] = ACCESS.catalog;

/** Validates the association supplied by IAM; ownership remains a server responsibility. */
export function providerIdForSession(session: AuthenticatedUser | null): string | null {
  return companyForRole(session, 'ROLE_PROVIDER');
}
