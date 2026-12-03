import { Request } from '../domain/model/request.entity';
import { CreateFuelRequestBody, RequestResource } from './requests-response';

/**
 * RequestAssembler
 *
 * Traduce entre el recurso real del backend (FuelRequestResource, con ids
 * numéricos, buyerCompanyId y deliveryDate) y la entidad de dominio Request
 * de la pantalla (ids string, clientId y desiredDeliveryDate).
 */
export class RequestAssembler {

  toEntityFromResource(resource: RequestResource): Request {
    return new Request({
      id: String(resource.id),
      clientId: String(resource.buyerCompanyId),
      providerId: String(resource.providerId),
      productId: String(resource.fuelProductId),
      quantity: resource.quantity,
      unit: resource.unit,
      desiredDeliveryDate: resource.deliveryDate,
      deliveryAddress: resource.deliveryAddress,
      status: resource.status,
      rejectionReason: resource.rejectionReason,
      createdAt: resource.createdAt,
      updatedAt: resource.updatedAt,
    });
  }

  toEntitiesFromResources(resources: RequestResource[]): Request[] {
    return resources.map(resource => this.toEntityFromResource(resource));
  }

  /**
   * Construye el cuerpo de POST /fuel-requests a partir del formulario.
   * Solo envía lo que pide el backend; productName/fuelType/unitPrice los
   * completa el servicio a partir del producto indicado.
   */
  toCreateBodyFromEntity(entity: Request): CreateFuelRequestBody {
    return {
      buyerCompanyId: Number(entity.clientId),
      providerId: Number(entity.providerId),
      fuelProductId: Number(entity.productId),
      quantity: entity.quantity,
      unit: entity.unit,
      deliveryAddress: entity.deliveryAddress,
      deliveryDate: entity.desiredDeliveryDate.slice(0, 10),
    };
  }
}
