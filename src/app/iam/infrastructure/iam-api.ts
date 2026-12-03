import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, switchMap, throwError } from 'rxjs';
import { BaseApi } from '../../shared/infrastructure/base-api';
import { environment } from '../../../environments/environment';
import { AuthenticatedUser, SignUpPayload } from '../domain/model/session.entity';
import {
  BuyerCompanyResource,
  CreateBuyerCompanyRequest,
  CreateProviderCompanyRequest,
  ProviderCompanyResource,
  SignInResource,
  SignUpResource,
  UserResource,
} from './iam-response';
import { IamAssembler } from './iam-assembler';

const signInUrl = `${environment.serverBasePath}${environment.iamSignInEndpointPath}`;
const signUpUrl = `${environment.serverBasePath}${environment.iamSignUpEndpointPath}`;
const signOutUrl = `${environment.serverBasePath}${environment.iamSignOutEndpointPath}`;
const usersUrl = `${environment.serverBasePath}${environment.iamUsersEndpointPath}`;
const buyerCompaniesUrl = `${environment.serverBasePath}${environment.iamBuyerCompaniesEndpointPath}`;
const providerCompaniesUrl = `${environment.serverBasePath}${environment.iamProviderCompaniesEndpointPath}`;

/**
 * Prefiere siempre el mensaje real del backend (ApplicationError: code, message,
 * details) sobre uno genérico, para que el usuario vea por ejemplo "Username
 * already exists" o "RUC 20609876543 is already registered" en vez de un texto
 * inventado. La única excepción pensada para 401 es el propio sign-in
 * (isSignIn=true): ahí sí conviene el texto fijo en español, porque un 401 de
 * /authentication/sign-in siempre significa credenciales inválidas. En
 * cualquier otro endpoint (incluidos los públicos como /buyer-companies o
 * /provider-companies) un 401 es un problema real del backend o de la sesión,
 * no "contraseña incorrecta", así que ese texto nunca debe mostrarse ahí.
 */
function toFriendlyError(operation: string, isSignIn = false) {
  return (error: HttpErrorResponse): Observable<never> => {
    let message = operation;
    if (isSignIn && error.status === 401) {
      message = 'Usuario o contraseña incorrectos';
    } else if (error.status === 0) {
      message = 'No se pudo contactar al servidor';
    } else if (error.error?.details) {
      message = error.error.details;
    } else if (error.error?.message) {
      message = error.error.message;
    } else if (error.status === 401) {
      message = 'No autorizado para completar esta operación';
    } else if (error.status === 409) {
      message = 'Ese nombre de usuario ya está registrado';
    }
    console.error(`[FuelBridge IAM Error] ${operation}`, error);
    return throwError(() => new Error(message));
  };
}

/**
 * @summary API gateway para el bounded context IAM (Identity and Access Management).
 * @remarks A diferencia de InventoryApi/OrderingApi, no agrega ApiEndpoint
 * classes porque sign-in/sign-up no son operaciones CRUD sobre una colección;
 * llama directo al HttpClient, igual que lo haría un ApiEndpoint, pero sin
 * forzar el contrato genérico de BaseApiEndpoint (getAll/getById/etc. no
 * tienen sentido para autenticación).
 * @author FuelBridge Platform
 */
@Injectable({ providedIn: 'root' })
export class IamApi extends BaseApi {
  private readonly assembler = new IamAssembler();

  constructor(private readonly http: HttpClient) {
    super();
  }

  /**
   * Inicia sesión y, con el token recibido, consulta GET /users/{id} para obtener
   * los roles y la empresa del usuario. El token se envía explícitamente porque
   * todavía no está guardado cuando el interceptor procesa esta segunda petición.
   */
  signIn(username: string, password: string): Observable<AuthenticatedUser> {
    return this.http.post<SignInResource>(signInUrl, { username, password }).pipe(
      switchMap((signIn) =>
        this.http
          .get<UserResource>(`${usersUrl}/${signIn.id}`, {
            headers: { Authorization: `Bearer ${signIn.token}` },
          })
          .pipe(map((user) => this.assembler.toAuthenticatedUserFromResources(signIn, user))),
      ),
      catchError(toFriendlyError('Sign-in failed', true)),
    );
  }

  signUp(payload: SignUpPayload): Observable<SignUpResource> {
    return this.http
      .post<SignUpResource>(signUpUrl, payload)
      .pipe(catchError(toFriendlyError('Sign-up failed')));
  }

  /** Revoca el JWT actual en el backend (el interceptor agrega el header Authorization). */
  signOut(token?: string): Observable<void> {
    return this.http.post<void>(signOutUrl, {}, token ? { headers: { Authorization: `Bearer ${token}` } } : {})
      .pipe(catchError(toFriendlyError('Sign-out failed')));
  }

  /** GET /buyer-companies: público, para ofrecer "unirme a una empresa existente" antes de iniciar sesión. */
  getBuyerCompanies(): Observable<BuyerCompanyResource[]> {
    return this.http
      .get<BuyerCompanyResource[]>(buyerCompaniesUrl)
      .pipe(catchError(toFriendlyError('Could not load buyer companies')));
  }

  /** POST /buyer-companies: también público; crea la empresa que usará el sign-up como companyId. */
  createBuyerCompany(payload: CreateBuyerCompanyRequest): Observable<BuyerCompanyResource> {
    return this.http
      .post<BuyerCompanyResource>(buyerCompaniesUrl, payload)
      .pipe(catchError(toFriendlyError('Could not register buyer company')));
  }

  /** GET /provider-companies: público, equivalente de getBuyerCompanies para proveedores. */
  getProviderCompanies(): Observable<ProviderCompanyResource[]> {
    return this.http
      .get<ProviderCompanyResource[]>(providerCompaniesUrl)
      .pipe(catchError(toFriendlyError('Could not load provider companies')));
  }

  /** POST /provider-companies: también público; crea el proveedor que usará el sign-up como providerId. */
  createProviderCompany(payload: CreateProviderCompanyRequest): Observable<ProviderCompanyResource> {
    return this.http
      .post<ProviderCompanyResource>(providerCompaniesUrl, payload)
      .pipe(catchError(toFriendlyError('Could not register provider company')));
  }
}
