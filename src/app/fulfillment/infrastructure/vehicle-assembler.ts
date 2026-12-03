import { CreateVehiclePayload, UpdateVehiclePayload, Vehicle } from '../domain/model/vehicle.entity';
import { VehicleResource } from './vehicle-response';

/**
 * @summary Assembler para transformar vehículos entre capas.
 * @remarks Traduce entre el recurso real del backend (VehicleResource, con
 * ids numéricos) y la entidad de dominio Vehicle de la pantalla (ids string).
 * createdAt no existe en el backend: queda vacío.
 * @author FuelBridge Platform
 */
export class VehicleAssembler {
  toEntityFromResource(resource: VehicleResource): Vehicle {
    return new Vehicle({
      id: String(resource.id),
      providerId: String(resource.providerId),
      licensePlate: resource.licensePlate,
      brand: resource.brand,
      model: resource.model,
      capacity: resource.capacity,
      unit: resource.unit,
      status: resource.status,
      createdAt: '',
    });
  }

  toEntitiesFromResources(resources: VehicleResource[]): Vehicle[] {
    return resources.map((resource) => this.toEntityFromResource(resource));
  }

  toCreateBodyFromPayload(payload: CreateVehiclePayload): Partial<VehicleResource> {
    return {
      providerId: Number(payload.providerId),
      licensePlate: payload.licensePlate,
      brand: payload.brand,
      model: payload.model,
      capacity: payload.capacity,
      unit: payload.unit,
      status: payload.status,
    };
  }

  /**
   * El backend edita con PUT (reemplaza el vehículo completo); providerId
   * se omite para que el backend conserve el proveedor actual.
   */
  toUpdateBodyFromPayload(payload: UpdateVehiclePayload): Partial<VehicleResource> {
    return {
      licensePlate: payload.licensePlate,
      brand: payload.brand,
      model: payload.model,
      capacity: payload.capacity,
      unit: payload.unit,
      status: payload.status,
    };
  }
}
