import { CreateDriverPayload, Driver, UpdateDriverPayload } from '../domain/model/driver.entity';
import { DriverResource } from './driver-response';

/**
 * @summary Assembler para transformar conductores entre capas.
 * @remarks Traduce entre el recurso real del backend (DriverResource, con
 * ids numéricos) y la entidad de dominio Driver de la pantalla (ids string).
 * createdAt no existe en el backend: queda vacío.
 * @author FuelBridge Platform
 */
export class DriverAssembler {
  toEntityFromResource(resource: DriverResource): Driver {
    return new Driver({
      id: String(resource.id),
      providerId: String(resource.providerId),
      firstName: resource.firstName,
      lastName: resource.lastName,
      licenseNumber: resource.licenseNumber,
      phoneNumber: resource.phoneNumber,
      email: resource.email,
      status: resource.status,
      createdAt: '',
    });
  }

  toEntitiesFromResources(resources: DriverResource[]): Driver[] {
    return resources.map((resource) => this.toEntityFromResource(resource));
  }

  toCreateBodyFromPayload(payload: CreateDriverPayload): Partial<DriverResource> {
    return {
      providerId: Number(payload.providerId),
      firstName: payload.firstName,
      lastName: payload.lastName,
      licenseNumber: payload.licenseNumber,
      phoneNumber: payload.phoneNumber,
      email: payload.email,
      status: payload.status,
    };
  }

  /**
   * El backend edita con PUT (reemplaza el conductor completo); providerId
   * se omite para que el backend conserve el proveedor actual.
   */
  toUpdateBodyFromPayload(payload: UpdateDriverPayload): Partial<DriverResource> {
    return {
      firstName: payload.firstName,
      lastName: payload.lastName,
      licenseNumber: payload.licenseNumber,
      phoneNumber: payload.phoneNumber,
      email: payload.email,
      status: payload.status,
    };
  }
}
