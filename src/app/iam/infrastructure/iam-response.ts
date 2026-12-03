import { Role } from '../domain/model/session.entity';

/**
 * @summary Cuerpo de la petición POST /authentication/sign-in.
 * @author FuelBridge Platform
 */
export interface SignInRequest {
  username: string;
  password: string;
}

/**
 * @summary Respuesta del backend para /authentication/sign-in.
 * @remarks Forma exacta de AuthenticatedUserResource en el backend:
 * record AuthenticatedUserResource(Long id, String username, String token).
 * No incluye roles; el backend no los devuelve en el sign-in.
 * @author FuelBridge Platform
 */
export interface SignInResource {
  id: number;
  username: string;
  token: string;
}

/**
 * @summary Respuesta de GET /users/{userId} del servicio IAM.
 * @remarks Forma exacta de UserResource en el backend:
 * record UserResource(Long id, String username, List<String> roles, Long companyId, Long providerId).
 * Se pide justo después del sign-in para conocer el rol y la empresa del usuario.
 * @author FuelBridge Platform
 */
export interface UserResource {
  id: number;
  username: string;
  roles: Role[];
  companyId: number | null;
  providerId: number | null;
}

/**
 * @summary Cuerpo de la petición POST /authentication/sign-up.
 * @author FuelBridge Platform
 */
export interface SignUpRequest {
  username: string;
  password: string;
  roles: Role[];
  companyId: number | null;
  providerId: number | null;
}

/**
 * @summary Respuesta del backend para /authentication/sign-up.
 * @remarks No incluye token; hay que hacer sign-in aparte para obtenerlo.
 * @author FuelBridge Platform
 */
export interface SignUpResource {
  id: number;
  username: string;
  roles: Role[];
  companyId: number | null;
  providerId: number | null;
}

/**
 * @summary Forma exacta de BuyerCompanyResource en el backend:
 * record BuyerCompanyResource(Long id, String name, String ruc, String sector,
 * String address, String contactEmail, String phone).
 * @author FuelBridge Platform
 */
export interface BuyerCompanyResource {
  id: number;
  name: string;
  ruc: string;
  sector: string;
  address: string;
  contactEmail: string;
  phone: string;
}

/**
 * @summary Cuerpo de la petición POST /buyer-companies.
 * @remarks Forma exacta de CreateBuyerCompanyResource en el backend.
 * @author FuelBridge Platform
 */
export interface CreateBuyerCompanyRequest {
  name: string;
  ruc: string;
  sector: string;
  address: string;
  contactEmail: string;
  phone: string;
}

/**
 * @summary Forma exacta de ProviderCompanyResource en el backend:
 * record ProviderCompanyResource(Long id, String name, String ruc, Double rating,
 * String address, String phone, List<String> fuelTypesOffered, String description).
 * @author FuelBridge Platform
 */
export interface ProviderCompanyResource {
  id: number;
  name: string;
  ruc: string;
  rating: number | null;
  address: string;
  phone: string;
  fuelTypesOffered: string[];
  description: string;
}

/**
 * @summary Cuerpo de la petición POST /provider-companies.
 * @remarks Forma exacta de CreateProviderCompanyResource en el backend.
 * @author FuelBridge Platform
 */
export interface CreateProviderCompanyRequest {
  name: string;
  ruc: string;
  rating: number | null;
  address: string;
  phone: string;
  fuelTypesOffered: string[];
  description: string;
}
