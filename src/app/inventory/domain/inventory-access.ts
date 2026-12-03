import { Role } from '../../iam/domain/model/session.entity';

/** Shared by inventory routes and navigation. Unknown roles receive no access. */
export const INVENTORY_MANAGEMENT_ROLES: readonly Role[] = ['ROLE_PROVIDER'];
export const PRODUCT_CATALOG_ROLES: readonly Role[] = ['ROLE_BUYER'];
