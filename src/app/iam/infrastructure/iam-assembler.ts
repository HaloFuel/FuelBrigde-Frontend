import { AuthenticatedUser } from '../domain/model/session.entity';
import { SignInResource, UserResource } from './iam-response';

/**
 * @summary Assembler para transformar la respuesta de autenticación en la entidad de sesión.
 * @remarks No implementa BaseAssembler porque sign-in/sign-up no son recursos
 * CRUD de una colección, son operaciones de autenticación; se mantiene como
 * una clase simple siguiendo el mismo espíritu de separar infraestructura de
 * dominio que el resto de bounded contexts del proyecto.
 * @author FuelBridge Platform
 */
export class IamAssembler {
  /**
   * Combina el token del sign-in con el usuario de GET /users/{id}, que aporta
   * los roles y las empresas (el sign-in del backend no los devuelve).
   */
  toAuthenticatedUserFromResources(signIn: SignInResource, user: UserResource): AuthenticatedUser {
    return new AuthenticatedUser({
      id: String(signIn.id),
      username: signIn.username,
      token: signIn.token,
      roles: user.roles ?? [],
      companyId: user.companyId != null ? String(user.companyId) : null,
      providerId: user.providerId != null ? String(user.providerId) : null,
    });
  }
}
