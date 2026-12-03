import { CreateDeliveryPayload, Delivery } from '../domain/model/delivery.entity';
import { CreateDeliveryBody, DeliveryResource } from './delivery-response';

/**
 * @summary Assembler para transformar entregas entre capas.
 * @remarks Traduce entre el recurso real del backend (DeliveryResource, con
 * ids numéricos) y la entidad de dominio Delivery de la pantalla (ids string).
 * @author FuelBridge Platform
 */
export class DeliveryAssembler {
  toEntityFromResource(resource: DeliveryResource): Delivery {
    return new Delivery({
      id: String(resource.id),
      orderId: String(resource.orderId),
      providerId: String(resource.providerId),
      driverId: String(resource.driverId),
      vehicleId: String(resource.vehicleId),
      status: resource.status,
      scheduledDate: resource.scheduledDate,
      dispatchedAt: resource.dispatchedAt,
      deliveredAt: resource.deliveredAt,
      notes: resource.notes,
    });
  }

  toEntitiesFromResources(resources: DeliveryResource[]): Delivery[] {
    return resources.map((resource) => this.toEntityFromResource(resource));
  }

  toCreateBodyFromPayload(payload: CreateDeliveryPayload): CreateDeliveryBody {
    return {
      orderId: Number(payload.orderId),
      providerId: Number(payload.providerId),
      driverId: Number(payload.driverId),
      vehicleId: Number(payload.vehicleId),
      scheduledDate: payload.scheduledDate,
      notes: payload.notes,
    };
  }
}
