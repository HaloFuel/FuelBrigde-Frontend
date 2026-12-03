import { BaseEntity } from '../../../shared/domain/model/base-entity';

/**
 * @summary Entidad de dominio que representa un conductor.
 * @remarks Almacena información de conductores autorizados para realizar
 * entregas. Incluye licencia, contacto y estado de disponibilidad.
 * @author FuelBridge Platform
 */
export class Driver implements BaseEntity {
  id: string;
  providerId: string;
  firstName: string;
  lastName: string;
  licenseNumber: string;
  phoneNumber: string;
  email: string;
  status: string; // AVAILABLE, ASSIGNED
  createdAt: string;

  constructor(params: {
    id: string;
    providerId: string;
    firstName: string;
    lastName: string;
    licenseNumber: string;
    phoneNumber: string;
    email: string;
    status: string;
    createdAt: string;
  }) {
    this.id = params.id;
    this.providerId = params.providerId;
    this.firstName = params.firstName;
    this.lastName = params.lastName;
    this.licenseNumber = params.licenseNumber;
    this.phoneNumber = params.phoneNumber;
    this.email = params.email;
    this.status = params.status;
    this.createdAt = params.createdAt;
  }
}

/**
 * El backend (POST /drivers) recibe un DriverResource completo; createdAt
 * no existe en el recurso real, así que no se envía.
 */
export interface CreateDriverPayload {
  providerId: string;
  firstName: string;
  lastName: string;
  licenseNumber: string;
  phoneNumber: string;
  email: string;
  status: string;
}

/**
 * El backend edita con PUT (reemplaza el conductor completo), no con PATCH.
 * providerId se omite para conservar el proveedor actual.
 */
export interface UpdateDriverPayload {
  firstName: string;
  lastName: string;
  licenseNumber: string;
  phoneNumber: string;
  email: string;
  status: string;
}
