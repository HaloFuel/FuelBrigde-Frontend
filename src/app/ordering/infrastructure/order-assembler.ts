import { Order } from '../domain/model/order.entity';
import { OrderResource } from './orders-response';

/**
 * OrderAssembler
 *
 * Traduce entre el recurso real del backend (FuelOrderResource, con ids
 * numéricos y companyId/fuelProductId/requestedQuantity/totalPrice) y la
 * entidad de dominio Order de la pantalla (ids string, clientId/productId/
 * quantity/totalAmount). unit, createdAt, updatedAt, dispatchedAt,
 * deliveredAt y closedAt no existen en el backend: quedan vacíos o null.
 */
export class OrderAssembler {

  toEntityFromResource(resource: OrderResource): Order {
    return new Order({
      scheduledDate: resource.scheduledDate,
      id: String(resource.id),
      requestId: resource.requestId != null ? String(resource.requestId) : '',
      clientId: String(resource.companyId),
      providerId: String(resource.providerId),
      productId: String(resource.fuelProductId),
      quantity: resource.requestedQuantity,
      unit: '',
      totalAmount: resource.totalPrice,
      deliveryAddress: resource.deliveryAddress,
      status: resource.status,
      dispatchedAt: null,
      deliveredAt: null,
      closedAt: null,
      createdAt: '',
      updatedAt: '',
    });
  }

  toEntitiesFromResources(resources: OrderResource[]): Order[] {
    return resources.map(resource => this.toEntityFromResource(resource));
  }
}
